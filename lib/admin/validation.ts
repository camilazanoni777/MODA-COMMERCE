import { z } from 'zod';
// Postgres aceita também os UUIDs determinísticos do seed, sem bits de versão RFC.
export const uuid = z.guid();
const name = z.string().trim().min(2,'Informe ao menos dois caracteres.').max(120);
export const slug = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use letras minúsculas, números e hífens.').max(120);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use uma cor hexadecimal, como #84442f.');
export const productSchema = z.object({ name, slug, description: z.string().trim().max(5000), category_id: uuid,
  price_cents: z.coerce.number().int().min(0).max(2147483647), published: z.boolean() });
export const categorySchema = z.object({ name: name.max(80), slug, active: z.boolean() });
export const collectionSchema = z.object({ name, slug, description: z.string().trim().max(5000), published: z.boolean() });
export const variantSchema = z.object({ product_id: uuid, sku: z.string().trim().min(1).max(80).regex(/^[A-Z0-9._-]+$/, 'SKU: use maiúsculas, números, ponto, hífen ou sublinhado.'),
  color: name.max(80), color_hex: hex, size: z.string().trim().min(1).max(20), active: z.boolean() });
export const stockSchema = z.object({ variant_id: uuid, stock_location_id: uuid, kind: z.enum(['receipt','adjustment']),
  quantity_delta: z.coerce.number().int().min(-2147483647).max(2147483647).refine((n) => n !== 0, 'A quantidade não pode ser zero.'),
  reason: z.string().trim().min(3).max(500), request_id: uuid }).refine((v) => v.kind !== 'receipt' || v.quantity_delta > 0, { message: 'Entrada exige quantidade positiva.' });
function luminance(hexColor: string) {
  const components = [1,3,5].map((n) => parseInt(hexColor.slice(n,n+2),16)/255).map((n) => n <= 0.04045 ? n/12.92 : ((n+0.055)/1.055)**2.4);
  return components[0]*0.2126 + components[1]*0.7152 + components[2]*0.0722;
}
export function contrast(a: string,b: string) { const x=luminance(a), y=luminance(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); }
export const identitySchema = z.object({ display_name: name, theme: z.enum(['lume','violeta']), primary_color: hex, background_color: hex, text_color: hex,
  banner_title: z.string().trim().max(160), featured_collection_id: uuid.nullable() })
  .refine((v) => contrast(v.background_color,v.text_color)>=4.5, 'O texto e o fundo precisam ter contraste mínimo de 4,5:1.')
  .refine((v) => contrast(v.primary_color,'#ffffff')>=4.5, 'A cor principal precisa permitir texto branco com contraste de 4,5:1.');

export const MAX_IMAGE_BYTES = 5*1024*1024;
export function priceInCents(value:string) {
  const valid=z.string().regex(/^\d{1,8}([.,]\d{1,2})?$/,'Informe o preço em reais, por exemplo 129,90.').parse(value.trim());
  const [whole,fraction='']=valid.replace(',','.').split('.');
  return z.number().int().min(0).max(2147483647).parse(Number(whole)*100+Number(fraction.padEnd(2,'0')));
}
export function imageFormat(bytes: Uint8Array) {
  if(bytes[0]===0xff && bytes[1]===0xd8 && bytes[2]===0xff) return { mime: 'image/jpeg', ext:'jpg' };
  if([137,80,78,71,13,10,26,10].every((value,index)=>bytes[index]===value)) return { mime:'image/png', ext:'png' };
  if(new TextDecoder().decode(bytes.slice(0,4))==='RIFF' && new TextDecoder().decode(bytes.slice(8,12))==='WEBP') return { mime:'image/webp',ext:'webp' };
  return null;
}
