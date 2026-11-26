'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Clock, MapPin, Star, Truck } from 'lucide-react';
import { CustomerShell } from '@/components/customer/customer-shell';
import { NotFoundPan } from '@/components/customer/not-found-pan';
import { ProductCard } from '@/components/customer/product-card';
import { Badge } from '@/components/ui/primitives';
import { Campus, Category, Hostel, PublicProduct, SellerStore } from '@/types/domain';
import { formatINR } from '@/lib/utils';
import { useRealtime } from '@/components/providers/app-providers';

export default function StorePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [store, setStore] = useState<SellerStore | null>(null);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  const loadStore = useCallback(async () => {
    const res = await fetch('/api/catalog', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setCampuses(data.campuses || []);
      setHostels(data.hostels || []);
      setCategories(data.categories || []);
      const found = (data.stores as SellerStore[]).find((s) => s.slug === slug) || null;
      setStore(found);
      if (found) {
        setProducts((data.products as PublicProduct[]).filter((p) => p.seller_id === found.id));
      }
    }
    setLoading(false);
  }, [slug]);

  useEffect(() => {
    void Promise.resolve().then(() => loadStore());
  }, [loadStore]);

  useRealtime(
    useCallback(
      (evt) => {
        if (evt.channel === 'products' || evt.channel === 'stores') {
          loadStore();
        }
      },
      [loadStore]
    )
  );

  if (loading) {
    return (
      <CustomerShell>
        <div className="mx-auto max-w-7xl px-4 py-12 text-center text-[#3B332B]">
          Loading store menu...
        </div>
      </CustomerShell>
    );
  }

  if (!store) {
    return (
      <CustomerShell campuses={campuses} hostels={hostels}>
        <div className="mx-auto max-w-3xl px-4 py-10">
          <NotFoundPan
            embedded
            title="Item Not Found !"
            subtitle="This store was not found or is still awaiting Platform Admin approval."
          />
        </div>
      </CustomerShell>
    );
  }

  const isOpen = store.is_open && !store.is_paused;
  const visibleProducts =
    selectedCat === 'all'
      ? products
      : products.filter((p) => p.category_slug === selectedCat);

  const storeCategorySlugs = new Set(products.map((p) => p.category_slug).filter(Boolean));
  const storeCategories = categories.filter((c) => storeCategorySlugs.has(c.slug));

  return (
    <CustomerShell campuses={campuses} hostels={hostels}>
      {/* Store Banner */}
      <div className="border-b-2 border-[#000000] bg-[#FDF6EC]">
        <div className="mx-auto max-w-7xl px-4 py-6 space-y-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3B332B] hover:text-[#000000]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Stores
          </Link>

          <div className="grid md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-8 flex flex-col sm:flex-row items-start gap-5">
              {store.logo_url && (
                <img
                  src={store.logo_url}
                  alt={store.name}
                  className="h-24 w-24 rounded-none border-2 border-[#000000] object-cover shrink-0 shadow-[4px_4px_0px_#000]"
                />
              )}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-3xl font-black tracking-tight">{store.name}</h1>
                  {isOpen ? (
                    <Badge variant="lime">OPEN NOW</Badge>
                  ) : (
                    <Badge variant="error">{store.is_paused ? 'PAUSED' : 'CLOSED'}</Badge>
                  )}
                </div>
                <p className="text-sm text-[#3B332B]">{store.description}</p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#3B332B] pt-1">
                  <span className="inline-flex items-center gap-1 text-[#000000]">
                    <Star className="h-3.5 w-3.5 fill-[#FFDE00] text-[#000000]" />
                    {store.rating.toFixed(1)} ({store.total_orders} orders)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#000000]" />
                    {store.prep_time_minutes} mins prep · Hours {store.operating_hours.open}–
                    {store.operating_hours.close}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#000000]" />
                    {store.pickup_location}
                  </span>
                </div>
              </div>
            </div>

            <div className="md:col-span-4 brutal-card p-4 bg-[#F5DECD] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#3B332B]">Minimum Order</span>
                <span className="font-mono font-bold">{formatINR(store.min_order_amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#3B332B]">Pickup</span>
                <span className="font-bold text-[#15803D]">
                  {store.pickup_enabled ? 'Available (Free)' : 'Unavailable'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#3B332B]">Hostel Delivery</span>
                <span className="font-bold text-[#000000] inline-flex items-center gap-1">
                  <Truck className="h-3.5 w-3.5 text-[#000000]" />
                  {store.delivery_enabled ? formatINR(store.delivery_fee) : 'Unavailable'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Menu */}
      <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
        {!isOpen && (
          <div className="rounded-none border-2 border-[#000000] bg-[#E6753E]/25 p-4 text-sm text-[#B91C1C] font-semibold">
            This store is currently {store.is_paused ? 'temporarily paused' : 'closed'}. You can
            browse the menu, but checkout is disabled until the seller reopens.
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`px-3 py-1.5 rounded-none border-2 text-xs font-bold cursor-pointer ${
              selectedCat === 'all'
                ? 'bg-[#F1B84A] text-[#000000] border-[#000000]'
                : 'bg-[#FDF6EC] text-[#000000] border-[#000000]'
            }`}
          >
            All ({products.length})
          </button>
          {storeCategories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCat(c.slug)}
              className={`px-3 py-1.5 rounded-none border-2 text-xs font-bold cursor-pointer ${
                selectedCat === c.slug
                  ? 'bg-[#F1B84A] text-[#000000] border-[#000000]'
                  : 'bg-[#FDF6EC] text-[#000000] border-[#000000]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {visibleProducts.length === 0 ? (
          <NotFoundPan
            embedded
            title="Item Not Found !"
            subtitle="No items available in this category yet."
            actionLabel={selectedCat !== 'all' ? 'Show All Items' : undefined}
            onAction={selectedCat !== 'all' ? () => setSelectedCat('all') : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </CustomerShell>
  );
}

