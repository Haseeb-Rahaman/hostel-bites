'use client';

import React from 'react';
import Link from 'next/link';
import { Clock, MapPin, Star, Truck } from 'lucide-react';
import { SellerStore } from '@/types/domain';
import { Badge } from '@/components/ui/primitives';
import { formatINR } from '@/lib/utils';

export function StoreCard({ store }: { store: SellerStore }) {
  const isOpen = store.is_open && !store.is_paused;

  return (
    <Link
      href={`/store/${store.slug}`}
      className="brutal-card-hover flex flex-col overflow-hidden group"
    >
      <div
        className={`relative w-full overflow-hidden border-b-[3px] border-[#000000] ${
          store.banner_url ? 'h-44 bg-[#222222]' : 'h-32 bg-[#F5DECD]'
        }`}
      >
        {store.banner_url ? (
          <img
            src={store.banner_url}
            alt={store.name}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center px-4 pt-5 text-center">
            <span className="font-black uppercase tracking-tight text-2xl text-[#000000] line-clamp-2">
              {store.name}
            </span>
          </div>
        )}
        <div className="absolute top-3 left-3">
          {isOpen ? (
            <Badge variant="success">OPEN NOW</Badge>
          ) : (
            <Badge variant="error">{store.is_paused ? 'PAUSED' : 'CLOSED'}</Badge>
          )}
        </div>
        <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-none bg-[#F1B84A] border-2 border-[#000000] shadow-[3px_3px_0px_#000000] px-2 py-0.5 text-xs font-black text-[#000000]">
          <Star className="h-3.5 w-3.5 fill-[#000000] text-[#000000]" />
          {store.rating.toFixed(1)}
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between space-y-3 bg-[#FDF6EC]">
        <div>
          <div className="flex items-baseline justify-between gap-2 menu-leader pb-1.5">
            <h3 className="font-black uppercase tracking-tight text-lg text-[#000000]">
              {store.name}
            </h3>
            <span className="inline-flex items-center gap-1 text-xs font-mono font-black text-[#000000] shrink-0">
              <Clock className="h-3.5 w-3.5" />
              {store.prep_time_minutes}m
            </span>
          </div>
          <p className="mt-2 text-xs font-medium text-[#3B332B] line-clamp-2">
            {store.description}
          </p>
        </div>

        <div className="pt-2.5 border-t-2 border-dotted border-[#000000] flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase text-[#000000]">
          <div className="flex items-center gap-3">
            {store.pickup_enabled && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> Pickup
              </span>
            )}
            {store.delivery_enabled && (
              <span className="inline-flex items-center gap-1">
                <Truck className="h-3.5 w-3.5" />{' '}
                {store.delivery_fee > 0 ? `${formatINR(store.delivery_fee)} del` : 'Free del'}
              </span>
            )}
          </div>
          <span className="font-mono font-black">Min {formatINR(store.min_order_amount)}</span>
        </div>
      </div>
    </Link>
  );
}
