import type { BagItem, Product } from "./types";

export const money = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
export const bagKey = (slug: string) => `moda-commerce:bag:v1:${slug}`;

// Não confiar em preço, identidade de produto ou quantidade vindos do navegador.
export function readBag(raw: string | null, products: Product[]): BagItem[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(parsed)) return [];
    const result: BagItem[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== "object") continue;
      const product = products.find((item) => item.id === entry.productId);
      const variant = product?.variants.find((item) => item.id === entry.variantId);
      if (!product || !variant || variant.stock === 0 || !Number.isSafeInteger(entry.quantity) || entry.quantity < 1) continue;
      const existing = result.find((item) => item.productId === product.id && item.variantId === variant.id);
      const quantity = Math.min(entry.quantity, variant.stock);
      if (existing) existing.quantity = Math.min(existing.quantity + quantity, variant.stock);
      else result.push({ productId: product.id, variantId: variant.id, quantity });
    }
    return result;
  } catch {
    return [];
  }
}

export function subtotal(items: BagItem[], products: Product[]) {
  return items.reduce((total, item) => total + (products.find((product) => product.id === item.productId)?.priceCents ?? 0) * item.quantity, 0);
}
