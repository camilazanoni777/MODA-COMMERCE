export type Variant = { id: string; color: string; hex: string; size: string; stock: number };
export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  priceCents: number;
  description: string;
  material: string;
  images: [string, string];
  variants: Variant[];
};
export type Brand = {
  slug: string;
  name: string;
  theme: "lume" | "violeta";
  collection: string;
  headline: string;
  introduction: string;
  caption: string;
};
export type BagItem = { productId: string; variantId: string; quantity: number };

export type PublicProduct = Omit<Product,'material'|'variants'|'images'> & {
  variants: (Omit<Variant,'stock'> & {available:boolean;sufficient:boolean|null})[];
  images:string[];
  collections:string[];
};
export type Selection = BagItem & {seenPrice?:number};
export type Review = {subtotal:number; lines:{
  name?:string;slug?:string;image?:string;color?:string;size?:string;
  price?:number;total:number;problem?:string;changed?:boolean
}[]};
