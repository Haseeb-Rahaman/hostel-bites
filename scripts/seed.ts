/**
 * HostelBites Supabase Reference Seed Script
 * Usage:
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/seed.ts
 */
import { createClient } from '@supabase/supabase-js';

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log('Seeding HostelBites campus, hostels, and food categories...');

  await supabase.from('campuses').upsert(
    [
      {
        id: '11111111-1111-1111-1111-111111111101',
        name: 'Amrita Amaravati Campus',
        code: 'AVV-AMT',
        city: 'Amaravati',
        is_active: true,
      },
    ],
    { onConflict: 'code' }
  );

  await supabase.from('hostels').upsert(
    [
      {
        id: '22222222-2222-2222-2222-222222222201',
        campus_id: '11111111-1111-1111-1111-111111111101',
        name: 'Boys Hostel',
        code: 'BOYS',
        blocks: ['A', 'B', 'C', 'D'],
        is_active: true,
      },
      {
        id: '22222222-2222-2222-2222-222222222202',
        campus_id: '11111111-1111-1111-1111-111111111101',
        name: 'Girls Hostel',
        code: 'GIRLS',
        blocks: ['A', 'B', 'C', 'D'],
        is_active: true,
      },
    ],
    { onConflict: 'campus_id,code' }
  );

  await supabase.from('categories').upsert(
    [
      { id: '33333333-3333-3333-3333-333333333301', name: 'Maggi', slug: 'maggi', icon: 'flame', sort_order: 1, is_active: true },
      { id: '33333333-3333-3333-3333-333333333302', name: 'Snacks', slug: 'snacks', icon: 'cookie', sort_order: 2, is_active: true },
      { id: '33333333-3333-3333-3333-333333333303', name: 'Drinks', slug: 'drinks', icon: 'cup-soda', sort_order: 3, is_active: true },
      { id: '33333333-3333-3333-3333-333333333304', name: 'Chocolates', slug: 'chocolates', icon: 'candy', sort_order: 4, is_active: true },
      { id: '33333333-3333-3333-3333-333333333305', name: 'Quick bites', slug: 'quick-bites', icon: 'sandwich', sort_order: 5, is_active: true },
      { id: '33333333-3333-3333-3333-333333333306', name: 'Other food', slug: 'other-food', icon: 'utensils', sort_order: 6, is_active: true },
    ],
    { onConflict: 'slug' }
  );

  console.log('Seed completed cleanly (no demo accounts or stores created).');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
