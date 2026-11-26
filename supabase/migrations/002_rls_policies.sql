-- HostelBites Row Level Security (RLS) Policies
-- Migration 002

-- Helper functions
CREATE OR REPLACE FUNCTION is_platform_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'platform_admin'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION is_store_member(target_store_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM seller_stores
    WHERE id = target_store_id AND owner_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM seller_memberships
    WHERE store_id = target_store_id AND user_id = auth.uid()
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Enable RLS on all tables
ALTER TABLE campuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE hostels ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE seller_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE seller_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE seller_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_status_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE seller_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;

-- Campuses & Hostels & Categories (public read, admin write)
CREATE POLICY "Public read campuses" ON campuses FOR SELECT USING (true);
CREATE POLICY "Admin manage campuses" ON campuses FOR ALL USING (is_platform_admin());

CREATE POLICY "Public read hostels" ON hostels FOR SELECT USING (true);
CREATE POLICY "Admin manage hostels" ON hostels FOR ALL USING (is_platform_admin());

CREATE POLICY "Public read categories" ON categories FOR SELECT USING (true);
CREATE POLICY "Admin manage categories" ON categories FOR ALL USING (is_platform_admin());

-- Profiles
CREATE POLICY "Users read own profile" ON profiles FOR SELECT USING (id = auth.uid() OR is_platform_admin());
CREATE POLICY "Users insert own non-admin profile" ON profiles FOR INSERT WITH CHECK (id = auth.uid() AND role IN ('customer', 'seller'));
CREATE POLICY "Users update own profile" ON profiles FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "Admin manage profiles" ON profiles FOR ALL USING (is_platform_admin());

-- Seller Stores
CREATE POLICY "Public read approved stores" ON seller_stores
  FOR SELECT USING (approval_status = 'approved' OR owner_id = auth.uid() OR is_store_member(id) OR is_platform_admin());
CREATE POLICY "Seller update own store" ON seller_stores
  FOR UPDATE USING (owner_id = auth.uid() OR is_store_member(id))
  WITH CHECK (owner_id = auth.uid() OR is_store_member(id));
CREATE POLICY "Authenticated create store application" ON seller_stores
  FOR INSERT WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Admin manage stores" ON seller_stores FOR ALL USING (is_platform_admin());

-- Seller Memberships & Applications
CREATE POLICY "Seller read own memberships" ON seller_memberships
  FOR SELECT USING (user_id = auth.uid() OR is_store_member(store_id) OR is_platform_admin());
CREATE POLICY "Store owner insert owner membership" ON seller_memberships
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND member_role = 'owner'
    AND EXISTS (SELECT 1 FROM seller_stores s WHERE s.id = store_id AND s.owner_id = auth.uid())
  );
CREATE POLICY "Admin manage memberships" ON seller_memberships FOR ALL USING (is_platform_admin());

CREATE POLICY "Users manage own applications" ON seller_applications
  FOR SELECT USING (user_id = auth.uid() OR is_platform_admin());
CREATE POLICY "Users create application" ON seller_applications
  FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admin manage applications" ON seller_applications FOR ALL USING (is_platform_admin());

-- Store Hours & Delivery Zones
CREATE POLICY "Public read store hours" ON store_hours FOR SELECT USING (true);
CREATE POLICY "Seller manage store hours" ON store_hours FOR ALL USING (is_store_member(store_id) OR is_platform_admin());

CREATE POLICY "Public read delivery zones" ON delivery_zones FOR SELECT USING (true);
CREATE POLICY "Seller manage delivery zones" ON delivery_zones FOR ALL USING (is_store_member(store_id) OR is_platform_admin());

-- Products: STRICT! Only store members and platform admins can read raw products table (which has buying_cost).
-- Customers read from `public_products` view or customer API routes that omit buying_cost.
CREATE POLICY "Seller read own products" ON products
  FOR SELECT USING (is_store_member(seller_id) OR is_platform_admin());
CREATE POLICY "Seller insert own products" ON products
  FOR INSERT WITH CHECK (is_store_member(seller_id) OR is_platform_admin());
CREATE POLICY "Seller update own products" ON products
  FOR UPDATE USING (is_store_member(seller_id) OR is_platform_admin());
CREATE POLICY "Seller delete own products" ON products
  FOR DELETE USING (is_store_member(seller_id) OR is_platform_admin());

CREATE POLICY "Public read product images" ON product_images FOR SELECT USING (true);
CREATE POLICY "Seller manage product images" ON product_images
  FOR ALL USING (
    EXISTS (SELECT 1 FROM products p WHERE p.id = product_id AND (is_store_member(p.seller_id) OR is_platform_admin()))
  );

-- Orders
CREATE POLICY "Customer read own orders" ON orders
  FOR SELECT USING (customer_id = auth.uid() OR is_store_member(seller_id) OR is_platform_admin());
CREATE POLICY "Seller update own orders" ON orders
  FOR UPDATE USING (is_store_member(seller_id) OR is_platform_admin());

-- Order Items (customers must not see buying_cost_snapshot via direct client query; use API or column projection)
CREATE POLICY "Order participants read order items" ON order_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_id AND (o.customer_id = auth.uid() OR is_store_member(o.seller_id) OR is_platform_admin())
    )
  );

-- Payments
CREATE POLICY "Payment participants read" ON payments
  FOR SELECT USING (customer_id = auth.uid() OR is_store_member(seller_id) OR is_platform_admin());
CREATE POLICY "Seller update own payments" ON payments
  FOR UPDATE USING (is_store_member(seller_id) OR is_platform_admin());

-- Order Status Events
CREATE POLICY "Order status events read" ON order_status_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_id AND (o.customer_id = auth.uid() OR is_store_member(o.seller_id) OR is_platform_admin())
    )
  );

-- Inventory Events, Suppliers, Stock Purchases, Seller Expenses (Seller & Admin ONLY)
CREATE POLICY "Seller read own inventory events" ON inventory_events
  FOR SELECT USING (is_store_member(seller_id) OR is_platform_admin());
CREATE POLICY "Seller insert own inventory events" ON inventory_events
  FOR INSERT WITH CHECK (is_store_member(seller_id) OR is_platform_admin());

CREATE POLICY "Seller manage suppliers" ON suppliers
  FOR ALL USING (is_store_member(seller_id) OR is_platform_admin());

CREATE POLICY "Seller manage stock purchases" ON stock_purchases
  FOR ALL USING (is_store_member(seller_id) OR is_platform_admin());

CREATE POLICY "Seller manage expenses" ON seller_expenses
  FOR ALL USING (is_store_member(seller_id) OR is_platform_admin());

-- Reviews
CREATE POLICY "Public read reviews" ON reviews FOR SELECT USING (true);
CREATE POLICY "Customer create own review" ON reviews FOR INSERT WITH CHECK (customer_id = auth.uid());

-- Support Tickets
CREATE POLICY "User read own tickets" ON support_tickets
  FOR SELECT USING (user_id = auth.uid() OR is_platform_admin());
CREATE POLICY "User create ticket" ON support_tickets
  FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admin manage tickets" ON support_tickets FOR ALL USING (is_platform_admin());

-- Admin Audit Logs
CREATE POLICY "Admin read audit logs" ON admin_audit_logs FOR SELECT USING (is_platform_admin());
CREATE POLICY "Admin insert audit logs" ON admin_audit_logs FOR INSERT WITH CHECK (is_platform_admin());

-- Notifications
CREATE POLICY "User manage own notifications" ON notifications
  FOR ALL USING (user_id = auth.uid() OR is_platform_admin());

-- Platform Settings
CREATE POLICY "Public read platform settings" ON platform_settings FOR SELECT USING (true);
CREATE POLICY "Admin update platform settings" ON platform_settings FOR ALL USING (is_platform_admin());

