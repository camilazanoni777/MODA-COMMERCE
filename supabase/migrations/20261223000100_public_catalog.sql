begin;
-- Uma linha só pode ser atendida por um único local online. Não reserva unidades.
create function private.can_supply(p_store text, p_variant uuid, p_quantity integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_quantity between 1 and 10 and exists (
    select 1 from public.storefront_variants v
    join public.stock_balances s on s.company_id=v.company_id and s.variant_id=v.id
    join public.stock_locations l on l.company_id=s.company_id and l.id=s.stock_location_id
    where v.store_slug=p_store and v.id=p_variant and l.active and l.online_enabled
      and s.available >= p_quantity
      and (l.branch_id is null or exists(select 1 from public.branches b
        where b.company_id=l.company_id and b.id=l.branch_id and b.active))
  )
$$;
revoke all on function private.can_supply(text,uuid,integer) from public,anon,authenticated;
grant execute on function private.can_supply(text,uuid,integer) to anon,authenticated;

-- RETURN resolve a função privada na criação, sem dar USAGE do schema privado a anon.
create function public.storefront_catalog(p_store text, p_product text default null, p_quantities jsonb default null)
returns jsonb language sql stable security invoker set search_path = ''
return (
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,'slug',p.slug,'name',p.name,'category',p.category,'description',p.description,
    'priceCents',p.price_cents,'images',p.image_paths,
    'collections',array(select pc.collection_id from public.storefront_product_collections pc
      where pc.company_id=p.company_id and pc.store_slug=p_store and pc.product_id=p.id),
    'variants',(select coalesce(jsonb_agg(jsonb_build_object(
      'id',v.id,'color',v.color,'hex',v.color_hex,'size',v.size,'available',v.in_stock,
      'sufficient',case when p_quantities is not null then
        private.can_supply(p_store,v.id,(p_quantities->>v.id::text)::integer) end
    ) order by v.color, array_position(array['P','M','G'],v.size),v.size),'[]'::jsonb)
    from public.storefront_variants v where v.company_id=p.company_id and v.store_slug=p_store
      and v.product_id=p.id and (p_quantities is null or p_quantities ? v.id::text))
  ) order by p.id),'[]'::jsonb)
  from public.storefront_products p
  where p.store_slug=p_store and (p_product is null or p.slug=p_product)
    and (p_quantities is null or exists(select 1 from public.storefront_variants v
      where v.company_id=p.company_id and v.store_slug=p_store and v.product_id=p.id and p_quantities ? v.id::text))
);
revoke all on function public.storefront_catalog(text,text,jsonb) from public;
grant execute on function public.storefront_catalog(text,text,jsonb) to anon, authenticated;
commit;
