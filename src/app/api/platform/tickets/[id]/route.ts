import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { getDemoDb, persistDemoDb } from '@/lib/data/demo-store';
import { getActiveBackend } from '@/lib/data/repository';

const ticketUpdateSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']),
  resolution_note: z.string().optional().default(''),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireAuth(['platform_admin']);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = ticketUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid ticket update' }, { status: 400 });
    }

    const { mode, supabase } = await getActiveBackend();
    if (mode === 'supabase' && supabase) {
      const { data: ticket, error } = await supabase
        .from('support_tickets')
        .update({
          status: parsed.data.status,
          resolution_note: parsed.data.resolution_note,
          resolved_by: user.id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('*')
        .single();
      if (error || !ticket) return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
      await supabase.from('admin_audit_logs').insert({
        actor_id: user.id,
        action: `ticket_${parsed.data.status}`,
        entity_type: 'support_ticket',
        entity_id: id,
        details: { resolution_note: parsed.data.resolution_note },
      });
      return NextResponse.json({ ticket });
    }

    const db = getDemoDb();
    const ticket = db.tickets.find((t) => t.id === id);
    if (!ticket) return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });

    ticket.status = parsed.data.status;
    ticket.resolution_note = parsed.data.resolution_note;
    ticket.updated_at = new Date().toISOString();

    db.auditLogs.unshift({
      id: `audit-${Date.now()}`,
      actor_id: user.id,
      action: `ticket_${parsed.data.status}`,
      entity_type: 'support_ticket',
      entity_id: ticket.id,
      details: { resolution_note: ticket.resolution_note },
      created_at: new Date().toISOString(),
    });
    persistDemoDb();

    return NextResponse.json({ ticket });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Failed to update ticket' }, { status: 400 });
  }
}
