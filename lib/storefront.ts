import 'server-only';
import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
import { supabaseConfig } from './supabase/config';
import { getBrand } from '@/data/brands';
import type { PublicProduct } from './types';

// Cliente anônimo mesmo quando a lojista está logada. Sem cookies do painel.
export function visitor() {
  const cfg = supabaseConfig();
  if (!cfg) throw Error('Configure o Supabase local.');
  return createClient(cfg.url, cfg.key, {
    auth: { persistSession:false, autoRefreshToken:false, detectSessionInUrl:false },
    global: { fetch: (url, options) => fetch(url, {...options, cache:'no-store'}) }
  });
}

function image(slug:string, company:string, path:string|null) {
  if (!path) return;
  if (/^\/illustrations\/[a-z0-9-]+\.svg$/.test(path)) return path;
  const prefix = '/storage/brand-media/'+company+'/';
  const file = path.slice(prefix.length);
  if (path.startsWith(prefix) && /^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(file))
    return '/loja/'+slug+'/imagem/'+file;
}

// Memoização só durante a renderização da requisição atual.
export const store = cache(async (slug:string) => {
  const editorial = getBrand(slug);
  if (!editorial) return null;
  const db = visitor();
  const company = await db.from('storefront_companies').select('id').eq('slug',slug).maybeSingle().throwOnError();
  if (!company.data) return null;
  const id = company.data.id as string;
  const {data:s} = await db.from('storefront_identity')
    .select('display_name,theme,primary_color,background_color,text_color,logo_path,banner_path,banner_title,featured_collection_id')
    .eq('company_id',id).maybeSingle().throwOnError();
  if (!s) return null;
  const collections = db.from('storefront_collections').select('id,name')
    .eq('store_slug',slug).eq('company_id',id);
  const {data:collection}=await (s.featured_collection_id
    ? collections.eq('id',s.featured_collection_id)
    : collections.eq('slug',slug==='casa-lume'?'dias-de-sol':'fora-da-linha')).maybeSingle().throwOnError();
  return {id, featured:s.featured_collection_id, banner:image(slug,id,s.banner_path),
    brand:{...editorial,name:s.display_name,theme:s.theme,headline:s.banner_title || editorial.headline,
      collection:collection ? 'Coleção '+collection.name : 'Novidades'},
    identity:{primary:s.primary_color,background:s.background_color,text:s.text_color,logo:image(slug,id,s.logo_path)}
  };
});

export const catalog = cache(async (slug:string, product?:string, quantities?:Record<string,number>) => {
  const shop = await store(slug);
  if (!shop) return [];
  const {data} = await visitor().rpc('storefront_catalog',{
    p_store:slug,p_product:product ?? null,p_quantities:quantities ?? null
  }).throwOnError();
  return (data as PublicProduct[]).map(p => {
    const images = p.images.map(path=>image(slug,shop.id,path)).filter((src):src is string=>!!src);
    return {...p,images:images.length ? images : ['/illustrations/placeholder.svg']};
  });
});
