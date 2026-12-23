begin;
-- TEST: identidade isolada por empresa e operador sem escrita
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$ begin
  if (select count(*) from public.storefront_settings) <> 1 then raise exception 'Identidade de outra empresa exposta'; end if;
  update public.storefront_settings set banner_title='Teste autorizado' where company_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if not found then raise exception 'Administrador nao editou identidade propria'; end if;
end $$;
select set_config('request.jwt.claim.sub','77777777-7777-4777-8777-777777777777',true);
do $$ begin
  update public.storefront_settings set banner_title='Nao autorizado' where company_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if found then raise exception 'Operador alterou identidade'; end if;
end $$;

-- TEST: indicadores respeitam RLS de filial e negam empresa alheia
select set_config('request.jwt.claim.sub','66666666-6666-4666-8666-666666666666',true);
do $$ declare result jsonb; begin
  result:=public.admin_overview('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a1000000-0000-4000-8000-000000000001');
  if (result->>'physical')::int <> 78 then raise exception 'Indicador de estoque da Centro incorreto'; end if;
  begin
    perform public.admin_overview('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',null);
    raise exception 'Permitiu indicadores de outra empresa';
  exception when insufficient_privilege then null; end;
end $$;

-- TEST: identidade nao aceita colecao nem caminho de arquivo de outra empresa
reset role;
do $$ begin
  begin
    update public.storefront_settings set featured_collection_id='b9000000-0000-4000-8000-000000000001' where company_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    raise exception 'Permitiu colecao alheia';
  exception when foreign_key_violation then null; end;
  begin
    update public.storefront_settings set logo_path='/storage/brand-media/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/teste.png' where company_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    raise exception 'Permitiu imagem alheia';
  exception when check_violation then null; end;
end $$;

-- TEST: rollback das verificacoes administrativas
rollback;
