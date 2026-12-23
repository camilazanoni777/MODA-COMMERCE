import { store, visitor } from '@/lib/storefront';

export async function GET(_:Request, {params}:{params:Promise<{slug:string;file:string}>}) {
  const {slug,file}=await params;
  const shop=await store(slug);
  const missing=()=>new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  if (!shop || !/^[a-f0-9-]{36}\.(png|jpg|webp)$/.test(file)) return missing();
  // O Storage também exige uma referência publicada para o papel anon.
  const {data}=await visitor().storage.from('brand-media').download(shop.id+'/'+file);
  if (!data || !['image/jpeg','image/png','image/webp'].includes(data.type)) return missing();
  return new Response(data,{headers:{'Content-Type':data.type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
