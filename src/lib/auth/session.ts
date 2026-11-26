import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { cookies } from 'next/headers';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getDemoDb } from '@/lib/data/demo-store';
import { Profile, SellerStore, UserRole } from '@/types/domain';

const DEMO_COOKIE_NAME = 'hb_demo_session';
const SECRET_FILE_PATH = path.join(process.cwd(), '.data', 'hb-session-secret');
const TMP_SECRET_FILE_PATH = path.join(os.tmpdir(), 'hostelbites', 'hb-session-secret');

const globalForSecret = globalThis as unknown as {
  __hbSessionSecret?: string;
};

function readOrWriteSecretFile(filePath: string): string | null {
  try {
    if (fs.existsSync(filePath)) {
      const existing = fs.readFileSync(filePath, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return null;
  }
}

function getSessionSecret(): string {
  const envSecret = process.env.AUTH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (envSecret) return envSecret;

  if (process.env.VITEST || process.env.NODE_ENV === 'test') {
    return 'vitest-ephemeral-session-secret';
  }

  // On serverless hosts (e.g. Netlify) without AUTH_SECRET, derive a consistent
  // HMAC key from ADMIN_PASSWORD so cookies verify across all Lambda containers.
  if (process.env.ADMIN_PASSWORD) {
    return crypto
      .createHash('sha256')
      .update(`hostelbites-session-v1:${process.env.ADMIN_PASSWORD}`)
      .digest('hex');
  }

  if (globalForSecret.__hbSessionSecret) {
    return globalForSecret.__hbSessionSecret;
  }

  const persisted =
    readOrWriteSecretFile(SECRET_FILE_PATH) || readOrWriteSecretFile(TMP_SECRET_FILE_PATH);
  if (persisted) {
    globalForSecret.__hbSessionSecret = persisted;
    return persisted;
  }

  const fallback = crypto.randomBytes(32).toString('hex');
  globalForSecret.__hbSessionSecret = fallback;
  return fallback;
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
  if (!userId || !sig) return null;
  const expected = crypto.createHmac('sha256', getSessionSecret()).update(userId).digest('hex');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length) return null;
  try {
    if (crypto.timingSafeEqual(sigBuf, expectedBuf)) {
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
  const cookieStore = await cookies();
  const hasSupabaseCookie = cookieStore.getAll().some((c) => c.name.startsWith('sb-'));

  if (isSupabaseConfigured() && hasSupabaseCookie) {
    try {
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
    } catch {
      // Fall back to local signed session cookie
    }
  }

  // Local Mode: verify HMAC-signed HTTP-only cookie
  const token = cookieStore.get(DEMO_COOKIE_NAME)?.value;
  const userId = verifyDemoToken(token);
  if (!userId) return { user: null, store: null, mode: 'demo' };

  const db = getDemoDb();
  const user = db.profiles.find((p) => p.id === userId) || null;
  if (!user) return { user: null, store: null, mode: 'demo' };

  const store = user.role === 'seller' ? db.stores.find((s) => s.owner_id === user.id) || null : null;
  return { user, store, mode: 'demo' };
}

export async function setDemoSessionCookie(userId: string, options?: { secure?: boolean }) {
  const cookieStore = await cookies();
  cookieStore.set(DEMO_COOKIE_NAME, signDemoToken(userId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: options?.secure ?? false,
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
