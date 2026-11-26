import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { getDemoDb } from '@/lib/data/demo-store';
import { getActiveBackend, upsertSellerProduct } from '@/lib/data/repository';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const rowSchema = z.object({
  name: z.string().min(2),
  category: z.string().optional().default('other-food'),
  buying_cost: z.number().nonnegative(),
  selling_price: z.number().nonnegative(),
  stock_quantity: z.number().int().nonnegative(),
  low_stock_threshold: z.number().int().nonnegative().default(5),
  description: z.string().optional().default(''),
});

export async function POST(req: Request) {
  try {
    const { user, store } = await requireAuth(['seller']);
    if (user.is_restricted) return NextResponse.json({ error: 'Account is restricted' }, { status: 403 });
    if (!store) return NextResponse.json({ error: 'Store not found' }, { status: 404 });

    const rl = checkRateLimit(`import:${user.id}:${getClientIp(req)}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many CSV import requests. Please wait a moment.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const rows: unknown[] = Array.isArray(body.rows) ? body.rows : [];
    if (rows.length > 200) {
      return NextResponse.json({ error: 'CSV import is limited to 200 rows per upload' }, { status: 400 });
    }
    const duplicateMode: 'skip' | 'update' = body.duplicateMode === 'update' ? 'update' : 'skip';

    const { mode, supabase } = await getActiveBackend();
    let categoriesList = getDemoDb().categories;
    let existingList = getDemoDb().products.filter((p) => p.seller_id === store.id);

    if (mode === 'supabase' && supabase) {
      const [{ data: cats }, { data: prods }] = await Promise.all([
        supabase.from('categories').select('*'),
        supabase.from('products').select('*').eq('seller_id', store.id),
      ]);
      categoriesList = cats || [];
      existingList = prods || [];
    }

    const existingByName = new Map(
      existingList.map((p) => [p.name.trim().toLowerCase(), p])
    );

    const summary = { created: 0, updated: 0, skipped: 0, errors: [] as string[] };

    for (let i = 0; i < rows.length; i++) {
      const parsed = rowSchema.safeParse(rows[i]);
      if (!parsed.success) {
        summary.errors.push(`Row ${i + 1}: ${parsed.error.issues[0]?.message || 'Invalid data'}`);
        continue;
      }
      const r = parsed.data;
      const cat = categoriesList.find(
        (c) =>
          c.name.toLowerCase() === r.category.trim().toLowerCase() ||
          c.slug.toLowerCase() === r.category.trim().toLowerCase()
      );
      const existing = existingByName.get(r.name.trim().toLowerCase());

      if (existing) {
        if (duplicateMode === 'skip') {
          summary.skipped++;
          continue;
        }
        await upsertSellerProduct(store.id, user.id, {
          id: existing.id,
          name: r.name,
          description: r.description || existing.description,
          category_id: cat?.id || existing.category_id,
          buying_cost: r.buying_cost,
          selling_price: r.selling_price,
          stock_quantity: r.stock_quantity,
          low_stock_threshold: r.low_stock_threshold,
          is_available: true,
        });
        summary.updated++;
      } else {
        await upsertSellerProduct(store.id, user.id, {
          name: r.name,
          description: r.description,
          category_id: cat?.id || categoriesList[0]?.id || null,
          buying_cost: r.buying_cost,
          selling_price: r.selling_price,
          stock_quantity: r.stock_quantity,
          low_stock_threshold: r.low_stock_threshold,
          is_available: true,
        });
        summary.created++;
      }
    }

    return NextResponse.json({ summary });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'CSV import failed' }, { status: 400 });
  }
}

