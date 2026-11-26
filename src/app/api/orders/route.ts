import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { getCustomerOrders, placeCustomerOrder } from '@/lib/data/repository';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { isSafeImageUrl } from '@/lib/security';

const placeOrderSchema = z.object({
  seller_id: z.string().min(1).max(100),
  campus_id: z.string().max(100).nullable().optional(),
  hostel_id: z.string().max(100).nullable().optional(),
  block: z.string().max(40).optional().default(''),
  room_number: z.string().max(40).optional().default(''),
  delivery_instructions: z.string().max(300).optional().default(''),
  fulfilment_method: z.enum(['pickup', 'delivery']),
  payment_method: z.enum(['upi', 'cash']),
  upi_reference: z.string().max(80).optional().default(''),
  payment_proof_url: z
    .string()
    .max(1_500_000, 'Payment screenshot is too large')
    .refine(
      (v) => v === '' || (isSafeImageUrl(v) && !v.startsWith('/')),
      'Invalid payment screenshot format (PNG, JPEG, or WebP required)'
    )
    .optional()
    .default(''),
  items: z
    .array(
      z.object({
        product_id: z.string().min(1).max(100),
        quantity: z.number().int().positive().max(100),
        expected_price: z.number().nonnegative().optional(),
      })
    )
    .min(1)
    .max(50),
});

export async function GET() {
  try {
    const { user } = await requireAuth(['customer', 'seller', 'platform_admin']);
    const orders = await getCustomerOrders(user.id);
    return NextResponse.json({ orders });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load orders' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireAuth(['customer', 'seller', 'platform_admin']);
    const rl = checkRateLimit(`orders:${user.id}:${getClientIp(req)}`, 12, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many order requests. Please wait a moment.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }
    const body = await req.json();
    const parsed = placeOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid checkout payload' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (input.fulfilment_method === 'delivery' && !input.room_number.trim()) {
      return NextResponse.json({ error: 'Room number is required for delivery' }, { status: 400 });
    }

    const order = await placeCustomerOrder({
      customer_id: user.id,
      seller_id: input.seller_id,
      campus_id: input.campus_id ?? user.default_campus_id,
      hostel_id: input.hostel_id ?? user.default_hostel_id,
      block: input.block,
      room_number: input.room_number,
      delivery_instructions: input.delivery_instructions,
      fulfilment_method: input.fulfilment_method,
      payment_method: input.payment_method,
      upi_reference: input.upi_reference,
      payment_proof_url: input.payment_proof_url,
      items: input.items,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Checkout failed' },
      { status: 400 }
    );
  }
}

