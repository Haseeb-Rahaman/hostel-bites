import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/env';
import { getActiveBackend, hasPlatformAdmin } from '@/lib/data/repository';

export async function GET() {
  const configured = isSupabaseConfigured();
  const [backend, adminReady] = await Promise.all([
    getActiveBackend(),
    hasPlatformAdmin(),
  ]);

  return NextResponse.json({
    status: 'ok',
    service: 'hostelbites',
    mode: backend.mode,
    supabaseConfigured: configured,
    schemaReady: backend.schemaReady,
    hasPlatformAdmin: adminReady,
    adminEnvConfigured: Boolean(
      process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD
    ),
    authSecretConfigured: Boolean(
      process.env.AUTH_SECRET ||
        process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.ADMIN_PASSWORD
    ),
    timestamp: new Date().toISOString(),
  });
}

