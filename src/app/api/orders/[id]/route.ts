import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import {
  getOrderForActor,
  getOrderSellerPaymentInfo,
  submitOrderUpiPayment,
  transitionOrderStatus,
} from '@/lib/data/repository';
import { toPublicOrder } from '@/lib/data/projections';
import { isSafeImageUrl } from '@/lib/security';

const submitOrderUpiSchema = z.object({
  action: z.literal('submit_upi_payment'),
  payment_proof_url: z
    .string()
    .trim()
    .min(1, 'Payment screenshot is required')
    .max(1_600_000, 'Payment screenshot is too large')
    .refine(
      (v) => isSafeImageUrl(v) && !v.startsWith('/'),
      'Invalid payment screenshot format (PNG, JPEG, or WebP required)'
    ),
  upi_reference: z.string().trim().max(80).optional().default(''),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { user, store } = await requireAuth(['customer', 'seller', 'platform_admin']);
    const order = await getOrderForActor(id, user.id, user.role, store?.id);
    if (!order) {
      return NextResponse.json({ error: 'Order not found or access denied' }, { status: 404 });
    }
    const sellerPayment = await getOrderSellerPaymentInfo(order.seller_id);
    return NextResponse.json({ order, sellerPayment });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load order' }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { user, store } = await requireAuth(['customer', 'seller', 'platform_admin']);
    const order = await getOrderForActor(id, user.id, user.role, store?.id);
    if (!order) {
      return NextResponse.json({ error: 'Order not found or access denied' }, { status: 404 });
    }
    const body = await req.json();
    if (body.action === 'cancel') {
      if (order.customer_id !== user.id && user.role !== 'platform_admin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      if (order.status !== 'pending_acceptance') {
        return NextResponse.json(
          { error: 'Only pending orders can be cancelled by customer' },
          { status: 400 }
        );
      }
      const updated = await transitionOrderStatus({
        order_id: id,
        actor_id: user.id,
        next_status: 'cancelled',
        note: body.reason || 'Cancelled by customer',
      });
      return NextResponse.json({ order: toPublicOrder(updated) });
    }
    if (body.action === 'submit_upi_payment') {
      if (order.customer_id !== user.id) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const parsed = submitOrderUpiSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || 'Invalid UPI payment payload' },
          { status: 400 }
        );
      }
      const updated = await submitOrderUpiPayment({
        order_id: id,
        customer_id: user.id,
        payment_proof_url: parsed.data.payment_proof_url,
        upi_reference: parsed.data.upi_reference,
      });
      return NextResponse.json({ order: toPublicOrder(updated) });
    }
    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Update failed' },
      { status: 400 }
    );
  }
}

