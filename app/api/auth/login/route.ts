import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { serverSupabase } from '@/lib/supabase/server';
import { sameOrigin,apiError } from '@/lib/admin/http';
import { AdminError } from '@/lib/admin/errors';
export async function POST(request: NextRequest) {
  try {
    sameOrigin(request);
    const form=await request.formData();
    const input=z.object({email:z.email().max(254),password:z.string().min(1).max(256)}).parse({email:String(form.get('email')??'').trim(),password:form.get('password')});
    const client=await serverSupabase();
    const {error}=await client.auth.signInWithPassword(input);
    if(error) return NextResponse.redirect(new URL('/login?erro=credenciais',request.url),303);
    return NextResponse.redirect(new URL('/painel/selecionar',request.url),303);
  } catch (error) {
    if(error instanceof AdminError && error.status===403) return apiError(error);
    return NextResponse.redirect(new URL('/login?erro=indisponivel',request.url),303);
  }
}
