import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { emitRealtimeEvent, getDemoDb, persistDemoDb } from '@/lib/data/demo-store';
import { getActiveBackend } from '@/lib/data/repository';
import { isSafeImageUrl } from '@/lib/security';

const safeOptUrl = z
  .string()
  .max(500_000, 'Image URL is too large')
  .refine((v) => isSafeImageUrl(v, { allowHttpLocal: true }), 'Invalid image URL')
  .optional();

const safeQrUrl = z
  .string()
  .max(1_600_000, 'QR image is too large')
  .refine((v) => isSafeImageUrl(v, { allowHttpLocal: true }), 'Invalid QR image URL')
  .optional();

const settingsSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional(),
  logo_url: safeOptUrl,
  banner_url: safeOptUrl,
  pickup_location: z.string().max(160).optional(),
  is_open: z.boolean().optional(),
  is_paused: z.boolean().optional(),
  prep_time_minutes: z.number().int().positive().max(240).optional(),
  min_order_amount: z.number().nonnegative().max(10_000).optional(),
  pickup_enabled: z.boolean().optional(),
  delivery_enabled: z.boolean().optional(),
  delivery_fee: z.number().nonnegative().max(1_000).optional(),
  order_capacity: z.number().int().positive().max(500).optional(),
  upi_id: z.string().max(100).optional(),
  upi_qr_url: safeQrUrl,
  operating_hours: z.object({ open: z.string().max(10), close: z.string().max(10) }).optional(),
  delivery_hostel_ids: z.array(z.string().max(100)).max(50).optional(),
});

export async function PATCH(req: Request) {
  try {
    const { user, store } = await requireAuth(['seller']);
    if (user.is_restricted) return NextResponse.json({ error: 'Account is restricted' }, { status: 403 });
    if (!store) return NextResponse.json({ error: 'Store not found' }, { status: 404 });

    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid settings' }, { status: 400 });
    }

    const { mode, supabase } = await getActiveBackend();
    if (mode === 'supabase' && supabase) {
      const { delivery_hostel_ids, ...rest } = parsed.data;
      const { data: updated, error } = await supabase
        .from('seller_stores')
        .update({ ...rest, updated_at: new Date().toISOString() })
        .eq('id', store.id)
        .select('*')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      if (delivery_hostel_ids) {
        await supabase.from('delivery_zones').delete().eq('store_id', store.id);
        if (delivery_hostel_ids.length > 0) {
          await supabase.from('delivery_zones').insert(
            delivery_hostel_ids.map((hid) => ({
              store_id: store.id,
              hostel_id: hid,
              delivery_fee: updated.delivery_fee,
              min_order_amount: updated.min_order_amount,
              is_active: true,
            }))
          );
        }
      }
      return NextResponse.json({ store: updated });
    }

    const db = getDemoDb();
    const target = db.stores.find((s) => s.id === store.id);
    if (!target) return NextResponse.json({ error: 'Store not found' }, { status: 404 });

    Object.assign(target, parsed.data);
    target.updated_at = new Date().toISOString();

    emitRealtimeEvent('stores', { type: 'store_updated', storeId: target.id });
    persistDemoDb();
    return NextResponse.json({ store: target });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Failed to update store settings' }, { status: 400 });
  }
}

