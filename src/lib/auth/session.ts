import crypto from 'crypto';
import { cookies } from 'next/headers';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getDemoDb } from '@/lib/data/demo-store';
import { Profile, SellerStore, UserRole } from '@/types/domain';

const DEMO_COOKIE_NAME = 'hb_demo_session';

function getSessionSecret(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.AUTH_SECRET || 'hostelbites-demo-local-secret-key';
}

export function signDemoToken(userId: string): string {
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(userId).digest('hex');
  return `${userId}.${sig}`;
}

export function verifyDemoToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [userId, sig] = parts;
  const expected = crypto.createHmac('sha256', getSessionSecret()).update(userId).digest('hex');
  try {
    if (crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return userId;
    }
  } catch {
    return null;
  }
  return null;
}

export async function getCurrentSession(): Promise<{
  user: Profile | null;
  store: SellerStore | null;
  mode: 'supabase' | 'demo';
}> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data: authData } = await supabase.auth.getUser();
      if (authData.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authData.user.id)
          .maybeSingle();

        if (profile) {
          let store: SellerStore | null = null;
          if (profile.role === 'seller') {
            const { data: storeRow } = await supabase
              .from('seller_stores')
              .select('*')
              .eq('owner_id', profile.id)
              .maybeSingle();
            store = storeRow as SellerStore | null;
          }
          return { user: profile as Profile, store, mode: 'supabase' };
        }
      }
    }
  }

  // Demo Mode: verify HMAC-signed HTTP-only cookie
  const cookieStore = await cookies();
  const token = cookieStore.get(DEMO_COOKIE_NAME)?.value;
  const userId = verifyDemoToken(token);
  if (!userId) return { user: null, store: null, mode: 'demo' };

  const db = getDemoDb();
  const user = db.profiles.find((p) => p.id === userId) || null;
  if (!user) return { user: null, store: null, mode: 'demo' };

  const store = user.role === 'seller' ? db.stores.find((s) => s.owner_id === user.id) || null : null;
  return { user, store, mode: 'demo' };
}

export async function setDemoSessionCookie(userId: string) {
  const cookieStore = await cookies();
  cookieStore.set(DEMO_COOKIE_NAME, signDemoToken(userId), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearDemoSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(DEMO_COOKIE_NAME);
}

export async function requireAuth(allowedRoles?: UserRole[]) {
  const session = await getCurrentSession();
  if (!session.user) {
    throw new AuthError('Authentication required', 401);
  }
  if (allowedRoles && !allowedRoles.includes(session.user.role)) {
    throw new AuthError('Forbidden: insufficient role permissions', 403);
  }
  return session as { user: Profile; store: SellerStore | null; mode: 'supabase' | 'demo' };
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
