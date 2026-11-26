import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { emitRealtimeEvent, getDemoDb, persistDemoDb } from '@/lib/data/demo-store';
import { getActiveBackend } from '@/lib/data/repository';

const paymentActionSchema = z.object({
  action: z.enum(['verify_upi', 'reject_upi', 'mark_cash_collected', 'refund']),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const { orderId } = await context.params;
    const { user, store } = await requireAuth(['seller']);
    if (!store) return NextResponse.json({ error: 'Store not found' }, { status: 404 });

    const body = await req.json();
    const parsed = paymentActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid payment action' }, { status: 400 });
    }

    const nextStatusMap = {
      verify_upi: 'verified',
      reject_upi: 'failed',
      mark_cash_collected: 'cash_collected',
      refund: 'refunded',
    } as const;
    const nextPaymentStatus = nextStatusMap[parsed.data.action];

    const { mode, supabase } = await getActiveBackend();
    if (mode === 'supabase' && supabase) {
      const { data: existing } = await supabase
        .from('orders')
        .select('id, seller_id, payment_method, payment_status, status')
        .eq('id', orderId)
        .maybeSingle();
      if (!existing) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      if (existing.seller_id !== store.id) {
        return NextResponse.json({ error: 'Forbidden: order belongs to another seller' }, { status: 403 });
      }
      if ((parsed.data.action === 'verify_upi' || parsed.data.action === 'reject_upi') && existing.payment_method !== 'upi') {
        return NextResponse.json({ error: 'UPI action is only valid for UPI orders' }, { status: 400 });
      }
      if (parsed.data.action === 'mark_cash_collected' && existing.payment_method !== 'cash') {
        return NextResponse.json({ error: 'Cash collection is only valid for cash orders' }, { status: 400 });
      }
      if (parsed.data.action === 'refund' && !['verified', 'cash_collected'].includes(existing.payment_status)) {
        return NextResponse.json({ error: 'Only verified or collected payments can be refunded' }, { status: 400 });
      }
      const nowIso = new Date().toISOString();
      const { data: updated, error } = await supabase
        .from('orders')
        .update({ payment_status: nextPaymentStatus, updated_at: nowIso })
        .eq('id', orderId)
        .select('*')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await supabase
        .from('payments')
        .update({
          status: nextPaymentStatus,
          verified_by: nextPaymentStatus === 'verified' ? user.id : null,
          verified_at: nextPaymentStatus === 'verified' ? nowIso : null,
          updated_at: nowIso,
        })
        .eq('order_id', orderId);
      return NextResponse.json({ order: updated });
    }

    const db = getDemoDb();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    if (order.seller_id !== store.id) {
      return NextResponse.json({ error: 'Forbidden: order belongs to another seller' }, { status: 403 });
    }
    if ((parsed.data.action === 'verify_upi' || parsed.data.action === 'reject_upi') && order.payment_method !== 'upi') {
      return NextResponse.json({ error: 'UPI action is only valid for UPI orders' }, { status: 400 });
    }
    if (parsed.data.action === 'mark_cash_collected' && order.payment_method !== 'cash') {
      return NextResponse.json({ error: 'Cash collection is only valid for cash orders' }, { status: 400 });
    }
    if (parsed.data.action === 'refund' && !['verified', 'cash_collected'].includes(order.payment_status)) {
      return NextResponse.json({ error: 'Only verified or collected payments can be refunded' }, { status: 400 });
    }

    order.payment_status = nextPaymentStatus;
    order.updated_at = new Date().toISOString();

    emitRealtimeEvent('orders', {
      type: 'payment_updated',
      orderId: order.id,
      payment_status: order.payment_status,
      sellerId: store.id,
      customerId: order.customer_id,
    });
    persistDemoDb();

    return NextResponse.json({ order });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Failed to update payment status' }, { status: 400 });
  }
}

