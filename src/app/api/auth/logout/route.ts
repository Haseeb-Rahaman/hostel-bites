import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { clearDemoSessionCookie, getCurrentSession } from '@/lib/auth/session';

export async function POST() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) await supabase.auth.signOut();
  }
  await clearDemoSessionCookie();
  return NextResponse.json({ ok: true });
}

export async function GET() {
  const session = await getCurrentSession();
  return NextResponse.json(session);
}

