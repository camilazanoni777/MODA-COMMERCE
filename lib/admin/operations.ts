import 'server-only';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { adminContext, adminSession, requireCatalog, requireStock, type AdminContext } from './context';
import { AdminError, checkDb } from './errors';
import { productSchema, categorySchema, collectionSchema, variantSchema, stockSchema, identitySchema, uuid, imageFormat, MAX_IMAGE_BYTES,priceInCents } from './validation';

const text = (form: FormData, key: string) => String(form.get(key) ?? '');
const checked = (form: FormData,key: string) => form.get(key) === 'on' || form.get(key) === 'true';
const idOrNull = (form: FormData) => text(form,'id') ? uuid.parse(text(form,'id')) : null;

async function ownRecord(ctx: AdminContext,table: string,id: string) {
  const result = await ctx.client.from(table).select('*').eq('company_id',ctx.company.id).eq('id',id).maybeSingle();
  checkDb(result.error);
  if (!result.data) throw new AdminError('Registro não encontrado ou não autorizado.',403);
  return result.data;
}
async function save(ctx: AdminContext,table: string,id: string|null,values: Record<string,unknown>) {
  if (id) await ownRecord(ctx,table,id);
  const query = id ? ctx.client.from(table).update(values).eq('company_id',ctx.company.id).eq('id',id)
    : ctx.client.from(table).insert({ ...values,company_id:ctx.company.id });
  const result = await query.select('id').single();
  checkDb(result.error);
  if (!result.data) throw new AdminError('A operação não alterou um registro autorizado.',403);
  return String(result.data.id);
}
async function selectContext(form: FormData) {
  const session = await adminSession();
  const company = uuid.parse(text(form,'company_id'));
  const member = session.memberships.find((m)=>m.company_id===company);
  if (!member) throw new AdminError('Empresa não autorizada.',403);
  const branch = text(form,'branch_id');
  if (branch) {
    uuid.parse(branch);
    const result = await session.client.from('branches').select('id').eq('company_id',company).eq('id',branch).eq('active',true).maybeSingle();
    checkDb(result.error);
    if (!result.data) throw new AdminError('Filial não autorizada.',403);
  } else if (member.access_scope==='branches') throw new AdminError('Selecione uma filial atribuída ao seu vínculo.');
  const jar=await cookies();
  const options={ httpOnly:true,sameSite:'lax' as const,secure:process.env.NODE_ENV==='production',path:'/',maxAge:60*60*24*7 };
  jar.set('mc-company',company,options);
  if(branch) jar.set('mc-branch',branch,options); else jar.delete('mc-branch');
  return { message:'Contexto selecionado.', next:'/painel' };
}

export async function performOperation(form: FormData) {
  const operation=text(form,'operation');
  if(operation==='select-context') return selectContext(form);
  const ctx=await adminContext();
  if(text(form,'context_company')!==ctx.company.id || text(form,'context_branch')!==(ctx.branch?.id ?? ''))
    throw new AdminError('O contexto mudou em outra aba. Recarregue a página antes de salvar.',409);
  if(operation==='stock') {
    requireStock(ctx);
    const values=stockSchema.parse(Object.fromEntries(form));
    const location=await ownRecord(ctx,'stock_locations',values.stock_location_id);
    if(!location.active || (ctx.branch && location.branch_id!==ctx.branch.id)) throw new AdminError('Local fora da filial ativa ou inativo.',403);
    await ownRecord(ctx,'product_variants',values.variant_id);
    const result=await ctx.client.rpc('record_stock_movement',{
      p_company_id:ctx.company.id,p_variant_id:values.variant_id,p_stock_location_id:values.stock_location_id,
      p_kind:values.kind,p_quantity_delta:values.quantity_delta,p_reason:values.reason,p_request_id:values.request_id,
    });
    checkDb(result.error);
    return { message:'Estoque e histórico atualizados juntos. Autoria registrada na sua sessão.' };
  }
  requireCatalog(ctx);
  if(operation==='product') {
    const id=idOrNull(form);
    const values=productSchema.parse({ name:text(form,'name'),slug:text(form,'slug'),description:text(form,'description'),
      category_id:text(form,'category_id'),price_cents:priceInCents(text(form,'price')),published:checked(form,'published') });
    const category=await ownRecord(ctx,'categories',values.category_id);
    if(values.published && !category.active) throw new AdminError('Ative a categoria antes de publicar o produto.');
    const newId=await save(ctx,'products',id, id ? values : { ...values,category:category.name });
    return { message:values.published ? 'Produto salvo e publicado no catálogo do banco.' : 'Rascunho salvo.', next:`/painel/catalogo/${newId}` };
  }
  if(operation==='category') {
    await save(ctx,'categories',idOrNull(form),categorySchema.parse({name:text(form,'name'),slug:text(form,'slug'),active:checked(form,'active')}));
    return { message:'Categoria salva.' };
  }
  if(operation==='collection') {
    await save(ctx,'collections',idOrNull(form),collectionSchema.parse({name:text(form,'name'),slug:text(form,'slug'),description:text(form,'description'),published:checked(form,'published')}));
    return { message:'Coleção salva.' };
  }
  if(operation==='collection-link') {
    const productId=uuid.parse(text(form,'product_id')), collectionId=uuid.parse(text(form,'collection_id'));
    await ownRecord(ctx,'products',productId); await ownRecord(ctx,'collections',collectionId);
    const values={ company_id:ctx.company.id,product_id:productId,collection_id:collectionId };
    const existing=await ctx.client.from('product_collections').select('active').match(values).maybeSingle();
    checkDb(existing.error);
    const query=existing.data ? ctx.client.from('product_collections').update({ active:checked(form,'active') }).match(values)
      : ctx.client.from('product_collections').insert({ ...values,active:checked(form,'active') });
    checkDb((await query).error);
    return { message:'Vínculo com a coleção atualizado.' };
  }
  if(operation==='variant') {
    const values=variantSchema.parse({ product_id:text(form,'product_id'),sku:text(form,'sku'),color:text(form,'color'),color_hex:text(form,'color_hex'),size:text(form,'size'),active:checked(form,'active') });
    await ownRecord(ctx,'products',values.product_id);
    const id=idOrNull(form);
    if(id) {
      const previous=await ownRecord(ctx,'product_variants',id);
      if(previous.product_id!==values.product_id) throw new AdminError('Não é permitido trocar o produto de uma variante.',403);
      const { product_id, ...editable }=values;
      void product_id;
      await save(ctx,'product_variants',id,editable);
    } else await save(ctx,'product_variants',null,values);
    return { message:'Variante salva.' };
  }
  if(operation==='identity') {
    const values=identitySchema.parse({display_name:text(form,'display_name'),theme:text(form,'theme'),primary_color:text(form,'primary_color'),background_color:text(form,'background_color'),text_color:text(form,'text_color'),banner_title:text(form,'banner_title'),featured_collection_id:text(form,'featured_collection_id') || null});
    if(values.featured_collection_id) {
      const collection=await ownRecord(ctx,'collections',values.featured_collection_id);
      if(!collection.published) throw new AdminError('A coleção em destaque deve estar publicada.');
    }
    const existing=await ctx.client.from('storefront_settings').select('company_id').eq('company_id',ctx.company.id).maybeSingle();
    checkDb(existing.error);
    const result=existing.data ? await ctx.client.from('storefront_settings').update(values).eq('company_id',ctx.company.id)
      : await ctx.client.from('storefront_settings').insert({ ...values,company_id:ctx.company.id });
    checkDb(result.error);
    return { message:'Identidade salva. Confira a prévia; as vitrines demonstrativas permanecem locais.' };
  }
  if(operation==='photo') {
    const values=z.object({alt_text:z.string().trim().min(1).max(250),position:z.coerce.number().int().min(0).max(10000),active:z.boolean()})
      .parse({alt_text:text(form,'alt_text'),position:text(form,'position'),active:checked(form,'active')});
    const id=uuid.parse(text(form,'id'));
    await save(ctx,'product_images',id,values);
    return { message:'Dados da foto atualizados.' };
  }
  if(operation==='upload') {
    const kind=z.enum(['product','logo','banner']).parse(text(form,'kind'));
    const file=form.get('file');
    if(!(file instanceof File) || file.size===0 || file.size>MAX_IMAGE_BYTES) throw new AdminError('Selecione uma imagem JPEG, PNG ou WebP de até 5 MB.');
    const bytes=new Uint8Array(await file.arrayBuffer());
    const format=imageFormat(bytes);
    if(!format || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.type!==format.mime) throw new AdminError('Formato de imagem inválido. SVG e arquivos disfarçados não são aceitos.');
    const productId=kind==='product' ? uuid.parse(text(form,'product_id')) : null;
    if(productId) await ownRecord(ctx,'products',productId);
    const alt=z.string().trim().min(1).max(250).parse(text(form,'alt_text'));
    const position=z.coerce.number().int().min(0).max(10000).parse(text(form,'position') || '0');
    const path=`${ctx.company.id}/${crypto.randomUUID()}.${format.ext}`;
    checkDb((await ctx.client.storage.from('brand-media').upload(path,bytes,{contentType:format.mime,upsert:false})).error);
    try {
      const dbPath=`/storage/brand-media/${path}`;
      if(productId) checkDb((await ctx.client.from('product_images').insert({company_id:ctx.company.id,product_id:productId,image_path:dbPath,alt_text:alt,position})).error);
      else {
        const previous=await ctx.client.from('storefront_settings').select('company_id').eq('company_id',ctx.company.id).maybeSingle();
        checkDb(previous.error);
        if(!previous.data) throw new AdminError('Salve primeiro o nome e a paleta da identidade.');
        checkDb((await ctx.client.from('storefront_settings').update({[kind==='logo'?'logo_path':'banner_path']:dbPath}).eq('company_id',ctx.company.id)).error);
      }
    } catch(error) { await ctx.client.storage.from('brand-media').remove([path]); throw error; }
    return { message:'Imagem enviada com sucesso ao Storage da empresa.' };
  }
  if(operation==='identity-clear-image') {
    const kind=z.enum(['logo_path','banner_path']).parse(text(form,'kind'));
    checkDb((await ctx.client.from('storefront_settings').update({[kind]:null}).eq('company_id',ctx.company.id)).error);
    return { message:'Imagem removida da identidade. O arquivo permanece no Storage para evitar excluir referências em uso.' };
  }
  throw new AdminError('Operação desconhecida.');
}
