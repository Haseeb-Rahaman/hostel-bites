'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { SellerShell } from '@/components/seller/seller-shell';
import { ProductForm } from '@/components/seller/product-form';
import { Category, SellerProduct } from '@/types/domain';

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [categories, setCategories] = useState<Category[]>([]);
  const [product, setProduct] = useState<SellerProduct | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/seller/workspace', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setCategories(d.categories || []);
        const found = (d.products as SellerProduct[])?.find((p) => p.id === id) || null;
        setProduct(found);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  return (
    <SellerShell>
      <div className="space-y-4">
        <Link
          href="/seller/products"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3B332B] hover:text-[#000000]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Products
        </Link>
        <h1 className="text-3xl font-black tracking-tight">Edit Product</h1>
        {loading ? (
          <div className="brutal-card p-8 text-center text-[#3B332B]">Loading product...</div>
        ) : !product ? (
          <div className="brutal-card p-8 text-center text-[#B91C1C]">Product not found</div>
        ) : (
          <ProductForm categories={categories} initialProduct={product} />
        )}
      </div>
    </SellerShell>
  );
}

