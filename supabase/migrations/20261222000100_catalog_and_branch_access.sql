-- Evolução aditiva: preserva as migrations e dados já aplicados.
begin;

alter table public.company_members add column access_scope text not null default 'company'
  check (access_scope in ('company', 'branches'));
alter table public.company_members add constraint owner_company_scope check (role <> 'owner' or access_scope = 'company');
-- sales é o papel de operador de caixa já existente no enum.
update public.company_members set access_scope = 'branches' where role = 'sales';
alter table public.company_members add constraint cashier_branch_scope check (role <> 'sales' or access_scope = 'branches');

create table public.member_branches (
  company_id uuid not null,
  user_id uuid not null,
  branch_id uuid not null,
  primary key (company_id, user_id, branch_id),
  foreign key (company_id, user_id) references public.company_members(company_id, user_id),
  foreign key (company_id, branch_id) references public.branches(company_id, id)
);
create index member_branches_branch_idx on public.member_branches(company_id, branch_id);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) between 1 and 80),
  active boolean not null default true,
  unique (company_id, id), unique (company_id, slug)
);
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) between 1 and 120),
  description text not null default '',
  published boolean not null default false,
  unique (company_id, id), unique (company_id, slug)
);
create table public.product_collections (
  company_id uuid not null,
  product_id uuid not null,
  collection_id uuid not null,
  active boolean not null default true,
  primary key (company_id, product_id, collection_id),
  foreign key (company_id, product_id) references public.products(company_id, id),
  foreign key (company_id, collection_id) references public.collections(company_id, id)
);
create index product_collections_collection_idx on public.product_collections(company_id, collection_id);

alter table public.products add column category_id uuid;
alter table public.products add foreign key (company_id, category_id) references public.categories(company_id, id);
create index products_category_idx on public.products(company_id, category_id);
alter table public.product_variants add unique (company_id, product_id, id);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  product_id uuid not null,
  variant_id uuid,
  image_path text not null check (length(image_path) between 1 and 2048 and (image_path ~ '^/[^/]' or image_path ~ '^https://')),
  alt_text text not null check (length(trim(alt_text)) between 1 and 250),
  position integer not null default 0 check (position >= 0),
  active boolean not null default true,
  unique (company_id, id), unique (company_id, product_id, position),
  foreign key (company_id, product_id) references public.products(company_id, id),
  foreign key (company_id, product_id, variant_id) references public.product_variants(company_id, product_id, id)
);
create index product_images_variant_idx on public.product_images(company_id, product_id, variant_id);

-- Migra os campos legados sem perder o catálogo. IDs determinísticos só para identificação.
with legacy as (
  select distinct company_id, category as name,
    coalesce(nullif(trim(both '-' from regexp_replace(translate(lower(trim(category)),
      'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), '[^a-z0-9]+', '-', 'g')), ''), 'categoria') as slug
  from public.products
)
insert into public.categories(id, company_id, slug, name)
  select md5(company_id::text || ':' || slug)::uuid, company_id, slug, name from legacy
  on conflict (company_id, slug) do nothing;
update public.products p set category_id = c.id from public.categories c
  where c.company_id = p.company_id and c.slug = coalesce(nullif(trim(both '-' from regexp_replace(translate(lower(trim(p.category)),
    'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), '[^a-z0-9]+', '-', 'g')), ''), 'categoria');
alter table public.products add constraint published_category_required check (not published or category_id is not null);
insert into public.product_images(id, company_id, product_id, image_path, alt_text, position)
  select md5(p.id::text || ':image:' || image.ordinality::text)::uuid, p.company_id, p.id, image.path, p.name,
    image.ordinality::integer - 1
  from public.products p cross join lateral unnest(p.image_paths) with ordinality as image(path, ordinality);
revoke update (category, image_paths) on public.products from authenticated;
grant update (category_id) on public.products to authenticated;
comment on column public.products.category is 'Legado somente leitura. O painel deve usar category_id e categories.';
comment on column public.products.image_paths is 'Legado somente leitura. O painel deve usar product_images.';

create or replace function private.has_company_role(target_company uuid, allowed_roles public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.company_members m where m.company_id = target_company
    and m.user_id = (select auth.uid()) and m.active and m.access_scope = 'company' and m.role = any(allowed_roles));
$$;
create function private.is_company_member(target_company uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.company_members m where m.company_id = target_company and m.user_id = (select auth.uid()) and m.active);
$$;
create function private.has_branch_role(target_company uuid, target_branch uuid, allowed_roles public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.company_members m where m.company_id = target_company
    and m.user_id = (select auth.uid()) and m.active and m.role = any(allowed_roles)
    and (m.access_scope = 'company' or exists(select 1 from public.member_branches mb
      where mb.company_id = m.company_id and mb.user_id = m.user_id and mb.branch_id = target_branch)));
$$;
create function private.has_location_role(target_company uuid, target_location uuid, allowed_roles public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.stock_locations l where l.company_id = target_company and l.id = target_location
    and private.has_branch_role(target_company, l.branch_id, allowed_roles));
$$;
revoke all on function private.is_company_member(uuid), private.has_branch_role(uuid, uuid, public.member_role[]),
  private.has_location_role(uuid, uuid, public.member_role[]) from public, anon, authenticated;
grant execute on function private.is_company_member(uuid), private.has_branch_role(uuid, uuid, public.member_role[]),
  private.has_location_role(uuid, uuid, public.member_role[]) to authenticated;

drop policy member_read on public.companies;
create policy member_read on public.companies for select to authenticated using (private.is_company_member(id));
drop policy member_read on public.company_members;
create policy member_read on public.company_members for select to authenticated using (
  (user_id = (select auth.uid()) and private.is_company_member(company_id))
  or private.has_company_role(company_id, array['owner','manager']::public.member_role[]));

do $$
declare table_name text;
begin
  foreach table_name in array array['products','product_variants'] loop
    execute format('drop policy member_read on public.%I', table_name);
    execute format('create policy member_read on public.%I for select to authenticated using (private.is_company_member(company_id))', table_name);
  end loop;
  foreach table_name in array array['branches','stock_locations','cash_registers'] loop
    execute format('drop policy member_read on public.%I', table_name);
    execute format('drop policy manager_update on public.%I', table_name);
    execute format('create policy member_read on public.%I for select to authenticated using (private.has_branch_role(company_id, %I, array[''owner'',''manager'',''stock_operator'',''sales'',''viewer'']::public.member_role[]))',
      table_name, case when table_name = 'branches' then 'id' else 'branch_id' end);
    execute format('create policy manager_update on public.%I for update to authenticated using (private.has_branch_role(company_id, %I, array[''owner'',''manager'']::public.member_role[])) with check (private.has_branch_role(company_id, %I, array[''owner'',''manager'']::public.member_role[]))',
      table_name, case when table_name = 'branches' then 'id' else 'branch_id' end, case when table_name = 'branches' then 'id' else 'branch_id' end);
  end loop;
  foreach table_name in array array['stock_balances','stock_movements'] loop
    execute format('drop policy member_read on public.%I', table_name);
    execute format('create policy member_read on public.%I for select to authenticated using (private.has_location_role(company_id, stock_location_id, array[''owner'',''manager'',''stock_operator'',''sales'',''viewer'']::public.member_role[]))', table_name);
  end loop;
  foreach table_name in array array['categories','collections','product_collections','product_images','member_branches'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    if table_name = 'member_branches' then
      execute 'create policy member_read on public.member_branches for select to authenticated using ((user_id = (select auth.uid()) and private.is_company_member(company_id)) or private.has_company_role(company_id, array[''owner'',''manager'']::public.member_role[]))';
    else
      execute format('create policy member_read on public.%I for select to authenticated using (private.is_company_member(company_id))', table_name);
      execute format('grant insert on public.%I to authenticated', table_name);
      execute format('create policy manager_insert on public.%I for insert to authenticated with check (private.has_company_role(company_id, array[''owner'',''manager'']::public.member_role[]))', table_name);
      execute format('create policy manager_update on public.%I for update to authenticated using (private.has_company_role(company_id, array[''owner'',''manager'']::public.member_role[])) with check (private.has_company_role(company_id, array[''owner'',''manager'']::public.member_role[]))', table_name);
    end if;
  end loop;
end;
$$;
grant update (name, active) on public.categories to authenticated;
grant update (name, description, published) on public.collections to authenticated;
grant update (active) on public.product_collections to authenticated;
grant update (image_path, alt_text, position, active) on public.product_images to authenticated;

create or replace function private.record_stock_movement(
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
  if actor is null or not private.has_location_role(p_company_id, p_stock_location_id, array['owner','manager','stock_operator']::public.member_role[]) then
    raise exception 'Membro sem permissão para movimentar estoque deste local/filial.' using errcode = '42501';
  end if;
  if p_request_id is null or p_quantity_delta is null or p_quantity_delta = 0
    or p_reason is null or length(trim(p_reason)) not between 3 and 500 or p_kind is null
    or (p_kind = 'receipt' and p_quantity_delta < 0) or (p_kind = 'issue' and p_quantity_delta > 0) then
    raise exception 'Movimentação inválida: informe tipo, delta, motivo e request_id.' using errcode = '22023';
  end if;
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
  if not exists(select 1 from public.product_variants v where v.company_id = p_company_id and v.id = p_variant_id and v.active)
    or not exists(select 1 from public.stock_locations l where l.company_id = p_company_id and l.id = p_stock_location_id and l.active
      and (l.branch_id is null or exists(select 1 from public.branches b where b.company_id = l.company_id and b.id = l.branch_id and b.active))) then
    raise exception 'Variante ou local inválido/inativo para esta empresa.' using errcode = '23503';
  end if;
  insert into public.stock_balances(company_id, variant_id, stock_location_id)
    values (p_company_id, p_variant_id, p_stock_location_id) on conflict do nothing;
  select * into strict balance from public.stock_balances where company_id = p_company_id and variant_id = p_variant_id and stock_location_id = p_stock_location_id for update;
  next_physical := balance.physical::bigint + p_quantity_delta::bigint;
  if next_physical < balance.reserved or next_physical > 2147483647 then
    raise exception 'Saldo insuficiente: físico deve cobrir as reservas e não pode ser negativo.' using errcode = '23514';
  end if;
  update public.stock_balances set physical = next_physical::integer, updated_at = now()
    where company_id = p_company_id and variant_id = p_variant_id and stock_location_id = p_stock_location_id;
  insert into public.stock_movements(company_id, variant_id, stock_location_id, kind, quantity_delta, physical_before, physical_after, reserved_after, reason, actor_user_id, request_id)
    values (p_company_id, p_variant_id, p_stock_location_id, p_kind, p_quantity_delta, balance.physical, next_physical::integer, balance.reserved, trim(p_reason), actor, p_request_id)
    returning * into movement;
  return movement;
end;
$$;

create or replace view public.storefront_products with (security_barrier = true) as
  select p.id, p.company_id, c.slug as store_slug, p.slug, p.name, p.description, category.name as category, p.price_cents,
    array(select i.image_path from public.product_images i where i.company_id = p.company_id and i.product_id = p.id and i.active
      and (i.variant_id is null or exists(select 1 from public.product_variants v where v.company_id = i.company_id and v.id = i.variant_id and v.active))
      order by i.position, i.id) as image_paths, p.category_id
  from public.products p join public.companies c on c.id = p.company_id
  join public.categories category on category.company_id = p.company_id and category.id = p.category_id
  where p.published and c.published and category.active;

create or replace view public.storefront_variants with (security_barrier = true) as
  select v.id, v.company_id, p.store_slug, v.product_id, p.slug as product_slug, v.color, v.color_hex, v.size,
    exists(select 1 from public.stock_balances s join public.stock_locations l on l.company_id = s.company_id and l.id = s.stock_location_id
      where s.company_id = v.company_id and s.variant_id = v.id and s.available > 0 and l.active and l.online_enabled
      and (l.branch_id is null or exists(select 1 from public.branches b where b.company_id = l.company_id and b.id = l.branch_id and b.active))) as in_stock
  from public.product_variants v join public.storefront_products p on p.company_id = v.company_id and p.id = v.product_id where v.active;
create view public.storefront_categories with (security_barrier = true) as
  select k.id, k.company_id, c.slug as store_slug, k.slug, k.name from public.categories k join public.companies c on c.id = k.company_id where k.active and c.published;
create view public.storefront_collections with (security_barrier = true) as
  select k.id, k.company_id, c.slug as store_slug, k.slug, k.name, k.description from public.collections k join public.companies c on c.id = k.company_id where k.published and c.published;
create view public.storefront_product_collections with (security_barrier = true) as
  select pc.company_id, p.store_slug, pc.product_id, pc.collection_id from public.product_collections pc
  join public.storefront_products p on p.company_id = pc.company_id and p.id = pc.product_id
  join public.storefront_collections c on c.company_id = pc.company_id and c.id = pc.collection_id where pc.active;
create view public.storefront_images with (security_barrier = true) as
  select i.id, i.company_id, p.store_slug, i.product_id, i.variant_id, i.image_path, i.alt_text, i.position from public.product_images i
  join public.storefront_products p on p.company_id = i.company_id and p.id = i.product_id
  where i.active and (i.variant_id is null or exists(select 1 from public.product_variants v where v.company_id = i.company_id and v.id = i.variant_id and v.active));
revoke all on public.storefront_categories, public.storefront_collections, public.storefront_product_collections, public.storefront_images from public, anon, authenticated;
grant select on public.storefront_categories, public.storefront_collections, public.storefront_product_collections, public.storefront_images to anon, authenticated;

commit;
