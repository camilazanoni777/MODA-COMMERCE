"use client";

import Link from "next/link";
import Image from "next/image";
import type { CSSProperties } from "react";
import type { Brand } from "@/lib/types";
import { useBag } from "./bag-provider";

export function StoreShell({ brand, children, identity }: { brand: Brand; children: React.ReactNode; identity?: {primary:string;background:string;text:string;logo?:string} }) {
  const { items, ready, storageWarning } = useBag();
  const base = `/loja/${brand.slug}`;
  return (
    <div className={`store theme-${brand.theme}`} style={identity ? {'--accent':identity.primary,'--paper':identity.background,'--ink':identity.text} as CSSProperties : undefined}>
      <a className="skip-link" href="#store-content">Pular para o conteúdo</a>
      <div className="store-announcement">Uma marca fictícia. Um novo jeito de experimentar. <span>Modo demonstração</span></div>
      <header className="store-header">
        <Link href={base} className="brand-wordmark" aria-label={`${brand.name} — início`}>{identity?.logo ? <Image src={identity.logo} alt={brand.name} width={180} height={60} style={{objectFit:'contain'}} unoptimized/> : brand.name}</Link>
        <nav aria-label="Navegação da loja">
          <Link href={base}>Início</Link>
          <Link href={`${base}/catalogo`}>Catálogo</Link>
          <Link href={`${base}/sacola`}>Sacola{ready ? ` (${items.reduce((total, item) => total + item.quantity, 0)})` : ""}</Link>
        </nav>
      </header>
      {storageWarning && <p className="storage-warning" role="status">{storageWarning}</p>}
      <main id="store-content" tabIndex={-1}>{children}</main>
      <footer className="store-footer">
        <div><span className="brand-wordmark">{brand.name}</span><p>{brand.caption}</p></div>
        <p>Produtos e estoque fictícios.<br />As imagens são ilustrações de demonstração.</p>
        <Link href="/">Conheça o Moda Commerce ↗</Link>
      </footer>
    </div>
  );
}
