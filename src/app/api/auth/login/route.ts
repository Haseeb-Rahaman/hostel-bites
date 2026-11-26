import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveBackend } from '@/lib/data/repository';
import { getDemoDb, verifyPassword } from '@/lib/data/demo-store';
import { setDemoSessionCookie } from '@/lib/auth/session';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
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
    const { mode, supabase } = await getActiveBackend();

    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
      }
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();
      if (!profile) {
        return NextResponse.json({ error: 'Account profile not found' }, { status: 404 });
      }
      return NextResponse.json({ user: profile });
    }

    const db = getDemoDb();
    const user = db.profiles.find((p) => p.email.toLowerCase() === email.trim().toLowerCase());
    if (!user) {
      const hasAdmin = db.profiles.some((p) => p.role === 'platform_admin');
      if (!hasAdmin) {
        return NextResponse.json(
          {
            error:
              'No Platform Admin is configured on this deployment yet. Open /platform for initial setup or set ADMIN_EMAIL & ADMIN_PASSWORD in Netlify Env Vars.',
          },
          { status: 401 }
        );
      }
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }
    if (!verifyPassword(password, db.passwords[user.email.toLowerCase()] ?? db.passwords[user.email])) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const isHttps = req.headers.get('x-forwarded-proto') === 'https' || req.url.startsWith('https://');
    await setDemoSessionCookie(user.id, { secure: isHttps });
    const store = user.role === 'seller' ? db.stores.find((s) => s.owner_id === user.id) || null : null;
    return NextResponse.json({ user, store, mode: 'demo' });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Login failed' },
      { status: 500 }
    );
  }
}
