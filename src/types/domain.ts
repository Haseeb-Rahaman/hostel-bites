export type UserRole = 'customer' | 'seller' | 'platform_admin';

export type StoreApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type FulfilmentMethod = 'pickup' | 'delivery';

export type OrderStatus =
  | 'pending_acceptance'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type PaymentMethod = 'upi' | 'cash';

export type PaymentStatus =
  | 'pending'
  | 'awaiting_verification'
  | 'verified'
  | 'cash_pending'
  | 'cash_collected'
  | 'failed'
  | 'refunded';

export type InventoryEventType =
  | 'initial_stock'
  | 'purchase_restock'
  | 'order_reservation'
  | 'order_completion'
  | 'order_cancellation'
  | 'manual_adjustment'
  | 'damaged_stock'
  | 'returns';

export interface Campus {
  id: string;
  name: string;
  code: string;
  city: string;
  is_active: boolean;
}

export interface Hostel {
  id: string;
  campus_id: string;
  name: string;
  code: string;
  blocks: string[];
  is_active: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  sort_order: number;
  is_active: boolean;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  default_campus_id: string | null;
  default_hostel_id: string | null;
  default_block: string;
  default_room: string;
  is_restricted: boolean;
  restriction_reason: string;
  created_at: string;
}

export interface SellerStore {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string;
  logo_url: string;
  banner_url: string;
  campus_id: string | null;
  hostel_id: string | null;
  pickup_location: string;
  approval_status: StoreApprovalStatus;
  is_open: boolean;
  is_paused: boolean;
  prep_time_minutes: number;
  min_order_amount: number;
  pickup_enabled: boolean;
  delivery_enabled: boolean;
  delivery_fee: number;
  order_capacity: number;
  commission_rate: number;
  upi_id: string;
  upi_qr_url: string;
  operating_hours: { open: string; close: string };
  rating: number;
  total_orders: number;
  delivery_hostel_ids?: string[];
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

// Customer-safe product (NEVER includes buying_cost or average_buying_cost)
export interface PublicProduct {
  id: string;
  seller_id: string;
  category_id: string | null;
  category_name?: string;
  category_slug?: string;
  seller_name?: string;
  seller_slug?: string;
  name: string;
  description: string;
  unit: string;
  image_url: string;
  selling_price: number;
  available_stock: number;
  is_available: boolean;
  is_bestseller: boolean;
  is_featured: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

// Seller-only product with private cost & profit metrics
export interface SellerProduct extends PublicProduct {
  sku: string;
  buying_cost: number;
  average_buying_cost: number;
  stock_quantity: number;
  reserved_quantity: number;
  low_stock_threshold: number;
}

export interface OrderItemPublic {
  id: string;
  order_id: string;
  product_id: string;
  product_name_snapshot: string;
  selling_price_snapshot: number;
  quantity: number;
  line_total: number;
}

export interface OrderItemSeller extends OrderItemPublic {
  buying_cost_snapshot: number;
}

export interface OrderStatusEvent {
  id: string;
  order_id: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  changed_by: string | null;
  note: string;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string;
  customer_name?: string;
  customer_phone?: string;
  seller_id: string;
  seller_name?: string;
  seller_slug?: string;
  campus_id: string | null;
  hostel_id: string | null;
  hostel_name?: string;
  block: string;
  room_number: string;
  delivery_instructions: string;
  fulfilment_method: FulfilmentMethod;
  status: OrderStatus;
  rejection_reason: string;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  total: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  upi_reference: string;
  payment_proof_url: string;
  estimated_prep_minutes: number;
  expires_at: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  items?: OrderItemPublic[] | OrderItemSeller[];
  events?: OrderStatusEvent[];
}

export interface InventoryEvent {
  id: string;
  product_id: string;
  product_name?: string;
  seller_id: string;
  event_type: InventoryEventType;
  quantity_delta: number;
  previous_stock: number;
  new_stock: number;
  previous_reserved: number;
  new_reserved: number;
  reference_id: string | null;
  note: string;
  created_by: string | null;
  created_at: string;
}

export interface StockPurchase {
  id: string;
  seller_id: string;
  product_id: string;
  product_name?: string;
  supplier_name: string;
  quantity: number;
  total_cost: number;
  unit_cost: number;
  purchase_date: string;
  notes: string;
  created_by: string | null;
  created_at: string;
}

export interface SellerExpense {
  id: string;
  seller_id: string;
  category: 'packaging' | 'delivery' | 'utilities' | 'other';
  description: string;
  amount: number;
  expense_date: string;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  user_id: string;
  user_name?: string;
  order_id: string | null;
  seller_id: string | null;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  resolution_note: string;
  created_at: string;
  updated_at: string;
}

export interface AdminAuditLog {
  id: string;
  actor_id: string | null;
  actor_name?: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: string;
  reference_id: string;
  is_read: boolean;
  created_at: string;
}

export interface PlatformSettings {
  platform_name: string;
  default_commission_rate: number;
  reservation_expiry_minutes: number;
  allow_seller_self_registration: boolean;
  support_email: string;
  support_phone: string;
  developer_name?: string;
  developer_upi_id?: string;
}

export type CoffeeType = 'espresso' | 'midnight_fuel';
export type CoffeeSupportMode = 'upi_tip';
export type CoffeeVerificationStatus = 'pending' | 'verified' | 'rejected';

export interface CoffeeSupportEntry {
  id: string;
  supporter_name: string;
  hostel_tag: string;
  coffee_type: CoffeeType;
  cups: number;
  amount_inr: number;
  support_mode: CoffeeSupportMode;
  upi_reference: string;
  payment_proof_url: string;
  status: CoffeeVerificationStatus;
  verified_at?: string | null;
  game_score: number;
  note: string;
  created_at: string;
}

export type PublicCoffeeSupportEntry = Omit<
  CoffeeSupportEntry,
  'payment_proof_url' | 'upi_reference'
>;

export interface CoffeeTopSupporter {
  supporter_name: string;
  total_cups: number;
  total_amount_inr: number;
  best_game_score: number;
}

export interface CoffeeSupportSummary {
  total_cups: number;
  total_supporters: number;
  total_amount_inr: number;
  pending_count: number;
  developer_name: string;
  developer_upi_id: string;
  entries: PublicCoffeeSupportEntry[];
  top_supporters: CoffeeTopSupporter[];
}

export interface SellerAnalyticsSummary {
  today_sales: number;
  weekly_sales: number;
  monthly_sales: number;
  total_completed_orders: number;
  today_orders: number;
  pending_orders: number;
  active_orders: number;
  average_order_value: number;
  cogs: number;
  gross_profit: number;
  gross_margin_pct: number;
  total_expenses: number;
  net_profit: number;
  inventory_value: number;
  low_stock_products: SellerProduct[];
  bestselling_products: Array<{ product_id: string; name: string; units_sold: number; revenue: number; profit: number }>;
  slow_moving_products: SellerProduct[];
}

