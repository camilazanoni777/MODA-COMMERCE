import test from 'node:test';
import assert from 'node:assert/strict';
import { priceInCents,identitySchema,stockSchema,imageFormat,MAX_IMAGE_BYTES } from '../lib/admin/validation.ts';

test('preco em reais usa centavos exatos e rejeita precisao/limite invalidos',()=>{
  assert.equal(priceInCents('129,90'),12990);
  assert.equal(priceInCents('0.01'),1);
  assert.equal(priceInCents('289.9'),28990);
  for(const value of ['-1','1.999','abc','NaN','1e5','99999999.99']) assert.throws(()=>priceInCents(value));
});
test('identidade aceita paleta acessivel e rejeita CSS, referencias e contraste invalidos',()=>{
  const identity={display_name:'Casa Lume',theme:'lume',primary_color:'#84442f',background_color:'#f9f5ed',text_color:'#382c24',banner_title:'Nova coleção',featured_collection_id:null};
  assert.ok(identitySchema.safeParse(identity).success);
  assert.equal(identitySchema.safeParse({...identity,text_color:'#f9f5ed'}).success,false);
  assert.equal(identitySchema.safeParse({...identity,primary_color:'#ffffff'}).success,false);
  assert.equal(identitySchema.safeParse({...identity,primary_color:'url(https://exemplo.test)'}).success,false);
  assert.equal(identitySchema.safeParse({...identity,featured_collection_id:'alheia'}).success,false);
});
test('movimentacao exige motivo e entrada positiva e permite ajuste negativo inteiro',()=>{
  const values={variant_id:'a5000000-0000-4000-8000-000000000001',stock_location_id:'a2000000-0000-4000-8000-000000000001',kind:'receipt',quantity_delta:1,reason:'Teste local',request_id:'a6000000-0000-4000-8000-000000000099'};
  assert.ok(stockSchema.safeParse(values).success);
  assert.ok(stockSchema.safeParse({...values,kind:'adjustment',quantity_delta:-1}).success);
  for(const invalid of [{quantity_delta:0},{quantity_delta:1.5},{quantity_delta:-1},{reason:'x'}]) assert.equal(stockSchema.safeParse({...values,...invalid}).success,false);
});
test('upload identifica formatos por assinatura e nao aceita SVG',()=>{
  assert.equal(MAX_IMAGE_BYTES,5242880);
  assert.equal(imageFormat(new Uint8Array([137,80,78,71,13,10,26,10])).mime,'image/png');
  assert.equal(imageFormat(new Uint8Array([255,216,255])).ext,'jpg');
  assert.equal(imageFormat(new TextEncoder().encode('<svg></svg>')),null);
});
