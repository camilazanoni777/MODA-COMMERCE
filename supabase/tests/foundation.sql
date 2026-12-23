-- Executar como postgres APENAS no banco local com migrations + seed aplicados.
-- Cada caso usa ROLE authenticated/anon e claims de identidades distintas.
-- Nenhuma alteração persiste: tudo termina em ROLLBACK.
begin;
create schema test_helpers;
grant usage on schema test_helpers to authenticated, anon;
create function test_helpers.ok(value boolean, label text) returns void
language plpgsql security invoker as $$
begin
  if value is distinct from true then raise exception 'FALHOU: %', label; end if;
end;
$$;
create function test_helpers.throws(command text, expected_state text, label text) returns void
language plpgsql security invoker as $$
begin
  begin
    execute command;
  exception when others then
    if sqlstate = expected_state then return; end if;
    raise exception 'FALHOU: %, esperava %, recebeu %: %', label, expected_state, sqlstate, sqlerrm;
  end;
  raise exception 'FALHOU: %, comando nao foi bloqueado', label;
end;
$$;

grant execute on function test_helpers.ok(boolean, text), test_helpers.throws(text, text, text) to authenticated, anon;

-- TEST: estrutura e fixtures
select test_helpers.ok((select count(*) = 9 from pg_tables where schemaname = 'public' and tablename in
  ('companies','company_members','branches','stock_locations','cash_registers','products','product_variants','stock_balances','stock_movements') and rowsecurity), 'RLS habilitada nas nove tabelas');
select test_helpers.ok((select count(*) = 2 from public.companies), 'duas empresas');
select test_helpers.ok((select count(*) = 2 from public.cash_registers where company_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'dois caixas da empresa A');
select test_helpers.ok((select count(*) = 5 from public.stock_movements where request_id in (
 'a6000000-0000-4000-8000-000000000001','a6000000-0000-4000-8000-000000000002','a6000000-0000-4000-8000-000000000003','a6000000-0000-4000-8000-000000000004','b6000000-0000-4000-8000-000000000001')), 'seed idempotente com cinco entradas');

-- TEST: variantes com saldo e esgotadas em cada empresa
select test_helpers.ok((select count(*) = 36 from public.product_variants), '36 variantes com identificadores estaveis');
select test_helpers.ok((select count(distinct company_id) = 2 from public.stock_balances where physical = 0 and reserved = 0 and available = 0), 'cada empresa tem uma variante zerada');
select test_helpers.ok((select count(distinct company_id) = 2 from public.stock_balances where available > 0), 'cada empresa tem variante disponivel');

-- TEST: membro A consulta e altera somente A
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select test_helpers.ok(current_user = 'authenticated', 'operacao usa papel de membro comum');
select test_helpers.ok((select not rolsuper and not rolbypassrls from pg_roles where rolname = current_user), 'papel de teste nao ignora RLS');
select test_helpers.ok((select count(*) = 1 from public.companies), 'A ve apenas A');
select test_helpers.ok((select count(*) = 0 from public.stock_balances where company_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 'A nao le saldo B');
with changed as (update public.products set name = 'Aurora editado' where id = 'a4000000-0000-4000-8000-000000000001' returning id)
select test_helpers.ok((select count(*) = 1 from changed), 'A edita produto proprio');
with changed as (update public.products set name = 'Invasao' where company_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning id)
select test_helpers.ok((select count(*) = 0 from changed), 'UPDATE B nao afeta linhas');
select test_helpers.throws($q$insert into public.products(company_id,slug,name,category,price_cents) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','intruso','Intruso','Tops',100)$q$, '42501', 'A nao insere em B');
select test_helpers.throws($q$select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b5000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','receipt',1,'Tentativa alheia','a7000000-0000-4000-8000-000000000001')$q$, '42501', 'RPC bloqueia empresa B');
select test_helpers.throws($q$update public.products set company_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' where id = 'a4000000-0000-4000-8000-000000000001'$q$, '42501', 'tenant imutavel pela API');
select test_helpers.throws($q$update public.company_members set role = 'owner' where user_id = '33333333-3333-4333-8333-333333333333'$q$, '42501', 'sem promocao de papeis pela API');

-- TEST: FKs compostas e SKU por empresa
select test_helpers.throws($q$insert into public.product_variants(company_id,product_id,sku,color,color_hex,size) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','b4000000-0000-4000-8000-000000000001','CROSS-SKU','Azul','#0000ff','P')$q$, '23503', 'variante nao cruza produto');
select test_helpers.throws($q$insert into public.stock_locations(company_id,branch_id,name,code) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','b1000000-0000-4000-8000-000000000001','Invalido','CROSS')$q$, '23503', 'local nao cruza filial');
select test_helpers.throws($q$insert into public.cash_registers(company_id,branch_id,name,code) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','b1000000-0000-4000-8000-000000000001','Invalido','CROSS')$q$, '23503', 'caixa nao cruza filial');
select test_helpers.throws($q$insert into public.product_variants(company_id,product_id,sku,color,color_hex,size) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000001','DEMO-001-P','Azul','#0000ff','G')$q$, '23505', 'SKU repetido na mesma empresa');
reset role;
select test_helpers.throws($q$insert into public.stock_balances(company_id,variant_id,stock_location_id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001')$q$, '23503', 'FK bloqueia variante A com local B mesmo como postgres');
select test_helpers.ok((select count(*) = 2 from public.product_variants where sku = 'DEMO-001-P'), 'SKU pode repetir entre empresas');

-- TEST: entrada atomica, ajuste, autoria e idempotencia
set local role authenticated;
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','receipt',2,'Recebimento teste','a7000000-0000-4000-8000-000000000002');
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','receipt',2,'Recebimento teste','a7000000-0000-4000-8000-000000000002');
select test_helpers.ok((select physical = 12 and reserved = 0 and available = 12 from public.stock_balances where variant_id = 'a5000000-0000-4000-8000-000000000001' and stock_location_id = 'a2000000-0000-4000-8000-000000000001'), 'repeticao nao duplica entrada');
select test_helpers.ok((select count(*) = 1 from public.stock_movements where request_id = 'a7000000-0000-4000-8000-000000000002' and actor_user_id = auth.uid() and physical_before = 10 and physical_after = 12), 'historico com autoria e antes/depois');
select test_helpers.throws($q$select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','receipt',3,'Recebimento teste','a7000000-0000-4000-8000-000000000002')$q$, '22023', 'idempotencia exige mesmo conteudo');
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','adjustment',-2,'Ajuste contagem','a7000000-0000-4000-8000-000000000003');
select test_helpers.ok((select physical = 10 from public.stock_balances where variant_id = 'a5000000-0000-4000-8000-000000000001' and stock_location_id = 'a2000000-0000-4000-8000-000000000001'), 'ajuste subtrai estoque');

-- TEST: saldo negativo, reserva e rollback
select test_helpers.throws($q$select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','adjustment',-11,'Ajuste impossivel','a7000000-0000-4000-8000-000000000004')$q$, '23514', 'ajuste nao permite negativo');
select test_helpers.ok((select physical = 10 from public.stock_balances where variant_id = 'a5000000-0000-4000-8000-000000000001' and stock_location_id = 'a2000000-0000-4000-8000-000000000001'), 'falha preserva saldo');
select test_helpers.ok((select count(*) = 0 from public.stock_movements where request_id = 'a7000000-0000-4000-8000-000000000004'), 'falha nao deixa historico parcial');
select test_helpers.throws($q$update public.stock_balances set physical = 999$q$, '42501', 'saldo nao editavel diretamente');
select test_helpers.throws($q$delete from public.stock_movements$q$, '42501', 'historico nao apagavel pela API');
reset role;
update public.stock_balances set reserved = 9 where variant_id = 'a5000000-0000-4000-8000-000000000001' and stock_location_id = 'a2000000-0000-4000-8000-000000000001';
select test_helpers.ok((select available = 1 from public.stock_balances where variant_id = 'a5000000-0000-4000-8000-000000000001' and stock_location_id = 'a2000000-0000-4000-8000-000000000001'), 'disponivel gerado pelo banco');
select test_helpers.throws($q$update public.stock_balances set reserved = 11 where variant_id = 'a5000000-0000-4000-8000-000000000001' and stock_location_id = 'a2000000-0000-4000-8000-000000000001'$q$, '23514', 'reserva nao excede fisico');
select test_helpers.throws($q$update public.stock_movements set reason = 'Adulterado'$q$, '55000', 'trigger protege historico mesmo como postgres');
set local role authenticated;
select test_helpers.throws($q$select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','issue',-2,'Baixa impossivel','a7000000-0000-4000-8000-000000000005')$q$, '23514', 'baixa nao consome reservado');
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','issue',-1,'Baixa disponivel','a7000000-0000-4000-8000-000000000006');
select test_helpers.ok((select physical = 9 and reserved = 9 and available = 0 from public.stock_balances where variant_id = 'a5000000-0000-4000-8000-000000000001' and stock_location_id = 'a2000000-0000-4000-8000-000000000001'), 'baixa consome apenas disponivel');

-- TEST: falha no historico reverte tambem o saldo
reset role;
create function test_helpers.fail_ledger() returns trigger language plpgsql as $$
begin
  raise exception 'Falha simulada ao gravar historico' using errcode = '23514';
end;
$$;
create trigger test_fail_ledger before insert on public.stock_movements for each row execute function test_helpers.fail_ledger();
set local role authenticated;
select test_helpers.throws($q$select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','receipt',5,'Falha no historico','a7000000-0000-4000-8000-000000000011')$q$, '23514', 'falha posterior ao UPDATE reverte transacao');
select test_helpers.ok((select physical = 9 from public.stock_balances where variant_id = 'a5000000-0000-4000-8000-000000000001' and stock_location_id = 'a2000000-0000-4000-8000-000000000001'), 'saldo nao fica parcial apos erro no historico');
reset role;
drop trigger test_fail_ledger on public.stock_movements;
set local role authenticated;

-- TEST: membro B e leitura sem privilegios
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select test_helpers.ok((select count(*) = 1 from public.companies where slug = 'linha-violeta'), 'B ve empresa propria');
select test_helpers.ok((select count(*) = 0 from public.stock_movements where company_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'B nao le historico A');
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b5000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','receipt',1,'Entrada empresa B','b7000000-0000-4000-8000-000000000001');
select test_helpers.ok((select physical = 7 from public.stock_balances where variant_id = 'b5000000-0000-4000-8000-000000000001'), 'B altera estoque proprio');
select test_helpers.throws($q$select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','receipt',1,'Tentativa B em A','b7000000-0000-4000-8000-000000000002')$q$, '42501', 'B nao altera estoque A');
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
select test_helpers.ok((select count(*) > 0 from public.products), 'viewer le a propria empresa');
with changed as (update public.products set name = 'Nao permitido' returning id)
select test_helpers.ok((select count(*) = 0 from changed), 'viewer nao altera catalogo');
select test_helpers.throws($q$select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','receipt',1,'Viewer nao pode','a7000000-0000-4000-8000-000000000007')$q$, '42501', 'viewer nao movimenta');

-- TEST: operador e membro inativo
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','receipt',1,'Entrada operador','a7000000-0000-4000-8000-000000000008');
with changed as (update public.products set price_cents = 1 returning id)
select test_helpers.ok((select count(*) = 0 from changed), 'operador nao edita preco');
select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', true);
select test_helpers.ok((select count(*) = 0 from public.companies), 'membro inativo nao le operacao');
select test_helpers.throws($q$select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','receipt',1,'Inativo nao pode','a7000000-0000-4000-8000-000000000009')$q$, '42501', 'membro inativo nao movimenta');
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{}', true);
select test_helpers.ok((select count(*) = 0 from public.companies), 'sem identidade nao le operacao');

-- TEST: publico ve somente catalogo publicado sem saldos exatos
reset role;
set local role anon;
select test_helpers.ok((select count(*) = 6 from public.storefront_products), 'anon ve publicados e nao rascunho');
select test_helpers.ok((select count(*) = 36 from public.storefront_variants), 'anon ve variantes publicadas');
select test_helpers.ok((select count(distinct company_id) = 2 from public.storefront_variants where not in_stock and id in ('a5000000-0000-4000-8000-000000000003','b5000000-0000-4000-8000-000000000002')), 'publico ve esgotado nas duas marcas sem saldo exato');
select test_helpers.ok(not exists(select 1 from information_schema.columns where table_schema = 'public' and table_name = 'storefront_variants' and column_name in ('physical','reserved','available','stock_location_id')), 'projecao nao contem saldos ou local');
select test_helpers.throws('select * from public.stock_balances', '42501', 'anon nao le saldos');
select test_helpers.throws('select * from public.stock_movements', '42501', 'anon nao le historico');
select test_helpers.throws('select * from public.company_members', '42501', 'anon nao le membros');
select test_helpers.throws('select * from public.cash_registers', '42501', 'anon nao le caixas');
select test_helpers.throws($q$select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a5000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','receipt',1,'Anon nao pode','a7000000-0000-4000-8000-000000000010')$q$, '42501', 'anon nao executa RPC');
reset role;
update public.companies set published = false where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
update public.stock_locations set online_enabled = false where company_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
select test_helpers.ok((select count(*) = 1 from public.storefront_companies), 'empresa nao publicada desaparece');
select test_helpers.ok((select count(*) = 3 from public.storefront_products), 'produtos de empresa oculta desaparecem');
select test_helpers.ok((select count(*) = 0 from public.storefront_variants where in_stock), 'local fora do online nao fornece disponibilidade');
reset role;

-- TEST: encerramento sem persistir alteracoes
rollback;
