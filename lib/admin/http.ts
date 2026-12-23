import { NextResponse, type NextRequest } from 'next/server';
import { ZodError } from 'zod';
import { AdminError } from './errors';

export function sameOrigin(request: NextRequest) {
  const origin=request.headers.get('origin');
  if(!origin || origin!==request.nextUrl.origin) throw new AdminError('Origem da requisição não autorizada.',403);
  if(Number(request.headers.get('content-length') ?? 0)>6*1024*1024) throw new AdminError('O envio excede o limite permitido.',413);
}
export function apiError(error: unknown) {
  const message=error instanceof ZodError ? (error.issues[0]?.message ?? 'Dados inválidos.') : error instanceof AdminError ? error.message : 'Falha inesperada. Tente novamente.';
  return NextResponse.json({message},{status:error instanceof AdminError ? error.status : error instanceof ZodError ? 400 : 500,headers:{'Cache-Control':'private, no-store'}});
}
