import { NextResponse } from 'next/server';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { addPlatformCatalogEntity } from '@/lib/data/repository';

export async function PATCH(req: Request) {
  try {
    const { user } = await requireAuth(['platform_admin']);
    const body = await req.json();
    const result = await addPlatformCatalogEntity(user.id, body);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Failed to update platform settings' }, { status: 400 });
  }
}
