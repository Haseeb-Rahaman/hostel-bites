import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getDemoDb, verifyPassword } from '@/lib/data/demo-store';
import { setDemoSessionCookie } from '@/lib/auth/session';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please wait and try again.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid email and password are required' }, { status: 400 });
    }

    const { email, password } = parsed.data;

    if (isSupabaseConfigured()) {
      try {
        const supabase = await createSupabaseServerClient();
        if (supabase) {
          const { data, error } = await supabase.auth.signInWithPassword({ email, password });
          if (!error && data.user) {
            const { data: profile } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', data.user.id)
              .maybeSingle();
            if (profile) {
              return NextResponse.json({ user: profile });
            }
          }
        }
      } catch {
        // Fall through to Demo Mode if Supabase auth is unreachable
      }
    }

    const db = getDemoDb();
    const user = db.profiles.find((p) => p.email.toLowerCase() === email.toLowerCase());
    if (!user || !verifyPassword(password, db.passwords[user.email.toLowerCase()] ?? db.passwords[user.email])) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    await setDemoSessionCookie(user.id);
    const store = user.role === 'seller' ? db.stores.find((s) => s.owner_id === user.id) || null : null;
    return NextResponse.json({ user, store, mode: 'demo' });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Login failed' },
      { status: 500 }
    );
  }
}
