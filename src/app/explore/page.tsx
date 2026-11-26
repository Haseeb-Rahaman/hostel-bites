'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, SlidersHorizontal } from 'lucide-react';
import { CustomerShell } from '@/components/customer/customer-shell';
import { StoreCard } from '@/components/customer/store-card';
import { ProductCard } from '@/components/customer/product-card';
import { NotFoundPan } from '@/components/customer/not-found-pan';
import { Input, Select } from '@/components/ui/primitives';
import { Campus, Category, Hostel, PublicProduct, SellerStore } from '@/types/domain';
import { useCampusLocation, useRealtime } from '@/components/providers/app-providers';

function ExploreContent() {
  const searchParams = useSearchParams();
  const { campusId, hostelId } = useCampusLocation();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState('all');
  const [fulfilment, setFulfilment] = useState<'all' | 'pickup' | 'delivery'>('all');
  const [under50, setUnder50] = useState(false);
  const [openNow, setOpenNow] = useState(false);
  const [sort, setSort] = useState<'popular' | 'price_asc' | 'price_desc' | 'prep_time'>('popular');
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<{
    campuses: Campus[];
    hostels: Hostel[];
    categories: Category[];
    stores: SellerStore[];
    products: PublicProduct[];
  }>({ campuses: [], hostels: [], categories: [], stores: [], products: [] });

  const fetchCatalog = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category !== 'all') params.set('category', category);
    if (fulfilment === 'pickup') params.set('pickup', 'true');
    if (fulfilment === 'delivery') params.set('delivery', 'true');
    if (under50) params.set('under50', 'true');
    if (openNow) params.set('openNow', 'true');
    if (campusId) params.set('campusId', campusId);
    if (hostelId) params.set('hostelId', hostelId);
    params.set('sort', sort);

    const res = await fetch(`/api/catalog?${params.toString()}`, { cache: 'no-store' });
    if (res.ok) {
      setCatalog(await res.json());
    }
    setLoading(false);
  }, [campusId, category, fulfilment, hostelId, openNow, q, sort, under50]);

  useEffect(() => {
    void Promise.resolve().then(() => fetchCatalog());
  }, [fetchCatalog]);

  useRealtime(
    useCallback(
      (evt) => {
        if (evt.channel === 'products' || evt.channel === 'stores') {
          fetchCatalog();
        }
      },
      [fetchCatalog]
    )
  );

  const activeHostel = catalog.hostels.find((h) => h.id === hostelId);

  return (
    <CustomerShell campuses={catalog.campuses} hostels={catalog.hostels}>
      <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight">
              Explore {activeHostel ? activeHostel.name : 'Marketplace'}
            </h1>
            <p className="text-sm text-[#3B332B]">
              Browse approved {activeHostel ? `${activeHostel.name} ` : 'hostel '}vendors and live menu items.
            </p>
          </div>
          <div className="text-xs font-mono text-[#3B332B]">
            {catalog.stores.length} stores · {catalog.products.length} items
          </div>
        </div>

        {/* Filter Bar */}
        <div className="brutal-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
          <div className="lg:col-span-2 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3B332B]" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search Maggi, chips, sellers..."
              className="pl-9"
            />
          </div>
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All Categories</option>
            {catalog.categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select
            value={fulfilment}
            onChange={(e) => setFulfilment(e.target.value as 'all' | 'pickup' | 'delivery')}
          >
            <option value="all">Pickup & Delivery</option>
            <option value="pickup">Pickup Available</option>
            <option value="delivery">Delivery Available</option>
          </Select>
          <Select
            value={sort}
            onChange={(e) =>
              setSort(e.target.value as 'popular' | 'price_asc' | 'price_desc' | 'prep_time')
            }
          >
            <option value="popular">Sort: Popular</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="prep_time">Fastest Prep Time</option>
          </Select>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setOpenNow(!openNow)}
              className={`px-2.5 py-2 rounded-none border font-semibold cursor-pointer ${
                openNow
                  ? 'border-[#000000] text-[#000000] bg-[#F5DECD]'
                  : 'border-[#000000] text-[#3B332B]'
              }`}
            >
              Open
            </button>
            <button
              type="button"
              onClick={() => setUnder50(!under50)}
              className={`px-2.5 py-2 rounded-none border font-semibold cursor-pointer ${
                under50
                  ? 'border-[#000000] text-[#000000] bg-[#F5DECD]'
                  : 'border-[#000000] text-[#3B332B]'
              }`}
            >
              ≤₹50
            </button>
          </div>
        </div>

        {loading ? (
          <div className="brutal-card p-10 text-center text-sm text-[#3B332B]">
            Loading live campus catalog...
          </div>
        ) : (
          <>
            {catalog.stores.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-[#000000]" />
                  Matching Stores ({catalog.stores.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {catalog.stores.map((store) => (
                    <StoreCard key={store.id} store={store} />
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <h2 className="text-lg font-bold">Products ({catalog.products.length})</h2>
              {catalog.products.length === 0 ? (
                <NotFoundPan
                  embedded
                  title="Item Not Found !"
                  subtitle={
                    q.trim()
                      ? `No available products matched "${q.trim()}" in ${activeHostel?.name || 'this hostel'}.`
                      : `No products match your current filters in ${activeHostel?.name || 'this hostel'}.`
                  }
                  actionLabel="Clear Search & Filters"
                  onAction={() => {
                    setQ('');
                    setCategory('all');
                    setFulfilment('all');
                    setUnder50(false);
                    setOpenNow(false);
                  }}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {catalog.products.map((product) => (
                    <ProductCard key={product.id} product={product} showSeller />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </CustomerShell>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-[#3B332B]">Loading Explore...</div>}>
      <ExploreContent />
    </Suspense>
  );
}

