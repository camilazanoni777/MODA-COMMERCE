-- Fundação multiempresa. Aplicar pelo Supabase CLI, nunca diretamente em produção nesta etapa.
begin;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create type public.member_role as enum ('owner', 'manager', 'stock_operator', 'sales', 'viewer');
create type public.stock_movement_kind as enum ('receipt', 'adjustment', 'issue');

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) between 1 and 120),
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.company_members (
  company_id uuid not null references public.companies(id),
  user_id uuid not null references auth.users(id),
  role public.member_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);
create index company_members_user_idx on public.company_members(user_id, company_id) where active;

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  name text not null check (length(trim(name)) between 1 and 120),
  code text not null check (length(trim(code)) between 1 and 40),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  unique (company_id, code)
);

create table public.stock_locations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  branch_id uuid,
  name text not null check (length(trim(name)) between 1 and 120),
  code text not null check (length(trim(code)) between 1 and 40),
  active boolean not null default true,
  online_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  unique (company_id, code),
  foreign key (company_id, branch_id) references public.branches(company_id, id)
);
create index stock_locations_branch_idx on public.stock_locations(company_id, branch_id);

create table public.cash_registers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  branch_id uuid not null,
  name text not null check (length(trim(name)) between 1 and 120),
  code text not null check (length(trim(code)) between 1 and 40),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  unique (company_id, code),
  foreign key (company_id, branch_id) references public.branches(company_id, id)
);
create index cash_registers_branch_idx on public.cash_registers(company_id, branch_id);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) between 1 and 160),
  description text not null default '',
  category text not null check (length(trim(category)) between 1 and 80),
  price_cents integer not null check (price_cents >= 0),
  image_paths text[] not null default '{}',
  published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  unique (company_id, slug)
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  product_id uuid not null,
  sku text not null check (sku = upper(trim(sku)) and length(sku) between 1 and 80),
  color text not null check (length(trim(color)) between 1 and 80),
  color_hex text not null check (color_hex ~ '^#[0-9a-fA-F]{6}$'),
  size text not null check (length(trim(size)) between 1 and 20),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  unique (company_id, sku),
  unique (company_id, product_id, color, size),
  foreign key (company_id, product_id) references public.products(company_id, id)
);
create index product_variants_product_idx on public.product_variants(company_id, product_id);

create table public.stock_balances (
  company_id uuid not null references public.companies(id),
  variant_id uuid not null,
  stock_location_id uuid not null,
  physical integer not null default 0 check (physical >= 0),
  reserved integer not null default 0 check (reserved >= 0 and reserved <= physical),
  available integer generated always as (physical - reserved) stored,
  updated_at timestamptz not null default now(),
  primary key (company_id, variant_id, stock_location_id),
  foreign key (company_id, variant_id) references public.product_variants(company_id, id),
  foreign key (company_id, stock_location_id) references public.stock_locations(company_id, id)
);
create index stock_balances_location_idx on public.stock_balances(company_id, stock_location_id);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  variant_id uuid not null,
  stock_location_id uuid not null,
  kind public.stock_movement_kind not null,
  quantity_delta integer not null check (quantity_delta <> 0),
  physical_before integer not null check (physical_before >= 0),
  physical_after integer not null check (physical_after >= 0),
  reserved_after integer not null check (reserved_after >= 0 and reserved_after <= physical_after),
  reason text not null check (length(trim(reason)) between 3 and 500),
  actor_user_id uuid not null,
  request_id uuid not null,
  created_at timestamptz not null default now(),
  unique (company_id, request_id),
  foreign key (company_id, variant_id, stock_location_id)
    references public.stock_balances(company_id, variant_id, stock_location_id),
  foreign key (company_id, actor_user_id) references public.company_members(company_id, user_id),
  check (physical_after::bigint = physical_before::bigint + quantity_delta::bigint),
  check ((kind = 'receipt' and quantity_delta > 0) or (kind = 'issue' and quantity_delta < 0) or kind = 'adjustment')
);
create index stock_movements_balance_idx on public.stock_movements(company_id, variant_id, stock_location_id, created_at);
create index stock_movements_actor_idx on public.stock_movements(company_id, actor_user_id);

-- Evita recursão de RLS na tabela de membros. Nunca confia em company_id/role do JWT.
create function private.has_company_role(target_company uuid, allowed_roles public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.company_members m
    where m.company_id = target_company and m.user_id = (select auth.uid())
      and m.active and m.role = any(allowed_roles)
  );
$$;
revoke all on function private.has_company_role(uuid, public.member_role[]) from public, anon, authenticated;
grant execute on function private.has_company_role(uuid, public.member_role[]) to authenticated;

-- Authenticated não cria empresas, associa membros nem altera papéis nesta fase.
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.branches enable row level security;
alter table public.stock_locations enable row level security;
alter table public.cash_registers enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.stock_balances enable row level security;
alter table public.stock_movements enable row level security;

do $$
declare table_name text;
begin
  foreach table_name in array array['companies', 'company_members', 'branches', 'stock_locations', 'cash_registers', 'products', 'product_variants', 'stock_balances', 'stock_movements'] loop
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    execute format(
      'create policy member_read on public.%I for select to authenticated using (private.has_company_role(%I, array[''owner'',''manager'',''stock_operator'',''sales'',''viewer'']::public.member_role[]))',
      table_name, case when table_name = 'companies' then 'id' else 'company_id' end
    );
  end loop;
  foreach table_name in array array['branches', 'stock_locations', 'cash_registers', 'products', 'product_variants'] loop
    execute format('grant insert on public.%I to authenticated', table_name);
    execute format(
      'create policy manager_insert on public.%I for insert to authenticated with check (private.has_company_role(company_id, array[''owner'',''manager'']::public.member_role[]))', table_name
    );
    execute format(
      'create policy manager_update on public.%I for update to authenticated using (private.has_company_role(company_id, array[''owner'',''manager'']::public.member_role[])) with check (private.has_company_role(company_id, array[''owner'',''manager'']::public.member_role[]))', table_name
    );
  end loop;
end;
$$;

create policy manager_update on public.companies for update to authenticated
  using (private.has_company_role(id, array['owner','manager']::public.member_role[]))
  with check (private.has_company_role(id, array['owner','manager']::public.member_role[]));

-- Identificadores e vínculos não são editáveis pela API; inativar em vez de apagar.
grant update (name, published) on public.companies to authenticated;
grant update (name, active) on public.branches to authenticated;
grant update (name, active, online_enabled) on public.stock_locations to authenticated;
grant update (name, active) on public.cash_registers to authenticated;
grant update (name, description, category, price_cents, image_paths, published) on public.products to authenticated;
grant update (sku, color, color_hex, size, active) on public.product_variants to authenticated;

create function private.immutable_stock_movement() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Histórico imutável: registre uma movimentação compensatória.' using errcode = '55000';
end;
$$;
revoke all on function private.immutable_stock_movement() from public, anon, authenticated;
create trigger stock_movements_immutable before update or delete on public.stock_movements
  for each row execute function private.immutable_stock_movement();

commit;
