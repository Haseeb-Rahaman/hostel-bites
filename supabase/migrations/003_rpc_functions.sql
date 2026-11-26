-- HostelBites Atomic RPC Functions
-- Migration 003

-- 1. Atomic Order Placement with Row-Level Locking (FOR UPDATE)
CREATE OR REPLACE FUNCTION place_order_atomic(
  p_customer_id UUID,
  p_seller_id UUID,
  p_campus_id UUID,
  p_hostel_id UUID,
  p_block TEXT,
  p_room_number TEXT,
  p_delivery_instructions TEXT,
  p_fulfilment_method fulfilment_method,
  p_payment_method payment_method,
  p_upi_reference TEXT,
  p_items JSONB -- array of { product_id, quantity }
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_store RECORD;
  v_item JSONB;
  v_product RECORD;
  v_available INT;
  v_subtotal NUMERIC(10, 2) := 0;
  v_delivery_fee NUMERIC(10, 2) := 0;
  v_total NUMERIC(10, 2) := 0;
  v_order_id UUID;
  v_order_number TEXT;
  v_payment_status payment_status;
  v_qty INT;
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_customer_id THEN
    RAISE EXCEPTION 'Forbidden: customer mismatch';
  END IF;

  -- Lock and validate store
  SELECT * INTO v_store FROM seller_stores WHERE id = p_seller_id FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Seller store not found';
  END IF;
  IF v_store.approval_status <> 'approved' THEN
    RAISE EXCEPTION 'Seller store is not approved';
  END IF;
  IF NOT v_store.is_open OR v_store.is_paused THEN
    RAISE EXCEPTION 'Store is currently closed or paused';
  END IF;
  IF p_fulfilment_method = 'pickup' AND NOT v_store.pickup_enabled THEN
    RAISE EXCEPTION 'Pickup is not enabled for this store';
  END IF;
  IF p_fulfilment_method = 'delivery' AND NOT v_store.delivery_enabled THEN
    RAISE EXCEPTION 'Delivery is not enabled for this store';
  END IF;

  -- Create order number
  v_order_number := 'HB-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  IF p_payment_method = 'upi' THEN
    v_payment_status := CASE WHEN COALESCE(trim(p_upi_reference), '') <> '' THEN 'awaiting_verification' ELSE 'pending' END;
  ELSE
    v_payment_status := 'cash_pending';
  END IF;

  v_delivery_fee := CASE WHEN p_fulfilment_method = 'delivery' THEN v_store.delivery_fee ELSE 0 END;

  -- Insert placeholder order first (updated after items loop)
  INSERT INTO orders (
    order_number, customer_id, seller_id, campus_id, hostel_id,
    block, room_number, delivery_instructions, fulfilment_method,
    status, subtotal, delivery_fee, discount, total,
    payment_method, payment_status, upi_reference, estimated_prep_minutes,
    expires_at
  ) VALUES (
    v_order_number, p_customer_id, p_seller_id, p_campus_id, p_hostel_id,
    COALESCE(p_block, ''), COALESCE(p_room_number, ''), COALESCE(p_delivery_instructions, ''), p_fulfilment_method,
    'pending_acceptance', 0, v_delivery_fee, 0, 0,
    p_payment_method, v_payment_status, COALESCE(p_upi_reference, ''), v_store.prep_time_minutes,
    now() + interval '15 minutes'
  )
  RETURNING id INTO v_order_id;

  -- Lock products in deterministic order to prevent deadlocks
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) ORDER BY (value->>'product_id')
  LOOP
    v_qty := (v_item->>'quantity')::INT;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid item quantity';
    END IF;

    SELECT * INTO v_product
    FROM products
    WHERE id = (v_item->>'product_id')::UUID AND seller_id = p_seller_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product does not belong to selected seller';
    END IF;
    IF NOT v_product.is_available THEN
      RAISE EXCEPTION 'Product "%" is currently unavailable', v_product.name;
    END IF;

    v_available := v_product.stock_quantity - v_product.reserved_quantity;
    IF v_available < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for "%". Available: %', v_product.name, v_available;
    END IF;

    -- Reserve stock atomically
    UPDATE products
    SET reserved_quantity = reserved_quantity + v_qty,
        updated_at = now()
    WHERE id = v_product.id;

    -- Inventory event
    INSERT INTO inventory_events (
      product_id, seller_id, event_type, quantity_delta,
      previous_stock, new_stock, previous_reserved, new_reserved,
      reference_id, note, created_by
    ) VALUES (
      v_product.id, p_seller_id, 'order_reservation', -v_qty,
      v_product.stock_quantity, v_product.stock_quantity,
      v_product.reserved_quantity, v_product.reserved_quantity + v_qty,
      v_order_id, 'Reserved for order ' || v_order_number, p_customer_id
    );

    -- Order item snapshot
    INSERT INTO order_items (
      order_id, product_id, product_name_snapshot,
      selling_price_snapshot, buying_cost_snapshot,
      quantity, line_total
    ) VALUES (
      v_order_id, v_product.id, v_product.name,
      v_product.selling_price, v_product.average_buying_cost,
      v_qty, v_product.selling_price * v_qty
    );

    v_subtotal := v_subtotal + (v_product.selling_price * v_qty);
  END LOOP;

  IF v_subtotal < v_store.min_order_amount THEN
    RAISE EXCEPTION 'Minimum order amount is ₹%', v_store.min_order_amount;
  END IF;

  v_total := v_subtotal + v_delivery_fee;

  UPDATE orders
  SET subtotal = v_subtotal,
      total = v_total,
      updated_at = now()
  WHERE id = v_order_id;

  -- Payment record
  INSERT INTO payments (
    order_id, seller_id, customer_id, method, amount, status, upi_reference
  ) VALUES (
    v_order_id, p_seller_id, p_customer_id, p_payment_method, v_total, v_payment_status, COALESCE(p_upi_reference, '')
  );

  -- Initial status event
  INSERT INTO order_status_events (order_id, from_status, to_status, changed_by, note)
  VALUES (v_order_id, NULL, 'pending_acceptance', p_customer_id, 'Order placed by customer');

  -- Notify seller
  INSERT INTO notifications (user_id, title, body, type, reference_id)
  VALUES (v_store.owner_id, 'New Order ' || v_order_number, 'You received a new order worth ₹' || v_total, 'new_order', v_order_id::text);

  RETURN v_order_id;
END;
$$;

-- 2. Transition Order Status with Atomic Inventory Finalization / Release
CREATE OR REPLACE FUNCTION transition_order_status(
  p_order_id UUID,
  p_actor_id UUID,
  p_next_status order_status,
  p_note TEXT DEFAULT ''
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_product RECORD;
BEGIN
  SELECT * INTO v_order FROM orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF p_next_status = 'out_for_delivery' AND v_order.fulfilment_method = 'pickup' THEN
    RAISE EXCEPTION 'Pickup orders cannot be marked out for delivery';
  END IF;

  IF NOT (
    (v_order.status = 'pending_acceptance' AND p_next_status IN ('accepted', 'rejected', 'cancelled')) OR
    (v_order.status = 'accepted' AND p_next_status IN ('preparing', 'cancelled')) OR
    (v_order.status = 'preparing' AND p_next_status IN ('ready', 'cancelled')) OR
    (v_order.status = 'ready' AND p_next_status IN ('out_for_delivery', 'completed')) OR
    (v_order.status = 'out_for_delivery' AND p_next_status = 'completed')
  ) THEN
    RAISE EXCEPTION 'Invalid status transition from % to %', v_order.status, p_next_status;
  END IF;

  -- On cancel or reject: release reserved stock
  IF p_next_status IN ('rejected', 'cancelled') AND v_order.status NOT IN ('rejected', 'cancelled', 'completed') THEN
    FOR v_item IN SELECT * FROM order_items WHERE order_id = p_order_id
    LOOP
      SELECT * INTO v_product FROM products WHERE id = v_item.product_id FOR UPDATE;
      UPDATE products
      SET reserved_quantity = GREATEST(reserved_quantity - v_item.quantity, 0),
          updated_at = now()
      WHERE id = v_product.id;

      INSERT INTO inventory_events (
        product_id, seller_id, event_type, quantity_delta,
        previous_stock, new_stock, previous_reserved, new_reserved,
        reference_id, note, created_by
      ) VALUES (
        v_product.id, v_order.seller_id, 'order_cancellation', v_item.quantity,
        v_product.stock_quantity, v_product.stock_quantity,
        v_product.reserved_quantity, GREATEST(v_product.reserved_quantity - v_item.quantity, 0),
        p_order_id, 'Released reservation for ' || v_order.order_number, p_actor_id
      );
    END LOOP;
  END IF;

  -- On complete: deduct both stock_quantity and reserved_quantity permanently
  IF p_next_status = 'completed' AND v_order.status <> 'completed' THEN
    FOR v_item IN SELECT * FROM order_items WHERE order_id = p_order_id
    LOOP
      SELECT * INTO v_product FROM products WHERE id = v_item.product_id FOR UPDATE;
      UPDATE products
      SET stock_quantity = GREATEST(stock_quantity - v_item.quantity, 0),
          reserved_quantity = GREATEST(reserved_quantity - v_item.quantity, 0),
          updated_at = now()
      WHERE id = v_product.id;

      INSERT INTO inventory_events (
        product_id, seller_id, event_type, quantity_delta,
        previous_stock, new_stock, previous_reserved, new_reserved,
        reference_id, note, created_by
      ) VALUES (
        v_product.id, v_order.seller_id, 'order_completion', -v_item.quantity,
        v_product.stock_quantity, GREATEST(v_product.stock_quantity - v_item.quantity, 0),
        v_product.reserved_quantity, GREATEST(v_product.reserved_quantity - v_item.quantity, 0),
        p_order_id, 'Completed order ' || v_order.order_number, p_actor_id
      );
    END LOOP;

    UPDATE seller_stores SET total_orders = total_orders + 1 WHERE id = v_order.seller_id;
  END IF;

  UPDATE orders
  SET status = p_next_status,
      rejection_reason = CASE WHEN p_next_status = 'rejected' THEN COALESCE(p_note, '') ELSE rejection_reason END,
      updated_at = now()
  WHERE id = p_order_id;

  INSERT INTO order_status_events (order_id, from_status, to_status, changed_by, note)
  VALUES (p_order_id, v_order.status, p_next_status, p_actor_id, COALESCE(p_note, ''));
END;
$$;

-- 3. Record Stock Purchase with Weighted-Average Cost
CREATE OR REPLACE FUNCTION record_stock_purchase(
  p_seller_id UUID,
  p_product_id UUID,
  p_supplier_name TEXT,
  p_quantity INT,
  p_total_cost NUMERIC(10, 2),
  p_purchase_date DATE,
  p_notes TEXT,
  p_actor_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_product RECORD;
  v_unit_cost NUMERIC(10, 2);
  v_new_avg_cost NUMERIC(10, 2);
  v_purchase_id UUID;
BEGIN
  IF p_quantity <= 0 THEN
    RAISE EXCEPTION 'Purchase quantity must be positive';
  END IF;

  SELECT * INTO v_product FROM products WHERE id = p_product_id AND seller_id = p_seller_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found for this seller';
  END IF;

  v_unit_cost := ROUND(p_total_cost / p_quantity, 2);
  IF (v_product.stock_quantity + p_quantity) > 0 THEN
    v_new_avg_cost := ROUND(
      ((v_product.stock_quantity * v_product.average_buying_cost) + (p_quantity * v_unit_cost))
      / (v_product.stock_quantity + p_quantity),
      2
    );
  ELSE
    v_new_avg_cost := v_unit_cost;
  END IF;

  INSERT INTO stock_purchases (
    seller_id, product_id, supplier_name, quantity, total_cost, unit_cost, purchase_date, notes, created_by
  ) VALUES (
    p_seller_id, p_product_id, COALESCE(p_supplier_name, ''), p_quantity, p_total_cost, v_unit_cost, COALESCE(p_purchase_date, CURRENT_DATE), COALESCE(p_notes, ''), p_actor_id
  )
  RETURNING id INTO v_purchase_id;

  UPDATE products
  SET stock_quantity = stock_quantity + p_quantity,
      buying_cost = v_unit_cost,
      average_buying_cost = v_new_avg_cost,
      updated_at = now()
  WHERE id = p_product_id;

  INSERT INTO inventory_events (
    product_id, seller_id, event_type, quantity_delta,
    previous_stock, new_stock, previous_reserved, new_reserved,
    reference_id, note, created_by
  ) VALUES (
    p_product_id, p_seller_id, 'purchase_restock', p_quantity,
    v_product.stock_quantity, v_product.stock_quantity + p_quantity,
    v_product.reserved_quantity, v_product.reserved_quantity,
    v_purchase_id, 'Restock from ' || COALESCE(p_supplier_name, 'Wholesaler'), p_actor_id
  );

  RETURN v_purchase_id;
END;
$$;

-- 4. Release Expired Unpaid Order Reservations
CREATE OR REPLACE FUNCTION release_expired_reservations()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_order RECORD;
  v_released INT := 0;
BEGIN
  FOR v_order IN
    SELECT id
    FROM orders
    WHERE status = 'pending_acceptance'
      AND payment_method = 'upi'
      AND payment_status = 'pending'
      AND expires_at IS NOT NULL
      AND expires_at < now()
    FOR UPDATE SKIP LOCKED
  LOOP
    PERFORM transition_order_status(v_order.id, NULL, 'cancelled', 'Expired unpaid reservation');
    v_released := v_released + 1;
  END LOOP;

  RETURN v_released;
END;
$$;

