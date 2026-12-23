"use client";

import { createContext, useContext, useMemo, useState, useSyncExternalStore } from "react";
import type { Selection } from "@/lib/types";
import { bagKey } from "@/lib/bag";

import { legacyIds } from "@/lib/legacy-bag";
import { selection } from "@/lib/selection";

function read(raw:string|null,slug:string):Selection[] {
  try {
    const entries=JSON.parse(raw ?? '[]');
    if (!Array.isArray(entries)) return [];
    const result=new Map<string,Selection>();
    for (const entry of entries.slice(0,100)) {
      if (!entry || typeof entry.productId!=='string' || typeof entry.variantId!=='string') continue;
      const legacy=legacyIds[[slug,entry.productId,entry.variantId].join('/')];
      const item=selection.safeParse(legacy ? {productId:legacy[0],variantId:legacy[1],quantity:entry.quantity} : entry);
      if (item.success) result.set(item.data.variantId,item.data);
    }
    return [...result.values()];
  } catch {return [];}
}

const memory = new Map<string, string>();
const unavailableStorage = new Set<string>();
const eventName = "moda-bag-change";
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(eventName, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(eventName, callback);
  };
}
function snapshot(key: string) {
  if (unavailableStorage.has(key)) return memory.get(key) ?? "[]";
  try { return window.localStorage.getItem(key) ?? "[]"; }
  catch { return memory.get(key) ?? "[]"; }
}
type BagContextValue = {
  items: Selection[]; ready: boolean; storageWarning: string;
  add: (productId: string, variantId: string, price:number) => string;
  accept:(id:string, price:number)=>void;
  quantity: (productId: string, variantId: string, value: number) => void;
  remove: (productId: string, variantId: string) => void;
};
const BagContext = createContext<BagContextValue | null>(null);

export function BagProvider({ slug, children }: { slug: string; children: React.ReactNode }) {
  const key = bagKey(slug);
  const raw = useSyncExternalStore(subscribe, () => snapshot(key), () => null);
  const items = useMemo(() => read(raw, slug), [raw, slug]);
  const [storageWarning, setStorageWarning] = useState("");

  function write(next: Selection[]) {
    const value = JSON.stringify(next);
    memory.set(key, value);
    try { window.localStorage.setItem(key, value); }
    catch {
      unavailableStorage.add(key);
      setStorageWarning("O navegador bloqueou o armazenamento. A sacola pode não ser mantida após recarregar.");
    }
    window.dispatchEvent(new Event(eventName));
  }
  function current() { return read(snapshot(key), slug); }
  function accept(id:string,price:number) {
    write(current().map(item=>item.variantId===id ? {...item,seenPrice:price} : item));
  }
  function add(productId: string, variantId: string,price:number) {
    const next = current();
    const existing = next.find((item) => item.productId === productId && item.variantId === variantId);
    if (existing && existing.quantity >= 10) return "Limite de 10 por opção na demonstração.";
    if (!existing && next.length>=100) return "Limite de 100 opções na sacola.";
    if (existing) existing.quantity += 1;
    else next.push({ productId, variantId, quantity: 1, seenPrice:price });
    write(next);
    return "Peça adicionada à sacola.";
  }
  function quantity(productId: string, variantId: string, value: number) {
    if (!Number.isSafeInteger(value) || value < 1 || value > 10) return;
    write(current().map((item) => item.productId === productId && item.variantId === variantId ? { ...item, quantity: value } : item));
  }
  function remove(productId: string, variantId: string) {
    write(current().filter((item) => !(item.productId === productId && item.variantId === variantId)));
  }
  return <BagContext.Provider value={{ items, ready: raw !== null, storageWarning, add, accept, quantity, remove }}>{children}</BagContext.Provider>;
}

export function useBag() {
  const value = useContext(BagContext);
  if (!value) throw new Error("Sacola fora da loja.");
  return value;
}
