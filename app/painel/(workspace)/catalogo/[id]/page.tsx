import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { panelContext } from '@/lib/admin/context';
import { checkDb } from '@/lib/admin/errors';
import { uuid } from '@/lib/admin/validation';
import { mediaUrl } from '@/lib/admin/media';
import type { ProductRow,Category,Collection,Photo } from '@/lib/admin/types';
import { ProductForm } from '@/components/admin/product-form';
import { ActionForm } from '@/components/admin/action-form';
import { Field,Check,Save,Empty } from '@/components/admin/fields';
import { UploadForm } from '@/components/admin/upload-form';
export default async function EditProduct({params}:{params:Promise<{id:string}>}) {
  const ctx=await panelContext(),{id}=await params,isNew=id==='novo';
  if(!isNew && !uuid.safeParse(id).success) notFound();
  const categoriesResult=await ctx.client.from('categories').select('*').eq('company_id',ctx.company.id).order('name');checkDb(categoriesResult.error);
  const productResult=isNew?{data:null,error:null}:await ctx.client.from('products').select('*').eq('company_id',ctx.company.id).eq('id',id).maybeSingle();checkDb(productResult.error);
  if(!isNew && !productResult.data) notFound();
  const product=productResult.data as ProductRow|undefined;
  const branch=ctx.branch?.id ?? '';
  const photosResult=isNew?{data:[],error:null}:await ctx.client.from('product_images').select('*').eq('company_id',ctx.company.id).eq('product_id',id).order('position');checkDb(photosResult.error);
  const photos=(photosResult.data ?? []) as Photo[];
  const collectionsResult=await ctx.client.from('collections').select('*').eq('company_id',ctx.company.id).order('name');checkDb(collectionsResult.error);
  const linkResult=isNew?{data:[],error:null}:await ctx.client.from('product_collections').select('collection_id,active').eq('company_id',ctx.company.id).eq('product_id',id);checkDb(linkResult.error);
  const links=(linkResult.data ?? []) as {collection_id:string;active:boolean}[];
  return <><Link href="/painel/catalogo" className="admin-back">← Voltar ao catálogo</Link><div className="admin-heading"><h1>{product?.name ?? 'Nova peça'}</h1><p>Dados reais de {ctx.company.name}. Preços são armazenados em centavos.</p></div><section className="admin-card"><ProductForm company={ctx.company.id} branch={branch} product={product} categories={(categoriesResult.data ?? []) as Category[]} editable={ctx.canCatalog}/></section>
    {isNew?<Empty>Salve a peça para adicionar variantes, fotos e coleções.</Empty>:<>
      <section className="admin-card"><div className="admin-heading-row"><h2>Variantes</h2><Link href={`/painel/variantes?produto=${id}`}>Gerenciar tamanho, cor e SKU →</Link></div><p>O estoque é controlado por variante e local; criar a variante não cria unidades.</p></section>
      <section className="admin-card"><h2>Coleções</h2>{!collectionsResult.data?.length?<Empty>Nenhuma coleção cadastrada. Crie uma em Categorias e coleções.</Empty>:<div className="admin-collection-links">{(collectionsResult.data as Collection[]).map(c=><ActionForm key={c.id} operation="collection-link" company={ctx.company.id} branch={branch}><input type="hidden" name="product_id" value={id}/><input type="hidden" name="collection_id" value={c.id}/><fieldset disabled={!ctx.canCatalog}><Check name="active" label={`${c.name}${c.published?'':' (rascunho)'}`} checked={links.some(l=>l.collection_id===c.id && l.active)}/>{ctx.canCatalog && <Save>Atualizar vínculo</Save>}</fieldset></ActionForm>)}</div>}</section>
      <section className="admin-card"><h2>Fotos da peça</h2><p className="form-note">As imagens novas ficam privadas no Storage até serem referenciadas por produto publicado. Ao inativar uma foto, ela deixa de aparecer na projeção pública.</p>
        {!photos.length && <Empty>Nenhuma foto cadastrada.</Empty>}<div className="admin-photo-grid">{await Promise.all(photos.map(async photo=>{const url=await mediaUrl(ctx.client,photo.image_path,ctx.company.id);return <article key={photo.id} className="admin-photo">{url && <Image src={url} alt={photo.alt_text} width={280} height={300} unoptimized/>}<ActionForm operation="photo" id={photo.id} company={ctx.company.id} branch={branch}><fieldset disabled={!ctx.canCatalog}><Field name="alt_text" label="Texto alternativo" defaultValue={photo.alt_text}/><Field name="position" label="Ordem" type="number" min={0} max={10000} defaultValue={photo.position}/><Check name="active" label="Foto ativa" checked={photo.active}/>{ctx.canCatalog && <Save>Salvar foto</Save>}</fieldset></ActionForm></article>;}))}</div>
        {ctx.canCatalog && <details className="admin-details" open={!photos.length}><summary>Enviar nova foto</summary><UploadForm company={ctx.company.id} branch={branch} kind="product" productId={id} position={photos.length?Math.max(...photos.map(p=>p.position))+1:0}/></details>}
      </section>
    </>}
  </>;
}
