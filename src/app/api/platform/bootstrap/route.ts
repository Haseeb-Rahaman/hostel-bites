import { NextResponse } from 'next/server';
import { z } from 'zod';
import { bootstrapInitialAdminDemo } from '@/lib/data/demo-store';
import { getActiveBackend, hasPlatformAdmin } from '@/lib/data/repository';
import { setDemoSessionCookie } from '@/lib/auth/session';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const bootstrapSchema = z.object({
  email: z.string().trim().email('Valid email required').max(254),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  full_name: z.string().trim().min(2, 'Full name is required').max(100),
});

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(`bootstrap-admin:${getClientIp(req)}`, 8, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many attempts. Please wait a minute.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }

    if (await hasPlatformAdmin()) {
      return NextResponse.json(
        { error: 'Platform Admin is already configured. Please sign in.' },
        { status: 409 }
      );
    }

    const body = await req.json();
    const parsed = bootstrapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid admin setup input' },
        { status: 400 }
      );
    }

    const { mode, supabase } = await getActiveBackend();
    if (mode === 'supabase' && supabase) {
      const normalizedEmail = parsed.data.email.trim().toLowerCase();
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password: parsed.data.password,
      });
      if (error || !data.user) {
        return NextResponse.json({ error: error?.message || 'Admin setup failed' }, { status: 400 });
      }
      const { data: profile, error: profileErr } = await supabase
        .from('profiles')
        .insert({
          id: data.user.id,
          email: normalizedEmail,
          full_name: parsed.data.full_name,
          phone: '+91 90000 00000',
          role: 'platform_admin',
        })
        .select('*')
        .single();
      if (profileErr) {
        return NextResponse.json({ error: profileErr.message }, { status: 400 });
      }
      return NextResponse.json({ user: profile, mode: 'supabase' }, { status: 201 });
    }

    const user = bootstrapInitialAdminDemo(parsed.data);
    const isHttps = req.headers.get('x-forwarded-proto') === 'https' || req.url.startsWith('https://');
    await setDemoSessionCookie(user.id, { secure: isHttps });
    return NextResponse.json({ user, mode: 'demo' }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Admin setup failed';
    const status = /already configured/i.test(message) ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

