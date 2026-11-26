'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { PublicProduct } from '@/types/domain';
import { Badge, Button } from '@/components/ui/primitives';
import { formatINR } from '@/lib/utils';
import { useCart } from '@/components/providers/app-providers';

export function ProductCard({
  product,
  showSeller = false,
}: {
  product: PublicProduct;
  showSeller?: boolean;
}) {
  const { addToCart } = useCart();
  const [qty, setQty] = useState(1);
  const soldOut = !product.is_available || product.available_stock <= 0;

  return (
    <div className="brutal-card-hover flex flex-col overflow-hidden">
      <div
        className={`relative w-full border-b-[3px] border-[#000000] ${
          product.image_url ? 'h-36 bg-[#222222]' : 'h-28 bg-[#F5DECD]'
        }`}
      >
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center px-4 pt-6 pb-2 text-center">
            <span className="font-black uppercase tracking-tight text-base text-[#000000] line-clamp-2">
              {product.name}
            </span>
          </div>
        )}
        <div className="absolute top-2 left-2 flex gap-1.5">
          {product.is_bestseller && <Badge variant="lime">SPECIAL</Badge>}
          {soldOut && <Badge variant="error">SOLD OUT</Badge>}
          {!soldOut && product.available_stock <= 5 && (
            <Badge variant="warning">Only {product.available_stock} left</Badge>
          )}
        </div>
        <div className="absolute bottom-2 right-2 bg-[#F1B84A] text-[#000000] border-2 border-[#000000] shadow-[3px_3px_0px_#000000] px-2 py-0.5 font-mono font-black text-sm">
          {formatINR(product.selling_price)}
        </div>
      </div>

      <div className="p-3.5 flex-1 flex flex-col justify-between space-y-3 bg-[#FDF6EC]">
        <div>
          {showSeller && product.seller_slug && (
            <Link
              href={`/store/${product.seller_slug}`}
              className="inline-block text-[10px] font-black uppercase tracking-widest text-[#000000] bg-[#62CEB9] border-2 border-[#000000] px-1.5 py-0.5 mb-1.5 hover:bg-[#F1B84A] transition-colors"
            >
              {product.seller_name}
            </Link>
          )}
          <div className="flex items-baseline justify-between gap-2 menu-leader pb-1">
            <h4 className="font-black uppercase tracking-tight text-sm text-[#000000]">
              {product.name}
            </h4>
            <span className="font-mono font-black text-xs text-[#000000] shrink-0">
              {formatINR(product.selling_price)}
            </span>
          </div>
          <p className="mt-1.5 text-xs font-medium text-[#3B332B] line-clamp-2">
            {product.description}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2.5 border-t-2 border-dotted border-[#000000]">
          {!soldOut ? (
            <>
              <div className="inline-flex items-center rounded-none border-2 border-[#000000] bg-[#F5DECD]">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="px-2 py-1 text-[#000000] hover:bg-[#F1B84A] transition-colors cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="px-2.5 text-xs font-mono font-black border-x-2 border-[#000000] text-[#000000]">
                  {qty}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQty((q) => Math.min(product.available_stock, q + 1))}
                  className="px-2 py-1 text-[#000000] hover:bg-[#F1B84A] transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  addToCart(product, qty);
                  setQty(1);
                }}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Add
              </Button>
            </>
          ) : (
            <span className="w-full text-center text-xs font-black uppercase text-[#000000] py-1 border-2 border-[#000000] bg-[#E6753E]">
              Sold Out
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
