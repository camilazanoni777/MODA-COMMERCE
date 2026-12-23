import { NextResponse, type NextRequest } from 'next/server';
import { performOperation } from '@/lib/admin/operations';
import { sameOrigin,apiError } from '@/lib/admin/http';
export async function POST(request: NextRequest) {
  try {
    sameOrigin(request);
    const result=await performOperation(await request.formData());
    return NextResponse.json(result,{headers:{'Cache-Control':'private, no-store'}});
  } catch(error) { return apiError(error); }
}
