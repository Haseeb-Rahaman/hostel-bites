import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { getDemoDb, persistDemoDb } from '@/lib/data/demo-store';
import { getActiveBackend, recordStockPurchase } from '@/lib/data/repository';

const purchaseSchema = z.object({
  type: z.literal('purchase').optional().default('purchase'),
  product_id: z.string().min(1),
  supplier_name: z.string().min(1),
  quantity: z.number().int().positive(),
  total_cost: z.number().nonnegative(),
  purchase_date: z.string().optional().default(() => new Date().toISOString().slice(0, 10)),
  notes: z.string().optional().default(''),
});

const expenseSchema = z.object({
  type: z.literal('expense'),
  category: z.enum(['packaging', 'delivery', 'utilities', 'other']),
  description: z.string().min(2),
  amount: z.number().nonnegative(),
  expense_date: z.string().optional().default(() => new Date().toISOString().slice(0, 10)),
});

export async function POST(req: Request) {
  try {
    const { user, store } = await requireAuth(['seller']);
    if (user.is_restricted) return NextResponse.json({ error: 'Account is restricted' }, { status: 403 });
    if (!store) return NextResponse.json({ error: 'Store not found' }, { status: 404 });

    const body = await req.json();
    const { mode, supabase } = await getActiveBackend();
    if (body.type === 'expense') {
      const parsed = expenseSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid expense' }, { status: 400 });
      }
      if (mode === 'supabase' && supabase) {
        const { data: expense, error } = await supabase
          .from('seller_expenses')
          .insert({
            seller_id: store.id,
            category: parsed.data.category,
            description: parsed.data.description,
            amount: parsed.data.amount,
            expense_date: parsed.data.expense_date,
            created_by: user.id,
          })
          .select('*')
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ expense }, { status: 201 });
      }
      const db = getDemoDb();
      const expense = {
        id: `exp-${Date.now()}`,
        seller_id: store.id,
        category: parsed.data.category,
        description: parsed.data.description,
        amount: parsed.data.amount,
        expense_date: parsed.data.expense_date,
        created_at: new Date().toISOString(),
      };
      db.expenses.unshift(expense);
      persistDemoDb();
      return NextResponse.json({ expense }, { status: 201 });
    }

    const parsed = purchaseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid purchase' }, { status: 400 });
    }

    const result = await recordStockPurchase({
      seller_id: store.id,
      product_id: parsed.data.product_id,
      supplier_name: parsed.data.supplier_name,
      quantity: parsed.data.quantity,
      total_cost: parsed.data.total_cost,
      purchase_date: parsed.data.purchase_date,
      notes: parsed.data.notes,
      actor_id: user.id,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to record purchase' },
      { status: 400 }
    );
  }
}

