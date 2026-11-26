import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveBackend } from '@/lib/data/repository';
import { createSellerStoreDemo, getDemoDb, hashPassword, persistDemoDb } from '@/lib/data/demo-store';
import { setDemoSessionCookie } from '@/lib/auth/session';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { slugify } from '@/lib/utils';
import { isSafeImageUrl } from '@/lib/security';
import { Profile } from '@/types/domain';

const registerSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128, 'Password is too long'),
  full_name: z.string().min(2, 'Full name is required').max(100),
  phone: z.string().min(8, 'Phone number is required').max(25),
  account_type: z.enum(['customer', 'seller']).default('customer'),
  store_name: z.string().max(100).optional(),
  store_description: z.string().max(500).optional(),
  campus_id: z.string().nullable().optional(),
  hostel_id: z.string().nullable().optional(),
  pickup_location: z.string().max(160).optional(),
  upi_id: z.string().max(100).optional(),
  upi_qr_url: z
    .string()
    .max(1_600_000, 'UPI QR image is too large')
    .refine((v) => isSafeImageUrl(v, { allowHttpLocal: true }), 'Invalid QR image URL')
    .optional(),
});

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(`register:${getClientIp(req)}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registration data' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (input.account_type === 'seller' && (!input.store_name || input.store_name.trim().length < 2)) {
      return NextResponse.json({ error: 'Store name is required for seller registration' }, { status: 400 });
    }

    const { mode, supabase } = await getActiveBackend();
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
      });
      if (error || !data.user) {
        return NextResponse.json({ error: error?.message || 'Registration failed' }, { status: 400 });
      }
      const { error: profileError } = await supabase.from('profiles').insert({
        id: data.user.id,
        email: input.email.trim().toLowerCase(),
        full_name: input.full_name.trim(),
        phone: input.phone.trim(),
        role: input.account_type,
        default_campus_id: input.campus_id || null,
        default_hostel_id: input.hostel_id || null,
      });
      if (profileError) {
        return NextResponse.json({ error: profileError.message }, { status: 400 });
      }
      if (input.account_type === 'seller') {
        const slug = `${slugify(input.store_name!.trim()) || 'store'}-${Date.now().toString(36).slice(-4)}`;
        const { data: createdStore, error: storeError } = await supabase
          .from('seller_stores')
          .insert({
            owner_id: data.user.id,
            name: input.store_name!.trim(),
            slug,
            description: input.store_description?.trim() || 'Independent hostel food seller',
            campus_id: input.campus_id || null,
            hostel_id: input.hostel_id || null,
            pickup_location: input.pickup_location?.trim() || 'Hostel Room Pickup',
            upi_id: input.upi_id?.trim() || '',
            upi_qr_url: input.upi_qr_url?.trim() || '',
            approval_status: 'pending',
            is_open: false,
          })
          .select('id')
          .single();
        if (storeError) {
          return NextResponse.json({ error: storeError.message }, { status: 400 });
        }
        if (createdStore) {
          await supabase.from('seller_memberships').insert({
            store_id: createdStore.id,
            user_id: data.user.id,
            member_role: 'owner',
          });
          if (input.hostel_id) {
            await supabase.from('delivery_zones').insert({
              store_id: createdStore.id,
              hostel_id: input.hostel_id,
              delivery_fee: 10,
              min_order_amount: 20,
              is_active: true,
            });
          }
        }
      }
      return NextResponse.json({ ok: true });
    }

    const db = getDemoDb();
    if (input.account_type === 'seller' && !db.settings.allow_seller_self_registration) {
      return NextResponse.json({ error: 'Seller self-registration is currently disabled' }, { status: 403 });
    }
    const normalizedEmail = input.email.trim().toLowerCase();
    if (db.profiles.some((p) => p.email.toLowerCase() === normalizedEmail)) {
      return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 });
    }

    const selectedCampusId =
      db.campuses.find((c) => c.id === input.campus_id)?.id || db.campuses[0]?.id || null;
    const validCampusHostels = db.hostels.filter((h) => !selectedCampusId || h.campus_id === selectedCampusId);
    const selectedHostelId =
      validCampusHostels.find((h) => h.id === input.hostel_id)?.id || validCampusHostels[0]?.id || null;

    const hasPlatformAdmin = db.profiles.some((p) => p.role === 'platform_admin');
    const requireAdminApproval = process.env.REQUIRE_SELLER_APPROVAL === 'true';

    const userId = `user-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`;
    const newProfile: Profile = {
      id: userId,
      email: normalizedEmail,
      full_name: input.full_name.trim(),
      phone: input.phone.trim(),
      role: input.account_type,
      default_campus_id: selectedCampusId,
      default_hostel_id: selectedHostelId,
      default_block: '',
      default_room: '',
      is_restricted: false,
      restriction_reason: '',
      created_at: new Date().toISOString(),
    };

    db.profiles.push(newProfile);
    db.passwords[normalizedEmail] = hashPassword(input.password);

    let store = null;
    if (input.account_type === 'seller') {
      store = createSellerStoreDemo({
        owner_id: userId,
        name: input.store_name!.trim(),
        description: input.store_description?.trim() || 'Student hostel food vendor',
        campus_id: newProfile.default_campus_id,
        hostel_id: newProfile.default_hostel_id,
        pickup_location: input.pickup_location?.trim() || 'Hostel Room Pickup',
        upi_id: input.upi_id?.trim(),
        upi_qr_url: input.upi_qr_url?.trim(),
      });
      if (!hasPlatformAdmin && !requireAdminApproval) {
        store.approval_status = 'approved';
        store.is_open = true;
      }
    }

    persistDemoDb();
    const isHttps = req.headers.get('x-forwarded-proto') === 'https' || req.url.startsWith('https://');
    await setDemoSessionCookie(userId, { secure: isHttps });
    return NextResponse.json({ user: newProfile, store }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Registration failed' },
      { status: 500 }
    );
  }
}

