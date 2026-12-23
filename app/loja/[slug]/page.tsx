import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { store, catalog } from "@/lib/storefront";
import { ProductCard } from "@/components/store/catalog";

export default async function StoreHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await store(slug);
  if (!shop) notFound();
  const {brand,banner,featured}=shop;
  const products=(await catalog(slug)).filter(p=>!featured || p.collections.includes(featured)).slice(0,6);
  const [first,second,third]=products;
  const last=third || second;
  const base = `/loja/${slug}`;
  return <>
    {brand.theme === "lume" ? <section className="lume-hero">
      <div className="hero-copy"><p className="eyebrow">{brand.collection} / 01</p><h1>{brand.headline}</h1><p>{brand.introduction}</p><Link className="store-button" href={`${base}/catalogo`}>Descobrir a coleção ↗</Link><span className="hero-footnote">Essenciais para dias inteiros.</span></div>
      <div className="lume-hero-art"><Image src={banner || first?.images[0] || '/illustrations/placeholder.svg'} alt={banner ? brand.name : first?.name || ''} width={600} height={750} sizes="(max-width:900px) 100vw, 50vw" unoptimized priority />{first && !banner && <span>01 — {first.name} / movimento natural</span>}</div>
    </section> : <section className="violeta-hero">
      <div className="violeta-heading"><p className="eyebrow">{brand.collection} / Edição 01</p><h1>{brand.headline}</h1><p>{brand.introduction}</p><Link className="store-button" href={`${base}/catalogo`}>Encontre sua próxima versão ↗</Link></div>
      <div className="violeta-mosaic">
        <Link href={first && !banner ? base+'/produto/'+first.slug : base+'/catalogo'} className="mosaic-first"><Image src={banner || first?.images[0] || '/illustrations/placeholder.svg'} alt={brand.name} width={600} height={750} priority unoptimized /><span>{banner ? 'Catálogo' : first?.name || 'Catálogo'} →</span></Link>
        <div className="mosaic-message">Crie.<br />Combine.<br /><em>Repita.</em></div>
        {last && <Link href={base+'/produto/'+last.slug} className="mosaic-last"><Image src={last.images[0]} alt={last.name} width={600} height={750} unoptimized /><span>{last.name} →</span></Link>}
      </div>
    </section>}
    <section className="store-section featured"><div className="section-heading"><div><p className="eyebrow">{brand.theme === "lume" ? "Escolhas que ficam" : "Entre no seu próximo mood"}</p><h2 className="section-title">{brand.theme === "lume" ? "O essencial, com alma." : "Peças com presença."}</h2></div><Link className="text-link" href={`${base}/catalogo`}>Ver todo o catálogo →</Link></div>{!products.length && <p>Nenhuma peça em destaque no momento.</p>}<div className="product-grid">{products.map((product) => <ProductCard key={product.id} slug={slug} product={product} />)}</div></section>
    <section className="brand-manifesto"><p className="eyebrow">{brand.name}</p><h2>{brand.caption}</h2><p>Uma coleção fictícia para experimentar a sua próxima loja online.</p></section>
  </>;
}
