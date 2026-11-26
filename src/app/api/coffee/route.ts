import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCoffeeSupportSummaryDemo, recordCoffeeSupportDemo } from '@/lib/data/demo-store';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { isSafeImageUrl } from '@/lib/security';

const createCoffeeSchema = z.object({
  supporter_name: z.string().trim().min(2, 'Enter your name or nickname').max(40),
  hostel_tag: z.string().trim().max(40).optional().default(''),
  coffee_type: z.enum(['espresso', 'midnight_fuel']).default('espresso'),
  cups: z.number().int().min(1).max(20).default(1),
  upi_reference: z.string().trim().max(80).optional().default(''),
  payment_proof_url: z
    .string()
    .trim()
    .min(1, 'Payment screenshot is required')
    .max(1_600_000, 'Screenshot is too large')
    .refine((v) => isSafeImageUrl(v), 'Invalid payment screenshot'),
  game_score: z.number().int().min(0).max(5000).optional().default(0),
  note: z.string().trim().max(140).optional().default(''),
});

export async function GET() {
  return NextResponse.json(getCoffeeSupportSummaryDemo());
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(`coffee:${getClientIp(req)}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many submissions! Please wait a moment and try again.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = createCoffeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid coffee support payload' },
        { status: 400 }
      );
    }

    const result = recordCoffeeSupportDemo(parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to submit coffee support' },
      { status: 400 }
    );
  }
}
