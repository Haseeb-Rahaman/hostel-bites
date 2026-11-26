import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthError, requireAuth } from '@/lib/auth/session';
import { addPlatformCatalogEntity } from '@/lib/data/repository';

const platformSettingsPatchSchema = z.object({
  settings: z
    .object({
      platform_name: z.string().min(2).max(60).optional(),
      default_commission_rate: z.number().min(0).max(100).optional(),
      reservation_expiry_minutes: z.number().int().min(1).max(1440).optional(),
      allow_seller_self_registration: z.boolean().optional(),
      support_email: z.string().email().max(254).optional(),
      support_phone: z.string().max(30).optional(),
      developer_name: z.string().max(80).optional(),
      developer_upi_id: z.string().max(100).optional(),
    })
    .optional(),
  add_campus: z
    .object({
      name: z.string().min(2).max(100),
      code: z.string().min(2).max(20),
      city: z.string().max(60).optional(),
    })
    .optional(),
  add_hostel: z
    .object({
      campus_id: z.string().min(1).max(100),
      name: z.string().min(2).max(100),
      code: z.string().min(2).max(20),
      blocks: z.array(z.string().max(20)).max(30).optional(),
    })
    .optional(),
  add_category: z
    .object({
      name: z.string().min(2).max(60),
      icon: z.string().max(40).optional(),
    })
    .optional(),
});

export async function PATCH(req: Request) {
  try {
    const { user } = await requireAuth(['platform_admin']);
    const body = await req.json();
    const parsed = platformSettingsPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid platform settings payload' },
        { status: 400 }
      );
    }
    const result = await addPlatformCatalogEntity(user.id, parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Failed to update platform settings' }, { status: 400 });
  }
}
