"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { PublicProduct as Product } from "@/lib/types";
import { money } from "@/lib/bag";

export function ProductCard({ slug, product }: { slug: string; product: Product }) {
  const colors=new Set(product.variants.map(v=>v.color)).size;
  return (
    <article className="product-card">
      <Link href={`/loja/${slug}/produto/${product.slug}`}>
        <div className="product-art"><Image src={product.images[0]} alt={product.name} unoptimized sizes="(max-width:600px) 90vw, 33vw" width={600} height={750} /></div>
        <div className="product-card-info"><h3>{product.name}</h3><span>{money(product.priceCents)}</span></div>
        <p>{product.category} <span aria-hidden="true">·</span> {colors} {colors===1 ? "cor" : "cores"}{!product.variants.some(v=>v.available) && " · Esgotado"}</p>
      </Link>
    </article>
  );
}

export function Catalog({ slug, products }: { slug: string; products: Product[] }) {
  const [category, setCategory] = useState("Todas");
  const categories = ["Todas", ...new Set(products.map((product) => product.category))];
  const visible = products.filter((product) => category === "Todas" || product.category === category);
  return (
    <section className="store-section">
      <div className="eyebrow">Encontre a sua próxima peça</div>
      <h1 className="section-title">Catálogo</h1>
      <div className="catalog-toolbar">
        <label>Categoria <select value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((name) => <option key={name}>{name}</option>)}</select></label>
        <p role="status">{visible.length} {visible.length === 1 ? "peça" : "peças"}</p>
      </div>
      {!visible.length && <p>Nenhuma peça disponível nesta seleção.</p>}<div className="product-grid">{visible.map((product) => <ProductCard key={product.id} slug={slug} product={product} />)}</div>
    </section>
  );
}
