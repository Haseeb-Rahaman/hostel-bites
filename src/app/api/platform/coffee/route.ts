import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { listAdminCoffeeSupportsDemo, verifyCoffeeSupportDemo } from '@/lib/data/demo-store';

const verifySchema = z.object({
  id: z.string().min(1).max(100),
  status: z.enum(['verified', 'rejected']),
});

export async function GET() {
  try {
    await requireAuth(['platform_admin']);
    return NextResponse.json({ entries: listAdminCoffeeSupportsDemo() });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Failed to load coffee submissions' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { user } = await requireAuth(['platform_admin']);
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid verification payload' },
        { status: 400 }
      );
    }
    const entry = verifyCoffeeSupportDemo(parsed.data.id, parsed.data.status, user.id);
    return NextResponse.json({ entry, entries: listAdminCoffeeSupportsDemo() });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Verification failed' },
      { status: 400 }
    );
  }
}

