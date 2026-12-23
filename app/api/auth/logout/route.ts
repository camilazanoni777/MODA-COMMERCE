import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { serverSupabase } from '@/lib/supabase/server';
import { sameOrigin,apiError } from '@/lib/admin/http';
export async function POST(request: NextRequest) {
  try {
    sameOrigin(request);
    const client=await serverSupabase();
    await client.auth.signOut({scope:'local'});
    const jar=await cookies(); jar.delete('mc-company'); jar.delete('mc-branch');
    return NextResponse.redirect(new URL('/login?saiu=1',request.url),303);
  } catch(error) { return apiError(error); }
}
