-- SOMENTE PGlite descartável. Simula o contrato mínimo de Auth, não seu serviço/JWT.
-- Não aplicar este arquivo em Supabase nem como migration.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (
  id uuid primary key, aud text, role text, email text,
  email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
  created_at timestamptz, updated_at timestamptz
);
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid;
$$;
grant usage on schema public, auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
-- Simula inclusive defaults permissivos de projetos Supabase antigos:
-- as migrations precisam revogar esses grants, nao apenas habilitar RLS.
alter default privileges in schema public grant all on tables to anon, authenticated;

-- Contrato mínimo de Storage apenas para validar SQL/RLS no Postgres embutido.
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text not null,unique(bucket_id,name));
alter table storage.objects enable row level security;
grant usage on schema storage to anon,authenticated;
grant select on storage.objects to anon;
grant select,insert,update,delete on storage.objects to authenticated;
