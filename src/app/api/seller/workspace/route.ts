import { NextResponse } from 'next/server';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { getSellerWorkspaceData } from '@/lib/data/repository';

export async function GET() {
  try {
    const { store } = await requireAuth(['seller']);
    if (!store) {
      return NextResponse.json({ error: 'No seller store associated with this account' }, { status: 404 });
    }
    const data = await getSellerWorkspaceData(store.id);
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load seller workspace' }, { status: 500 });
  }
}

