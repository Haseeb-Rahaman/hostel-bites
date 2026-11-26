import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { getDemoDb, persistDemoDb } from '@/lib/data/demo-store';
import { getActiveBackend } from '@/lib/data/repository';

const customerActionSchema = z.object({
  is_restricted: z.boolean(),
  restriction_reason: z.string().optional().default(''),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireAuth(['platform_admin']);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = customerActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    const reason = parsed.data.is_restricted ? parsed.data.restriction_reason : '';
    const { mode, supabase } = await getActiveBackend();
    if (mode === 'supabase' && supabase) {
      const { data: customer, error } = await supabase
        .from('profiles')
        .update({
          is_restricted: parsed.data.is_restricted,
          restriction_reason: reason,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('*')
        .single();
      if (error || !customer) return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
      await supabase.from('admin_audit_logs').insert({
        actor_id: user.id,
        action: parsed.data.is_restricted ? 'customer_restricted' : 'customer_unrestricted',
        entity_type: 'profile',
        entity_id: id,
        details: { reason },
      });
      return NextResponse.json({ customer });
    }

    const db = getDemoDb();
    const customer = db.profiles.find((p) => p.id === id);
    if (!customer) return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    if (customer.role === 'platform_admin') {
      return NextResponse.json({ error: 'Cannot restrict a platform admin account' }, { status: 400 });
    }

    customer.is_restricted = parsed.data.is_restricted;
    customer.restriction_reason = reason;

    db.auditLogs.unshift({
      id: `audit-${Date.now()}`,
      actor_id: user.id,
      action: parsed.data.is_restricted ? 'customer_restricted' : 'customer_unrestricted',
      entity_type: 'profile',
      entity_id: customer.id,
      details: { reason: customer.restriction_reason },
      created_at: new Date().toISOString(),
    });
    persistDemoDb();

    return NextResponse.json({ customer });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Failed to update customer' }, { status: 400 });
  }
}
