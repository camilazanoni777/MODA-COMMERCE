-- Apenas local, como postgres para preparar o teste; operações verificadas usam authenticated/anon.
begin;
create schema test_helpers;
grant usage on schema test_helpers to authenticated, anon;
create function test_helpers.ok(value boolean, label text) returns void language plpgsql security invoker as $$
begin if value is distinct from true then raise exception 'FALHOU: %', label; end if; end;
$$;
create function test_helpers.throws(command text, expected_state text, label text) returns void language plpgsql security invoker as $$
begin
  begin execute command;
  exception when others then
    if sqlstate = expected_state then return; end if;
    raise exception 'FALHOU: %, esperava %, recebeu %: %', label, expected_state, sqlstate, sqlerrm;
  end;
  raise exception 'FALHOU: %, comando nao foi bloqueado', label;
end;
$$;
grant execute on function test_helpers.ok(boolean,text), test_helpers.throws(text,text,text) to authenticated, anon;

-- TEST: catalogo normalizado e filiais do seed
select test_helpers.ok((select count(*) = 15 from pg_tables where schemaname = 'public' and rowsecurity), 'RLS nas quinze tabelas internas');
select test_helpers.ok((select count(*) = 6 from public.categories), 'categorias por marca');
select test_helpers.ok((select count(*) = 2 from public.collections), 'colecoes por marca');
select test_helpers.ok((select count(*) = 12 from public.product_images), 'duas imagens por produto publicado');
select test_helpers.ok((select count(*) = 6 from public.product_collections), 'produtos ligados as colecoes');
select test_helpers.ok((select count(*) = 2 from public.branches where company_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'Casa Lume com duas filiais');
select test_helpers.ok((select sum(available) = 1 from public.stock_balances where variant_id = 'a5000000-0000-4000-8000-000000000004'), 'variante com exatamente uma unidade disponivel');

-- TEST: FKs do catalogo e permissoes nao cruzam empresas
select test_helpers.throws($q$update public.products set category_id = md5('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:tops')::uuid where id = 'a4000000-0000-4000-8000-000000000001'$q$, '23503', 'categoria da outra empresa');
select test_helpers.throws($q$insert into public.product_collections(company_id,product_id,collection_id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000001','b9000000-0000-4000-8000-000000000001')$q$, '23503', 'colecao da outra empresa');
select test_helpers.throws($q$insert into public.product_images(company_id,product_id,variant_id,image_path,alt_text,position) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000001','b5000000-0000-4000-8000-000000000001','/teste.svg','Teste',9)$q$, '23503', 'imagem de variante da outra empresa');
select test_helpers.throws($q$insert into public.member_branches(company_id,user_id,branch_id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','66666666-6666-4666-8666-666666666666','b1000000-0000-4000-8000-000000000001')$q$, '23503', 'atribuicao de filial alheia');
select test_helpers.throws($q$update public.company_members set access_scope = 'company' where user_id = '77777777-7777-4777-8777-777777777777'$q$, '23514', 'caixa exige escopo de filial');

-- TEST: gerente Centro movimenta somente Centro sem afetar Norte
set local role authenticated;
select set_config('request.jwt.claim.sub', '66666666-6666-4666-8666-666666666666', true);
select test_helpers.ok(current_user = 'authenticated', 'sessao de membro comum');
select test_helpers.ok((select count(*) = 1 from public.branches), 'gerente ve uma filial');
select test_helpers.ok((select count(*) = 2 from public.cash_registers), 'gerente ve caixas da Centro');
select test_helpers.ok((select count(*) = 0 from public.stock_balances where stock_location_id = 'a2000000-0000-4000-8000-000000000002'), 'Norte nao aparece');
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','receipt',1,'Entrada gerente Centro','a7100000-0000-4000-8000-000000000001');
select test_helpers.ok((select physical = 11 from public.stock_balances where variant_id = 'a5000000-0000-4000-8000-000000000001'), 'Centro atualizada');
select test_helpers.throws($q$select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000002','receipt',1,'Tentativa em Norte','a7100000-0000-4000-8000-000000000002')$q$, '42501', 'gerente Centro nao movimenta Norte');
with changed as (update public.products set price_cents = 1 returning id)
select test_helpers.ok((select count(*) = 0 from changed), 'gerente de filial nao muda preco global');
with changed as (update public.branches set name = 'Tentativa Norte' where code = 'NORTE' returning id)
select test_helpers.ok((select count(*) = 0 from changed), 'gerente nao edita outra filial');
select test_helpers.throws($q$update public.company_members set access_scope = 'company'$q$, '42501', 'membro nao amplia escopo');
select test_helpers.throws($q$insert into public.member_branches(company_id,user_id,branch_id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','66666666-6666-4666-8666-666666666666','a1000000-0000-4000-8000-000000000002')$q$, '42501', 'membro nao se atribui outra filial');
reset role;
select test_helpers.ok((select physical = 3 from public.stock_balances where variant_id = 'a5000000-0000-4000-8000-000000000001' and stock_location_id = 'a2000000-0000-4000-8000-000000000002'), 'Norte permaneceu com tres unidades');

-- TEST: operador de caixa le filial sem privilegio de ajuste
set local role authenticated;
select set_config('request.jwt.claim.sub', '77777777-7777-4777-8777-777777777777', true);
select test_helpers.ok((select count(*) = 2 from public.cash_registers), 'caixa ve os caixas da propria filial');
select test_helpers.ok((select count(*) = 0 from public.stock_locations where code = 'NORTE-01'), 'caixa nao ve local Norte');
select test_helpers.ok((select count(*) = 0 from public.stock_movements where stock_location_id = 'a2000000-0000-4000-8000-000000000002'), 'caixa nao ve historico Norte');
select test_helpers.throws($q$select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','adjustment',1,'Caixa nao ajusta','a7100000-0000-4000-8000-000000000003')$q$, '42501', 'operador nao faz ajuste administrativo');
with changed as (update public.products set name = 'Nao autorizado' returning id)
select test_helpers.ok((select count(*) = 0 from changed), 'caixa nao edita catalogo');
reset role;
delete from public.member_branches where user_id = '66666666-6666-4666-8666-666666666666';
set local role authenticated;
select set_config('request.jwt.claim.sub', '66666666-6666-4666-8666-666666666666', true);
select test_helpers.ok((select count(*) = 0 from public.stock_balances), 'retirada de atribuicao revoga acesso aos saldos');
reset role;

-- TEST: ultima unidade e ajuste recusado sem historico parcial
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000004','a2000000-0000-4000-8000-000000000001','issue',-1,'Consumo ultima unidade','a7100000-0000-4000-8000-000000000004');
select test_helpers.ok((select available = 0 from public.stock_balances where variant_id = 'a5000000-0000-4000-8000-000000000004'), 'ultima unidade consumida');
select test_helpers.throws($q$select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000004','a2000000-0000-4000-8000-000000000001','adjustment',-1,'Nao pode ficar negativo','a7100000-0000-4000-8000-000000000005')$q$, '23514', 'segunda baixa rejeitada');
select test_helpers.ok((select count(*) = 0 from public.stock_movements where request_id = 'a7100000-0000-4000-8000-000000000005'), 'sem registro parcial');
reset role;

-- TEST: projecoes publicas respeitam categoria colecao imagens e publicacao
update public.categories set name = 'Vestidos revisados' where company_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
update public.product_images set active = false where product_id = 'a4000000-0000-4000-8000-000000000001' and position = 1;
update public.collections set published = false where company_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
select test_helpers.ok((select category = 'Vestidos revisados' and cardinality(image_paths) = 1 from public.storefront_products where store_slug = 'casa-lume' and slug = 'vestido-aurora'), 'projecao usa categoria e imagens normalizadas');
select test_helpers.ok((select count(*) = 11 from public.storefront_images), 'imagem inativa nao e publica');
select test_helpers.ok((select count(*) = 3 from public.storefront_product_collections), 'colecao nao publicada oculta vinculos');
select test_helpers.throws('select * from public.member_branches', '42501', 'publico nao ve atribuicoes');
select test_helpers.throws('select * from public.categories', '42501', 'publico so usa projecao de categorias');
select test_helpers.throws('select * from public.product_images', '42501', 'publico so usa projecao de imagens');
reset role;
update public.categories set active = false where company_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
select test_helpers.ok((select count(*) = 0 from public.storefront_products where store_slug = 'casa-lume'), 'categoria inativa oculta produtos');
select test_helpers.ok((select count(*) = 0 from public.storefront_variants where store_slug = 'casa-lume'), 'categoria inativa oculta variantes');
reset role;

-- TEST: rollback da verificacao de catalogo e filiais
rollback;
