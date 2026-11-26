'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { CustomerShell } from '@/components/customer/customer-shell';
import { useCart } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/primitives';
import { formatINR } from '@/lib/utils';
import { SellerStore } from '@/types/domain';

export default function CartPage() {
  const { cart, subtotal, updateQuantity, removeFromCart, clearCart } = useCart();
  const [store, setStore] = useState<SellerStore | null>(null);

  useEffect(() => {
    if (!cart.sellerId) {
      void Promise.resolve().then(() => setStore(null));
      return;
    }
    fetch('/api/catalog', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        const found = (data.stores as SellerStore[]).find((s) => s.id === cart.sellerId) || null;
        setStore(found);
      })
      .catch(() => {});
  }, [cart.sellerId]);

  const deliveryFee = store?.delivery_enabled ? store.delivery_fee : 0;
  const grandTotal = subtotal + deliveryFee;

  return (
    <CustomerShell>
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-black tracking-tight">Your Cart</h1>
          {cart.items.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearCart}>
              <Trash2 className="h-4 w-4" /> Clear Cart
            </Button>
          )}
        </div>

        {cart.items.length === 0 ? (
          <div className="brutal-card p-12 text-center space-y-4">
            <ShoppingBag className="h-12 w-12 mx-auto text-[#3B332B]" />
            <h2 className="text-xl font-bold">Your cart is empty</h2>
            <p className="text-sm text-[#3B332B]">
              Explore hostel stores for Maggi, chips, drinks, and late-night snacks.
            </p>
            <Link href="/explore">
              <Button>Browse Marketplace</Button>
            </Link>
          </div>
        ) : (
          <div className="grid md:grid-cols-12 gap-6">
            <div className="md:col-span-8 space-y-3">
              <div className="brutal-card p-4 flex items-center justify-between bg-[#FDF6EC]">
                <div>
                  <span className="text-xs uppercase font-mono text-[#3B332B]">Ordering from</span>
                  <h2 className="text-lg font-bold text-[#000000]">{cart.sellerName}</h2>
                </div>
                {cart.sellerSlug && (
                  <Link href={`/store/${cart.sellerSlug}`} className="text-xs font-bold hover:underline">
                    Add more items →
                  </Link>
                )}
              </div>

              {cart.items.map(({ product, quantity }) => (
                <div
                  key={product.id}
                  className="brutal-card p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {product.image_url && (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-14 w-14 rounded-none object-cover border border-[#000000] shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm truncate">{product.name}</h3>
                      <p className="text-xs font-mono text-[#3B332B]">
                        {formatINR(product.selling_price)} each
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="inline-flex items-center rounded-none border border-[#000000] bg-[#F5DECD]">
                      <button
                        type="button"
                        onClick={() => updateQuantity(product.id, quantity - 1)}
                        className="px-2 py-1 text-[#3B332B] hover:text-[#000000]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-mono font-bold">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(product.id, quantity + 1)}
                        className="px-2 py-1 text-[#3B332B] hover:text-[#000000]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="font-mono font-bold text-sm w-16 text-right">
                      {formatINR(product.selling_price * quantity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFromCart(product.id)}
                      className="text-[#3B332B] hover:text-[#B91C1C]"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="md:col-span-4">
              <div className="brutal-card brutal-shadow-lime p-5 space-y-4 bg-[#FDF6EC]">
                <h3 className="font-black text-lg">Bill Summary</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-[#3B332B]">
                    <span>Item Subtotal</span>
                    <span className="font-mono text-[#000000]">{formatINR(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#3B332B]">
                    <span>Est. Delivery Fee</span>
                    <span className="font-mono text-[#000000]">{formatINR(deliveryFee)}</span>
                  </div>
                  <div className="flex justify-between text-[#3B332B]">
                    <span>Discount</span>
                    <span className="font-mono text-[#15803D]">₹0</span>
                  </div>
                  <div className="border-t-2 border-[#000000] pt-3 flex justify-between font-black text-base">
                    <span>Grand Total</span>
                    <span className="font-mono text-[#000000]">{formatINR(grandTotal)}</span>
                  </div>
                </div>

                {store && subtotal < store.min_order_amount && (
                  <p className="text-xs text-[#92400E] font-semibold">
                    Add {formatINR(store.min_order_amount - subtotal)} more to meet the minimum
                    order of {formatINR(store.min_order_amount)}.
                  </p>
                )}

                <Link href="/checkout" className="block">
                  <Button className="w-full" size="lg">
                    Proceed to Checkout <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </CustomerShell>
  );
}

