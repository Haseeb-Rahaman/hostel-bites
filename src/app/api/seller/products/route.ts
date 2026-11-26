import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { emitRealtimeEvent, getDemoDb, persistDemoDb } from '@/lib/data/demo-store';
import { getActiveBackend, upsertSellerProduct } from '@/lib/data/repository';
import { isSafeImageUrl } from '@/lib/security';

const productSchema = z.object({
  id: z.string().max(100).optional(),
  name: z.string().min(2, 'Product name is required').max(120),
  description: z.string().max(500).optional().default(''),
  category_id: z.string().max(100).nullable().optional().default(null),
  sku: z.string().max(60).optional().default(''),
  unit: z.string().max(40).optional().default('piece'),
  image_url: z
    .string()
    .max(500_000, 'Image URL is too large')
    .refine((v) => isSafeImageUrl(v, { allowHttpLocal: true }), 'Invalid image URL')
    .optional(),
  buying_cost: z.number().nonnegative().max(100_000),
  selling_price: z.number().nonnegative().max(100_000),
  stock_quantity: z.number().int().nonnegative().max(100_000),
  low_stock_threshold: z.number().int().nonnegative().max(10_000).default(5),
  is_available: z.boolean().default(true),
});

export async function POST(req: Request) {
  try {
    const { user, store } = await requireAuth(['seller']);
    if (user.is_restricted) return NextResponse.json({ error: 'Account is restricted' }, { status: 403 });
    if (!store) return NextResponse.json({ error: 'Store not found' }, { status: 404 });

    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid product' }, { status: 400 });
    }

    const product = await upsertSellerProduct(store.id, user.id, parsed.data);
    return NextResponse.json({ product }, { status: parsed.data.id ? 200 : 201 });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to save product' }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { user, store } = await requireAuth(['seller']);
    if (user.is_restricted) return NextResponse.json({ error: 'Account is restricted' }, { status: 403 });
    if (!store) return NextResponse.json({ error: 'Store not found' }, { status: 404 });

    const body = await req.json();
    const nowIso = new Date().toISOString();

    if (!Array.isArray(body.adjustments)) {
      return NextResponse.json({ error: 'Invalid patch payload' }, { status: 400 });
    }

    const adjustments = body.adjustments as Array<{
      product_id: string;
      stock_quantity?: number;
      is_available?: boolean;
      note?: string;
    }>;

    const { mode, supabase } = await getActiveBackend();
    if (mode === 'supabase' && supabase) {
      for (const adj of adjustments) {
        const patch: Record<string, unknown> = { updated_at: nowIso };
        if (adj.stock_quantity !== undefined) {
          patch.stock_quantity = Math.max(0, Math.floor(adj.stock_quantity));
        }
        if (adj.is_available !== undefined) patch.is_available = adj.is_available;
        const { error } = await supabase
          .from('products')
          .update(patch)
          .eq('id', adj.product_id)
          .eq('seller_id', store.id);
        if (error) return NextResponse.json({ error: error.message }, { status: 403 });
      }
      return NextResponse.json({ ok: true });
    }

    const db = getDemoDb();
    for (const adj of adjustments) {
      const product = db.products.find((p) => p.id === adj.product_id && p.seller_id === store.id);
      if (!product) {
        return NextResponse.json({ error: 'Product not found or access denied' }, { status: 403 });
      }
      if (adj.stock_quantity !== undefined) {
        const prev = product.stock_quantity;
        const next = Math.max(product.reserved_quantity, Math.floor(adj.stock_quantity));
        product.stock_quantity = next;
        product.available_stock = Math.max(0, next - product.reserved_quantity);
        db.inventoryEvents.unshift({
          id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          product_id: product.id,
          product_name: product.name,
          seller_id: store.id,
          event_type: 'manual_adjustment',
          quantity_delta: next - prev,
          previous_stock: prev,
          new_stock: next,
          previous_reserved: product.reserved_quantity,
          new_reserved: product.reserved_quantity,
          reference_id: null,
          note: adj.note || 'Stock adjustment',
          created_by: user.id,
          created_at: nowIso,
        });
      }
      if (adj.is_available !== undefined) {
        product.is_available = adj.is_available;
      }
      product.updated_at = nowIso;
    }
    emitRealtimeEvent('products', { type: 'bulk_updated', sellerId: store.id });
    persistDemoDb();
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Failed to update products' }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { user, store } = await requireAuth(['seller']);
    if (user.is_restricted) return NextResponse.json({ error: 'Account is restricted' }, { status: 403 });
    if (!store) return NextResponse.json({ error: 'Store not found' }, { status: 404 });

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Product id required' }, { status: 400 });

    const { mode, supabase } = await getActiveBackend();
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', id)
        .eq('seller_id', store.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    const db = getDemoDb();
    const idx = db.products.findIndex((p) => p.id === id && p.seller_id === store.id);
    if (idx === -1) {
      return NextResponse.json({ error: 'Product not found or access denied' }, { status: 403 });
    }
    if (db.products[idx].reserved_quantity > 0) {
      return NextResponse.json({ error: 'Cannot delete product with active reserved orders' }, { status: 400 });
    }
    db.products.splice(idx, 1);
    emitRealtimeEvent('products', { type: 'product_deleted', productId: id, sellerId: store.id });
    persistDemoDb();
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 400 });
  }
}
