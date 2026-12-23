begin;

create function private.record_stock_movement(
  p_company_id uuid, p_variant_id uuid, p_stock_location_id uuid,
  p_kind public.stock_movement_kind, p_quantity_delta integer, p_reason text, p_request_id uuid
) returns public.stock_movements
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  balance public.stock_balances;
  movement public.stock_movements;
  next_physical bigint;
begin
  if actor is null or not private.has_company_role(p_company_id, array['owner','manager','stock_operator']::public.member_role[]) then
    raise exception 'Membro sem permissão para movimentar estoque desta empresa.' using errcode = '42501';
  end if;
  if p_request_id is null or p_quantity_delta is null or p_quantity_delta = 0
    or p_reason is null or length(trim(p_reason)) not between 3 and 500 or p_kind is null
    or (p_kind = 'receipt' and p_quantity_delta < 0) or (p_kind = 'issue' and p_quantity_delta > 0) then
    raise exception 'Movimentação inválida: informe tipo, delta, motivo e request_id.' using errcode = '22023';
  end if;

  -- Serializa repetições da mesma requisição, inclusive em saldos diferentes.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_company_id::text || ':' || p_request_id::text, 0));
  select * into movement from public.stock_movements where company_id = p_company_id and request_id = p_request_id;
  if found then
    if movement.variant_id is distinct from p_variant_id or movement.stock_location_id is distinct from p_stock_location_id
      or movement.kind is distinct from p_kind or movement.quantity_delta is distinct from p_quantity_delta
      or movement.reason is distinct from trim(p_reason) or movement.actor_user_id is distinct from actor then
      raise exception 'request_id já utilizado com outro conteúdo ou autor.' using errcode = '22023';
    end if;
    return movement;
  end if;

  -- Valida no escopo da empresa antes de criar o saldo. As FKs compostas também impõem isso.
  if not exists (
    select 1 from public.product_variants v join public.products p on p.company_id = v.company_id and p.id = v.product_id
    where v.company_id = p_company_id and v.id = p_variant_id and v.active
  ) or not exists (
    select 1 from public.stock_locations l
    where l.company_id = p_company_id and l.id = p_stock_location_id and l.active
      and (l.branch_id is null or exists (select 1 from public.branches b where b.company_id = l.company_id and b.id = l.branch_id and b.active))
  ) then
    raise exception 'Variante ou local inválido/inativo para esta empresa.' using errcode = '23503';
  end if;

  insert into public.stock_balances(company_id, variant_id, stock_location_id)
    values (p_company_id, p_variant_id, p_stock_location_id) on conflict do nothing;
  select * into strict balance from public.stock_balances
    where company_id = p_company_id and variant_id = p_variant_id and stock_location_id = p_stock_location_id for update;
  next_physical := balance.physical::bigint + p_quantity_delta::bigint;
  if next_physical < balance.reserved or next_physical > 2147483647 then
    raise exception 'Saldo insuficiente: físico deve cobrir as reservas e não pode ser negativo.' using errcode = '23514';
  end if;
  update public.stock_balances set physical = next_physical::integer, updated_at = now()
    where company_id = p_company_id and variant_id = p_variant_id and stock_location_id = p_stock_location_id;
  insert into public.stock_movements(company_id, variant_id, stock_location_id, kind, quantity_delta,
    physical_before, physical_after, reserved_after, reason, actor_user_id, request_id)
    values (p_company_id, p_variant_id, p_stock_location_id, p_kind, p_quantity_delta,
      balance.physical, next_physical::integer, balance.reserved, trim(p_reason), actor, p_request_id)
    returning * into movement;
  return movement;
end;
$$;
revoke all on function private.record_stock_movement(uuid, uuid, uuid, public.stock_movement_kind, integer, text, uuid) from public, anon, authenticated;
grant execute on function private.record_stock_movement(uuid, uuid, uuid, public.stock_movement_kind, integer, text, uuid) to authenticated;

-- Fachada invoker exposta; a implementação privilegiada fica no schema não exposto private.
create function public.record_stock_movement(
  p_company_id uuid, p_variant_id uuid, p_stock_location_id uuid,
  p_kind public.stock_movement_kind, p_quantity_delta integer, p_reason text, p_request_id uuid
) returns public.stock_movements
language sql security invoker set search_path = '' as $$
  select private.record_stock_movement(p_company_id, p_variant_id, p_stock_location_id, p_kind, p_quantity_delta, p_reason, p_request_id);
$$;
revoke all on function public.record_stock_movement(uuid, uuid, uuid, public.stock_movement_kind, integer, text, uuid) from public, anon, authenticated;
grant execute on function public.record_stock_movement(uuid, uuid, uuid, public.stock_movement_kind, integer, text, uuid) to authenticated;

-- Projeções públicas intencionais: executadas com o dono da view para que anon
-- não precise ler tabelas internas. Projeção e filtros explícitos; sem saldos exatos.
create view public.storefront_companies with (security_barrier = true) as
  select id, slug, name from public.companies where published;

create view public.storefront_products with (security_barrier = true) as
  select p.id, p.company_id, c.slug as store_slug, p.slug, p.name, p.description, p.category, p.price_cents, p.image_paths
  from public.products p join public.companies c on c.id = p.company_id
  where p.published and c.published;

create view public.storefront_variants with (security_barrier = true) as
  select v.id, v.company_id, c.slug as store_slug, v.product_id, p.slug as product_slug, v.color, v.color_hex, v.size,
    exists (
      select 1 from public.stock_balances s
      join public.stock_locations l on l.company_id = s.company_id and l.id = s.stock_location_id
      where s.company_id = v.company_id and s.variant_id = v.id and s.available > 0
        and l.active and l.online_enabled
        and (l.branch_id is null or exists (select 1 from public.branches b where b.company_id = l.company_id and b.id = l.branch_id and b.active))
    ) as in_stock
  from public.product_variants v
  join public.products p on p.company_id = v.company_id and p.id = v.product_id
  join public.companies c on c.id = v.company_id
  where v.active and p.published and c.published;

revoke all on public.storefront_companies, public.storefront_products, public.storefront_variants from anon, authenticated;
grant select on public.storefront_companies, public.storefront_products, public.storefront_variants to anon, authenticated;

comment on table public.stock_balances is 'Saldo interno. Alterar via RPC; reserved aguarda contrato de reservas. available = physical - reserved.';
comment on table public.stock_movements is 'Histórico imutável por empresa, com autor Auth e idempotência. Corrigir via movimento compensatório.';
comment on view public.storefront_variants is 'Catálogo público com disponibilidade booleana. Nunca expor quantidade ou locais internos.';

commit;
