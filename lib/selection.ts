import {z} from 'zod';
export const selection=z.object({
  productId:z.guid(),variantId:z.guid(),quantity:z.number().int().min(1).max(10),
  seenPrice:z.number().int().min(0).max(2147483647).optional()
});
export const selections=z.array(selection).min(1).max(100)
  .refine(items=>new Set(items.map(i=>i.variantId)).size===items.length);
