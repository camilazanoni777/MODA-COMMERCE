"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Review, Selection } from "@/lib/types";
import { money } from "@/lib/bag";
import { useBag } from "./bag-provider";

export function Bag({slug}:{slug:string}) {
  const {items,ready}=useBag();
  const [revision,refresh]=useState(0);
  useEffect(()=>{
    const revisit=()=>refresh(n=>n+1);
    window.addEventListener('focus',revisit);
    window.addEventListener('pageshow',revisit);
    return ()=>{window.removeEventListener('focus',revisit);window.removeEventListener('pageshow',revisit);};
  },[]);
  return <section className="store-section bag-page">
    <p className="eyebrow">Suas escolhas, no seu tempo</p><h1 className="section-title">Minha sacola</h1>
    <p className="demo-notice">Modo demonstração. A sacola não reserva estoque e nenhuma cobrança será realizada.</p>
    {!ready ? <p role="status">Carregando sacola…</p> : !items.length ?
      <div className="empty-bag"><h2>Sua sacola está esperando uma nova história.</h2><p>Explore a coleção e encontre suas peças favoritas.</p><Link className="store-button" href={`/loja/${slug}/catalogo`}>Explorar catálogo</Link></div> :
      <Reviewed key={slug+revision+JSON.stringify(items)} slug={slug} items={items} retry={()=>refresh(n=>n+1)}/>}
  </section>;
}

function Reviewed({slug,items,retry}:{slug:string;items:Selection[];retry:()=>void}) {
  const {quantity,remove,accept}=useBag();
  const [result,setResult]=useState<Review|null>();
  const base='/loja/'+slug;
  useEffect(()=>{
    const controller=new AbortController();
    fetch(base+'/sacola/revisar',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(items),signal:controller.signal})
      .then(r=>{if(!r.ok) throw Error();return r.json();})
      .then(setResult).catch(()=>{if(!controller.signal.aborted)setResult(null);});
    return ()=>controller.abort();
  },[base,items]);
  if (result===undefined) return <p role="status">Conferindo preços e disponibilidade…</p>;
  if (!result) return <p role="alert">Não foi possível revisar a sacola. <button className="text-link" onClick={retry}>Tentar novamente</button></p>;
  return <div className="bag-layout">
    <ul className="bag-items">{items.map((item,index)=>{
      const line=result.lines[index];
      const href=line.slug ? base+'/produto/'+line.slug : base+'/catalogo';
      return <li key={item.variantId} className="bag-item">
        <Image src={line.image || '/illustrations/placeholder.svg'} alt="" width={120} height={150} unoptimized/>
        <div className="bag-item-content">
          <h2><Link href={href}>{line.name || 'Item indisponível'}</Link></h2>
          {line.price!==undefined && <>
            <p>{line.color} / {line.size}</p><p>{money(line.price)} por unidade</p>
            {line.changed && <p role="status">Preço alterado de {money(item.seenPrice!)} para {money(line.price)}. <button className="text-link" onClick={()=>accept(item.variantId,line.price!)}>Aceitar novo preço</button></p>}
            <label>Quantidade <select aria-label={'Quantidade de '+line.name+', '+line.color+', '+line.size} value={item.quantity} onChange={event=>quantity(item.productId,item.variantId,Number(event.target.value))}>
              {Array.from({length:10},(_,i)=><option key={i}>{i+1}</option>)}
            </select></label>
          </>}
          {line.problem && <p role="status">{line.problem} <Link className="text-link" href={href}>Escolher outra opção</Link></p>}
          <button className="remove-button" aria-label={'Remover '+(line.name || 'item')+' '+(line.size || '')} onClick={()=>remove(item.productId,item.variantId)}>Remover</button>
        </div>
        <strong>{line.problem ? 'Fora do subtotal' : money(line.total)}</strong>
      </li>;
    })}</ul>
    <aside className="bag-summary" aria-label="Resumo da sacola">
      <h2>Suas escolhas</h2><div className="subtotal" role="status"><span>Subtotal</span><strong>{money(result.subtotal)}</strong></div>
      <p>Preços atuais das opções disponíveis. Até 10 unidades por opção nesta demonstração.</p>
      <button className="store-button full-width" onClick={retry}>Revisar sacola</button>
      <p className="checkout-note">Checkout em preparação</p>
      <Link className="text-link" href={base+'/catalogo'}>Continuar explorando →</Link>
    </aside>
  </div>;
}
