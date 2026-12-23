import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { supabaseConfig } from '@/lib/supabase/config';

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const config = supabaseConfig();
  if (config) {
    const client = createServerClient(config.url, config.key, { cookieOptions: {httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production'},cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (values,headers) => {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([key,value])=>response.headers.set(key,value));
      },
    } });
    await client.auth.getUser();
  }
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  response.headers.set('Vary', 'Cookie');
  return response;
}
export const config = { matcher: ['/painel/:path*', '/login', '/api/painel/:path*', '/api/auth/:path*'] };
