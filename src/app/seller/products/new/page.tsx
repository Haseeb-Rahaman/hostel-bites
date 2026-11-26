'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { SellerShell } from '@/components/seller/seller-shell';
import { ProductForm } from '@/components/seller/product-form';
import { Category } from '@/types/domain';

export default function NewProductPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/seller/workspace', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setCategories(d.categories || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <SellerShell>
      <div className="space-y-4">
        <Link
          href="/seller/products"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3B332B] hover:text-[#000000]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Products
        </Link>
        <h1 className="text-3xl font-black tracking-tight">Add New Product</h1>
        {loading ? (
          <div className="brutal-card p-8 text-center text-[#3B332B]">Loading product editor...</div>
        ) : (
          <ProductForm categories={categories} />
        )}
      </div>
    </SellerShell>
  );
}

