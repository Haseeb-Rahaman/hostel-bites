import { Order, OrderItemPublic, OrderItemSeller, PublicProduct, SellerProduct } from '@/types/domain';

export function toPublicProduct(
  p: SellerProduct,
  meta?: { category_name?: string; category_slug?: string; seller_name?: string; seller_slug?: string }
): PublicProduct {
  return {
    id: p.id,
    seller_id: p.seller_id,
    category_id: p.category_id,
    category_name: meta?.category_name ?? p.category_name,
    category_slug: meta?.category_slug ?? p.category_slug,
    seller_name: meta?.seller_name ?? p.seller_name,
    seller_slug: meta?.seller_slug ?? p.seller_slug,
    name: p.name,
    description: p.description,
    unit: p.unit,
    image_url: p.image_url,
    selling_price: p.selling_price,
    available_stock: Math.max(0, p.stock_quantity - p.reserved_quantity),
    is_available: p.is_available,
    is_bestseller: p.is_bestseller,
    is_featured: p.is_featured,
    is_demo: p.is_demo,
    created_at: p.created_at,
    updated_at: p.updated_at,
  };
}

export function toPublicOrder(order: Order): Order {
  const safeItems: OrderItemPublic[] = ((order.items || []) as OrderItemSeller[]).map((item) => ({
    id: item.id,
    order_id: item.order_id,
    product_id: item.product_id,
    product_name_snapshot: item.product_name_snapshot,
    selling_price_snapshot: item.selling_price_snapshot,
    quantity: item.quantity,
    line_total: item.line_total,
  }));

  return {
    ...order,
    items: safeItems,
  };
}

