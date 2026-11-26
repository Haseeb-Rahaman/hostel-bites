'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Coffee,
  Compass,
  Home,
  MapPin,
  Package,
  Search,
  ShoppingBag,
  ShieldCheck,
  Store,
  User,
} from 'lucide-react';
import { useAuth, useCampusLocation, useCart } from '@/components/providers/app-providers';
import { cn } from '@/lib/utils';
import { Campus, Hostel } from '@/types/domain';

export function CustomerShell({
  children,
  campuses = [],
  hostels = [],
}: {
  children: React.ReactNode;
  campuses?: Campus[];
  hostels?: Hostel[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const { totalItems } = useCart();
  const { campusId, hostelId, setCampusId, setHostelId } = useCampusLocation();
  const [searchTerm, setSearchTerm] = useState('');

  const activeCampusId = campuses.some((c) => c.id === campusId)
    ? campusId
    : (campuses[0]?.id ?? campusId);
  const campusHostels = hostels.filter((h) => h.campus_id === activeCampusId);
  const activeHostelId = campusHostels.some((h) => h.id === hostelId)
    ? hostelId
    : (campusHostels[0]?.id ?? hostelId);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/explore?q=${encodeURIComponent(searchTerm.trim())}`);
  };

  return (
    <div className="min-h-screen flex flex-col brutal-bg-grid text-[#111111] pb-20 md:pb-10">
      {/* Clean Neo-Brutalist Menu Header */}
      <header className="sticky top-0 z-40 border-b-[3px] border-[#000000] bg-[#FDF6EC] text-[#000000]">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center shrink-0 group">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="HostelBites"
                className="h-10 sm:h-12 w-auto object-contain mix-blend-multiply group-hover:scale-[1.03] transition-transform"
              />
            </Link>

            {/* Campus / Hostel Selector */}
            {campuses.length > 0 && (
              <div className="hidden lg:flex items-center gap-1.5 rounded-none border-[3px] border-[#000000] bg-[#F5DECD] px-2.5 py-1.5 text-xs text-[#000000] shadow-[3px_3px_0px_#000000]">
                <MapPin className="h-3.5 w-3.5 text-[#000000]" />
                <select
                  aria-label="Select campus"
                  value={activeCampusId}
                  onChange={(e) => {
                    const nextC = e.target.value;
                    setCampusId(nextC);
                    const firstH = hostels.find((h) => h.campus_id === nextC);
                    if (firstH) setHostelId(firstH.id);
                  }}
                  className="bg-transparent text-[#000000] font-black uppercase focus:outline-none cursor-pointer"
                >
                  {campuses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <span className="font-black">/</span>
                <select
                  aria-label="Select hostel"
                  value={activeHostelId}
                  onChange={(e) => setHostelId(e.target.value)}
                  className="bg-transparent text-[#000000] font-black uppercase focus:outline-none cursor-pointer"
                >
                  {campusHostels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Search on inner pages */}
          {pathname !== '/' && (
            <form onSubmit={handleSearch} className="flex-1 max-w-md hidden md:flex relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#000000]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="SEARCH MAGGI, CHIPS, DRINKS..."
                className="w-full rounded-none border-[3px] border-[#000000] bg-[#F5DECD] pl-9 pr-4 py-1.5 text-xs font-bold uppercase tracking-wide text-[#000000] placeholder:text-[#5C5346] focus:bg-[#FFF9EB] focus:outline-none"
              />
            </form>
          )}

          {/* Right Actions */}
          <nav className="flex items-center gap-1.5 sm:gap-2.5">
            <Link
              href="/explore"
              className={cn(
                'hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black uppercase tracking-wide rounded-none border-[3px] border-[#000000] shadow-[3px_3px_0px_#000000] transition-all',
                pathname === '/explore'
                  ? 'bg-[#F1B84A] text-[#000000]'
                  : 'bg-[#F5DECD] text-[#000000] hover:bg-[#62CEB9]'
              )}
            >
              <Compass className="h-3.5 w-3.5" />
              Menu
            </Link>

            <Link
              href="/coffee"
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-black uppercase tracking-wide rounded-none border-[3px] border-[#000000] shadow-[3px_3px_0px_#000000] transition-all',
                pathname === '/coffee'
                  ? 'bg-[#F1B84A] text-[#000000]'
                  : 'bg-[#FFF9EB] text-[#000000] hover:bg-[#F1B84A]'
              )}
              title="Play & Buy Developer a Coffee"
            >
              <Coffee className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dev Coffee</span>
            </Link>

            {user?.role === 'seller' && (
              <Link
                href="/seller"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black uppercase rounded-none border-[3px] border-[#000000] bg-[#62CEB9] text-[#000000] shadow-[3px_3px_0px_#000000] hover:bg-[#7ad8c6] transition-colors"
              >
                <Store className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Seller Studio</span>
              </Link>
            )}

            {user?.role === 'platform_admin' && (
              <Link
                href="/platform"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black uppercase rounded-none border-[3px] border-[#000000] bg-[#F19A73] text-[#000000] shadow-[3px_3px_0px_#000000] hover:bg-[#f4ae8f] transition-colors"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            )}

            <Link
              href="/cart"
              className="relative inline-flex items-center gap-1.5 rounded-none border-[3px] border-[#000000] bg-[#F1B84A] px-3 py-1.5 text-xs font-black uppercase text-[#000000] shadow-[3px_3px_0px_#000000] hover:bg-[#f5c76b] transition-colors"
            >
              <ShoppingBag className="h-4 w-4 text-[#000000]" />
              <span className="hidden sm:inline">Order Tray</span>
              {totalItems > 0 && (
                <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-none bg-[#222222] px-1 text-xs font-black text-[#F1B84A]">
                  {totalItems}
                </span>
              )}
            </Link>

            <Link
              href={user ? '/account' : '/login'}
              className="inline-flex items-center gap-1.5 rounded-none border-[3px] border-[#000000] bg-[#F5DECD] px-3 py-1.5 text-xs font-black uppercase text-[#000000] shadow-[3px_3px_0px_#000000] hover:bg-[#62CEB9] transition-colors"
            >
              <User className="h-3.5 w-3.5 text-[#000000]" />
              <span className="hidden sm:inline max-w-[100px] truncate">
                {user ? user.full_name.split(' ')[0] : 'Sign In'}
              </span>
            </Link>
          </nav>
        </div>

        {/* Mobile Campus / Hostel Selector */}
        {campuses.length > 0 && (
          <div className="lg:hidden border-t-[3px] border-[#000000] bg-[#F5DECD] px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] text-[#000000]">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#000000]" />
              <select
                aria-label="Select campus on mobile"
                value={activeCampusId}
                onChange={(e) => {
                  const nextC = e.target.value;
                  setCampusId(nextC);
                  const firstH = hostels.find((h) => h.campus_id === nextC);
                  if (firstH) setHostelId(firstH.id);
                }}
                className="bg-transparent text-[#000000] font-black uppercase focus:outline-none truncate min-w-0"
              >
                {campuses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <span className="font-black shrink-0">/</span>
              <select
                aria-label="Select hostel on mobile"
                value={activeHostelId}
                onChange={(e) => setHostelId(e.target.value)}
                className="bg-transparent text-[#000000] font-black uppercase focus:outline-none truncate min-w-0"
              >
                {campusHostels.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </header>

      {/* Full-Width Menu Card Content */}
      <main className="flex-1 w-full">{children}</main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t-[3px] border-[#000000] bg-[#222222] grid grid-cols-5">
        {[
          { href: '/', label: 'Menu', icon: Home },
          { href: '/explore', label: 'Explore', icon: Compass },
          { href: '/cart', label: `Tray${totalItems ? ` (${totalItems})` : ''}`, icon: ShoppingBag },
          { href: '/orders', label: 'Orders', icon: Package },
          { href: user ? '/account' : '/login', label: user ? 'Account' : 'Login', icon: User },
        ].map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center py-2.5 text-[10px] font-black uppercase tracking-wider border-r-2 border-[#000000] last:border-r-0',
                active ? 'bg-[#F1B84A] text-[#000000]' : 'text-[#F5DECD] bg-[#222222]'
              )}
            >
              <Icon className="h-4 w-4 mb-0.5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
