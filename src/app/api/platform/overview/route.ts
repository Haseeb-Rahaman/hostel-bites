import { NextResponse } from 'next/server';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { getPlatformOverview } from '@/lib/data/repository';

export async function GET() {
  try {
    await requireAuth(['platform_admin']);
    const data = await getPlatformOverview();
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Failed to load platform overview' }, { status: 500 });
  }
}
