import Image from 'next/image';
import Link from 'next/link';
import { panelContext } from '@/lib/admin/context';
import { checkDb } from '@/lib/admin/errors';
import { mediaUrl } from '@/lib/admin/media';
import type { Settings,ProductRow,Collection,Photo } from '@/lib/admin/types';
import { BagProvider } from '@/components/store/bag-provider';
import { StoreShell } from '@/components/store/store-shell';
import { money } from '@/lib/bag';
import '@/app/loja/[slug]/store.css';
export default async function Preview() {
  const ctx=await panelContext();
  const result=await ctx.client.from('storefront_settings').select('*').eq('company_id',ctx.company.id).maybeSingle();checkDb(result.error);
  const s=result.data as Settings|null;
  if(!s) return <section className="admin-card"><h1>Prévia da identidade</h1><p>Salve primeiro a identidade da vitrine.</p><Link href="/painel/identidade">Configurar identidade →</Link></section>;
  const collectionResult=s.featured_collection_id?await ctx.client.from('collections').select('*').eq('company_id',ctx.company.id).eq('id',s.featured_collection_id).eq('published',true).maybeSingle():{data:null,error:null};checkDb(collectionResult.error);
  const collection=collectionResult.data as Collection|null;
  const linksResult=collection?await ctx.client.from('product_collections').select('product_id').eq('company_id',ctx.company.id).eq('collection_id',collection.id).eq('active',true):{data:[],error:null};checkDb(linksResult.error);
  const ids=(linksResult.data ?? []).map((l:{product_id:string})=>l.product_id);
  const productsResult=ids.length?await ctx.client.from('products').select('*').eq('company_id',ctx.company.id).eq('published',true).in('id',ids).limit(6):{data:[],error:null};checkDb(productsResult.error);
  const logo=await mediaUrl(ctx.client,s.logo_path,ctx.company.id),banner=await mediaUrl(ctx.client,s.banner_path,ctx.company.id);
  const products=(productsResult.data ?? []) as ProductRow[];
  const photosResult=products.length?await ctx.client.from('product_images').select('*').eq('company_id',ctx.company.id).in('product_id',products.map(p=>p.id)).eq('active',true).order('position'):{data:[],error:null};checkDb(photosResult.error);
  const photos=(photosResult.data ?? []) as Photo[];
  return <><div className="admin-heading"><h1>Prévia da identidade</h1><p>Prévia privada. Nome, paleta, logo, banner e coleção vêm do banco; links de navegação do cabeçalho apontam para a demonstração pública.</p><Link href="/painel/identidade">← Voltar às configurações</Link></div><div className="admin-store-preview"><BagProvider slug={ctx.company.slug}><StoreShell brand={{slug:ctx.company.slug,name:s.display_name,theme:s.theme,collection:collection?.name ?? '',headline:s.banner_title,introduction:'',caption:'Prévia da identidade cadastrada'}} identity={{primary:s.primary_color,background:s.background_color,text:s.text_color,logo:logo ?? undefined}}>
    <section className={s.theme==='lume'?'lume-hero':'violeta-hero'}><div className="hero-copy"><p className="eyebrow">{collection?.name ?? 'Coleção não selecionada'}</p><h1>{s.banner_title || s.display_name}</h1><p>Uma composição com a identidade e as peças cadastradas da sua empresa.</p></div>{banner && <Image className="admin-preview-banner" src={banner} alt={`Banner de ${s.display_name}`} width={800} height={750} unoptimized/>}</section>
    <section className="store-section"><h2 className="section-title">{collection?.name ?? 'Coleção em destaque'}</h2>{!products.length?<div className="admin-empty">Nenhuma peça publicada vinculada à coleção em destaque.</div>:<div className="product-grid">{await Promise.all(products.map(async p=>{const photo=photos.find(i=>i.product_id===p.id),url=await mediaUrl(ctx.client,photo?.image_path ?? null,ctx.company.id);return <article className="product-card" key={p.id}>{url?<Image src={url} alt={photo?.alt_text ?? p.name} width={600} height={750} unoptimized/>:<div className="admin-empty">Sem foto</div>}<div className="product-card-info"><h3>{p.name}</h3><span>{money(p.price_cents)}</span></div></article>;}))}</div>}</section>
    </StoreShell></BagProvider></div></>;
}
