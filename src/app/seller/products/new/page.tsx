'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { SellerShell } from '@/components/seller/seller-shell';
import { ProductForm } from '@/components/seller/product-form';
import { Category } from '@/types/domain';

export default function NewProductPage() {
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    fetch('/api/seller/workspace')
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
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
        {categories.length > 0 && <ProductForm categories={categories} />}
      </div>
    </SellerShell>
  );
}

