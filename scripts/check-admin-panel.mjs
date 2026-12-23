// Integração HTTP com o Next.js e Supabase locais. Sem automação de navegador.
// Cria registros descartáveis. Movimentações válidas ficam auditadas e são compensadas.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
const base=process.env.PANEL_TEST_URL ?? 'http://localhost:3000';
assert.equal(base,'http://localhost:3000','Teste restrito à aplicação local.');
const accounts=JSON.parse(readFileSync(new URL('../.local/panel-access.json',import.meta.url),'utf8'));
const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',center='a1000000-0000-4000-8000-000000000001';
const prefix=`teste-${randomUUID().slice(0,8)}`;
function sql(query){return execFileSync('docker',['exec','-i','supabase_db_moda-commerce','psql','-X','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-At'],{input:query,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();}
class Session {
  jar=new Map();company='';branch='';
  async request(path,{method='GET',form,origin=base}={}) {
    const response=await fetch(base+path,{method,redirect:'manual',headers:{Cookie:[...this.jar].map(([k,v])=>`${k}=${v}`).join('; '),...(method==='POST'?{Origin:origin}:{})},body:form});
    for(const cookie of response.headers.getSetCookie()) {
      const [pair]=cookie.split(';'),at=pair.indexOf('=');
      if(/max-age=0/i.test(cookie))this.jar.delete(pair.slice(0,at));else this.jar.set(pair.slice(0,at),pair.slice(at+1));
    }
    return response;
  }
  async login(account){const form=new FormData();form.set('email',account.email);form.set('password',account.password);const response=await this.request('/api/auth/login',{method:'POST',form});assert.equal(response.status,303);assert.ok(response.headers.get('location')?.endsWith('/painel/selecionar'));}
  async operation(values) {
    const form=new FormData();form.set('context_company',this.company);form.set('context_branch',this.branch);
    for(const [key,value] of Object.entries(values))form.set(key,value instanceof Blob?value:String(value));
    const response=await this.request('/api/painel/operacoes',{method:'POST',form});
    return {status:response.status,data:await response.json()};
  }
  async select(company,branch='') {const result=await this.operation({operation:'select-context',company_id:company,branch_id:branch});assert.equal(result.status,200,result.data.message);this.company=company;this.branch=branch;}
}
const owner=new Session(),manager=new Session(),cashier=new Session(),anonymous=new Session();
let categoryId,collectionId,productId,objectPath;
let stockChanged=false;
const identityBefore=JSON.parse(sql(`select row_to_json(s) from public.storefront_settings s where company_id='${A}';`));
const stockRequest=randomUUID(),compensateRequest=randomUUID();
const savedIds=[];
function rememberId(value){assert.match(value,/^[0-9a-f-]{36}$/);savedIds.push(value);return value;}
async function ok(session,values){const result=await session.operation(values);assert.equal(result.status,200,result.data.message);return result.data;}
try {
  assert.equal((await anonymous.request('/painel')).status,307,'Rota privada redireciona sem login');
  assert.equal((await anonymous.operation({operation:'product'})).status,401,'POST direto exige sessão');
  const bad=new FormData();bad.set('email','nao-existe@example.test');bad.set('password','senha-invalida');
  const badLogin=await anonymous.request('/api/auth/login',{method:'POST',form:bad});assert.ok(badLogin.headers.get('location')?.includes('erro=credenciais'));
  await owner.login(accounts[0]);await owner.select(A);
  for(const route of ['/painel','/painel/catalogo','/painel/categorias','/painel/variantes','/painel/estoque','/painel/identidade','/painel/identidade/preview','/painel/filiais']) {
    const response=await owner.request(route);assert.equal(response.status,200,route);assert.ok((await response.text()).includes('Moda Commerce'),route);
  }
  console.log('Login e rotas: sessão real, páginas privadas, prévia e bloqueio sem sessão aprovados.');
  await ok(owner,{operation:'category',name:'Categoria de integração',slug:prefix,active:'on'});
  categoryId=rememberId(sql(`select id from public.categories where company_id='${A}' and slug='${prefix}';`));
  await ok(owner,{operation:'collection',name:'Coleção de integração',slug:prefix,description:'Criada por teste local',published:'on'});
  collectionId=rememberId(sql(`select id from public.collections where company_id='${A}' and slug='${prefix}';`));
  const created=await ok(owner,{operation:'product',name:'Peça de integração',slug:prefix,description:'Dados de teste descartáveis',category_id:categoryId,price:'149,90'});
  productId=rememberId(created.next.split('/').at(-1));
  await ok(owner,{operation:'variant',product_id:productId,sku:prefix.toUpperCase(),color:'Areia',color_hex:'#c5a67c',size:'M',active:'on'});
  rememberId(sql(`select id from public.product_variants where company_id='${A}' and product_id='${productId}';`));
  await ok(owner,{operation:'collection-link',product_id:productId,collection_id:collectionId,active:'on'});
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ1kAAAAASUVORK5CYII=','base64');
  await ok(owner,{operation:'upload',kind:'product',product_id:productId,alt_text:'Imagem de integração',position:0,file:new Blob([png],{type:'image/png'})});
  const imagePath=sql(`select image_path from public.product_images where product_id='${productId}';`);objectPath=imagePath.replace('/storage/brand-media/','');
  const invalidUpload=await owner.operation({operation:'upload',kind:'product',product_id:productId,alt_text:'Arquivo inválido',position:1,file:new Blob(['<svg></svg>'],{type:'image/png'})});
  assert.equal(invalidUpload.status,400);
  const large=await owner.operation({operation:'upload',kind:'product',product_id:productId,alt_text:'Arquivo grande',position:1,file:new Blob([new Uint8Array(5242881)],{type:'image/png'})});assert.equal(large.status,400);
  await ok(owner,{operation:'product',id:productId,name:'Peça de integração',slug:prefix,description:'Publicada pelo painel',category_id:categoryId,price:'159,90',published:'on'});
  assert.equal(sql(`select price_cents || ':' || published::text from public.products where id='${productId}';`),'15990:true');
  const detail=await owner.request(`/painel/catalogo/${productId}`);assert.equal(detail.status,200);assert.ok((await detail.text()).includes('Peça de integração'));
  console.log('Catálogo: categoria, coleção, produto, variante, foto, publicação e preço em centavos aprovados. Upload inválido/grande rejeitado.');
  const lume='/loja/casa-lume',violeta='/loja/linha-violeta';
  const photo='/imagem/'+objectPath.split('/').at(-1);
  assert.equal((await anonymous.request(lume+photo)).status,200);
  assert.equal((await anonymous.request(violeta+photo)).status,404);
  assert.ok((await (await anonymous.request(lume+'/catalogo')).text()).includes(prefix));
  assert.ok(!(await (await anonymous.request(violeta+'/catalogo')).text()).includes(prefix));
  const newDetail=await anonymous.request(lume+'/produto/'+prefix);
  assert.equal(newDetail.status,200);
  assert.match(await newDetail.text(),/Esgotado/);
  assert.equal((await anonymous.request(violeta+'/produto/'+prefix)).status,404);
  async function review(shop,items,status=200){
    const res=await fetch(base+shop+'/sacola/revisar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(items)});
    assert.equal(res.status,status);
    if(status!==200)return;
    assert.match(res.headers.get('cache-control'),/no-store/);
    const data=await res.json();
    assert.doesNotMatch(JSON.stringify(data),/"(physical|reserved|available|sku|stock_location_id)"/);
    return data;
  }
  const aurora=JSON.parse(sql("select row_to_json(p) from public.products p where id='a4000000-0000-4000-8000-000000000001'"));
  const path=lume+'/produto/'+aurora.slug;
  assert.equal(aurora.published,true);
  const update=(publish,price)=>ok(owner,{operation:'product',id:aurora.id,name:aurora.name,description:aurora.description,
    category_id:aurora.category_id,slug:aurora.slug,price:(price/100).toFixed(2),...(publish?{published:'on'}:{})});
  const item={productId:aurora.id,variantId:'a5000000-0000-4000-8000-000000000004',quantity:1,seenPrice:aurora.price_cents};
  try {
    await update(false,aurora.price_cents);
    assert.equal((await anonymous.request(path)).status,404);
    assert.equal((await review(lume,[item])).subtotal,0);
    await update(true,aurora.price_cents);
    const published=await anonymous.request(path);
    assert.equal(published.status,200);
    assert.ok((await published.text()).includes(item.variantId));
    assert.equal((await review(lume,[item])).subtotal,aurora.price_cents);
    assert.equal((await review(violeta,[item])).subtotal,0);
    assert.equal((await review(lume,[{...item,quantity:2}])).subtotal,0);
    assert.match((await review(lume,[{...item,variantId:'a5000000-0000-4000-8000-000000000003'}])).lines[0].problem,/esgotada/);
    await review(lume,[item,item],400);
    await review(lume,[{...item,quantity:-1}],400);
    await update(true,aurora.price_cents+1000);
    const revised=await review(lume,[{...item,priceCents:1}]);
    assert.equal(revised.subtotal,aurora.price_cents+1000);
    assert.equal(revised.lines[0].changed,true);
    const top={productId:'b4000000-0000-4000-8000-000000000001',variantId:'b5000000-0000-4000-8000-000000000001',quantity:1};
    assert.equal((await review(violeta,[top])).subtotal,12990);
    assert.equal((await review(lume,[top])).subtotal,0);
  } finally { await update(true,aurora.price_cents); }
  console.log('Vitrines: publicação, foto, ocultação, mudança de preço, revisão, esgotado e isolamento aprovados.');
  const movement={operation:'stock',variant_id:'a5000000-0000-4000-8000-000000000001',stock_location_id:'a2000000-0000-4000-8000-000000000001',kind:'receipt',quantity_delta:2,reason:'Teste HTTP do painel: entrada temporária',request_id:stockRequest};
  const before=Number(sql(`select physical from public.stock_balances where variant_id='${movement.variant_id}' and stock_location_id='${movement.stock_location_id}';`));
  await ok(owner,movement);stockChanged=true;await ok(owner,movement);
  assert.equal(Number(sql(`select physical from public.stock_balances where variant_id='${movement.variant_id}' and stock_location_id='${movement.stock_location_id}';`)),before+2,'Repetir POST nao duplica entrada');
  await ok(owner,{...movement,kind:'adjustment',quantity_delta:-2,reason:'Teste HTTP do painel: compensação da entrada',request_id:compensateRequest});stockChanged=false;
  assert.equal(Number(sql(`select physical from public.stock_balances where variant_id='${movement.variant_id}' and stock_location_id='${movement.stock_location_id}';`)),before);
  const negative=await owner.operation({...movement,kind:'adjustment',quantity_delta:-2147483647,request_id:randomUUID()});assert.equal(negative.status,400);
  console.log('Estoque: entrada, ajuste compensatório, idempotência e saldo negativo rejeitado. Histórico válido preservado.');
  const identityValues={operation:'identity',display_name:'Casa Lume (teste)',theme:'lume',primary_color:'#84442f',background_color:'#f9f5ed',text_color:'#382c24',banner_title:'Prévia do painel',featured_collection_id:collectionId};
  await ok(owner,identityValues);assert.equal(sql(`select display_name from public.storefront_settings where company_id='${A}';`),'Casa Lume (teste)');
  assert.equal((await owner.operation({...identityValues,text_color:'#f9f5ed'})).status,400);
  const forged=await owner.operation({operation:'product',id:'b4000000-0000-4000-8000-000000000001',name:'Tentativa',slug:'tentativa',category_id:categoryId,price:'1,00'});assert.equal(forged.status,403);
  await owner.select(B);assert.equal((await owner.operation({operation:'category',context_company:A,name:'Contexto antigo',slug:'contexto-antigo',active:'on'})).status,409);await owner.select(A);
  await manager.login(accounts[1]);
  const needsBranch=await manager.request('/painel');
  if(needsBranch.status===200) {
    const html=await needsBranch.text();
    assert.ok(html.includes('/painel/selecionar'),'SSR com streaming deve encaminhar a selecao');
    assert.ok(!html.includes('<h1>Visão geral</h1>'),'Indicadores privados nao podem ser renderizados sem filial');
  } else assert.equal(needsBranch.status,307);
  assert.equal((await manager.operation({operation:'stock'})).status,409,'Operacao direta exige contexto de filial');
  await manager.select(A,center);
  assert.equal((await manager.operation({operation:'select-context',company_id:B,branch_id:''})).status,403);
  assert.equal((await manager.operation({...movement,request_id:randomUUID(),stock_location_id:'a2000000-0000-4000-8000-000000000002'})).status,403);
  assert.equal((await manager.operation({operation:'product',id:productId,name:'Tentativa',slug:prefix,category_id:categoryId,price:'1,00'})).status,403);
  await cashier.login(accounts[2]);await cashier.select(A,center);assert.equal((await cashier.operation({...movement,request_id:randomUUID()})).status,403);
  const csrf=new FormData();csrf.set('operation','stock');assert.equal((await owner.request('/api/painel/operacoes',{method:'POST',form:csrf,origin:'https://outro.example.test'})).status,403);
  const logout=await cashier.request('/api/auth/logout',{method:'POST',form:new FormData()});assert.equal(logout.status,303);assert.equal((await cashier.request('/painel')).status,307);
  console.log('Autorização: empresa/filial alheias, edição por gerente de filial, ajuste por caixa, contexto antigo e CSRF bloqueados. Logout aprovado.');
} finally {
  if(stockChanged) await owner.operation({operation:'stock',variant_id:'a5000000-0000-4000-8000-000000000001',stock_location_id:'a2000000-0000-4000-8000-000000000001',kind:'adjustment',quantity_delta:-2,reason:'Compensação após falha no teste local',request_id:compensateRequest});
  // Restaura somente os campos de identidade tocados pelo teste, no banco fixo local.
  const literal=(v)=>v===null?'null':`'${String(v).replaceAll("'","''")}'`;
  sql(`update public.storefront_settings set display_name=${literal(identityBefore.display_name)},theme=${literal(identityBefore.theme)},primary_color=${literal(identityBefore.primary_color)},background_color=${literal(identityBefore.background_color)},text_color=${literal(identityBefore.text_color)},banner_title=${literal(identityBefore.banner_title)},featured_collection_id=${literal(identityBefore.featured_collection_id)} where company_id='${A}';`);
  if(objectPath) {
    const {createClient}=await import('@supabase/supabase-js');
    const status=JSON.parse(execFileSync(process.execPath,['node_modules/supabase/dist/supabase.js','status','-o','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
    const client=createClient(status.API_URL,status.PUBLISHABLE_KEY??status.ANON_KEY,{auth:{persistSession:false}});
    await client.auth.signInWithPassword({email:accounts[0].email,password:accounts[0].password});
    const removal=await client.storage.from('brand-media').remove([objectPath]);assert.equal(removal.error,null);
  }
  if(productId) sql(`delete from public.product_images where company_id='${A}' and product_id='${productId}'; delete from public.product_collections where company_id='${A}' and product_id='${productId}'; delete from public.product_variants where company_id='${A}' and product_id='${productId}'; delete from public.products where company_id='${A}' and id='${productId}';`);
  if(collectionId) sql(`delete from public.collections where company_id='${A}' and id='${collectionId}';`);
  if(categoryId) sql(`delete from public.categories where company_id='${A}' and id='${categoryId}';`);
  console.log('Limpeza local concluída. Os movimentos de teste ficam auditados com saldo compensado.');
}
