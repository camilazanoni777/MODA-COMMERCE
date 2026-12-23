"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { PublicProduct as Product } from "@/lib/types";
import { money } from "@/lib/bag";
import { useBag } from "./bag-provider";

export function ProductDetail({ slug, product }: { slug: string; product: Product }) {
  const [color, setColor] = useState(product.variants[0]?.color ?? "");
  const [size, setSize] = useState("");
  const [message, setMessage] = useState("");
  const { add, ready } = useBag();
  const colors = product.variants.filter((variant, index, all) => all.findIndex((item) => item.color === variant.color) === index);
  const sizes = product.variants.filter((variant) => variant.color === color);
  const selected = product.variants.find((variant) => variant.color === color && variant.size === size);
  return (
    <section className="store-section">
      <Link className="back-link" href={`/loja/${slug}/catalogo`}>← Voltar ao catálogo</Link>
      <div className="product-detail">
        <div className="product-gallery">{product.images.map((src, index) => <Image key={src} src={src} alt={product.name} unoptimized sizes="(max-width:600px) 90vw, 33vw" width={600} height={750} priority={index === 0} />)}</div>
        <div className="product-description">
          <p className="eyebrow">{product.category}</p>
          <h1 className="section-title">{product.name}</h1>
          <p className="product-price">{money(product.priceCents)}</p>
          <p>{product.description}</p>
          <p className="image-note">Escolha uma cor e um tamanho. As imagens não mudam com a seleção.</p>
          {!colors.length ? <p role="status">Nenhuma opção disponível no momento.</p> : <form onSubmit={(event) => { event.preventDefault(); if (selected?.available) setMessage(add(product.id, selected.id, product.priceCents)); }}>
            <fieldset><legend>Cor: {color}</legend><div className="variant-options">{colors.map((variant) => <label className="variant-label" key={variant.color}>
              <input type="radio" name="color" value={variant.color} checked={color === variant.color} onChange={() => { setColor(variant.color); setSize(""); setMessage(""); }} />
              <span><i aria-hidden="true" style={{ background: variant.hex }} />{variant.color}</span>
            </label>)}</div></fieldset>
            <fieldset><legend>Tamanho <span className="muted">— selecione uma opção</span></legend><div className="variant-options">{sizes.map((variant) => <label className={`variant-label ${!variant.available ? "sold-out" : ""}`} key={variant.id}>
              <input type="radio" name="size" value={variant.size} checked={size === variant.size} disabled={!variant.available} onChange={() => { setSize(variant.size); setMessage(""); }} />
              <span>{variant.size}{!variant.available && " · Esgotado"}</span>
            </label>)}</div></fieldset>
            <button className="store-button full-width" disabled={!ready || !selected || !selected.available} type="submit">Adicionar à sacola</button>
            <p className="form-status" role="status">{message || (!size ? "Selecione cor e tamanho para adicionar." : "Variante disponível.")}</p>
          </form>}
          <Link className="text-link" href={`/loja/${slug}/sacola`}>Ver minha sacola →</Link>
        </div>
      </div>
    </section>
  );
}
