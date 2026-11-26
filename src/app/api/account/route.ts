import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { getDemoDb, persistDemoDb } from '@/lib/data/demo-store';
import { getActiveBackend } from '@/lib/data/repository';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const updateProfileSchema = z.object({
  full_name: z.string().min(2).max(100),
  phone: z.string().min(8).max(25),
  default_campus_id: z.string().nullable().optional(),
  default_hostel_id: z.string().nullable().optional(),
  default_block: z.string().max(40).optional().default(''),
  default_room: z.string().max(40).optional().default(''),
});

const ticketSchema = z.object({
  order_id: z.string().nullable().optional(),
  subject: z.string().min(3).max(160),
  message: z.string().min(5).max(2000),
});

export async function PATCH(req: Request) {
  try {
    const { user } = await requireAuth(['customer', 'seller', 'platform_admin']);
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid profile' }, { status: 400 });
    }

    const { mode, supabase } = await getActiveBackend();
    if (mode === 'supabase' && supabase) {
      const { data: profile, error } = await supabase
        .from('profiles')
        .update({
          full_name: parsed.data.full_name,
          phone: parsed.data.phone,
          default_campus_id: parsed.data.default_campus_id ?? null,
          default_hostel_id: parsed.data.default_hostel_id ?? null,
          default_block: parsed.data.default_block,
          default_room: parsed.data.default_room,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id)
        .select('*')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ user: profile });
    }

    const db = getDemoDb();
    const profile = db.profiles.find((p) => p.id === user.id);
    if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 });

    const validCampusId =
      parsed.data.default_campus_id && db.campuses.some((c) => c.id === parsed.data.default_campus_id)
        ? parsed.data.default_campus_id
        : profile.default_campus_id;
    const validHostelId =
      parsed.data.default_hostel_id &&
      db.hostels.some((h) => h.id === parsed.data.default_hostel_id && (!validCampusId || h.campus_id === validCampusId))
        ? parsed.data.default_hostel_id
        : profile.default_hostel_id;

    profile.full_name = parsed.data.full_name.trim();
    profile.phone = parsed.data.phone.trim();
    profile.default_campus_id = validCampusId;
    profile.default_hostel_id = validHostelId;
    profile.default_block = parsed.data.default_block.trim();
    profile.default_room = parsed.data.default_room.trim();
    persistDemoDb();

    return NextResponse.json({ user: profile });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireAuth(['customer', 'seller', 'platform_admin']);
    const rl = checkRateLimit(`ticket:${user.id}:${getClientIp(req)}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many support tickets submitted. Please wait a minute.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }
    const body = await req.json();
    const parsed = ticketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid ticket' }, { status: 400 });
    }

    const { mode, supabase } = await getActiveBackend();
    if (mode === 'supabase' && supabase) {
      const { data: ticket, error } = await supabase
        .from('support_tickets')
        .insert({
          user_id: user.id,
          order_id: parsed.data.order_id || null,
          subject: parsed.data.subject,
          message: parsed.data.message,
        })
        .select('*')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ticket }, { status: 201 });
    }

    const db = getDemoDb();
    const now = new Date().toISOString();
    const ticket = {
      id: `tkt-${Date.now()}`,
      user_id: user.id,
      user_name: user.full_name,
      order_id: parsed.data.order_id || null,
      seller_id: null,
      subject: parsed.data.subject,
      message: parsed.data.message,
      status: 'open' as const,
      resolution_note: '',
      created_at: now,
      updated_at: now,
    };
    db.tickets.unshift(ticket);
    persistDemoDb();
    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Failed to create ticket' }, { status: 500 });
  }
}
