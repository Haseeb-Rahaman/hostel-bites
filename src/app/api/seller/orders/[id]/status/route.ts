import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { getDemoDb } from '@/lib/data/demo-store';
import { getActiveBackend, transitionOrderStatus } from '@/lib/data/repository';

const statusSchema = z.object({
  next_status: z.enum([
    'accepted',
    'rejected',
    'preparing',
    'ready',
    'out_for_delivery',
    'completed',
    'cancelled',
  ]),
  note: z.string().optional().default(''),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { user, store } = await requireAuth(['seller']);
    if (!store) return NextResponse.json({ error: 'Store not found' }, { status: 404 });

    const { mode, supabase } = await getActiveBackend();
    if (mode === 'supabase' && supabase) {
      const { data: existing } = await supabase
        .from('orders')
        .select('id, seller_id')
        .eq('id', id)
        .maybeSingle();
      if (!existing) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      if (existing.seller_id !== store.id) {
        return NextResponse.json({ error: 'Forbidden: order belongs to another seller' }, { status: 403 });
      }
    } else {
      const db = getDemoDb();
      const existing = db.orders.find((o) => o.id === id);
      if (!existing) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      if (existing.seller_id !== store.id) {
        return NextResponse.json({ error: 'Forbidden: order belongs to another seller' }, { status: 403 });
      }
    }

    const body = await req.json();
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid status transition request' }, { status: 400 });
    }

    const updated = await transitionOrderStatus({
      order_id: id,
      actor_id: user.id,
      next_status: parsed.data.next_status,
      note: parsed.data.note,
    });

    return NextResponse.json({ order: updated });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Status update failed' },
      { status: 400 }
    );
  }
}

