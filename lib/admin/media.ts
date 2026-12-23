import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { checkDb,AdminError } from './errors';
export async function mediaUrl(client:SupabaseClient,path:string|null,companyId:string) {
  if(!path) return null;
  const prefix='/storage/brand-media/';
  if(path.startsWith(prefix)) {
    const object=path.slice(prefix.length);
    if(!object.startsWith(companyId+'/')) throw new AdminError('Imagem fora da empresa ativa.',403);
    const result=await client.storage.from('brand-media').createSignedUrl(object,300);
    checkDb(result.error);
    return result.data?.signedUrl ?? null;
  }
  // Placeholders legados da demonstração; não buscar URLs arbitrárias no servidor.
  if(path.startsWith('/illustrations/') || path.startsWith('https://')) return path;
  return null;
}
