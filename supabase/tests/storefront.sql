begin;
set local role anon;
-- TEST: revisão anônima por loja sem quantidades internas
do $$
declare
  items jsonb := jsonb_build_object('a5000000-0000-4000-8000-000000000004',2);
  result jsonb := public.storefront_catalog('casa-lume',null,items);
begin
  if result #>> '{0,variants,0,sufficient}' is distinct from 'false'
    or result #>> '{0,variants,0,available}' is distinct from 'true'
    or result::text ~ '"(sku|physical|reserved|stock_location_id|company_id)"'
    then raise exception 'Revisão pública incorreta'; end if;
  if public.storefront_catalog('linha-violeta',null,items) <> '[]'::jsonb
    or public.storefront_catalog('casa-lume','top-orbita') <> '[]'::jsonb
    or public.storefront_catalog('casa-lume','rascunho-lume') <> '[]'::jsonb
    then raise exception 'Produto fora da vitrine'; end if;
end $$;
reset role;
-- TEST: retirada de variante invalida a seleção salva
update public.product_variants set active=false where id='a5000000-0000-4000-8000-000000000004';
set local role anon;
do $$ begin
  if public.storefront_catalog('casa-lume',null,jsonb_build_object('a5000000-0000-4000-8000-000000000004',1)) <> '[]'::jsonb
    then raise exception 'Variante retirada ainda disponível'; end if;
end $$;
rollback;
