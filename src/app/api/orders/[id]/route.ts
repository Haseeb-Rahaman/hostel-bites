import { NextResponse } from 'next/server';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { getOrderForActor, transitionOrderStatus } from '@/lib/data/repository';
import { toPublicOrder } from '@/lib/data/projections';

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
    return NextResponse.json({ order });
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

