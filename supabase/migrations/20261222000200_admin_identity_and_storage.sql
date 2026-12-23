begin;

create table public.storefront_settings (
  company_id uuid primary key references public.companies(id),
  display_name text not null check (length(trim(display_name)) between 2 and 120),
  theme text not null default 'lume' check (theme in ('lume','violeta')),
  primary_color text not null default '#84442f' check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  background_color text not null default '#f9f5ed' check (background_color ~ '^#[0-9a-fA-F]{6}$'),
  text_color text not null default '#382c24' check (text_color ~ '^#[0-9a-fA-F]{6}$'),
  logo_path text check (logo_path is null or logo_path like '/storage/brand-media/' || company_id::text || '/%'),
  banner_path text check (banner_path is null or banner_path like '/storage/brand-media/' || company_id::text || '/%'),
  banner_title text not null default '' check (length(banner_title) <= 160),
  featured_collection_id uuid,
  foreign key (company_id, featured_collection_id) references public.collections(company_id,id)
);
insert into public.storefront_settings(company_id,display_name,theme,primary_color,background_color,text_color)
select id,name,case when slug = 'linha-violeta' then 'violeta' else 'lume' end,
  case when slug = 'linha-violeta' then '#623b83' else '#84442f' end,
  case when slug = 'linha-violeta' then '#faf7ff' else '#f9f5ed' end,
  case when slug = 'linha-violeta' then '#30203d' else '#382c24' end from public.companies;
alter table public.storefront_settings enable row level security;
revoke all on public.storefront_settings from public,anon,authenticated;
grant select,insert on public.storefront_settings to authenticated;
grant update(display_name,theme,primary_color,background_color,text_color,logo_path,banner_path,banner_title,featured_collection_id)
  on public.storefront_settings to authenticated;
create policy member_read on public.storefront_settings for select to authenticated using(private.is_company_member(company_id));
create policy manager_insert on public.storefront_settings for insert to authenticated
  with check(private.has_company_role(company_id,array['owner','manager']::public.member_role[]));
create policy manager_update on public.storefront_settings for update to authenticated
  using(private.has_company_role(company_id,array['owner','manager']::public.member_role[]))
  with check(private.has_company_role(company_id,array['owner','manager']::public.member_role[]));
alter table public.product_images add constraint storage_image_company check (
  image_path not like '/storage/brand-media/%' or image_path like '/storage/brand-media/' || company_id::text || '/%');

create view public.storefront_identity with (security_barrier=true) as
select s.company_id,s.display_name,s.theme,s.primary_color,s.background_color,s.text_color,s.logo_path,s.banner_path,s.banner_title,
  case when exists(select 1 from public.storefront_collections c where c.id=s.featured_collection_id and c.company_id=s.company_id)
    then s.featured_collection_id else null end as featured_collection_id
from public.storefront_settings s join public.companies c on c.id=s.company_id where c.published;
revoke all on public.storefront_identity from public,anon,authenticated;
grant select on public.storefront_identity to anon,authenticated;

-- Bucket privado: rascunhos são visíveis somente à equipe autorizada.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('brand-media','brand-media',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;

create function private.media_company(path text) returns uuid language sql immutable set search_path='' as $$
  select case when split_part(path,'/',1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(path,'/',1)::uuid else null end;
$$;
revoke all on function private.media_company(text) from public,anon,authenticated;
grant execute on function private.media_company(text) to authenticated;
create policy brand_media_read_team on storage.objects for select to authenticated using(
  bucket_id='brand-media' and private.is_company_member(private.media_company(name)));
-- Somente imagens de produtos publicados/identidade pública podem ser assinadas por visitantes.
create policy brand_media_read_published on storage.objects for select to anon,authenticated using(
  bucket_id='brand-media' and (
    exists(select 1 from public.storefront_images i where i.image_path='/storage/brand-media/' || name)
    or exists(select 1 from public.storefront_identity s where s.logo_path='/storage/brand-media/' || name or s.banner_path='/storage/brand-media/' || name)));
create policy brand_media_insert on storage.objects for insert to authenticated with check(
  bucket_id='brand-media' and private.has_company_role(private.media_company(name),array['owner','manager']::public.member_role[])
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$');
create policy brand_media_update on storage.objects for update to authenticated
  using(bucket_id='brand-media' and private.has_company_role(private.media_company(name),array['owner','manager']::public.member_role[]))
  with check(bucket_id='brand-media' and private.has_company_role(private.media_company(name),array['owner','manager']::public.member_role[])
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$');
create policy brand_media_delete on storage.objects for delete to authenticated using(
  bucket_id='brand-media' and private.has_company_role(private.media_company(name),array['owner','manager']::public.member_role[]));

create function public.admin_overview(p_company_id uuid,p_branch_id uuid default null) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
begin
  if not private.is_company_member(p_company_id) or
    (p_branch_id is not null and not private.has_branch_role(p_company_id,p_branch_id,array['owner','manager','stock_operator','sales','viewer']::public.member_role[])) then
    raise exception 'Contexto não autorizado.' using errcode='42501';
  end if;
  return jsonb_build_object(
    'products',(select count(*) from public.products where company_id=p_company_id),
    'published',(select count(*) from public.products where company_id=p_company_id and published),
    'variants',(select count(*) from public.product_variants where company_id=p_company_id and active),
    'physical',(select coalesce(sum(s.physical),0) from public.stock_balances s join public.stock_locations l on l.company_id=s.company_id and l.id=s.stock_location_id where s.company_id=p_company_id and (p_branch_id is null or l.branch_id=p_branch_id)),
    'reserved',(select coalesce(sum(s.reserved),0) from public.stock_balances s join public.stock_locations l on l.company_id=s.company_id and l.id=s.stock_location_id where s.company_id=p_company_id and (p_branch_id is null or l.branch_id=p_branch_id)),
    'available',(select coalesce(sum(s.available),0) from public.stock_balances s join public.stock_locations l on l.company_id=s.company_id and l.id=s.stock_location_id where s.company_id=p_company_id and (p_branch_id is null or l.branch_id=p_branch_id)));
end;
$$;
revoke all on function public.admin_overview(uuid,uuid) from public,anon,authenticated;
grant execute on function public.admin_overview(uuid,uuid) to authenticated;

notify pgrst,'reload schema';
commit;
