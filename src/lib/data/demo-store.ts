import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'events';
import {
  AdminAuditLog,
  Campus,
  Category,
  CoffeeSupportEntry,
  CoffeeSupportSummary,
  CoffeeTopSupporter,
  CoffeeType,
  CoffeeVerificationStatus,
  FulfilmentMethod,
  Hostel,
  InventoryEvent,
  NotificationItem,
  Order,
  OrderItemSeller,
  OrderStatus,
  PaymentMethod,
  PlatformSettings,
  Profile,
  PublicCoffeeSupportEntry,
  SellerAnalyticsSummary,
  SellerExpense,
  SellerProduct,
  SellerStore,
  StockPurchase,
  StoreApprovalStatus,
  SupportTicket,
} from '@/types/domain';
import { COFFEE_MENU } from '@/lib/coffee-menu';
import { slugify } from '@/lib/utils';

export interface DemoDatabase {
  campuses: Campus[];
  hostels: Hostel[];
  categories: Category[];
  profiles: Profile[];
  passwords: Record<string, string>;
  stores: SellerStore[];
  products: SellerProduct[];
  orders: Order[];
  inventoryEvents: InventoryEvent[];
  stockPurchases: StockPurchase[];
  expenses: SellerExpense[];
  tickets: SupportTicket[];
  auditLogs: AdminAuditLog[];
  notifications: NotificationItem[];
  coffeeSupports: CoffeeSupportEntry[];
  settings: PlatformSettings;
}

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_acceptance: ['accepted', 'rejected', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['out_for_delivery', 'completed'],
  out_for_delivery: ['completed'],
  completed: [],
  rejected: [],
  cancelled: [],
};

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

function createSeedDatabase(): DemoDatabase {
  const campuses: Campus[] = [
    { id: 'campus-amrita-amaravati', name: 'Amrita Amaravati Campus', code: 'AVV-AMT', city: 'Amaravati', is_active: true },
  ];

  const hostels: Hostel[] = [
    { id: 'hostel-boys', campus_id: 'campus-amrita-amaravati', name: 'Boys Hostel', code: 'BOYS', blocks: ['A', 'B', 'C', 'D'], is_active: true },
    { id: 'hostel-girls', campus_id: 'campus-amrita-amaravati', name: 'Girls Hostel', code: 'GIRLS', blocks: ['A', 'B', 'C', 'D'], is_active: true },
  ];

  const categories: Category[] = [
    { id: 'cat-maggi', name: 'Maggi', slug: 'maggi', icon: 'flame', sort_order: 1, is_active: true },
    { id: 'cat-snacks', name: 'Snacks', slug: 'snacks', icon: 'cookie', sort_order: 2, is_active: true },
    { id: 'cat-drinks', name: 'Drinks', slug: 'drinks', icon: 'cup-soda', sort_order: 3, is_active: true },
    { id: 'cat-chocolates', name: 'Chocolates', slug: 'chocolates', icon: 'candy', sort_order: 4, is_active: true },
    { id: 'cat-quick-bites', name: 'Quick bites', slug: 'quick-bites', icon: 'sandwich', sort_order: 5, is_active: true },
    { id: 'cat-other', name: 'Other food', slug: 'other-food', icon: 'utensils', sort_order: 6, is_active: true },
  ];

  const settings: PlatformSettings = {
    platform_name: 'HostelBites',
    default_commission_rate: 5,
    reservation_expiry_minutes: 15,
    allow_seller_self_registration: true,
    support_email: 'support@hostelbites.in',
    support_phone: '+91 90000 00000',
    developer_name: 'HostelBites Dev',
    developer_upi_id: 'hr.dev@ptyes',
  };

  return {
    campuses,
    hostels,
    categories,
    profiles: [],
    passwords: {},
    stores: [],
    products: [],
    orders: [],
    inventoryEvents: [],
    stockPurchases: [],
    expenses: [],
    tickets: [],
    auditLogs: [],
    notifications: [],
    coffeeSupports: [],
    settings,
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string | undefined): boolean {
  if (!stored) return false;
  if (stored.startsWith('scrypt:')) {
    const [, salt, hex] = stored.split(':');
    if (!salt || !hex) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const target = Buffer.from(hex, 'hex');
    return derived.length === target.length && crypto.timingSafeEqual(derived, target);
  }
  return stored === password;
}

const DATA_FILE_PATH = path.join(process.cwd(), '.data', 'hostelbites-db.json');
const TMP_DATA_FILE_PATH = path.join(os.tmpdir(), 'hostelbites', 'hostelbites-db.json');

function isTestEnv(): boolean {
  return Boolean(process.env.VITEST || process.env.NODE_ENV === 'test');
}

function ensureConfiguredAdmin(db: DemoDatabase): void {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) return;

  const existing = db.profiles.find((p) => p.email.toLowerCase() === adminEmail);
  if (!existing) {
    db.profiles.push({
      id: 'user-platform-admin',
      email: adminEmail,
      full_name: process.env.ADMIN_NAME?.trim() || 'Platform Admin',
      phone: '+91 90000 00000',
      role: 'platform_admin',
      default_campus_id: db.campuses[0]?.id || null,
      default_hostel_id: null,
      default_block: '',
      default_room: '',
      is_restricted: false,
      restriction_reason: '',
      created_at: new Date().toISOString(),
    });
    db.passwords[adminEmail] = hashPassword(adminPassword);
  } else if (
    existing.role === 'platform_admin' &&
    !verifyPassword(adminPassword, db.passwords[adminEmail])
  ) {
    db.passwords[adminEmail] = hashPassword(adminPassword);
  }
}

export function bootstrapInitialAdminDemo(input: {
  email: string;
  password: string;
  full_name: string;
}): Profile {
  const db = getDemoDb();
  if (db.profiles.some((p) => p.role === 'platform_admin')) {
    throw new Error('Platform Admin is already configured');
  }
  const normalizedEmail = input.email.trim().toLowerCase();
  if (db.profiles.some((p) => p.email.toLowerCase() === normalizedEmail)) {
    throw new Error('An account with this email already exists');
  }
  const profile: Profile = {
    id: 'user-platform-admin',
    email: normalizedEmail,
    full_name: input.full_name.trim(),
    phone: '+91 90000 00000',
    role: 'platform_admin',
    default_campus_id: db.campuses[0]?.id || null,
    default_hostel_id: null,
    default_block: '',
    default_room: '',
    is_restricted: false,
    restriction_reason: '',
    created_at: new Date().toISOString(),
  };
  db.profiles.push(profile);
  db.passwords[normalizedEmail] = hashPassword(input.password);
  persistDemoDb();
  return profile;
}

function writeDbFile(filePath: string, payload: string): boolean {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, payload, 'utf8');
    return true;
  } catch {
    return false;
  }
}

export function persistDemoDb(): void {
  if (isTestEnv() || !globalForDemo.__hostelbitesDemoDb) return;
  const serialized = JSON.stringify(globalForDemo.__hostelbitesDemoDb, null, 2);
  if (!writeDbFile(DATA_FILE_PATH, serialized)) {
    writeDbFile(TMP_DATA_FILE_PATH, serialized);
  }
}

const globalForDemo = globalThis as unknown as {
  __hostelbitesDemoDb?: DemoDatabase;
  __hostelbitesEmitter?: EventEmitter;
};

function readDbFile(filePath: string): DemoDatabase | null {
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as DemoDatabase;
    if (parsed && Array.isArray(parsed.campuses) && Array.isArray(parsed.hostels)) {
      if (!Array.isArray(parsed.coffeeSupports)) {
        parsed.coffeeSupports = [];
      }
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export function getDemoDb(): DemoDatabase {
  if (!globalForDemo.__hostelbitesDemoDb) {
    const loaded = isTestEnv()
      ? null
      : readDbFile(DATA_FILE_PATH) || readDbFile(TMP_DATA_FILE_PATH);
    globalForDemo.__hostelbitesDemoDb = loaded || createSeedDatabase();
    ensureConfiguredAdmin(globalForDemo.__hostelbitesDemoDb);
  }
  return globalForDemo.__hostelbitesDemoDb;
}

export function resetDemoDb(): DemoDatabase {
  globalForDemo.__hostelbitesDemoDb = createSeedDatabase();
  ensureConfiguredAdmin(globalForDemo.__hostelbitesDemoDb);
  return globalForDemo.__hostelbitesDemoDb;
}

export function getDemoEmitter(): EventEmitter {
  if (!globalForDemo.__hostelbitesEmitter) {
    globalForDemo.__hostelbitesEmitter = new EventEmitter();
    globalForDemo.__hostelbitesEmitter.setMaxListeners(100);
  }
  return globalForDemo.__hostelbitesEmitter;
}

export function emitRealtimeEvent(channel: string, payload: Record<string, unknown>) {
  getDemoEmitter().emit('realtime', {
    channel,
    payload,
    timestamp: new Date().toISOString(),
  });
}

// ============================================================================
// Core Atomic Business Operations (Demo Mode + Unit Testable)
// ============================================================================

export function placeOrderDemo(input: {
  customer_id: string;
  seller_id: string;
  campus_id: string | null;
  hostel_id: string | null;
  block: string;
  room_number: string;
  delivery_instructions: string;
  fulfilment_method: FulfilmentMethod;
  payment_method: PaymentMethod;
  upi_reference?: string;
  payment_proof_url?: string;
  items: Array<{ product_id: string; quantity: number; expected_price?: number }>;
}): Order {
  const db = getDemoDb();
  const customer = db.profiles.find((p) => p.id === input.customer_id);
  if (!customer) throw new Error('Customer account not found');
  if (customer.is_restricted) throw new Error('Your account is restricted from placing orders');

  const store = db.stores.find((s) => s.id === input.seller_id);
  if (!store) throw new Error('Seller store not found');
  if (store.approval_status !== 'approved') throw new Error('Seller store is not approved');
  if (!store.is_open || store.is_paused) throw new Error('Store is currently closed or paused');

  if (input.fulfilment_method === 'pickup' && !store.pickup_enabled) {
    throw new Error('Pickup is not enabled for this store');
  }
  if (input.fulfilment_method === 'delivery') {
    if (!store.delivery_enabled) throw new Error('Delivery is not enabled for this store');
    if (store.delivery_hostel_ids && store.delivery_hostel_ids.length > 0) {
      if (!input.hostel_id || !store.delivery_hostel_ids.includes(input.hostel_id)) {
        throw new Error('Delivery address is outside this seller’s service area');
      }
    }
  }

  if (!input.items || input.items.length === 0) {
    throw new Error('Cart is empty');
  }

  // Merge duplicate product_ids so stock checks reflect total requested quantity
  const mergedItems = new Map<string, { product_id: string; quantity: number; expected_price?: number }>();
  for (const item of input.items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error('Invalid item quantity');
    }
    const existing = mergedItems.get(item.product_id);
    if (existing) {
      existing.quantity += item.quantity;
      if (item.expected_price !== undefined) existing.expected_price = item.expected_price;
    } else {
      mergedItems.set(item.product_id, { ...item });
    }
  }

  // Validate all items first before mutating (atomic rollback semantics)
  const resolvedItems: Array<{ product: SellerProduct; quantity: number }> = [];
  let subtotal = 0;

  for (const item of mergedItems.values()) {
    const product = db.products.find((p) => p.id === item.product_id);
    if (!product) throw new Error('Product not found');
    if (product.seller_id !== store.id) {
      throw new Error('Cannot mix products from multiple sellers in one order');
    }
    if (!product.is_available) {
      throw new Error(`Product "${product.name}" is currently unavailable`);
    }
    if (item.expected_price !== undefined && item.expected_price !== product.selling_price) {
      throw new Error(`Price for "${product.name}" changed from ₹${item.expected_price} to ₹${product.selling_price}. Please review your cart.`);
    }
    const available = product.stock_quantity - product.reserved_quantity;
    if (available < item.quantity) {
      throw new Error(`Insufficient stock for "${product.name}". Only ${available} left.`);
    }
    resolvedItems.push({ product, quantity: item.quantity });
    subtotal += product.selling_price * item.quantity;
  }

  if (subtotal < store.min_order_amount) {
    throw new Error(`Minimum order amount for ${store.name} is ₹${store.min_order_amount}`);
  }

  const deliveryFee = input.fulfilment_method === 'delivery' ? store.delivery_fee : 0;
  const total = subtotal + deliveryFee;
  const nowIso = new Date().toISOString();
  const orderId = uid('order');
  const orderNumber = `HB-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  // Reserve inventory atomically
  const orderItems: OrderItemSeller[] = [];
  for (const { product, quantity } of resolvedItems) {
    const prevReserved = product.reserved_quantity;
    product.reserved_quantity += quantity;
    product.available_stock = Math.max(0, product.stock_quantity - product.reserved_quantity);
    product.updated_at = nowIso;

    db.inventoryEvents.unshift({
      id: uid('inv'),
      product_id: product.id,
      product_name: product.name,
      seller_id: store.id,
      event_type: 'order_reservation',
      quantity_delta: -quantity,
      previous_stock: product.stock_quantity,
      new_stock: product.stock_quantity,
      previous_reserved: prevReserved,
      new_reserved: product.reserved_quantity,
      reference_id: orderId,
      note: `Reserved for ${orderNumber}`,
      created_by: customer.id,
      created_at: nowIso,
    });

    orderItems.push({
      id: uid('oi'),
      order_id: orderId,
      product_id: product.id,
      product_name_snapshot: product.name,
      selling_price_snapshot: product.selling_price,
      buying_cost_snapshot: product.average_buying_cost,
      quantity,
      line_total: product.selling_price * quantity,
    });
  }

  const upiRef = (input.upi_reference || '').trim();
  const paymentProof = (input.payment_proof_url || '').trim();
  const paymentStatus =
    input.payment_method === 'upi'
      ? upiRef || paymentProof
        ? 'awaiting_verification'
        : 'pending'
      : 'cash_pending';

  const hostel = db.hostels.find((h) => h.id === input.hostel_id);

  const order: Order = {
    id: orderId,
    order_number: orderNumber,
    customer_id: customer.id,
    customer_name: customer.full_name,
    customer_phone: customer.phone,
    seller_id: store.id,
    seller_name: store.name,
    seller_slug: store.slug,
    campus_id: input.campus_id,
    hostel_id: input.hostel_id,
    hostel_name: hostel?.name || '',
    block: input.block,
    room_number: input.room_number,
    delivery_instructions: input.delivery_instructions,
    fulfilment_method: input.fulfilment_method,
    status: 'pending_acceptance',
    rejection_reason: '',
    subtotal,
    delivery_fee: deliveryFee,
    discount: 0,
    total,
    payment_method: input.payment_method,
    payment_status: paymentStatus,
    upi_reference: upiRef,
    payment_proof_url: paymentProof,
    estimated_prep_minutes: store.prep_time_minutes,
    expires_at: new Date(Date.now() + db.settings.reservation_expiry_minutes * 60000).toISOString(),
    is_demo: false,
    created_at: nowIso,
    updated_at: nowIso,
    items: orderItems,
    events: [
      {
        id: uid('ev'),
        order_id: orderId,
        from_status: null,
        to_status: 'pending_acceptance',
        changed_by: customer.id,
        note: 'Order placed by customer',
        created_at: nowIso,
      },
    ],
  };

  db.orders.unshift(order);

  // Notify seller
  db.notifications.unshift({
    id: uid('notif'),
    user_id: store.owner_id,
    title: `New Order ${orderNumber}`,
    body: `${customer.full_name} placed an order worth ₹${total}`,
    type: 'new_order',
    reference_id: orderId,
    is_read: false,
    created_at: nowIso,
  });

  emitRealtimeEvent('orders', { type: 'order_created', orderId, sellerId: store.id, customerId: customer.id });
  emitRealtimeEvent('products', { type: 'stock_updated', sellerId: store.id });
  persistDemoDb();

  return order;
}

export function transitionOrderStatusDemo(input: {
  order_id: string;
  actor_id: string;
  next_status: OrderStatus;
  note?: string;
}): Order {
  const db = getDemoDb();
  const order = db.orders.find((o) => o.id === input.order_id);
  if (!order) throw new Error('Order not found');

  const allowed = VALID_TRANSITIONS[order.status] || [];
  if (!allowed.includes(input.next_status)) {
    throw new Error(`Invalid status transition from "${order.status}" to "${input.next_status}"`);
  }
  if (input.next_status === 'out_for_delivery' && order.fulfilment_method === 'pickup') {
    throw new Error('Pickup orders cannot be marked out for delivery');
  }

  const nowIso = new Date().toISOString();
  const items = (order.items || []) as OrderItemSeller[];

  // Release reserved stock on rejection or cancellation
  if (input.next_status === 'rejected' || input.next_status === 'cancelled') {
    for (const item of items) {
      const product = db.products.find((p) => p.id === item.product_id);
      if (product) {
        const prevRes = product.reserved_quantity;
        product.reserved_quantity = Math.max(0, product.reserved_quantity - item.quantity);
        product.available_stock = Math.max(0, product.stock_quantity - product.reserved_quantity);
        product.updated_at = nowIso;

        db.inventoryEvents.unshift({
          id: uid('inv'),
          product_id: product.id,
          product_name: product.name,
          seller_id: order.seller_id,
          event_type: 'order_cancellation',
          quantity_delta: item.quantity,
          previous_stock: product.stock_quantity,
          new_stock: product.stock_quantity,
          previous_reserved: prevRes,
          new_reserved: product.reserved_quantity,
          reference_id: order.id,
          note: `Released reservation (${input.next_status}) for ${order.order_number}`,
          created_by: input.actor_id,
          created_at: nowIso,
        });
      }
    }
    if (input.next_status === 'rejected') {
      order.rejection_reason = input.note || 'Rejected by seller';
    }
  }

  // Permanently deduct stock on completion
  if (input.next_status === 'completed') {
    for (const item of items) {
      const product = db.products.find((p) => p.id === item.product_id);
      if (product) {
        const prevStock = product.stock_quantity;
        const prevRes = product.reserved_quantity;
        product.stock_quantity = Math.max(0, product.stock_quantity - item.quantity);
        product.reserved_quantity = Math.max(0, product.reserved_quantity - item.quantity);
        product.available_stock = Math.max(0, product.stock_quantity - product.reserved_quantity);
        product.updated_at = nowIso;

        db.inventoryEvents.unshift({
          id: uid('inv'),
          product_id: product.id,
          product_name: product.name,
          seller_id: order.seller_id,
          event_type: 'order_completion',
          quantity_delta: -item.quantity,
          previous_stock: prevStock,
          new_stock: product.stock_quantity,
          previous_reserved: prevRes,
          new_reserved: product.reserved_quantity,
          reference_id: order.id,
          note: `Completed order ${order.order_number}`,
          created_by: input.actor_id,
          created_at: nowIso,
        });
      }
    }
    const store = db.stores.find((s) => s.id === order.seller_id);
    if (store) store.total_orders += 1;
  }

  const prevStatus = order.status;
  order.status = input.next_status;
  order.updated_at = nowIso;
  order.events = order.events || [];
  order.events.push({
    id: uid('ev'),
    order_id: order.id,
    from_status: prevStatus,
    to_status: input.next_status,
    changed_by: input.actor_id,
    note: input.note || `Moved to ${input.next_status}`,
    created_at: nowIso,
  });

  emitRealtimeEvent('orders', {
    type: 'order_updated',
    orderId: order.id,
    status: order.status,
    sellerId: order.seller_id,
    customerId: order.customer_id,
  });
  emitRealtimeEvent('products', { type: 'stock_updated', sellerId: order.seller_id });
  persistDemoDb();

  return order;
}

export function recordStockPurchaseDemo(input: {
  seller_id: string;
  product_id: string;
  supplier_name: string;
  quantity: number;
  total_cost: number;
  purchase_date: string;
  notes?: string;
  actor_id: string;
}): { purchase: StockPurchase; product: SellerProduct } {
  const db = getDemoDb();
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
    throw new Error('Purchase quantity must be a positive integer');
  }
  if (input.total_cost < 0) {
    throw new Error('Total cost cannot be negative');
  }

  const product = db.products.find(
    (p) => p.id === input.product_id && p.seller_id === input.seller_id
  );
  if (!product) throw new Error('Product not found for this seller');

  const unitCost = Number((input.total_cost / input.quantity).toFixed(2));
  const oldStock = product.stock_quantity;
  const oldAvg = product.average_buying_cost;
  const newStock = oldStock + input.quantity;
  const newAvgCost =
    newStock > 0
      ? Number((((oldStock * oldAvg) + (input.quantity * unitCost)) / newStock).toFixed(2))
      : unitCost;

  const nowIso = new Date().toISOString();
  const purchase: StockPurchase = {
    id: uid('pur'),
    seller_id: input.seller_id,
    product_id: product.id,
    product_name: product.name,
    supplier_name: input.supplier_name || 'Local Wholesaler',
    quantity: input.quantity,
    total_cost: input.total_cost,
    unit_cost: unitCost,
    purchase_date: input.purchase_date || nowIso.slice(0, 10),
    notes: input.notes || '',
    created_by: input.actor_id,
    created_at: nowIso,
  };

  db.stockPurchases.unshift(purchase);

  product.stock_quantity = newStock;
  product.buying_cost = unitCost;
  product.average_buying_cost = newAvgCost;
  product.available_stock = Math.max(0, newStock - product.reserved_quantity);
  product.updated_at = nowIso;

  db.inventoryEvents.unshift({
    id: uid('inv'),
    product_id: product.id,
    product_name: product.name,
    seller_id: input.seller_id,
    event_type: 'purchase_restock',
    quantity_delta: input.quantity,
    previous_stock: oldStock,
    new_stock: newStock,
    previous_reserved: product.reserved_quantity,
    new_reserved: product.reserved_quantity,
    reference_id: purchase.id,
    note: `Restocked ${input.quantity} units @ ₹${unitCost}/unit from ${purchase.supplier_name}`,
    created_by: input.actor_id,
    created_at: nowIso,
  });

  emitRealtimeEvent('products', { type: 'stock_updated', sellerId: input.seller_id });
  persistDemoDb();

  return { purchase, product };
}

export function computeAnalyticsFromData(
  sellerOrders: Order[],
  sellerProducts: SellerProduct[],
  sellerExpenses: SellerExpense[]
): SellerAnalyticsSummary {
  const completedOrders = sellerOrders.filter((o) => o.status === 'completed');

  const now = Date.now();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();
  const weekMs = now - 7 * 86400 * 1000;
  const monthMs = now - 30 * 86400 * 1000;

  let todaySales = 0;
  let weeklySales = 0;
  let monthlySales = 0;
  let cogs = 0;

  const productStats = new Map<string, { product_id: string; name: string; units_sold: number; revenue: number; profit: number }>();

  for (const order of completedOrders) {
    const createdMs = new Date(order.created_at).getTime();
    if (createdMs >= todayMs) todaySales += order.subtotal;
    if (createdMs >= weekMs) weeklySales += order.subtotal;
    if (createdMs >= monthMs) monthlySales += order.subtotal;

    for (const item of (order.items || []) as OrderItemSeller[]) {
      const itemCost = item.buying_cost_snapshot * item.quantity;
      const itemProfit = item.line_total - itemCost;
      cogs += itemCost;

      const existing = productStats.get(item.product_id) || {
        product_id: item.product_id,
        name: item.product_name_snapshot,
        units_sold: 0,
        revenue: 0,
        profit: 0,
      };
      existing.units_sold += item.quantity;
      existing.revenue += item.line_total;
      existing.profit += itemProfit;
      productStats.set(item.product_id, existing);
    }
  }

  const totalRevenue = completedOrders.reduce((acc, o) => acc + o.subtotal, 0);
  const grossProfit = Number((totalRevenue - cogs).toFixed(2));
  const grossMarginPct = totalRevenue > 0 ? Number(((grossProfit / totalRevenue) * 100).toFixed(1)) : 0;
  const totalExpenses = sellerExpenses.reduce((acc, e) => acc + e.amount, 0);
  const netProfit = Number((grossProfit - totalExpenses).toFixed(2));
  const inventoryValue = Number(
    sellerProducts.reduce((acc, p) => acc + p.stock_quantity * p.average_buying_cost, 0).toFixed(2)
  );

  const todayOrders = sellerOrders.filter((o) => new Date(o.created_at).getTime() >= todayMs).length;
  const pendingOrders = sellerOrders.filter((o) => o.status === 'pending_acceptance').length;
  const activeOrders = sellerOrders.filter((o) =>
    ['accepted', 'preparing', 'ready', 'out_for_delivery'].includes(o.status)
  ).length;
  const averageOrderValue =
    completedOrders.length > 0 ? Number((totalRevenue / completedOrders.length).toFixed(2)) : 0;

  const lowStockProducts = sellerProducts.filter(
    (p) => p.available_stock <= p.low_stock_threshold
  );

  const bestselling = Array.from(productStats.values()).sort((a, b) => b.units_sold - a.units_sold);
  const soldIds = new Set(productStats.keys());
  const slowMoving = sellerProducts.filter((p) => !soldIds.has(p.id));

  return {
    today_sales: Number(todaySales.toFixed(2)),
    weekly_sales: Number(weeklySales.toFixed(2)),
    monthly_sales: Number(monthlySales.toFixed(2)),
    total_completed_orders: completedOrders.length,
    today_orders: todayOrders,
    pending_orders: pendingOrders,
    active_orders: activeOrders,
    average_order_value: averageOrderValue,
    cogs: Number(cogs.toFixed(2)),
    gross_profit: grossProfit,
    gross_margin_pct: grossMarginPct,
    total_expenses: Number(totalExpenses.toFixed(2)),
    net_profit: netProfit,
    inventory_value: inventoryValue,
    low_stock_products: lowStockProducts,
    bestselling_products: bestselling.slice(0, 5),
    slow_moving_products: slowMoving.slice(0, 5),
  };
}

export function computeSellerAnalyticsDemo(sellerId: string): SellerAnalyticsSummary {
  const db = getDemoDb();
  const sellerOrders = db.orders.filter((o) => o.seller_id === sellerId);
  const sellerProducts = db.products.filter((p) => p.seller_id === sellerId);
  const sellerExpenses = db.expenses.filter((e) => e.seller_id === sellerId);
  return computeAnalyticsFromData(sellerOrders, sellerProducts, sellerExpenses);
}

export function releaseExpiredReservationsDemo(nowMs = Date.now()): number {
  const db = getDemoDb();
  let released = 0;
  for (const order of db.orders) {
    if (
      order.status === 'pending_acceptance' &&
      order.payment_method === 'upi' &&
      order.payment_status === 'pending' &&
      order.expires_at &&
      new Date(order.expires_at).getTime() < nowMs
    ) {
      transitionOrderStatusDemo({
        order_id: order.id,
        actor_id: 'system',
        next_status: 'cancelled',
        note: 'Auto-cancelled: unpaid reservation expired',
      });
      released += 1;
    }
  }
  return released;
}

export function createSellerStoreDemo(input: {
  owner_id: string;
  name: string;
  description: string;
  campus_id: string | null;
  hostel_id: string | null;
  pickup_location: string;
  upi_id?: string;
  upi_qr_url?: string;
}): SellerStore {
  const db = getDemoDb();
  const baseSlug = slugify(input.name) || 'store';
  let slug = baseSlug;
  let idx = 1;
  while (db.stores.some((s) => s.slug === slug)) {
    slug = `${baseSlug}-${idx++}`;
  }

  const nowIso = new Date().toISOString();
  const store: SellerStore = {
    id: uid('store'),
    owner_id: input.owner_id,
    name: input.name,
    slug,
    description: input.description,
    logo_url: '',
    banner_url: '',
    campus_id: input.campus_id,
    hostel_id: input.hostel_id,
    pickup_location: input.pickup_location,
    approval_status: 'pending',
    is_open: false,
    is_paused: false,
    prep_time_minutes: 15,
    min_order_amount: 20,
    pickup_enabled: true,
    delivery_enabled: true,
    delivery_fee: 10,
    order_capacity: 20,
    commission_rate: db.settings.default_commission_rate,
    upi_id: input.upi_id || '',
    upi_qr_url: input.upi_qr_url || '',
    operating_hours: { open: '18:00', close: '03:00' },
    rating: 5.0,
    total_orders: 0,
    delivery_hostel_ids: input.hostel_id ? [input.hostel_id] : [],
    is_demo: false,
    created_at: nowIso,
    updated_at: nowIso,
  };

  db.stores.push(store);
  emitRealtimeEvent('stores', { type: 'store_registered', storeId: store.id });
  persistDemoDb();
  return store;
}

export function setStoreApprovalDemo(
  storeId: string,
  status: StoreApprovalStatus,
  adminId: string,
  note?: string
): SellerStore {
  const db = getDemoDb();
  const store = db.stores.find((s) => s.id === storeId);
  if (!store) throw new Error('Store not found');

  store.approval_status = status;
  if (status === 'approved') {
    store.is_open = true;
  } else if (status === 'suspended' || status === 'rejected') {
    store.is_open = false;
  }
  store.updated_at = new Date().toISOString();

  db.auditLogs.unshift({
    id: uid('audit'),
    actor_id: adminId,
    action: `store_${status}`,
    entity_type: 'seller_store',
    entity_id: store.id,
    details: { store_name: store.name, note: note || '' },
    created_at: new Date().toISOString(),
  });

  emitRealtimeEvent('stores', { type: 'store_updated', storeId: store.id, approval_status: status });
  persistDemoDb();
  return store;
}

function toPublicCoffeeEntry(entry: CoffeeSupportEntry): PublicCoffeeSupportEntry {
  return {
    id: entry.id,
    supporter_name: entry.supporter_name,
    hostel_tag: entry.hostel_tag,
    coffee_type: entry.coffee_type,
    cups: entry.cups,
    amount_inr: entry.amount_inr,
    support_mode: entry.support_mode,
    status: entry.status ?? 'verified',
    verified_at: entry.verified_at ?? null,
    game_score: entry.game_score,
    note: entry.note,
    created_at: entry.created_at,
  };
}

export function getCoffeeSupportSummaryDemo(): CoffeeSupportSummary {
  const db = getDemoDb();
  const allEntries = db.coffeeSupports || [];
  const verifiedEntries = allEntries.filter((e) => (e.status ?? 'verified') === 'verified');
  const pendingCount = allEntries.filter((e) => e.status === 'pending').length;

  let totalCups = 0;
  let totalAmountInr = 0;
  const distinctSupporters = new Set<string>();
  const leaderboard = new Map<string, CoffeeTopSupporter>();

  for (const entry of verifiedEntries) {
    totalCups += entry.cups;
    totalAmountInr += entry.amount_inr;

    const key = entry.supporter_name.trim().toLowerCase();
    distinctSupporters.add(key);
    const existing = leaderboard.get(key);
    if (existing) {
      existing.total_cups += entry.cups;
      existing.total_amount_inr += entry.amount_inr;
      existing.best_game_score = Math.max(existing.best_game_score, entry.game_score);
    } else {
      leaderboard.set(key, {
        supporter_name: entry.supporter_name.trim(),
        total_cups: entry.cups,
        total_amount_inr: entry.amount_inr,
        best_game_score: entry.game_score,
      });
    }
  }

  const topSupporters = Array.from(leaderboard.values())
    .sort((a, b) => b.total_cups - a.total_cups || b.best_game_score - a.best_game_score)
    .slice(0, 8);

  return {
    total_cups: totalCups,
    total_supporters: distinctSupporters.size,
    total_amount_inr: totalAmountInr,
    pending_count: pendingCount,
    developer_name: db.settings.developer_name?.trim() || 'HostelBites Dev',
    developer_upi_id: (db.settings.developer_upi_id ?? 'hr.dev@ptyes').trim(),
    entries: verifiedEntries.slice(0, 40).map(toPublicCoffeeEntry),
    top_supporters: topSupporters,
  };
}

export function listAdminCoffeeSupportsDemo(): CoffeeSupportEntry[] {
  const db = getDemoDb();
  return [...(db.coffeeSupports || [])];
}

export function recordCoffeeSupportDemo(input: {
  supporter_name: string;
  hostel_tag?: string;
  coffee_type: CoffeeType;
  cups: number;
  upi_reference?: string;
  payment_proof_url: string;
  game_score?: number;
  note?: string;
}): { entry: PublicCoffeeSupportEntry; summary: CoffeeSupportSummary } {
  const db = getDemoDb();
  if (!Array.isArray(db.coffeeSupports)) {
    db.coffeeSupports = [];
  }

  const cleanProof = input.payment_proof_url.trim();
  if (!cleanProof) {
    throw new Error('Payment screenshot is required');
  }

  const cleanUtr = (input.upi_reference || '').trim();
  if (cleanUtr) {
    const duplicate = db.coffeeSupports.some(
      (e) => e.status !== 'rejected' && e.upi_reference.trim().toLowerCase() === cleanUtr.toLowerCase()
    );
    if (duplicate) {
      throw new Error('This UPI reference ID has already been submitted');
    }
  }

  const menuItem = COFFEE_MENU[input.coffee_type] || COFFEE_MENU.espresso;
  const safeCups = Math.min(20, Math.max(1, Math.floor(input.cups)));
  const amountInr = menuItem.priceInr * safeCups;

  const entry: CoffeeSupportEntry = {
    id: uid('coffee'),
    supporter_name: input.supporter_name.trim(),
    hostel_tag: (input.hostel_tag || '').trim(),
    coffee_type: menuItem.id,
    cups: safeCups,
    amount_inr: amountInr,
    support_mode: 'upi_tip',
    upi_reference: cleanUtr,
    payment_proof_url: cleanProof,
    status: 'pending',
    verified_at: null,
    game_score: Math.max(0, Math.floor(input.game_score || 0)),
    note: (input.note || '').trim(),
    created_at: new Date().toISOString(),
  };

  db.coffeeSupports.unshift(entry);
  emitRealtimeEvent('coffee', { type: 'coffee_submitted', entryId: entry.id, cups: entry.cups });
  persistDemoDb();

  return {
    entry: toPublicCoffeeEntry(entry),
    summary: getCoffeeSupportSummaryDemo(),
  };
}

export function verifyCoffeeSupportDemo(
  entryId: string,
  status: Extract<CoffeeVerificationStatus, 'verified' | 'rejected'>,
  adminId: string
): CoffeeSupportEntry {
  const db = getDemoDb();
  const entry = (db.coffeeSupports || []).find((e) => e.id === entryId);
  if (!entry) {
    throw new Error('Coffee support entry not found');
  }

  entry.status = status;
  entry.verified_at = status === 'verified' ? new Date().toISOString() : null;

  db.auditLogs.unshift({
    id: uid('audit'),
    actor_id: adminId,
    action: `coffee_${status}`,
    entity_type: 'coffee_support',
    entity_id: entry.id,
    details: {
      supporter_name: entry.supporter_name,
      cups: entry.cups,
      amount_inr: entry.amount_inr,
    },
    created_at: new Date().toISOString(),
  });

  emitRealtimeEvent('coffee', { type: `coffee_${status}`, entryId: entry.id });
  persistDemoDb();
  return entry;
}

export function submitOrderUpiPaymentDemo(input: {
  order_id: string;
  customer_id: string;
  payment_proof_url: string;
  upi_reference?: string;
}): Order {
  const db = getDemoDb();
  const order = db.orders.find((o) => o.id === input.order_id);
  if (!order) throw new Error('Order not found');
  if (order.customer_id !== input.customer_id) throw new Error('Forbidden');
  if (order.status === 'cancelled' || order.status === 'rejected') {
    throw new Error(`Cannot pay for a ${order.status} order`);
  }
  if (
    order.payment_status === 'verified' ||
    order.payment_status === 'cash_collected' ||
    order.payment_status === 'refunded'
  ) {
    throw new Error('Payment for this order is already settled');
  }

  const cleanProof = input.payment_proof_url.trim();
  if (!cleanProof) {
    throw new Error('Payment screenshot is required');
  }

  const cleanUtr = (input.upi_reference || '').trim();
  if (cleanUtr) {
    const duplicate = db.orders.some(
      (o) =>
        o.id !== order.id &&
        o.status !== 'cancelled' &&
        o.status !== 'rejected' &&
        o.payment_status !== 'failed' &&
        o.upi_reference.trim().toLowerCase() === cleanUtr.toLowerCase()
    );
    if (duplicate) {
      throw new Error('This UPI reference ID is already attached to another order');
    }
  }

  const nowIso = new Date().toISOString();
  order.payment_method = 'upi';
  order.payment_proof_url = cleanProof;
  order.upi_reference = cleanUtr;
  order.payment_status = 'awaiting_verification';
  order.updated_at = nowIso;

  const store = db.stores.find((s) => s.id === order.seller_id);
  if (store) {
    db.notifications.unshift({
      id: uid('notif'),
      user_id: store.owner_id,
      title: `UPI Proof Uploaded · ${order.order_number}`,
      body: `${order.customer_name || 'Customer'} uploaded payment screenshot for ₹${order.total}`,
      type: 'payment_proof',
      reference_id: order.id,
      is_read: false,
      created_at: nowIso,
    });
  }

  emitRealtimeEvent('orders', {
    type: 'order_payment_submitted',
    orderId: order.id,
    sellerId: order.seller_id,
    customerId: order.customer_id,
  });
  persistDemoDb();
  return order;
}

