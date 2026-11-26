import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { getDemoDb } from '@/lib/data/demo-store';
import { getActiveBackend, upsertSellerProduct } from '@/lib/data/repository';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const rowSchema = z.object({
  name: z.string().min(2).max(120),
  category: z.string().max(60).optional().default('other-food'),
  buying_cost: z.number().nonnegative().max(100_000),
  selling_price: z.number().nonnegative().max(100_000),
  stock_quantity: z.number().int().nonnegative().max(100_000),
  low_stock_threshold: z.number().int().nonnegative().max(10_000).default(5),
  description: z.string().max(500).optional().default(''),
  preserve_existing_pricing: z.boolean().optional().default(false),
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
      return NextResponse.json({ error: 'Import is limited to 200 rows per upload' }, { status: 400 });
    }
    const duplicateMode: 'skip' | 'update' = body.duplicateMode === 'update' ? 'update' : 'skip';
    const disableUnlisted = body.disableUnlisted === true;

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

    const summary = { created: 0, updated: 0, skipped: 0, disabled: 0, errors: [] as string[] };
    const touchedIds = new Set<string>();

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
      const key = r.name.trim().toLowerCase();
      const existing = existingByName.get(key);

      if (existing) {
        touchedIds.add(existing.id);
        if (duplicateMode === 'skip') {
          summary.skipped++;
          continue;
        }
        const saved = await upsertSellerProduct(store.id, user.id, {
          id: existing.id,
          name: r.name,
          description: r.description || existing.description,
          category_id: cat?.id || existing.category_id,
          buying_cost: r.preserve_existing_pricing ? existing.buying_cost : r.buying_cost,
          selling_price: r.preserve_existing_pricing ? existing.selling_price : r.selling_price,
          stock_quantity: r.stock_quantity,
          low_stock_threshold: r.low_stock_threshold,
          is_available: true,
        });
        existingByName.set(key, saved);
        summary.updated++;
      } else {
        const created = await upsertSellerProduct(store.id, user.id, {
          name: r.name,
          description: r.description,
          category_id: cat?.id || categoriesList[0]?.id || null,
          buying_cost: r.buying_cost,
          selling_price: r.selling_price,
          stock_quantity: r.stock_quantity,
          low_stock_threshold: r.low_stock_threshold,
          is_available: true,
        });
        existingByName.set(key, created);
        touchedIds.add(created.id);
        summary.created++;
      }
    }

    if (disableUnlisted && touchedIds.size > 0) {
      for (const prod of existingList) {
        if (!touchedIds.has(prod.id) && prod.is_available) {
          await upsertSellerProduct(store.id, user.id, {
            id: prod.id,
            name: prod.name,
            description: prod.description,
            category_id: prod.category_id,
            buying_cost: prod.buying_cost,
            selling_price: prod.selling_price,
            stock_quantity: prod.stock_quantity,
            low_stock_threshold: prod.low_stock_threshold,
            is_available: false,
          });
          summary.disabled++;
        }
      }
    }

    return NextResponse.json({ summary });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'CSV import failed' }, { status: 400 });
  }
}

