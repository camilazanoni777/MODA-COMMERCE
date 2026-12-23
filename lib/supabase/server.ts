import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { supabaseConfig } from './config';
import { AdminError } from '@/lib/admin/errors';

export async function serverSupabase() {
  const config = supabaseConfig();
  if (!config) throw new AdminError('Supabase não configurado. Execute npm.cmd run setup:local no terminal.', 503);
  const jar = await cookies();
  return createServerClient(config.url, config.key, {
    cookieOptions: { httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production' },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        try { values.forEach(({ name, value, options }) => jar.set(name, value, options)); }
        catch { /* Server Components não escrevem cookies; o proxy atualiza a sessão. */ }
      },
    },
  });
}
