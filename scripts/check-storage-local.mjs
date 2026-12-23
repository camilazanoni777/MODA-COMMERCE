import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const status=JSON.parse(execFileSync(process.execPath,['node_modules/supabase/dist/supabase.js','status','-o','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
assert.equal(status.API_URL,'http://127.0.0.1:55321');
const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const options={auth:{persistSession:false,autoRefreshToken:false}};
const admin=createClient(status.API_URL,status.SECRET_KEY??status.SERVICE_ROLE_KEY,options);
const publicKey=status.PUBLISHABLE_KEY??status.ANON_KEY;
const own=createClient(status.API_URL,publicKey,options),other=createClient(status.API_URL,publicKey,options),anon=createClient(status.API_URL,publicKey,options);
const password=`${randomUUID()}Aa1!`,email=`storage-${randomUUID()}@example.test`;
const created=await admin.auth.admin.createUser({email,password,email_confirm:true});assert.equal(created.error,null);
const id=created.data.user.id;assert.match(id,/^[0-9a-f-]{36}$/);
function sql(command){return execFileSync('docker',['exec','-i','supabase_db_moda-commerce','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-At'],{input:command,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();}
const pathA=`${A}/${randomUUID()}.png`,pathB=`${B}/${randomUUID()}.png`;
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ1kAAAAASUVORK5CYII=','base64');
let imageId;
try {
  sql(`insert into public.company_members(company_id,user_id,role) values('${A}','${id}','manager');`);
  assert.equal((await own.auth.signInWithPassword({email,password})).error,null);
  const account=JSON.parse(readFileSync(new URL('../.local/panel-access.json',import.meta.url),'utf8'))[0];
  assert.equal((await other.auth.signInWithPassword({email:account.email,password:account.password})).error,null);
  assert.equal((await own.storage.from('brand-media').upload(pathA,png,{contentType:'image/png'})).error,null);
  assert.equal((await other.storage.from('brand-media').upload(pathB,png,{contentType:'image/png'})).error,null);
  assert.ok((await own.storage.from('brand-media').upload(`${B}/${randomUUID()}.png`,png,{contentType:'image/png'})).error,'Nao pode gravar na outra empresa');
  assert.ok((await own.storage.from('brand-media').createSignedUrl(pathB,60)).error,'Nao pode assinar imagem privada de B');
  assert.equal((await own.storage.from('brand-media').createSignedUrl(pathA,60)).error,null);
  assert.ok((await anon.storage.from('brand-media').createSignedUrl(pathA,60)).error,'Visitante nao acessa foto sem publicacao');
  assert.ok((await own.storage.from('brand-media').upload(`${A}/${randomUUID()}.png`,new Uint8Array(5242881),{contentType:'image/png'})).error,'Storage aplica limite real de 5MB');
  assert.ok((await own.storage.from('brand-media').upload(`${A}/${randomUUID()}.svg`,'<svg/>',{contentType:'image/svg+xml'})).error,'Storage rejeita SVG');
  const image=await own.from('product_images').insert({company_id:A,product_id:'a4000000-0000-4000-8000-000000000001',image_path:`/storage/brand-media/${pathA}`,alt_text:'Foto temporaria do teste de publicacao',position:9999,active:true}).select('id').single();
  assert.equal(image.error,null);imageId=image.data.id;
  assert.equal((await anon.storage.from('brand-media').createSignedUrl(pathA,60)).error,null,'Visitante acessa imagem de produto publicado');
  assert.equal((await own.from('product_images').update({active:false}).eq('id',imageId)).error,null);
  assert.ok((await anon.storage.from('brand-media').createSignedUrl(pathA,60)).error,'Inativar foto impede novas assinaturas publicas');
  console.log('Storage real aprovado: upload proprio, isolamento entre empresas, bucket privado, publicacao/inativacao, limite 5 MB e formatos.');
} finally {
  if(imageId){assert.match(imageId,/^[0-9a-f-]{36}$/);sql(`delete from public.product_images where id='${imageId}' and company_id='${A}';`);}
  await own.storage.from('brand-media').remove([pathA]);
  await other.storage.from('brand-media').remove([pathB]);
  sql(`delete from public.company_members where user_id='${id}';`);
  assert.equal((await admin.auth.admin.deleteUser(id)).error,null);
  console.log('Arquivos e identidade temporarios do teste de Storage removidos.');
}
