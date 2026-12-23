import { catalog,store } from '@/lib/storefront';
import { selections } from '@/lib/selection';
import type { Review } from '@/lib/types';

export async function POST(req:Request,{params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;
  const headers={'Cache-Control':'private, no-store'};
  if (Number(req.headers.get('content-length'))>32768) return new Response(null,{status:413,headers});
  const parsed=selections.safeParse(await req.json().catch(()=>null));
  if (!parsed.success) return new Response(null,{status:400,headers});
  if (!await store(slug)) return new Response(null,{status:404,headers});
  const quantities=Object.fromEntries(parsed.data.map(i=>[i.variantId,i.quantity]));
  const products=await catalog(slug,undefined,quantities);
  const lines:Review['lines']=parsed.data.map(item=>{
    const p=products.find(product=>product.id===item.productId);
    const v=p?.variants.find(variant=>variant.id===item.variantId);
    if (!p || !v) return {problem:'Peça ou opção retirada da vitrine.',total:0};
    const problem=!v.available ? 'Opção esgotada.' : !v.sufficient ? 'Quantidade indisponível. Reduza a quantidade.' : undefined;
    return {name:p.name,slug:p.slug,image:p.images[0],color:v.color,size:v.size,
      price:p.priceCents,changed:item.seenPrice!==undefined && item.seenPrice!==p.priceCents,
      problem,total:problem ? 0 : p.priceCents*item.quantity};
  });
  return Response.json({lines,subtotal:lines.reduce((sum,line)=>sum+line.total,0)},{headers});
}
