import { NextResponse } from 'next/server';
import { getCurrentSession } from '@/lib/auth/session';
import { hasPlatformAdmin } from '@/lib/data/repository';

export async function GET() {
  const [session, adminConfigured] = await Promise.all([
    getCurrentSession(),
    hasPlatformAdmin(),
  ]);
  return NextResponse.json({ ...session, hasPlatformAdmin: adminConfigured });
}
