'use client';

import React, { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Flame, Maximize2, Search, Sparkles, Tag, Timer, Zap } from 'lucide-react';
import { Campus, Category, Hostel, PublicProduct, SellerStore } from '@/types/domain';
import { CustomerShell } from '@/components/customer/customer-shell';
import { StoreCard } from '@/components/customer/store-card';
import { ProductCard } from '@/components/customer/product-card';
import { FoodTruckShowcase } from '@/components/customer/food-truck';
import { NotFoundPan } from '@/components/customer/not-found-pan';
import { BurritoToggle } from '@/components/ui/burrito-toggle';
import { Button } from '@/components/ui/primitives';
import { useCampusLocation, useRealtime } from '@/components/providers/app-providers';
import { cn } from '@/lib/utils';

const ParkRideCanvas = dynamic(
  () => import('@/components/customer/park-ride-canvas').then((m) => m.ParkRideCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full flex items-center justify-center bg-[#dce9df] text-xs font-bold uppercase text-[#222222]">
        Loading 3D Park Ride...
      </div>
    ),
  }
);

export function HomeClient({
  initialData,
}: {
  initialData: {
    campuses: Campus[];
    hostels: Hostel[];
    categories: Category[];
    stores: SellerStore[];
    products: PublicProduct[];
  };
}) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [heroQuery, setHeroQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [openNow, setOpenNow] = useState(false);
  const [pickupOnly, setPickupOnly] = useState(false);
  const [deliveryOnly, setDeliveryOnly] = useState(false);
  const [under50, setUnder50] = useState(false);
  const [heroShowcase, setHeroShowcase] = useState<'ride' | 'truck'>('ride');

  const refreshCatalog = useCallback(async () => {
    const res = await fetch('/api/catalog', { cache: 'no-store' });
    if (res.ok) {
      setData(await res.json());
    }
  }, []);

  useRealtime(
    useCallback(
      (evt) => {
        if (evt.channel === 'products' || evt.channel === 'stores') {
          refreshCatalog();
        }
      },
      [refreshCatalog]
    )
  );

  const { campusId, hostelId } = useCampusLocation();
  const activeCampusId = data.campuses.some((c) => c.id === campusId)
    ? campusId
    : (data.campuses[0]?.id ?? campusId);
  const campusHostels = data.hostels.filter((h) => h.campus_id === activeCampusId);
  const activeHostelId = campusHostels.some((h) => h.id === hostelId)
    ? hostelId
    : (campusHostels[0]?.id ?? hostelId);
  const activeHostel = campusHostels.find((h) => h.id === activeHostelId) || null;

  const hostelStores = data.stores.filter((s) => {
    if (activeCampusId && s.campus_id && s.campus_id !== activeCampusId) return false;
    if (activeHostelId && s.hostel_id !== activeHostelId) return false;
    return true;
  });
  const hostelStoreIds = new Set(hostelStores.map((s) => s.id));
  const hostelProducts = data.products.filter((p) => hostelStoreIds.has(p.seller_id));

  const filteredStores = hostelStores.filter((s) => {
    if (openNow && (!s.is_open || s.is_paused)) return false;
    if (pickupOnly && !s.pickup_enabled) return false;
    if (deliveryOnly && !s.delivery_enabled) return false;
    return true;
  });

  const filteredStoreIds = new Set(filteredStores.map((s) => s.id));
  const filteredProducts = hostelProducts.filter((p) => {
    if (!filteredStoreIds.has(p.seller_id)) return false;
    if (selectedCategory !== 'all' && p.category_slug !== selectedCategory) return false;
    if (under50 && p.selling_price > 50) return false;
    return true;
  });

  const bestsellers = filteredProducts.filter((p) => p.is_bestseller).slice(0, 4);
  const under50Specials = filteredProducts.filter((p) => p.selling_price <= 50).slice(0, 4);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/explore?q=${encodeURIComponent(heroQuery.trim())}`);
  };

  return (
    <CustomerShell campuses={data.campuses} hostels={data.hostels}>
      {/* Diner Menu Card Hero Section */}
      <section className="border-b-[3px] border-[#000000] bg-[#FDF6EC]">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8 md:py-12 grid md:grid-cols-12 gap-5 md:gap-8 items-center">
          <div className="md:col-span-7 space-y-3.5 sm:space-y-5">
            <div className="inline-flex items-center gap-2 rounded-none border-[3px] border-[#000000] bg-[#62CEB9] px-3 py-1 text-[11px] sm:text-xs font-black uppercase tracking-wider text-[#000000] shadow-[3px_3px_0px_#000000] sm:shadow-[4px_4px_0px_#000000]">
              <Zap className="h-3.5 w-3.5" />
              YOUR CAMPUS. YOUR CRAVINGS.
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-6xl font-black uppercase tracking-tighter text-[#000000] leading-[1.06]">
              Hungry tonight?
              <span className="mt-1.5 sm:mt-2 inline-block bg-[#F1B84A] text-[#000000] px-2.5 sm:px-3 py-1 border-[3px] border-[#000000] shadow-[4px_4px_0px_#000000] sm:shadow-[6px_6px_0px_#000000]">
                Midnight Fuel.
              </span>
            </h1>
            <p className="text-sm md:text-base font-semibold text-[#3B332B] max-w-xl">
              Order Maggi, chilled drinks, chips, and hot sandwiches directly from verified student
              sellers inside your hostel. Zero middlemen. Pickup or room delivery in minutes.
            </p>

            <form onSubmit={handleHeroSearch} className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 max-w-xl">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#000000]" />
                <input
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="SEARCH MAGGI, CHIPS, DRINKS..."
                  className="w-full rounded-none border-[3px] border-[#000000] bg-[#F5DECD] pl-10 pr-4 py-2.5 sm:py-3 text-sm font-bold text-[#000000] placeholder:text-[#5C5346] shadow-[4px_4px_0px_#000000] focus:bg-[#FFF9EB] focus:outline-none"
                />
              </div>
              <Button type="submit" size="lg" className="w-full sm:w-auto">
                Search Cravings
              </Button>
            </form>

            {/* Compact Live Store Stats & Open Store CTA */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-1">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 border-[3px] border-[#000000] bg-[#F5DECD] px-2.5 sm:px-3 py-1.5 shadow-[3px_3px_0px_#000000]">
                <span className="font-mono font-black text-sm sm:text-base text-[#000000]">
                  {hostelStores.length}
                </span>
                <span className="text-[10px] sm:text-[11px] font-black uppercase text-[#3B332B]">
                  Stores Live
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 sm:gap-2 border-[3px] border-[#000000] bg-[#F1B84A] px-2.5 sm:px-3 py-1.5 shadow-[3px_3px_0px_#000000]">
                <span className="font-mono font-black text-sm sm:text-base text-[#000000]">
                  {hostelProducts.length}
                </span>
                <span className="text-[10px] sm:text-[11px] font-black uppercase text-[#000000]">
                  Live Items
                </span>
              </div>
              <Link
                href="/register?type=seller"
                className="inline-flex items-center gap-1.5 border-[3px] border-[#000000] bg-[#62CEB9] px-3 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-black uppercase text-[#000000] shadow-[3px_3px_0px_#000000] hover:bg-[#F1B84A] transition-colors"
              >
                Open Store →
              </Link>
            </div>
          </div>

          <div className="md:col-span-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex border-[3px] border-[#000000] bg-[#F5DECD] shadow-[3px_3px_0px_#000000]">
                <button
                  type="button"
                  onClick={() => setHeroShowcase('ride')}
                  className={cn(
                    'px-2.5 py-1 text-[11px] font-black uppercase cursor-pointer',
                    heroShowcase === 'ride' ? 'bg-[#62CEB9] text-[#000000]' : 'text-[#3B332B]'
                  )}
                >
                  3D Park Ride
                </button>
                <button
                  type="button"
                  onClick={() => setHeroShowcase('truck')}
                  className={cn(
                    'px-2.5 py-1 text-[11px] font-black uppercase border-l-[3px] border-[#000000] cursor-pointer',
                    heroShowcase === 'truck' ? 'bg-[#F1B84A] text-[#000000]' : 'text-[#3B332B]'
                  )}
                >
                  Food Truck
                </button>
              </div>
              <Link
                href="/ride"
                className="inline-flex items-center gap-1 border-[3px] border-[#000000] bg-[#FDF6EC] px-2.5 py-1 text-[11px] font-black uppercase text-[#000000] shadow-[3px_3px_0px_#000000] hover:bg-[#F1B84A] transition-colors"
              >
                <Maximize2 className="h-3 w-3" /> Fullscreen
              </Link>
            </div>
            {heroShowcase === 'ride' ? (
              <div className="h-[340px] sm:h-[380px] border-[3px] border-[#000000] shadow-[6px_6px_0px_#000000] overflow-hidden">
                <ParkRideCanvas />
              </div>
            ) : (
              <FoodTruckShowcase />
            )}
          </div>
        </div>
      </section>

      {/* Menu Card Listings */}
      <div className="mx-auto max-w-7xl px-4 py-6 sm:py-10 pb-20 md:pb-10 space-y-8 sm:space-y-10">
        {/* Categories & Quick Filters */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b-[3px] border-[#000000] pb-2">
            <h2 className="text-xl font-black uppercase tracking-tight">Menu Sections</h2>
            <Link
              href="/explore"
              className="text-xs font-black uppercase underline underline-offset-4 hover:bg-[#F1B84A] px-1"
            >
              Full Menu →
            </Link>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={cn(
                'px-4 py-2 rounded-none border-[3px] border-[#000000] text-xs font-black uppercase tracking-wide transition-all cursor-pointer',
                selectedCategory === 'all'
                  ? 'bg-[#222222] text-[#F1B84A] shadow-[4px_4px_0px_#000000]'
                  : 'bg-[#FDF6EC] text-[#000000] shadow-[3px_3px_0px_#000000] hover:bg-[#F1B84A]'
              )}
            >
              All
            </button>
            {data.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={cn(
                  'px-4 py-2 rounded-none border-[3px] border-[#000000] text-xs font-black uppercase tracking-wide transition-all cursor-pointer',
                  selectedCategory === cat.slug
                    ? 'bg-[#222222] text-[#F1B84A] shadow-[4px_4px_0px_#000000]'
                    : 'bg-[#FDF6EC] text-[#000000] shadow-[3px_3px_0px_#000000] hover:bg-[#F1B84A]'
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Filter pills */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <span className="text-xs font-mono font-bold text-[#3B332B] mr-1">Filters:</span>
            <label className="inline-flex items-center gap-2 px-3 py-1 rounded-none border-2 border-[#000000] bg-[#a9cfbe] text-xs font-black uppercase cursor-pointer shadow-[3px_3px_0px_#000000]">
              <span>Open Now</span>
              <BurritoToggle
                checked={openNow}
                onChange={setOpenNow}
                ariaLabel="Filter open stores now"
                scale={0.28}
              />
            </label>
            {[
              { label: 'Pickup', active: pickupOnly, toggle: () => setPickupOnly(!pickupOnly) },
              { label: 'Delivery', active: deliveryOnly, toggle: () => setDeliveryOnly(!deliveryOnly) },
              { label: 'Under ₹50', active: under50, toggle: () => setUnder50(!under50) },
            ].map((f) => (
              <button
                key={f.label}
                type="button"
                onClick={f.toggle}
                className={cn(
                  'px-3 py-1.5 rounded-none border-2 border-[#000000] text-xs font-black uppercase transition-all cursor-pointer',
                  f.active
                    ? 'bg-[#62CEB9] text-[#000000] shadow-[3px_3px_0px_#000000]'
                    : 'bg-[#FDF6EC] text-[#000000] hover:bg-[#F1B84A]'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </section>

        {/* Open Near You / Popular Tonight */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b-[3px] border-[#000000] pb-2">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-[#000000] fill-[#E6753E]" />
              <h2 className="text-xl font-black uppercase tracking-tight">
                {activeHostel ? `${activeHostel.name} Vendors` : 'Hostel Kitchens & Stalls'}
              </h2>
            </div>
            <span className="text-xs font-mono font-black bg-[#222222] text-[#F1B84A] px-2 py-0.5 border-2 border-[#000000]">
              {filteredStores.length} STORES
            </span>
          </div>

          {filteredStores.length === 0 ? (
            <NotFoundPan
              embedded
              title="Item Not Found !"
              subtitle={`No ${activeHostel ? `${activeHostel.name} ` : ''}vendors or items match your current filters.`}
              actionLabel="Reset Filters"
              onAction={() => {
                setSelectedCategory('all');
                setOpenNow(false);
                setPickupOnly(false);
                setDeliveryOnly(false);
                setUnder50(false);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredStores.map((store) => (
                <StoreCard key={store.id} store={store} />
              ))}
            </div>
          )}
        </section>

        {/* Bestsellers */}
        {bestsellers.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b-[3px] border-[#000000] pb-2">
              <Sparkles className="h-5 w-5 text-[#000000] fill-[#F1B84A]" />
              <h2 className="text-xl font-black uppercase tracking-tight">House Specials</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {bestsellers.map((product) => (
                <ProductCard key={product.id} product={product} showSeller />
              ))}
            </div>
          </section>
        )}

        {/* Under ₹50 Special Offers */}
        {under50Specials.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b-[3px] border-[#000000] pb-2">
              <Tag className="h-5 w-5 text-[#000000] fill-[#62CEB9]" />
              <h2 className="text-xl font-black uppercase tracking-tight">Value Picks Under ₹50</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {under50Specials.map((product) => (
                <ProductCard key={product.id} product={product} showSeller />
              ))}
            </div>
          </section>
        )}

        {/* Fresh Menu Items */}
        {filteredProducts.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b-[3px] border-[#000000] pb-2">
              <Timer className="h-5 w-5 text-[#000000]" />
              <h2 className="text-xl font-black uppercase tracking-tight">Today&apos;s Menu</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {filteredProducts.slice(0, 8).map((product) => (
                <ProductCard key={product.id} product={product} showSeller />
              ))}
            </div>
          </section>
        )}
      </div>
    </CustomerShell>
  );
}
