import { beforeEach, describe, expect, it } from 'vitest';
import {
  bootstrapInitialAdminDemo,
  computeSellerAnalyticsDemo,
  createSellerStoreDemo,
  getCoffeeSupportSummaryDemo,
  getDemoDb,
  placeOrderDemo,
  recordCoffeeSupportDemo,
  recordStockPurchaseDemo,
  releaseExpiredReservationsDemo,
  resetDemoDb,
  setStoreApprovalDemo,
  submitOrderUpiPaymentDemo,
  transitionOrderStatusDemo,
  verifyCoffeeSupportDemo,
  verifyPassword,
} from '@/lib/data/demo-store';
import { toPublicOrder, toPublicProduct } from '@/lib/data/projections';
import { getMarketplaceCatalog, upsertSellerProductDemo } from '@/lib/data/repository';
import { checkRateLimit } from '@/lib/rate-limit';
import { isSafeImageUrl, parseCsvLine, safeRedirectPath, sanitizeCsvCell } from '@/lib/security';
import { parseWhatsappMenuText } from '@/lib/parse-whatsapp-menu';
import { calculateProfitMetrics } from '@/lib/utils';

function seedTestFixtures() {
  const db = getDemoDb();
  const nowIso = new Date().toISOString();

  db.profiles.push(
    {
      id: 'user-customer-1',
      email: 'customer1@example.test',
      full_name: 'Test Student',
      phone: '+91 90000 00001',
      role: 'customer',
      default_campus_id: 'campus-amrita-amaravati',
      default_hostel_id: 'hostel-boys',
      default_block: 'B',
      default_room: '204',
      is_restricted: false,
      restriction_reason: '',
      created_at: nowIso,
    },
    {
      id: 'user-seller-1',
      email: 'seller1@example.test',
      full_name: 'Boys Seller',
      phone: '+91 90000 00002',
      role: 'seller',
      default_campus_id: 'campus-amrita-amaravati',
      default_hostel_id: 'hostel-boys',
      default_block: 'A',
      default_room: '101',
      is_restricted: false,
      restriction_reason: '',
      created_at: nowIso,
    },
    {
      id: 'user-seller-2',
      email: 'seller2@example.test',
      full_name: 'Girls Seller',
      phone: '+91 90000 00003',
      role: 'seller',
      default_campus_id: 'campus-amrita-amaravati',
      default_hostel_id: 'hostel-girls',
      default_block: 'B',
      default_room: '112',
      is_restricted: false,
      restriction_reason: '',
      created_at: nowIso,
    },
    {
      id: 'user-seller-pending',
      email: 'pending@example.test',
      full_name: 'Pending Seller',
      phone: '+91 90000 00004',
      role: 'seller',
      default_campus_id: 'campus-amrita-amaravati',
      default_hostel_id: 'hostel-boys',
      default_block: 'C',
      default_room: '305',
      is_restricted: false,
      restriction_reason: '',
      created_at: nowIso,
    },
    {
      id: 'user-admin-1',
      email: 'admin@example.test',
      full_name: 'Platform Admin',
      phone: '+91 90000 00005',
      role: 'platform_admin',
      default_campus_id: 'campus-amrita-amaravati',
      default_hostel_id: null,
      default_block: '',
      default_room: '',
      is_restricted: false,
      restriction_reason: '',
      created_at: nowIso,
    }
  );

  db.stores.push(
    {
      id: 'store-maggi-corner',
      owner_id: 'user-seller-1',
      name: 'Boys Maggi Stall',
      slug: 'boys-maggi-stall',
      description: 'Boys hostel store',
      logo_url: '',
      banner_url: '',
      campus_id: 'campus-amrita-amaravati',
      hostel_id: 'hostel-boys',
      pickup_location: 'Boys Hostel Block A, Room 101',
      approval_status: 'approved',
      is_open: true,
      is_paused: false,
      prep_time_minutes: 10,
      min_order_amount: 20,
      pickup_enabled: true,
      delivery_enabled: true,
      delivery_fee: 10,
      order_capacity: 25,
      commission_rate: 5,
      upi_id: 'boys@upi',
      upi_qr_url: '',
      operating_hours: { open: '18:00', close: '03:00' },
      rating: 4.9,
      total_orders: 0,
      delivery_hostel_ids: ['hostel-boys'],
      is_demo: false,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'store-midnight-munchies',
      owner_id: 'user-seller-2',
      name: 'Girls Midnight Cafe',
      slug: 'girls-midnight-cafe',
      description: 'Girls hostel store',
      logo_url: '',
      banner_url: '',
      campus_id: 'campus-amrita-amaravati',
      hostel_id: 'hostel-girls',
      pickup_location: 'Girls Hostel Block B, Room 112',
      approval_status: 'approved',
      is_open: true,
      is_paused: false,
      prep_time_minutes: 10,
      min_order_amount: 20,
      pickup_enabled: true,
      delivery_enabled: true,
      delivery_fee: 10,
      order_capacity: 25,
      commission_rate: 5,
      upi_id: 'girls@upi',
      upi_qr_url: '',
      operating_hours: { open: '18:00', close: '03:00' },
      rating: 4.8,
      total_orders: 0,
      delivery_hostel_ids: ['hostel-girls'],
      is_demo: false,
      created_at: nowIso,
      updated_at: nowIso,
    }
  );
}

function seedMaggi(stock = 20) {
  return upsertSellerProductDemo('store-maggi-corner', 'user-seller-1', {
    name: 'Classic Maggi',
    description: 'Steaming hot masala Maggi',
    category_id: 'cat-maggi',
    buying_cost: 14,
    selling_price: 25,
    stock_quantity: stock,
    low_stock_threshold: 5,
    is_available: true,
  });
}

describe('HostelBites Acceptance Tests (Tests 1–13)', () => {
  beforeEach(() => {
    resetDemoDb();
    seedTestFixtures();
  });

  it('TEST 1 — New product: profit ₹11, customer sees ₹25 and NEVER sees buying cost ₹14', () => {
    const product = seedMaggi(20);

    const metrics = calculateProfitMetrics(product.buying_cost, product.selling_price, product.stock_quantity);
    expect(metrics.profitPerUnit).toBe(11);
    expect(metrics.grossMarginPct).toBe(44);
    expect(metrics.expectedGrossProfit).toBe(220);

    const publicView = toPublicProduct(product);
    expect(publicView.selling_price).toBe(25);
    expect(publicView.available_stock).toBe(20);
    expect('buying_cost' in publicView).toBe(false);
    expect('average_buying_cost' in publicView).toBe(false);
  });

  it('TEST 2 — Stock update: seller changes quantity 20 -> 5, reflected on both portals', () => {
    const created = seedMaggi(20);
    const updated = upsertSellerProductDemo('store-maggi-corner', 'user-seller-1', {
      id: created.id,
      name: 'Classic Maggi',
      description: 'Steaming hot masala Maggi',
      category_id: 'cat-maggi',
      buying_cost: 14,
      selling_price: 25,
      stock_quantity: 5,
      low_stock_threshold: 5,
      is_available: true,
    });

    expect(updated.stock_quantity).toBe(5);
    expect(toPublicProduct(updated).available_stock).toBe(5);
  });

  it('TEST 3 & 4 — New order reserves stock (5 -> 3) & rejection releases reservation (3 -> 5)', () => {
    const maggi = seedMaggi(5);
    const db = getDemoDb();

    const order = placeOrderDemo({
      customer_id: 'user-customer-1',
      seller_id: 'store-maggi-corner',
      campus_id: 'campus-amrita-amaravati',
      hostel_id: 'hostel-boys',
      block: 'B',
      room_number: '204',
      delivery_instructions: '',
      fulfilment_method: 'delivery',
      payment_method: 'cash',
      items: [{ product_id: maggi.id, quantity: 2 }],
    });

    expect(maggi.reserved_quantity).toBe(2);
    expect(maggi.available_stock).toBe(3);
    expect(db.notifications.some((n) => n.reference_id === order.id)).toBe(true);

    const rejected = transitionOrderStatusDemo({
      order_id: order.id,
      actor_id: 'user-seller-1',
      next_status: 'rejected',
      note: 'Out of gas',
    });

    expect(rejected.status).toBe('rejected');
    expect(maggi.reserved_quantity).toBe(0);
    expect(maggi.available_stock).toBe(5);
  });

  it('TEST 5 & 6 — Completion deducts stock & calculates gross profit; restocking updates weighted-avg cost without mutating past order profit', () => {
    const maggi = seedMaggi(20);
    const beforeAnalytics = computeSellerAnalyticsDemo('store-maggi-corner');

    const order = placeOrderDemo({
      customer_id: 'user-customer-1',
      seller_id: 'store-maggi-corner',
      campus_id: 'campus-amrita-amaravati',
      hostel_id: 'hostel-boys',
      block: 'B',
      room_number: '204',
      delivery_instructions: '',
      fulfilment_method: 'pickup',
      payment_method: 'cash',
      items: [{ product_id: maggi.id, quantity: 2 }],
    });

    transitionOrderStatusDemo({ order_id: order.id, actor_id: 'user-seller-1', next_status: 'accepted' });
    transitionOrderStatusDemo({ order_id: order.id, actor_id: 'user-seller-1', next_status: 'preparing' });
    transitionOrderStatusDemo({ order_id: order.id, actor_id: 'user-seller-1', next_status: 'ready' });
    transitionOrderStatusDemo({ order_id: order.id, actor_id: 'user-seller-1', next_status: 'completed' });

    expect(maggi.stock_quantity).toBe(18);
    expect(maggi.reserved_quantity).toBe(0);

    const afterCompleteAnalytics = computeSellerAnalyticsDemo('store-maggi-corner');
    expect(afterCompleteAnalytics.gross_profit).toBe(beforeAnalytics.gross_profit + 22);

    const { purchase, product: restocked } = recordStockPurchaseDemo({
      seller_id: 'store-maggi-corner',
      product_id: maggi.id,
      supplier_name: 'Metro Cash & Carry',
      quantity: 50,
      total_cost: 1000,
      purchase_date: '2026-11-25',
      actor_id: 'user-seller-1',
    });

    expect(purchase.unit_cost).toBe(20);
    expect(restocked.stock_quantity).toBe(68);
    expect(restocked.average_buying_cost).toBe(18.41);

    const afterRestockAnalytics = computeSellerAnalyticsDemo('store-maggi-corner');
    expect(afterRestockAnalytics.gross_profit).toBe(afterCompleteAnalytics.gross_profit);
  });

  it('TEST 7 — Multiple vendors: prevents mixed-seller checkout', () => {
    const maggi = seedMaggi(10);
    const choco = upsertSellerProductDemo('store-midnight-munchies', 'user-seller-2', {
      name: 'Chocolate',
      description: 'Bar',
      category_id: 'cat-chocolates',
      buying_cost: 25,
      selling_price: 35,
      stock_quantity: 8,
      low_stock_threshold: 5,
      is_available: true,
    });

    expect(() =>
      placeOrderDemo({
        customer_id: 'user-customer-1',
        seller_id: 'store-maggi-corner',
        campus_id: 'campus-amrita-amaravati',
        hostel_id: 'hostel-boys',
        block: 'B',
        room_number: '204',
        delivery_instructions: '',
        fulfilment_method: 'pickup',
        payment_method: 'cash',
        items: [
          { product_id: maggi.id, quantity: 1 },
          { product_id: choco.id, quantity: 1 },
        ],
      })
    ).toThrow(/multiple sellers/i);
  });

  it('TEST 8 — Security: public order strips buying_cost_snapshot & seller product edit rejects cross-seller access', () => {
    const maggi = seedMaggi(10);
    const order = placeOrderDemo({
      customer_id: 'user-customer-1',
      seller_id: 'store-maggi-corner',
      campus_id: 'campus-amrita-amaravati',
      hostel_id: 'hostel-boys',
      block: 'B',
      room_number: '204',
      delivery_instructions: '',
      fulfilment_method: 'pickup',
      payment_method: 'cash',
      items: [{ product_id: maggi.id, quantity: 1 }],
    });

    const publicOrder = toPublicOrder(order);
    expect('buying_cost_snapshot' in (publicOrder.items?.[0] || {})).toBe(false);

    expect(() =>
      upsertSellerProductDemo('store-midnight-munchies', 'user-seller-2', {
        id: maggi.id,
        name: 'Hijack',
        description: '',
        category_id: 'cat-maggi',
        buying_cost: 1,
        selling_price: 2,
        stock_quantity: 10,
        low_stock_threshold: 5,
        is_available: true,
      })
    ).toThrow(/access denied/i);
  });

  it('TEST 9 — UPI verification: submitted UPI reference is awaiting_verification, NOT verified', () => {
    const maggi = seedMaggi(10);
    const order = placeOrderDemo({
      customer_id: 'user-customer-1',
      seller_id: 'store-maggi-corner',
      campus_id: 'campus-amrita-amaravati',
      hostel_id: 'hostel-boys',
      block: 'B',
      room_number: '204',
      delivery_instructions: '',
      fulfilment_method: 'pickup',
      payment_method: 'upi',
      upi_reference: 'UTR9988776655',
      items: [{ product_id: maggi.id, quantity: 1 }],
    });

    expect(order.payment_status).toBe('awaiting_verification');
    expect(order.payment_status).not.toBe('verified');

    const proofOrder = placeOrderDemo({
      customer_id: 'user-customer-1',
      seller_id: 'store-maggi-corner',
      campus_id: 'campus-amrita-amaravati',
      hostel_id: 'hostel-boys',
      block: 'B',
      room_number: '204',
      delivery_instructions: '',
      fulfilment_method: 'pickup',
      payment_method: 'upi',
      payment_proof_url: 'data:image/jpeg;base64,ZmFrZQ==',
      items: [{ product_id: maggi.id, quantity: 1 }],
    });

    expect(proofOrder.payment_status).toBe('awaiting_verification');
    expect(proofOrder.payment_proof_url).toBe('data:image/jpeg;base64,ZmFrZQ==');
  });

  it('TEST 10 — Admin approval: new seller store is pending & hidden until approved', () => {
    const db = getDemoDb();
    const newStore = createSellerStoreDemo({
      owner_id: 'user-seller-pending',
      name: 'Night Owl Momos',
      description: 'Steamed momos',
      campus_id: 'campus-amrita-amaravati',
      hostel_id: 'hostel-boys',
      pickup_location: 'Boys Hostel C-305',
    });

    expect(newStore.approval_status).toBe('pending');
    expect(db.stores.filter((s) => s.approval_status === 'approved').some((s) => s.id === newStore.id)).toBe(false);

    const approved = setStoreApprovalDemo(newStore.id, 'approved', 'user-admin-1', 'Verified student ID');
    expect(approved.approval_status).toBe('approved');
    expect(db.stores.filter((s) => s.approval_status === 'approved').some((s) => s.id === newStore.id)).toBe(true);
  });

  it('TEST 11 — Expired unpaid UPI reservation releases reserved stock automatically', () => {
    const maggi = seedMaggi(20);
    const order = placeOrderDemo({
      customer_id: 'user-customer-1',
      seller_id: 'store-maggi-corner',
      campus_id: 'campus-amrita-amaravati',
      hostel_id: 'hostel-boys',
      block: 'B',
      room_number: '204',
      delivery_instructions: '',
      fulfilment_method: 'pickup',
      payment_method: 'upi',
      upi_reference: '',
      items: [{ product_id: maggi.id, quantity: 4 }],
    });

    expect(maggi.reserved_quantity).toBe(4);
    expect(maggi.available_stock).toBe(16);

    order.expires_at = new Date(Date.now() - 60_000).toISOString();
    const released = releaseExpiredReservationsDemo(Date.now());
    expect(released).toBe(1);
    expect(order.status).toBe('cancelled');
    expect(maggi.reserved_quantity).toBe(0);
    expect(maggi.available_stock).toBe(20);
  });

  it('TEST 12 — Rate limiter & CSV injection sanitizer protect sensitive endpoints and exports', () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);

    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(sanitizeCsvCell('Normal, Text')).toBe('"Normal, Text"');
  });

  it('TEST 13 — Strict hostel filtering: Boys Hostel and Girls Hostel show only their own vendors & products', async () => {
    seedMaggi(15);
    upsertSellerProductDemo('store-midnight-munchies', 'user-seller-2', {
      name: 'Dark Chocolate',
      description: 'Girls hostel snack',
      category_id: 'cat-chocolates',
      buying_cost: 20,
      selling_price: 35,
      stock_quantity: 10,
      low_stock_threshold: 2,
      is_available: true,
    });

    const boysCatalog = await getMarketplaceCatalog({ hostelId: 'hostel-boys' });
    expect(boysCatalog.stores.map((s) => s.id)).toEqual(['store-maggi-corner']);
    expect(boysCatalog.products.map((p) => p.seller_id)).toEqual(['store-maggi-corner']);

    const girlsCatalog = await getMarketplaceCatalog({ hostelId: 'hostel-girls' });
    expect(girlsCatalog.stores.map((s) => s.id)).toEqual(['store-midnight-munchies']);
    expect(girlsCatalog.products.map((p) => p.seller_id)).toEqual(['store-midnight-munchies']);
  });

  it('TEST 14 — Security hardening: duplicate product IDs cannot oversell, delivery zones enforce hostel, XSS/redirect checks work', () => {
    const maggi = seedMaggi(4);

    // Duplicate item IDs in same payload must not bypass stock limit (3 + 3 > 4)
    expect(() =>
      placeOrderDemo({
        customer_id: 'user-customer-1',
        seller_id: 'store-maggi-corner',
        campus_id: 'campus-amrita-amaravati',
        hostel_id: 'hostel-boys',
        block: 'B',
        room_number: '204',
        delivery_instructions: '',
        fulfilment_method: 'pickup',
        payment_method: 'cash',
        items: [
          { product_id: maggi.id, quantity: 3 },
          { product_id: maggi.id, quantity: 3 },
        ],
      })
    ).toThrow(/insufficient stock/i);

    // Delivery with null hostel_id must be rejected when delivery_hostel_ids is restricted
    expect(() =>
      placeOrderDemo({
        customer_id: 'user-customer-1',
        seller_id: 'store-maggi-corner',
        campus_id: 'campus-amrita-amaravati',
        hostel_id: null,
        block: 'B',
        room_number: '204',
        delivery_instructions: '',
        fulfilment_method: 'delivery',
        payment_method: 'cash',
        items: [{ product_id: maggi.id, quantity: 1 }],
      })
    ).toThrow(/service area/i);

    // Pickup order cannot transition to out_for_delivery
    const pickupOrder = placeOrderDemo({
      customer_id: 'user-customer-1',
      seller_id: 'store-maggi-corner',
      campus_id: 'campus-amrita-amaravati',
      hostel_id: 'hostel-boys',
      block: 'B',
      room_number: '204',
      delivery_instructions: '',
      fulfilment_method: 'pickup',
      payment_method: 'cash',
      items: [{ product_id: maggi.id, quantity: 1 }],
    });
    transitionOrderStatusDemo({ order_id: pickupOrder.id, actor_id: 'user-seller-1', next_status: 'accepted' });
    transitionOrderStatusDemo({ order_id: pickupOrder.id, actor_id: 'user-seller-1', next_status: 'preparing' });
    transitionOrderStatusDemo({ order_id: pickupOrder.id, actor_id: 'user-seller-1', next_status: 'ready' });
    expect(() =>
      transitionOrderStatusDemo({
        order_id: pickupOrder.id,
        actor_id: 'user-seller-1',
        next_status: 'out_for_delivery',
      })
    ).toThrow(/pickup/i);

    // Image URL / SVG XSS & Open Redirect & CSV quoted parsing checks
    expect(isSafeImageUrl('data:image/jpeg;base64,/9j/4AAQ')).toBe(true);
    expect(isSafeImageUrl('https://cdn.example.com/photo.png')).toBe(true);
    expect(isSafeImageUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isSafeImageUrl('javascript:alert(1)')).toBe(false);

    expect(safeRedirectPath('/checkout')).toBe('/checkout');
    expect(safeRedirectPath('https://evil.com')).toBe('/');
    expect(safeRedirectPath('//evil.com')).toBe('/');

    expect(parseCsvLine('"Hot, Spicy Maggi",maggi,14,25,10,5,"Cheese, chili"')).toEqual([
      'Hot, Spicy Maggi',
      'maggi',
      '14',
      '25',
      '10',
      '5',
      'Cheese, chili',
    ]);
  });

  it('TEST 15 — WhatsApp / text menu parser extracts snacks & categories while ignoring room/note/contact noise', () => {
    const raw = `
      Kashyap Aids Jr
      RNo. 623 Ai Ds
      Night snacks available

      * Red Lay's
      * Dark Green Lay's - ₹20
      * Light Green Lay's
      * Kurkure Masala Munch (x15) Rs 20
      * Munch Max
      * Jim Jam biscuit
      * Pepsi

      Note: Noodles new stock will be available Tomorrow
      Rno. 622
      Contact:
      9892490593
      7987019255 Edited 11:03 pm
    `;

    const items = parseWhatsappMenuText(raw, {
      defaultSellingPrice: 25,
      defaultBuyingCost: 15,
      defaultStock: 10,
    });

    expect(items.map((i) => i.name)).toEqual([
      "Red Lay's",
      "Dark Green Lay's",
      "Light Green Lay's",
      'Kurkure Masala Munch',
      'Munch Max',
      'Jim Jam biscuit',
      'Pepsi',
    ]);
    expect(items.find((i) => i.name === "Dark Green Lay's")?.selling_price).toBe(20);
    expect(items.find((i) => i.name === 'Kurkure Masala Munch')?.stock_quantity).toBe(15);
    expect(items.find((i) => i.name === 'Kurkure Masala Munch')?.selling_price).toBe(20);
    expect(items.find((i) => i.name === 'Munch Max')?.category).toBe('chocolates');
    expect(items.find((i) => i.name === 'Pepsi')?.category).toBe('drinks');
    expect(items.find((i) => i.name === "Red Lay's")?.category).toBe('snacks');
    expect(items.find((i) => i.name === "Red Lay's")?.selling_price).toBe(25);
  });

  it('TEST 16 — Developer Coffee requires screenshot, optional unique UTR, and admin verification', () => {
    const sampleProof = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAoMBgQmR2S8AAAAASUVORK5CYII=';

    expect(() =>
      recordCoffeeSupportDemo({
        supporter_name: 'Arjun',
        coffee_type: 'espresso',
        cups: 1,
        payment_proof_url: '',
      })
    ).toThrow(/screenshot/i);

    const first = recordCoffeeSupportDemo({
      supporter_name: 'Arjun',
      hostel_tag: 'Boys Hostel',
      coffee_type: 'espresso',
      cups: 2,
      payment_proof_url: sampleProof,
      game_score: 145,
      note: 'Great app!',
    });
    expect(first.entry.status).toBe('pending');
    expect(first.entry.amount_inr).toBe(50);
    // Pending entries are NOT counted publicly until verified
    expect(first.summary.total_cups).toBe(0);
    expect(first.summary.pending_count).toBe(1);

    const second = recordCoffeeSupportDemo({
      supporter_name: 'Riya',
      hostel_tag: 'Girls Hostel',
      coffee_type: 'midnight_fuel',
      cups: 3,
      upi_reference: 'UTR999',
      payment_proof_url: sampleProof,
      game_score: 0,
      note: 'Midnight coding fuel!',
    });
    expect(second.entry.amount_inr).toBe(99 * 3);

    // Duplicate UTR blocked while non-rejected
    expect(() =>
      recordCoffeeSupportDemo({
        supporter_name: 'Copycat',
        coffee_type: 'espresso',
        cups: 1,
        upi_reference: 'utr999',
        payment_proof_url: sampleProof,
      })
    ).toThrow(/already been submitted/i);

    verifyCoffeeSupportDemo(first.entry.id, 'verified', 'user-admin-1');
    verifyCoffeeSupportDemo(second.entry.id, 'verified', 'user-admin-1');

    const summary = getCoffeeSupportSummaryDemo();
    expect(summary.total_cups).toBe(5);
    expect(summary.total_supporters).toBe(2);
    expect(summary.pending_count).toBe(0);
    expect(summary.total_amount_inr).toBe(50 + 297);
    expect(summary.top_supporters[0].supporter_name).toBe('Riya');
    expect(summary.top_supporters[0].total_cups).toBe(3);
    // Public entries must not leak proof URLs or UTRs
    expect('payment_proof_url' in summary.entries[0]).toBe(false);
    expect('upi_reference' in summary.entries[0]).toBe(false);
  });

  it('TEST 17 — Customer can pay pending/cash order via UPI with screenshot inside Order section', () => {
    seedMaggi(20);
    const store = getDemoDb().stores.find((s) => s.id === 'store-maggi-corner')!;
    store.upi_qr_url = 'https://example.com/seller-qr.png';

    const order = placeOrderDemo({
      customer_id: 'user-customer-1',
      seller_id: 'store-maggi-corner',
      campus_id: 'campus-amrita-amaravati',
      hostel_id: 'hostel-boys',
      block: 'B',
      room_number: '204',
      delivery_instructions: '',
      fulfilment_method: 'pickup',
      payment_method: 'cash',
      items: [{ product_id: getDemoDb().products[0].id, quantity: 1 }],
    });
    expect(order.payment_status).toBe('cash_pending');

    const proof = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAoMBgQmR2S8AAAAASUVORK5CYII=';

    expect(() =>
      submitOrderUpiPaymentDemo({
        order_id: order.id,
        customer_id: 'user-customer-1',
        payment_proof_url: '',
      })
    ).toThrow(/screenshot/i);

    const updated = submitOrderUpiPaymentDemo({
      order_id: order.id,
      customer_id: 'user-customer-1',
      payment_proof_url: proof,
    });
    expect(updated.payment_method).toBe('upi');
    expect(updated.payment_status).toBe('awaiting_verification');
    expect(updated.payment_proof_url).toBe(proof);
  });

  it('TEST 18 — Initial Platform Admin bootstrap locks after first admin exists', () => {
    const db = getDemoDb();
    db.profiles = db.profiles.filter((p) => p.role !== 'platform_admin');

    const admin = bootstrapInitialAdminDemo({
      email: 'owner@hostelbites.in',
      password: 'StrongPassword123',
      full_name: 'Site Owner',
    });
    expect(admin.role).toBe('platform_admin');
    expect(verifyPassword('StrongPassword123', getDemoDb().passwords['owner@hostelbites.in'])).toBe(true);

    expect(() =>
      bootstrapInitialAdminDemo({
        email: 'attacker@hostelbites.in',
        password: 'OtherPassword123',
        full_name: 'Second Admin',
      })
    ).toThrow(/already configured/i);
  });
});
