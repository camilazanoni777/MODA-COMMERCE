-- APENAS desenvolvimento local. Identidades sem senha/login: testes usam claims SQL.
-- Nunca aplicar seed em produção. Repetir o seed não duplica as entradas de estoque.
begin;

insert into auth.users(id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
 ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'gestora.lume@example.test', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
 ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'gestora.violeta@example.test', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
 ('33333333-3333-4333-8333-333333333333', 'authenticated', 'authenticated', 'leitura.lume@example.test', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
 ('44444444-4444-4444-8444-444444444444', 'authenticated', 'authenticated', 'estoque.lume@example.test', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
 ('55555555-5555-4555-8555-555555555555', 'authenticated', 'authenticated', 'inativa.lume@example.test', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
 ('66666666-6666-4666-8666-666666666666', 'authenticated', 'authenticated', 'gerente.centro@example.test', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
 ('77777777-7777-4777-8777-777777777777', 'authenticated', 'authenticated', 'caixa.centro@example.test', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now())
on conflict (id) do nothing;

insert into public.companies(id, slug, name, published) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'casa-lume', 'Casa Lume', true),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'linha-violeta', 'Linha Violeta', true)
on conflict (id) do nothing;

insert into public.storefront_settings(company_id,display_name,theme,primary_color,background_color,text_color)
 select id,name,case when slug='linha-violeta' then 'violeta' else 'lume' end,
 case when slug='linha-violeta' then '#623b83' else '#84442f' end,
 case when slug='linha-violeta' then '#faf7ff' else '#f9f5ed' end,
 case when slug='linha-violeta' then '#30203d' else '#382c24' end from public.companies
 on conflict(company_id) do nothing;

insert into public.company_members(company_id, user_id, role, active) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'owner', true),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'owner', true),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '33333333-3333-4333-8333-333333333333', 'viewer', true),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '44444444-4444-4444-8444-444444444444', 'stock_operator', true),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '55555555-5555-4555-8555-555555555555', 'manager', false)
on conflict (company_id, user_id) do nothing;

insert into public.company_members(company_id, user_id, role, access_scope) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '66666666-6666-4666-8666-666666666666', 'manager', 'branches'),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '77777777-7777-4777-8777-777777777777', 'sales', 'branches')
on conflict (company_id, user_id) do nothing;

insert into public.branches(id, company_id, name, code) values
 ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Casa Lume — Centro', 'CENTRO'),
 ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Linha Violeta — Jardins', 'JARDINS'),
 ('a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Casa Lume — Norte', 'NORTE')
on conflict (id) do nothing;

insert into public.stock_locations(id, company_id, branch_id, name, code, online_enabled) values
 ('a2000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a1000000-0000-4000-8000-000000000001', 'Estoque Centro', 'CENTRO-01', true),
 ('b2000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b1000000-0000-4000-8000-000000000001', 'Estoque Jardins', 'JARDINS-01', true),
 ('a2000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a1000000-0000-4000-8000-000000000002', 'Estoque Norte', 'NORTE-01', false)
on conflict (id) do nothing;

insert into public.member_branches(company_id, user_id, branch_id) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '66666666-6666-4666-8666-666666666666', 'a1000000-0000-4000-8000-000000000001'),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '77777777-7777-4777-8777-777777777777', 'a1000000-0000-4000-8000-000000000001')
on conflict do nothing;

insert into public.cash_registers(id, company_id, branch_id, name, code) values
 ('a3000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a1000000-0000-4000-8000-000000000001', 'Caixa 1', 'CAIXA-01'),
 ('a3000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a1000000-0000-4000-8000-000000000001', 'Caixa 2', 'CAIXA-02')
on conflict (id) do nothing;

insert into public.categories(id, company_id, slug, name) values
 (md5('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:vestidos')::uuid, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'vestidos', 'Vestidos'),
 (md5('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:tops')::uuid, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'tops', 'Tops')
on conflict (company_id, slug) do nothing;

insert into public.collections(id, company_id, slug, name, published) values
 ('a9000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'dias-de-sol', 'Dias de Sol', true),
 ('b9000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'fora-da-linha', 'Fora da Linha', true)
on conflict (id) do nothing;

insert into public.products(id, company_id, slug, name, description, category, price_cents, image_paths, published, category_id) values
 ('a4000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'vestido-aurora', 'Vestido Aurora', 'Vestido midi fictício para testes de estoque.', 'Vestidos', 28990, array['/illustrations/aurora.svg','/illustrations/aurora-detail.svg'], true, md5('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:vestidos')::uuid),
 ('a4000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'rascunho-lume', 'Peça em rascunho', 'Não deve aparecer publicamente.', 'Vestidos', 9990, '{}', false, md5('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:vestidos')::uuid),
 ('b4000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'top-orbita', 'Top Órbita', 'Top fictício para testes de estoque.', 'Tops', 12990, array['/illustrations/orbita.svg','/illustrations/orbita-detail.svg'], true, md5('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:tops')::uuid)
on conflict (id) do nothing;

insert into public.product_variants(id, company_id, product_id, sku, color, color_hex, size) values
 ('a5000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a4000000-0000-4000-8000-000000000001', 'DEMO-001-P', 'Areia', '#c5a67c', 'P'),
 ('a5000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a4000000-0000-4000-8000-000000000001', 'AURORA-TERRA-M', 'Terracota', '#ad5e44', 'M'),
 ('b5000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b4000000-0000-4000-8000-000000000001', 'DEMO-001-P', 'Lilás', '#a68acb', 'P'),
 ('a5000000-0000-4000-8000-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a4000000-0000-4000-8000-000000000001', 'AURORA-AREIA-G', 'Areia', '#c5a67c', 'G'),
 ('b5000000-0000-4000-8000-000000000002', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b4000000-0000-4000-8000-000000000001', 'ORBITA-LILAS-G', 'Lilás', '#a68acb', 'G'),
 ('a5000000-0000-4000-8000-000000000004', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a4000000-0000-4000-8000-000000000001', 'AURORA-AREIA-M', 'Areia', '#c5a67c', 'M')
on conflict (id) do nothing;

insert into public.product_collections(company_id, product_id, collection_id) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a4000000-0000-4000-8000-000000000001', 'a9000000-0000-4000-8000-000000000001'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b4000000-0000-4000-8000-000000000001', 'b9000000-0000-4000-8000-000000000001')
on conflict do nothing;
-- Peças das duas vitrines originais. IDs estáveis e entradas idempotentes.
insert into public.product_variants(id,company_id,product_id,sku,color,color_hex,size) values
(md5('aurora-1-P')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000001','AURORA-1-P','Terracota','#ad5e44','P'),
(md5('aurora-1-G')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000001','AURORA-1-G','Terracota','#ad5e44','G')
on conflict(id) do nothing;

insert into public.categories(id,company_id,slug,name) values
(md5('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:camisas')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','camisas','Camisas') on conflict do nothing;
insert into public.products(id,company_id,slug,name,description,category,price_cents,image_paths,published,category_id) values
('a4000000-0000-4000-8000-000000000003','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','camisa-brisa','Camisa Brisa','Camisa de mangas curtas com gola aberta e botões frontais. Uma peça versátil para usar solta ou com um nó na cintura.','Camisas',18990,array['/illustrations/brisa.svg','/illustrations/brisa-detail.svg'],true,md5('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:camisas')::uuid) on conflict(id) do nothing;
insert into public.product_collections(company_id,product_id,collection_id) values
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000003','a9000000-0000-4000-8000-000000000001') on conflict do nothing;
insert into public.product_variants(id,company_id,product_id,sku,color,color_hex,size) values
(md5('brisa-0-P')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000003','BRISA-0-P','Oliva','#69754e','P'),
(md5('brisa-0-M')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000003','BRISA-0-M','Oliva','#69754e','M'),
(md5('brisa-0-G')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000003','BRISA-0-G','Oliva','#69754e','G'),
(md5('brisa-1-P')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000003','BRISA-1-P','Cru','#d8ccb6','P'),
(md5('brisa-1-M')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000003','BRISA-1-M','Cru','#d8ccb6','M'),
(md5('brisa-1-G')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000003','BRISA-1-G','Cru','#d8ccb6','G')
on conflict(id) do nothing;

insert into public.categories(id,company_id,slug,name) values
(md5('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:calcas')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','calcas','Calças') on conflict do nothing;
insert into public.products(id,company_id,slug,name,description,category,price_cents,image_paths,published,category_id) values
('a4000000-0000-4000-8000-000000000004','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','calca-horizonte','Calça Horizonte','Cintura alta e pernas amplas para deixar o movimento acontecer. Bolsos laterais e cós confortável para o dia inteiro.','Calças',24990,array['/illustrations/horizonte.svg','/illustrations/horizonte-detail.svg'],true,md5('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:calcas')::uuid) on conflict(id) do nothing;
insert into public.product_collections(company_id,product_id,collection_id) values
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000004','a9000000-0000-4000-8000-000000000001') on conflict do nothing;
insert into public.product_variants(id,company_id,product_id,sku,color,color_hex,size) values
(md5('horizonte-0-P')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000004','HORIZONTE-0-P','Caramelo','#a77c51','P'),
(md5('horizonte-0-M')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000004','HORIZONTE-0-M','Caramelo','#a77c51','M'),
(md5('horizonte-0-G')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000004','HORIZONTE-0-G','Caramelo','#a77c51','G'),
(md5('horizonte-1-P')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000004','HORIZONTE-1-P','Preto','#34322f','P'),
(md5('horizonte-1-M')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000004','HORIZONTE-1-M','Preto','#34322f','M'),
(md5('horizonte-1-G')::uuid,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','a4000000-0000-4000-8000-000000000004','HORIZONTE-1-G','Preto','#34322f','G')
on conflict(id) do nothing;
insert into public.product_variants(id,company_id,product_id,sku,color,color_hex,size) values
(md5('orbita-0-M')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000001','ORBITA-0-M','Lilás','#a68acb','M'),
(md5('orbita-1-P')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000001','ORBITA-1-P','Lima','#b9c65c','P'),
(md5('orbita-1-M')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000001','ORBITA-1-M','Lima','#b9c65c','M'),
(md5('orbita-1-G')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000001','ORBITA-1-G','Lima','#b9c65c','G')
on conflict(id) do nothing;

insert into public.categories(id,company_id,slug,name) values
(md5('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:saias')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','saias','Saias') on conflict do nothing;
insert into public.products(id,company_id,slug,name,description,category,price_cents,image_paths,published,category_id) values
('b4000000-0000-4000-8000-000000000003','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','saia-pulso','Saia Pulso','Saia midi com recortes gráficos e cintura marcada. Uma silhueta que encontra equilíbrio entre atitude e conforto.','Saias',21990,array['/illustrations/pulso.svg','/illustrations/pulso-detail.svg'],true,md5('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:saias')::uuid) on conflict(id) do nothing;
insert into public.product_collections(company_id,product_id,collection_id) values
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000003','b9000000-0000-4000-8000-000000000001') on conflict do nothing;
insert into public.product_variants(id,company_id,product_id,sku,color,color_hex,size) values
(md5('pulso-0-P')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000003','PULSO-0-P','Ameixa','#66416e','P'),
(md5('pulso-0-M')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000003','PULSO-0-M','Ameixa','#66416e','M'),
(md5('pulso-0-G')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000003','PULSO-0-G','Ameixa','#66416e','G'),
(md5('pulso-1-P')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000003','PULSO-1-P','Rosa','#d58d9c','P'),
(md5('pulso-1-M')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000003','PULSO-1-M','Rosa','#d58d9c','M'),
(md5('pulso-1-G')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000003','PULSO-1-G','Rosa','#d58d9c','G')
on conflict(id) do nothing;

insert into public.categories(id,company_id,slug,name) values
(md5('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:jaquetas')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','jaquetas','Jaquetas') on conflict do nothing;
insert into public.products(id,company_id,slug,name,description,category,price_cents,image_paths,published,category_id) values
('b4000000-0000-4000-8000-000000000004','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','jaqueta-vertice','Jaqueta Vértice','Jaqueta curta com ombros levemente amplos e bolsos frontais. A terceira peça para transformar uma combinação básica.','Jaquetas',35990,array['/illustrations/vertice.svg','/illustrations/vertice-detail.svg'],true,md5('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:jaquetas')::uuid) on conflict(id) do nothing;
insert into public.product_collections(company_id,product_id,collection_id) values
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000004','b9000000-0000-4000-8000-000000000001') on conflict do nothing;
insert into public.product_variants(id,company_id,product_id,sku,color,color_hex,size) values
(md5('vertice-0-P')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000004','VERTICE-0-P','Verde ácido','#b3bd64','P'),
(md5('vertice-0-M')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000004','VERTICE-0-M','Verde ácido','#b3bd64','M'),
(md5('vertice-0-G')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000004','VERTICE-0-G','Verde ácido','#b3bd64','G'),
(md5('vertice-1-P')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000004','VERTICE-1-P','Violeta','#7661a6','P'),
(md5('vertice-1-M')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000004','VERTICE-1-M','Violeta','#7661a6','M'),
(md5('vertice-1-G')::uuid,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','b4000000-0000-4000-8000-000000000004','VERTICE-1-G','Violeta','#7661a6','G')
on conflict(id) do nothing;

insert into public.product_images(id, company_id, product_id, image_path, alt_text, position)
 select md5(p.id::text || ':image:' || i.ordinality::text)::uuid, p.company_id, p.id, i.path, p.name, i.ordinality::integer - 1
 from public.products p cross join lateral unnest(p.image_paths) with ordinality as i(path, ordinality)
 on conflict (company_id, product_id, position) do nothing;

-- Estado inicial sem unidades recebidas: não representa movimentação física.
-- Apenas cria a linha zerada se ainda não existir; não zera estoque já movimentado.
insert into public.stock_balances(company_id, variant_id, stock_location_id) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a5000000-0000-4000-8000-000000000003', 'a2000000-0000-4000-8000-000000000001'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b5000000-0000-4000-8000-000000000002', 'b2000000-0000-4000-8000-000000000001')
on conflict (company_id, variant_id, stock_location_id) do nothing;

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a5000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'receipt', 10, 'Carga inicial fictícia', 'a6000000-0000-4000-8000-000000000001');
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a5000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000001', 'receipt', 7, 'Carga inicial fictícia', 'a6000000-0000-4000-8000-000000000002');
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a5000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000002', 'receipt', 3, 'Carga filial Norte', 'a6000000-0000-4000-8000-000000000003');
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a5000000-0000-4000-8000-000000000004', 'a2000000-0000-4000-8000-000000000001', 'receipt', 1, 'Ultima unidade ficticia', 'a6000000-0000-4000-8000-000000000004');
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b5000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001', 'receipt', 6, 'Carga inicial fictícia', 'b6000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',md5('aurora-1-P')::uuid,'a2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:aurora-1-P')::uuid);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',md5('aurora-1-G')::uuid,'a2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:aurora-1-G')::uuid);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',md5('brisa-0-P')::uuid,'a2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:brisa-0-P')::uuid);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',md5('brisa-0-M')::uuid,'a2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:brisa-0-M')::uuid);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',md5('brisa-1-P')::uuid,'a2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:brisa-1-P')::uuid);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',md5('brisa-1-M')::uuid,'a2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:brisa-1-M')::uuid);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',md5('brisa-1-G')::uuid,'a2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:brisa-1-G')::uuid);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',md5('horizonte-0-P')::uuid,'a2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:horizonte-0-P')::uuid);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',md5('horizonte-0-M')::uuid,'a2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:horizonte-0-M')::uuid);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',md5('horizonte-1-P')::uuid,'a2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:horizonte-1-P')::uuid);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',md5('horizonte-1-M')::uuid,'a2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:horizonte-1-M')::uuid);
select public.record_stock_movement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',md5('horizonte-1-G')::uuid,'a2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:horizonte-1-G')::uuid);
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('orbita-0-M')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:orbita-0-M')::uuid);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('orbita-1-P')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:orbita-1-P')::uuid);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('orbita-1-M')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:orbita-1-M')::uuid);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('orbita-1-G')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:orbita-1-G')::uuid);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('pulso-0-P')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:pulso-0-P')::uuid);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('pulso-0-M')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:pulso-0-M')::uuid);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('pulso-1-P')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:pulso-1-P')::uuid);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('pulso-1-M')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:pulso-1-M')::uuid);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('pulso-1-G')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:pulso-1-G')::uuid);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('vertice-0-P')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:vertice-0-P')::uuid);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('vertice-0-M')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:vertice-0-M')::uuid);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('vertice-1-P')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:vertice-1-P')::uuid);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('vertice-1-M')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:vertice-1-M')::uuid);
select public.record_stock_movement('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',md5('vertice-1-G')::uuid,'b2000000-0000-4000-8000-000000000001','receipt',5,'Carga da vitrine',md5('entrada:vertice-1-G')::uuid);
reset role;
commit;
