import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { getDemoDb, persistDemoDb } from '@/lib/data/demo-store';
import { getActiveBackend } from '@/lib/data/repository';

const updateProfileSchema = z.object({
  full_name: z.string().min(2),
  phone: z.string().min(8),
  default_campus_id: z.string().nullable().optional(),
  default_hostel_id: z.string().nullable().optional(),
  default_block: z.string().optional().default(''),
  default_room: z.string().optional().default(''),
});

const ticketSchema = z.object({
  order_id: z.string().nullable().optional(),
  subject: z.string().min(3),
  message: z.string().min(5),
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

    profile.full_name = parsed.data.full_name;
    profile.phone = parsed.data.phone;
    profile.default_campus_id = parsed.data.default_campus_id ?? profile.default_campus_id;
    profile.default_hostel_id = parsed.data.default_hostel_id ?? profile.default_hostel_id;
    profile.default_block = parsed.data.default_block;
    profile.default_room = parsed.data.default_room;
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
