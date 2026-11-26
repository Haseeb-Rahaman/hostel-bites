import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/env';
import { getActiveBackend } from '@/lib/data/repository';

export async function GET() {
  const configured = isSupabaseConfigured();
  const backend = await getActiveBackend();

  return NextResponse.json({
    status: 'ok',
    service: 'hostelbites',
    mode: backend.mode,
    supabaseConfigured: configured,
    schemaReady: backend.schemaReady,
    timestamp: new Date().toISOString(),
  });
}

