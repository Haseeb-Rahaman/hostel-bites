import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  computeAnalyticsFromData,
  computeSellerAnalyticsDemo,
  createSellerStoreDemo,
  emitRealtimeEvent,
  getDemoDb,
  persistDemoDb,
  placeOrderDemo,
  recordStockPurchaseDemo,
  releaseExpiredReservationsDemo,
  setStoreApprovalDemo,
  submitOrderUpiPaymentDemo,
  transitionOrderStatusDemo,
} from '@/lib/data/demo-store';
import { toPublicOrder, toPublicProduct } from '@/lib/data/projections';
import {
  AdminAuditLog,
  Campus,
  Category,
  FulfilmentMethod,
  Hostel,
  InventoryEvent,
  Order,
  OrderStatus,
  PaymentMethod,
  PlatformSettings,
  Profile,
  PublicProduct,
  SellerAnalyticsSummary,
  SellerExpense,
  SellerProduct,
  SellerStore,
  StockPurchase,
  StoreApprovalStatus,
  SupportTicket,
} from '@/types/domain';
import { slugify } from '@/lib/utils';

export async function getActiveBackend(): Promise<{
  mode: 'supabase' | 'demo';
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  schemaReady: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return { mode: 'demo', supabase: null, schemaReady: false };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { mode: 'demo', supabase: null, schemaReady: false };
  }
  const { error } = await supabase.from('campuses').select('id').limit(1);
  if (error) {
    return { mode: 'demo', supabase, schemaReady: false };
  }
  return { mode: 'supabase', supabase, schemaReady: true };
}

export async function hasPlatformAdmin(): Promise<boolean> {
  const { mode, supabase } = await getActiveBackend();
  if (mode === 'supabase' && supabase) {
    const { count } = await supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'platform_admin');
    return (count ?? 0) > 0;
  }
  const db = getDemoDb();
  return db.profiles.some((p) => p.role === 'platform_admin');
}

export async function getMarketplaceCatalog(filters?: {
  q?: string;
  category?: string;
  openNow?: boolean;
  pickupOnly?: boolean;
  deliveryOnly?: boolean;
  under50?: boolean;
  campusId?: string;
  hostelId?: string;
  sort?: 'popular' | 'price_asc' | 'price_desc' | 'prep_time';
}) {
  const { mode, supabase } = await getActiveBackend();

  if (mode === 'supabase' && supabase) {
    const [{ data: campuses }, { data: hostels }, { data: categories }, { data: stores }, { data: products }] =
      await Promise.all([
        supabase.from('campuses').select('*').eq('is_active', true),
        supabase.from('hostels').select('*').eq('is_active', true),
        supabase.from('categories').select('*').eq('is_active', true).order('sort_order'),
        supabase.from('seller_stores').select('*').eq('approval_status', 'approved'),
        supabase.from('public_products').select('*'),
      ]);

    const storeMap = new Map(((stores || []) as SellerStore[]).map((s) => [s.id, s]));
    const catMap = new Map(((categories || []) as Category[]).map((c) => [c.id, c]));
    const enrichedProducts = ((products || []) as PublicProduct[]).map((p) => {
      const st = storeMap.get(p.seller_id);
      const cat = p.category_id ? catMap.get(p.category_id) : undefined;
      return {
        ...p,
        category_name: cat?.name,
        category_slug: cat?.slug,
        seller_name: st?.name,
        seller_slug: st?.slug,
      };
    });

    if ((campuses || []).length > 0) {
      return applyCatalogFilters(
        {
          campuses: (campuses || []) as Campus[],
          hostels: (hostels || []) as Hostel[],
          categories: (categories || []) as Category[],
          stores: (stores || []) as SellerStore[],
          products: enrichedProducts,
        },
        filters
      );
    }
  }

  releaseExpiredReservationsDemo();
  const db = getDemoDb();
  const approvedStores = db.stores.filter((s) => s.approval_status === 'approved');
  const approvedStoreIds = new Set(approvedStores.map((s) => s.id));
  const storeMap = new Map(approvedStores.map((s) => [s.id, s]));
  const catMap = new Map(db.categories.map((c) => [c.id, c]));

  const publicProducts: PublicProduct[] = db.products
    .filter((p) => approvedStoreIds.has(p.seller_id) && p.is_available)
    .map((p) => {
      const store = storeMap.get(p.seller_id);
      const cat = p.category_id ? catMap.get(p.category_id) : undefined;
      return toPublicProduct(p, {
        category_name: cat?.name,
        category_slug: cat?.slug,
        seller_name: store?.name,
        seller_slug: store?.slug,
      });
    });

  return applyCatalogFilters(
    {
      campuses: db.campuses,
      hostels: db.hostels,
      categories: db.categories,
      stores: approvedStores,
      products: publicProducts,
    },
    filters
  );
}

function applyCatalogFilters(
  data: {
    campuses: Campus[];
    hostels: Hostel[];
    categories: Category[];
    stores: SellerStore[];
    products: PublicProduct[];
  },
  filters?: {
    q?: string;
    category?: string;
    openNow?: boolean;
    pickupOnly?: boolean;
    deliveryOnly?: boolean;
    under50?: boolean;
    campusId?: string;
    hostelId?: string;
    sort?: 'popular' | 'price_asc' | 'price_desc' | 'prep_time';
  }
) {
  let stores = [...data.stores];
  let products = [...data.products];

  if (filters?.campusId) {
    stores = stores.filter((s) => s.campus_id === filters.campusId);
  }
  if (filters?.hostelId) {
    stores = stores.filter((s) => s.hostel_id === filters.hostelId);
  }
  if (filters?.openNow) {
    stores = stores.filter((s) => s.is_open && !s.is_paused);
  }
  if (filters?.pickupOnly) {
    stores = stores.filter((s) => s.pickup_enabled);
  }
  if (filters?.deliveryOnly) {
    stores = stores.filter((s) => s.delivery_enabled);
  }
  if (
    filters?.campusId ||
    filters?.hostelId ||
    filters?.openNow ||
    filters?.pickupOnly ||
    filters?.deliveryOnly
  ) {
    const allowedStoreIds = new Set(stores.map((s) => s.id));
    products = products.filter((p) => allowedStoreIds.has(p.seller_id));
  }
  if (filters?.category && filters.category !== 'all') {
    const cat = data.categories.find((c) => c.slug === filters.category || c.id === filters.category);
    if (cat) {
      products = products.filter((p) => p.category_id === cat.id);
    }
  }
  if (filters?.under50) {
    products = products.filter((p) => p.selling_price <= 50);
  }
  if (filters?.q && filters.q.trim()) {
    const q = filters.q.trim().toLowerCase();
    stores = stores.filter(
      (s) => s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
    );
    products = products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.seller_name || '').toLowerCase().includes(q)
    );
  }

  if (filters?.sort === 'price_asc') {
    products.sort((a, b) => a.selling_price - b.selling_price);
  } else if (filters?.sort === 'price_desc') {
    products.sort((a, b) => b.selling_price - a.selling_price);
  } else if (filters?.sort === 'prep_time') {
    stores.sort((a, b) => a.prep_time_minutes - b.prep_time_minutes);
  } else {
    stores.sort((a, b) => b.total_orders - a.total_orders);
    products.sort((a, b) => Number(b.is_bestseller) - Number(a.is_bestseller));
  }

  return { ...data, stores, products };
}

export async function getStoreBySlugPublic(slug: string) {
  const catalog = await getMarketplaceCatalog();
  const store = catalog.stores.find((s) => s.slug === slug) || null;
  if (!store) return null;
  const products = catalog.products.filter((p) => p.seller_id === store.id);
  return {
    store,
    products,
    categories: catalog.categories,
    hostels: catalog.hostels,
  };
}

export async function getCustomerOrders(customerId: string): Promise<Order[]> {
  const { mode, supabase } = await getActiveBackend();
  if (mode === 'supabase' && supabase) {
    const { data } = await supabase
      .from('orders')
      .select('*, items:order_items(id,order_id,product_id,product_name_snapshot,selling_price_snapshot,quantity,line_total), events:order_status_events(*)')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });
    return (data || []) as Order[];
  }
  releaseExpiredReservationsDemo();
  const db = getDemoDb();
  return db.orders.filter((o) => o.customer_id === customerId).map(toPublicOrder);
}

export async function getOrderForActor(
  orderId: string,
  actorId: string,
  role: string,
  sellerStoreId?: string | null
): Promise<Order | null> {
  const { mode, supabase } = await getActiveBackend();
  if (mode === 'supabase' && supabase) {
    const { data } = await supabase
      .from('orders')
      .select('*, items:order_items(*), events:order_status_events(*)')
      .eq('id', orderId)
      .maybeSingle();
    if (!data) return null;
    const o = data as Order;
    if (role === 'platform_admin') return o;
    if (role === 'seller' && sellerStoreId === o.seller_id) return o;
    if (o.customer_id === actorId) return toPublicOrder(o);
    return null;
  }

  releaseExpiredReservationsDemo();
  const db = getDemoDb();
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) return null;
  if (role === 'platform_admin') return order;
  if (role === 'seller' && sellerStoreId === order.seller_id) return order;
  if (order.customer_id === actorId) return toPublicOrder(order);
  return null;
}

export async function getOrderSellerPaymentInfo(sellerId: string): Promise<{
  name: string;
  upi_id: string;
  upi_qr_url: string;
} | null> {
  const { mode, supabase } = await getActiveBackend();
  if (mode === 'supabase' && supabase) {
    const { data } = await supabase
      .from('seller_stores')
      .select('name, upi_id, upi_qr_url')
      .eq('id', sellerId)
      .maybeSingle();
    if (!data) return null;
    return {
      name: data.name || 'Seller',
      upi_id: data.upi_id || '',
      upi_qr_url: data.upi_qr_url || '',
    };
  }
  const db = getDemoDb();
  const store = db.stores.find((s) => s.id === sellerId);
  if (!store) return null;
  return {
    name: store.name,
    upi_id: store.upi_id || '',
    upi_qr_url: store.upi_qr_url || '',
  };
}

export async function submitOrderUpiPayment(input: {
  order_id: string;
  customer_id: string;
  payment_proof_url: string;
  upi_reference?: string;
}): Promise<Order> {
  const { mode, supabase } = await getActiveBackend();
  if (mode === 'supabase' && supabase) {
    const cleanProof = input.payment_proof_url.trim();
    if (!cleanProof) throw new Error('Payment screenshot is required');
    const { data: existing } = await supabase
      .from('orders')
      .select('*')
      .eq('id', input.order_id)
      .maybeSingle();
    if (!existing) throw new Error('Order not found');
    if (existing.customer_id !== input.customer_id) throw new Error('Forbidden');
    if (existing.status === 'cancelled' || existing.status === 'rejected') {
      throw new Error(`Cannot pay for a ${existing.status} order`);
    }
    if (
      existing.payment_status === 'verified' ||
      existing.payment_status === 'cash_collected' ||
      existing.payment_status === 'refunded'
    ) {
      throw new Error('Payment for this order is already settled');
    }

    const { data: updated, error } = await supabase
      .from('orders')
      .update({
        payment_method: 'upi',
        payment_proof_url: cleanProof,
        upi_reference: (input.upi_reference || '').trim(),
        payment_status: 'awaiting_verification',
        updated_at: new Date().toISOString(),
      })
      .eq('id', input.order_id)
      .select('*, items:order_items(id,order_id,product_id,product_name_snapshot,selling_price_snapshot,quantity,line_total), events:order_status_events(*)')
      .single();
    if (error || !updated) throw new Error(error?.message || 'Failed to save payment proof');
    return updated as Order;
  }

  return submitOrderUpiPaymentDemo(input);
}

export async function placeCustomerOrder(input: {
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
}): Promise<Order> {
  const { mode, supabase } = await getActiveBackend();
  if (mode === 'supabase' && supabase) {
    const { data: orderId, error } = await supabase.rpc('place_order_atomic', {
      p_customer_id: input.customer_id,
      p_seller_id: input.seller_id,
      p_campus_id: input.campus_id,
      p_hostel_id: input.hostel_id,
      p_block: input.block,
      p_room_number: input.room_number,
      p_delivery_instructions: input.delivery_instructions,
      p_fulfilment_method: input.fulfilment_method,
      p_payment_method: input.payment_method,
      p_upi_reference: input.upi_reference || '',
      p_items: input.items,
    });
    if (error) throw new Error(error.message);
    if (input.payment_proof_url?.trim()) {
      const proofPatch: Record<string, unknown> = { payment_proof_url: input.payment_proof_url.trim() };
      if (input.payment_method === 'upi') {
        proofPatch.payment_status = 'awaiting_verification';
      }
      await supabase.from('orders').update(proofPatch).eq('id', orderId);
      await supabase
        .from('payments')
        .update({
          proof_url: input.payment_proof_url.trim(),
          ...(input.payment_method === 'upi' ? { status: 'awaiting_verification' } : {}),
        })
        .eq('order_id', orderId);
    }
    const { data: order } = await supabase
      .from('orders')
      .select('*, items:order_items(id,order_id,product_id,product_name_snapshot,selling_price_snapshot,quantity,line_total), events:order_status_events(*)')
      .eq('id', orderId)
      .single();
    return order as Order;
  }

  releaseExpiredReservationsDemo();
  const order = placeOrderDemo(input);
  return toPublicOrder(order);
}

// ============================================================================
// Seller Workspace & Operations (Supabase + Demo Mode)
// ============================================================================

export async function getSellerWorkspaceData(storeId: string) {
  const { mode, supabase } = await getActiveBackend();
  if (mode === 'supabase' && supabase) {
    const [
      { data: store },
      { data: products },
      { data: orders },
      { data: inventoryEvents },
      { data: stockPurchases },
      { data: expenses },
      { data: categories },
      { data: hostels },
    ] = await Promise.all([
      supabase.from('seller_stores').select('*').eq('id', storeId).maybeSingle(),
      supabase.from('products').select('*').eq('seller_id', storeId).order('created_at', { ascending: false }),
      supabase.from('orders').select('*, items:order_items(*), events:order_status_events(*)').eq('seller_id', storeId).order('created_at', { ascending: false }),
      supabase.from('inventory_events').select('*').eq('seller_id', storeId).order('created_at', { ascending: false }).limit(50),
      supabase.from('stock_purchases').select('*').eq('seller_id', storeId).order('created_at', { ascending: false }),
      supabase.from('seller_expenses').select('*').eq('seller_id', storeId).order('created_at', { ascending: false }),
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order'),
      supabase.from('hostels').select('*').eq('is_active', true),
    ]);

    const typedProducts = ((products || []) as SellerProduct[]).map((p) => ({
      ...p,
      available_stock: Math.max(0, p.stock_quantity - p.reserved_quantity),
    }));
    const typedOrders = (orders || []) as Order[];
    const typedExpenses = (expenses || []) as SellerExpense[];
    const analytics = computeAnalyticsFromData(typedOrders, typedProducts, typedExpenses);

    return {
      store: store as SellerStore | null,
      products: typedProducts,
      orders: typedOrders,
      inventoryEvents: (inventoryEvents || []) as InventoryEvent[],
      stockPurchases: (stockPurchases || []) as StockPurchase[],
      expenses: typedExpenses,
      analytics,
      categories: (categories || []) as Category[],
      hostels: (hostels || []) as Hostel[],
    };
  }

  releaseExpiredReservationsDemo();
  const db = getDemoDb();
  const store = db.stores.find((s) => s.id === storeId) || null;
  const products = db.products.filter((p) => p.seller_id === storeId);
  const orders = db.orders.filter((o) => o.seller_id === storeId);
  const inventoryEvents = db.inventoryEvents.filter((e) => e.seller_id === storeId);
  const stockPurchases = db.stockPurchases.filter((p) => p.seller_id === storeId);
  const expenses = db.expenses.filter((e) => e.seller_id === storeId);
  const analytics: SellerAnalyticsSummary = computeSellerAnalyticsDemo(storeId);

  return {
    store,
    products,
    orders,
    inventoryEvents,
    stockPurchases,
    expenses,
    analytics,
    categories: db.categories,
    hostels: db.hostels,
  };
}

export async function upsertSellerProduct(
  storeId: string,
  actorId: string,
  input: {
    id?: string;
    name: string;
    description: string;
    category_id: string | null;
    sku?: string;
    unit?: string;
    image_url?: string;
    buying_cost: number;
    selling_price: number;
    stock_quantity: number;
    low_stock_threshold: number;
    is_available: boolean;
  }
): Promise<SellerProduct> {
  const { mode, supabase } = await getActiveBackend();
  if (mode === 'supabase' && supabase) {
    if (input.id) {
      const { data, error } = await supabase
        .from('products')
        .update({
          name: input.name,
          description: input.description,
          category_id: input.category_id,
          sku: input.sku || '',
          unit: input.unit || 'piece',
          ...(input.image_url !== undefined ? { image_url: input.image_url } : {}),
          buying_cost: input.buying_cost,
          average_buying_cost: input.buying_cost,
          selling_price: input.selling_price,
          stock_quantity: input.stock_quantity,
          low_stock_threshold: input.low_stock_threshold,
          is_available: input.is_available,
          updated_at: new Date().toISOString(),
        })
        .eq('id', input.id)
        .eq('seller_id', storeId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Product not found or access denied');
      return {
        ...(data as SellerProduct),
        available_stock: Math.max(0, data.stock_quantity - data.reserved_quantity),
      };
    }

    const { data, error } = await supabase
      .from('products')
      .insert({
        seller_id: storeId,
        category_id: input.category_id,
        name: input.name,
        description: input.description,
        sku: input.sku || '',
        unit: input.unit || 'piece',
        image_url: input.image_url?.trim() || '',
        buying_cost: input.buying_cost,
        average_buying_cost: input.buying_cost,
        selling_price: input.selling_price,
        stock_quantity: input.stock_quantity,
        reserved_quantity: 0,
        low_stock_threshold: input.low_stock_threshold,
        is_available: input.is_available,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to create product');
    return {
      ...(data as SellerProduct),
      available_stock: Math.max(0, data.stock_quantity - data.reserved_quantity),
    };
  }

  return upsertSellerProductDemo(storeId, actorId, input);
}

export function upsertSellerProductDemo(
  storeId: string,
  actorId: string,
  input: {
    id?: string;
    name: string;
    description: string;
    category_id: string | null;
    sku?: string;
    unit?: string;
    image_url?: string;
    buying_cost: number;
    selling_price: number;
    stock_quantity: number;
    low_stock_threshold: number;
    is_available: boolean;
  }
): SellerProduct {
  const db = getDemoDb();
  const nowIso = new Date().toISOString();

  if (input.id) {
    const existing = db.products.find((p) => p.id === input.id && p.seller_id === storeId);
    if (!existing) throw new Error('Product not found or access denied');

    const prevStock = existing.stock_quantity;
    existing.name = input.name;
    existing.description = input.description;
    existing.category_id = input.category_id;
    existing.sku = input.sku ?? existing.sku;
    existing.unit = input.unit ?? existing.unit;
    if (input.image_url !== undefined) existing.image_url = input.image_url;
    existing.buying_cost = input.buying_cost;
    existing.average_buying_cost = input.buying_cost;
    existing.selling_price = input.selling_price;
    existing.stock_quantity = Math.max(existing.reserved_quantity, input.stock_quantity);
    existing.available_stock = Math.max(0, existing.stock_quantity - existing.reserved_quantity);
    existing.low_stock_threshold = input.low_stock_threshold;
    existing.is_available = input.is_available;
    existing.updated_at = nowIso;

    if (prevStock !== existing.stock_quantity) {
      db.inventoryEvents.unshift({
        id: `inv-${Date.now()}`,
        product_id: existing.id,
        product_name: existing.name,
        seller_id: storeId,
        event_type: 'manual_adjustment',
        quantity_delta: existing.stock_quantity - prevStock,
        previous_stock: prevStock,
        new_stock: existing.stock_quantity,
        previous_reserved: existing.reserved_quantity,
        new_reserved: existing.reserved_quantity,
        reference_id: null,
        note: 'Updated via product editor',
        created_by: actorId,
        created_at: nowIso,
      });
    }

    emitRealtimeEvent('products', { type: 'product_updated', productId: existing.id, sellerId: storeId });
    persistDemoDb();
    return existing;
  }

  const newProduct: SellerProduct = {
    id: `prod-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`,
    seller_id: storeId,
    category_id: input.category_id,
    name: input.name,
    description: input.description,
    sku: input.sku || '',
    unit: input.unit || 'piece',
    image_url: input.image_url?.trim() || '',
    buying_cost: input.buying_cost,
    average_buying_cost: input.buying_cost,
    selling_price: input.selling_price,
    stock_quantity: input.stock_quantity,
    reserved_quantity: 0,
    available_stock: input.stock_quantity,
    low_stock_threshold: input.low_stock_threshold,
    is_available: input.is_available,
    is_bestseller: false,
    is_featured: false,
    is_demo: false,
    created_at: nowIso,
    updated_at: nowIso,
  };

  db.products.unshift(newProduct);
  db.inventoryEvents.unshift({
    id: `inv-${Date.now()}`,
    product_id: newProduct.id,
    product_name: newProduct.name,
    seller_id: storeId,
    event_type: 'initial_stock',
    quantity_delta: newProduct.stock_quantity,
    previous_stock: 0,
    new_stock: newProduct.stock_quantity,
    previous_reserved: 0,
    new_reserved: 0,
    reference_id: null,
    note: 'Initial stock on product creation',
    created_by: actorId,
    created_at: nowIso,
  });

  emitRealtimeEvent('products', { type: 'product_created', productId: newProduct.id, sellerId: storeId });
  persistDemoDb();
  return newProduct;
}

export async function transitionOrderStatus(input: {
  order_id: string;
  actor_id: string;
  next_status: OrderStatus;
  note?: string;
}): Promise<Order> {
  const { mode, supabase } = await getActiveBackend();
  if (mode === 'supabase' && supabase) {
    const { error } = await supabase.rpc('transition_order_status', {
      p_order_id: input.order_id,
      p_actor_id: input.actor_id,
      p_next_status: input.next_status,
      p_note: input.note || '',
    });
    if (error) throw new Error(error.message);
    const { data } = await supabase
      .from('orders')
      .select('*, items:order_items(*), events:order_status_events(*)')
      .eq('id', input.order_id)
      .single();
    return data as Order;
  }
  return transitionOrderStatusDemo(input);
}

export async function recordStockPurchase(input: {
  seller_id: string;
  product_id: string;
  supplier_name: string;
  quantity: number;
  total_cost: number;
  purchase_date: string;
  notes?: string;
  actor_id: string;
}) {
  const { mode, supabase } = await getActiveBackend();
  if (mode === 'supabase' && supabase) {
    const { data: purchaseId, error } = await supabase.rpc('record_stock_purchase', {
      p_seller_id: input.seller_id,
      p_product_id: input.product_id,
      p_supplier_name: input.supplier_name,
      p_quantity: input.quantity,
      p_total_cost: input.total_cost,
      p_purchase_date: input.purchase_date,
      p_notes: input.notes || '',
      p_actor_id: input.actor_id,
    });
    if (error) throw new Error(error.message);
    const [{ data: purchase }, { data: product }] = await Promise.all([
      supabase.from('stock_purchases').select('*').eq('id', purchaseId).single(),
      supabase.from('products').select('*').eq('id', input.product_id).single(),
    ]);
    return { purchase: purchase as StockPurchase, product: product as SellerProduct };
  }
  return recordStockPurchaseDemo(input);
}

export async function getPlatformOverview(): Promise<{
  total_customers: number;
  total_sellers: number;
  active_sellers: number;
  pending_approvals: number;
  total_orders: number;
  today_orders: number;
  gross_sales: number;
  cancelled_orders: number;
  open_complaints: number;
  pending_coffee_count: number;
  stores: SellerStore[];
  orders: Order[];
  customers: Profile[];
  tickets: SupportTicket[];
  auditLogs: AdminAuditLog[];
  settings: PlatformSettings;
  campuses: Campus[];
  hostels: Hostel[];
  categories: Category[];
}> {
  const { mode, supabase } = await getActiveBackend();
  if (mode === 'supabase' && supabase) {
    const [
      { data: profiles },
      { data: stores },
      { data: orders },
      { data: tickets },
      { data: auditLogs },
      { data: settings },
      { data: campuses },
      { data: hostels },
      { data: categories },
    ] = await Promise.all([
      supabase.from('profiles').select('*'),
      supabase.from('seller_stores').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('*, items:order_items(*)').order('created_at', { ascending: false }),
      supabase.from('support_tickets').select('*').order('created_at', { ascending: false }),
      supabase.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('campuses').select('*'),
      supabase.from('hostels').select('*'),
      supabase.from('categories').select('*').order('sort_order'),
    ]);

    const customers = ((profiles || []) as Profile[]).filter((p) => p.role === 'customer');
    const typedStores = (stores || []) as SellerStore[];
    const typedOrders = (orders || []) as Order[];
    const typedTickets = (tickets || []) as SupportTicket[];
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayMs = startOfToday.getTime();
    const completed = typedOrders.filter((o) => o.status === 'completed');

    return {
      total_customers: customers.length,
      total_sellers: typedStores.length,
      active_sellers: typedStores.filter((s) => s.approval_status === 'approved' && s.is_open).length,
      pending_approvals: typedStores.filter((s) => s.approval_status === 'pending').length,
      total_orders: typedOrders.length,
      today_orders: typedOrders.filter((o) => new Date(o.created_at).getTime() >= todayMs).length,
      gross_sales: completed.reduce((acc, o) => acc + o.total, 0),
      cancelled_orders: typedOrders.filter((o) => o.status === 'cancelled' || o.status === 'rejected').length,
      open_complaints: typedTickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length,
      pending_coffee_count: (getDemoDb().coffeeSupports || []).filter((c) => c.status === 'pending').length,
      stores: typedStores,
      orders: typedOrders,
      customers,
      tickets: typedTickets,
      auditLogs: (auditLogs || []) as AdminAuditLog[],
      settings: (settings as PlatformSettings) || getDemoDb().settings,
      campuses: (campuses || []) as Campus[],
      hostels: (hostels || []) as Hostel[],
      categories: (categories || []) as Category[],
    };
  }

  return getPlatformOverviewDemo();
}

export function getPlatformOverviewDemo() {
  releaseExpiredReservationsDemo();
  const db = getDemoDb();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();

  const customers = db.profiles.filter((p) => p.role === 'customer');
  const completed = db.orders.filter((o) => o.status === 'completed');

  return {
    total_customers: customers.length,
    total_sellers: db.stores.length,
    active_sellers: db.stores.filter((s) => s.approval_status === 'approved' && s.is_open).length,
    pending_approvals: db.stores.filter((s) => s.approval_status === 'pending').length,
    total_orders: db.orders.length,
    today_orders: db.orders.filter((o) => new Date(o.created_at).getTime() >= todayMs).length,
    gross_sales: completed.reduce((acc, o) => acc + o.total, 0),
    cancelled_orders: db.orders.filter((o) => o.status === 'cancelled' || o.status === 'rejected').length,
    open_complaints: db.tickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length,
    pending_coffee_count: (db.coffeeSupports || []).filter((c) => c.status === 'pending').length,
    stores: db.stores,
    orders: db.orders,
    customers,
    tickets: db.tickets,
    auditLogs: db.auditLogs,
    settings: db.settings,
    campuses: db.campuses,
    hostels: db.hostels,
    categories: db.categories,
  };
}

export async function updatePlatformSeller(
  storeId: string,
  adminId: string,
  patch: { approval_status?: StoreApprovalStatus; commission_rate?: number; note?: string }
) {
  const { mode, supabase } = await getActiveBackend();
  if (mode === 'supabase' && supabase) {
    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.approval_status) {
      updateData.approval_status = patch.approval_status;
      if (patch.approval_status === 'approved') updateData.is_open = true;
      if (patch.approval_status === 'suspended' || patch.approval_status === 'rejected') {
        updateData.is_open = false;
      }
    }
    if (patch.commission_rate !== undefined) {
      updateData.commission_rate = patch.commission_rate;
    }
    const { data, error } = await supabase
      .from('seller_stores')
      .update(updateData)
      .eq('id', storeId)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'Store not found');
    await supabase.from('admin_audit_logs').insert({
      actor_id: adminId,
      action: patch.approval_status ? `store_${patch.approval_status}` : 'commission_updated',
      entity_type: 'seller_store',
      entity_id: storeId,
      details: patch,
    });
    return data as SellerStore;
  }

  const db = getDemoDb();
  let store = db.stores.find((s) => s.id === storeId);
  if (!store) throw new Error('Store not found');
  if (patch.approval_status) {
    store = setStoreApprovalDemo(storeId, patch.approval_status, adminId, patch.note);
  }
  if (patch.commission_rate !== undefined) {
    store.commission_rate = patch.commission_rate;
    db.auditLogs.unshift({
      id: `audit-${Date.now()}`,
      actor_id: adminId,
      action: 'commission_updated',
      entity_type: 'seller_store',
      entity_id: store.id,
      details: { commission_rate: patch.commission_rate },
      created_at: new Date().toISOString(),
    });
  }
  persistDemoDb();
  return store;
}

export async function addPlatformCatalogEntity(
  adminId: string,
  body: {
    settings?: Partial<PlatformSettings>;
    add_campus?: { name: string; code: string; city?: string };
    add_hostel?: { campus_id: string; name: string; code: string; blocks?: string[] };
    add_category?: { name: string; icon?: string };
  }
) {
  const { mode, supabase } = await getActiveBackend();
  if (mode === 'supabase' && supabase) {
    if (body.settings) {
      const { developer_name: _dn, developer_upi_id: _du, ...supabaseSettings } = body.settings;
      void _dn;
      void _du;
      await supabase
        .from('platform_settings')
        .update({ ...supabaseSettings, updated_at: new Date().toISOString() })
        .eq('id', 1);
      await supabase.from('admin_audit_logs').insert({
        actor_id: adminId,
        action: 'platform_settings_updated',
        entity_type: 'platform_settings',
        entity_id: '1',
        details: body.settings,
      });
    }
    if (body.add_campus) {
      await supabase.from('campuses').insert({
        name: body.add_campus.name,
        code: body.add_campus.code.toUpperCase(),
        city: body.add_campus.city || '',
      });
    }
    if (body.add_hostel) {
      await supabase.from('hostels').insert({
        campus_id: body.add_hostel.campus_id,
        name: body.add_hostel.name,
        code: body.add_hostel.code.toUpperCase(),
        blocks: body.add_hostel.blocks || ['A', 'B'],
      });
    }
    if (body.add_category) {
      await supabase.from('categories').insert({
        name: body.add_category.name,
        slug: slugify(body.add_category.name),
        icon: body.add_category.icon || 'utensils',
      });
    }
    const [{ data: settings }, { data: campuses }, { data: hostels }, { data: categories }] = await Promise.all([
      supabase.from('platform_settings').select('*').eq('id', 1).single(),
      supabase.from('campuses').select('*'),
      supabase.from('hostels').select('*'),
      supabase.from('categories').select('*').order('sort_order'),
    ]);
    return { settings, campuses, hostels, categories };
  }

  const db = getDemoDb();
  if (body.settings) {
    Object.assign(db.settings, body.settings);
    db.auditLogs.unshift({
      id: `audit-${Date.now()}`,
      actor_id: adminId,
      action: 'platform_settings_updated',
      entity_type: 'platform_settings',
      entity_id: '1',
      details: body.settings as Record<string, unknown>,
      created_at: new Date().toISOString(),
    });
  }
  if (body.add_campus) {
    db.campuses.push({
      id: `campus-${Date.now()}`,
      name: body.add_campus.name,
      code: body.add_campus.code.toUpperCase(),
      city: body.add_campus.city || '',
      is_active: true,
    });
  }
  if (body.add_hostel) {
    db.hostels.push({
      id: `hostel-${Date.now()}`,
      campus_id: body.add_hostel.campus_id,
      name: body.add_hostel.name,
      code: body.add_hostel.code.toUpperCase(),
      blocks: body.add_hostel.blocks || ['A', 'B'],
      is_active: true,
    });
  }
  if (body.add_category) {
    db.categories.push({
      id: `cat-${Date.now()}`,
      name: body.add_category.name,
      slug: slugify(body.add_category.name),
      icon: body.add_category.icon || 'utensils',
      sort_order: db.categories.length + 1,
      is_active: true,
    });
  }
  persistDemoDb();
  return {
    settings: db.settings,
    campuses: db.campuses,
    hostels: db.hostels,
    categories: db.categories,
  };
}

export {
  transitionOrderStatusDemo,
  recordStockPurchaseDemo,
  createSellerStoreDemo,
  setStoreApprovalDemo,
};
