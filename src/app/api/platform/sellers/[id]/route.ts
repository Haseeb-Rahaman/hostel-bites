import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { getDemoDb } from '@/lib/data/demo-store';
import { getActiveBackend, updatePlatformSeller } from '@/lib/data/repository';

const sellerActionSchema = z.object({
  approval_status: z.enum(['pending', 'approved', 'rejected', 'suspended']).optional(),
  commission_rate: z.number().min(0).max(100).optional(),
  note: z.string().optional().default(''),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(['platform_admin']);
    const { id } = await context.params;
    const { mode, supabase } = await getActiveBackend();

    if (mode === 'supabase' && supabase) {
      const { data: store } = await supabase.from('seller_stores').select('*').eq('id', id).maybeSingle();
      if (!store) return NextResponse.json({ error: 'Store not found' }, { status: 404 });
      const [{ data: products }, { data: orders }, { data: owner }] = await Promise.all([
        supabase.from('products').select('*').eq('seller_id', id),
        supabase.from('orders').select('*').eq('seller_id', id).order('created_at', { ascending: false }),
        supabase.from('profiles').select('*').eq('id', store.owner_id).maybeSingle(),
      ]);
      return NextResponse.json({ store, products: products || [], orders: orders || [], owner });
    }

    const db = getDemoDb();
    const store = db.stores.find((s) => s.id === id);
    if (!store) return NextResponse.json({ error: 'Store not found' }, { status: 404 });

    const products = db.products.filter((p) => p.seller_id === id);
    const orders = db.orders.filter((o) => o.seller_id === id);
    const owner = db.profiles.find((p) => p.id === store.owner_id) || null;
    return NextResponse.json({ store, products, orders, owner });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Failed to load seller details' }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireAuth(['platform_admin']);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = sellerActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid seller update' }, { status: 400 });
    }

    const store = await updatePlatformSeller(id, user.id, parsed.data);
    return NextResponse.json({ store });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update seller' },
      { status: 400 }
    );
  }
}
