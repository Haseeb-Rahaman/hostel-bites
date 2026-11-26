'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Bell,
  Boxes,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  Store,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth, useRealtime } from '@/components/providers/app-providers';
import { Badge, Button } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/seller', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/seller/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/seller/products', label: 'Products', icon: Package },
  { href: '/seller/inventory', label: 'Inventory', icon: Boxes },
  { href: '/seller/purchases', label: 'Purchases & Costs', icon: Receipt },
  { href: '/seller/payments', label: 'Payments', icon: CreditCard },
  { href: '/seller/analytics', label: 'Profit & Analytics', icon: BarChart3 },
  { href: '/seller/settings', label: 'Store Settings', icon: Settings },
];

export function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    // ignore audio restrictions
  }
}

export function SellerShell({
  children,
  onWorkspaceRefresh,
}: {
  children: React.ReactNode;
  onWorkspaceRefresh?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, store, loading, logout } = useAuth();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);

  const checkPending = useCallback(async () => {
    const res = await fetch('/api/seller/workspace', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setPendingCount(data.analytics?.pending_orders || 0);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'seller') {
      void Promise.resolve().then(() => checkPending());
    }
  }, [checkPending, user]);

  useRealtime(
    useCallback(
      (evt) => {
        if (evt.channel === 'orders' && evt.payload?.type === 'order_created') {
          if (soundEnabled) playChime();
          toast.info('New incoming order received!');
          checkPending();
          onWorkspaceRefresh?.();
        } else if (evt.channel === 'orders' || evt.channel === 'products' || evt.channel === 'stores') {
          checkPending();
          onWorkspaceRefresh?.();
        }
      },
      [checkPending, onWorkspaceRefresh, soundEnabled]
    )
  );

  if (loading) {
    return (
      <div className="min-h-screen brutal-bg-grid p-12 text-center font-black uppercase text-[#000000]">
        Loading Seller Studio...
      </div>
    );
  }

  if (!user || user.role !== 'seller') {
    return (
      <div className="min-h-screen brutal-bg-grid flex items-center justify-center p-4">
        <div className="brutal-card max-w-md w-full p-6 text-center space-y-4">
          <Store className="h-10 w-10 mx-auto text-[#000000]" />
          <h1 className="text-2xl font-black uppercase">Seller Access Required</h1>
          <p className="text-sm font-medium text-[#3F3F46]">
            Sign in with a Seller account to access this portal.
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/login?redirect=/seller">
              <Button>Sign In as Seller</Button>
            </Link>
            <Link href="/">
              <Button variant="secondary">Back to Marketplace</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen brutal-bg-grid text-[#000000] flex flex-col md:flex-row">
      {/* Desktop Diner Menu Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col border-r-[3px] border-[#000000] bg-[#F5DECD] shrink-0">
        <div className="diner-awning-bar" />
        <div className="p-4 border-b-[3px] border-[#000000] bg-[#F1B84A] flex items-center justify-between">
          <Link href="/seller" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon.png"
              alt="HostelBites"
              className="h-9 w-9 object-contain mix-blend-multiply shrink-0"
            />
            <div>
              <div className="font-black uppercase text-xs leading-none text-[#000000]">
                Seller Studio
              </div>
              <div className="text-[11px] font-black text-[#000000] truncate max-w-[120px] mt-0.5">
                {store?.name || 'My Store'}
              </div>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-3 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/seller' ? pathname === '/seller' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center justify-between px-3 py-2.5 rounded-none border-2 text-xs uppercase tracking-wide font-black transition-all',
                  active
                    ? 'bg-[#FFDE00] text-[#000000] border-[#000000] shadow-[4px_4px_0px_#000000]'
                    : 'border-transparent text-[#000000] hover:bg-[#FFFDF5] hover:border-[#000000]'
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.href === '/seller/orders' && pendingCount > 0 && (
                  <span className="rounded-none bg-[#FF6B6B] text-[#000000] border-2 border-[#000000] px-1.5 py-0.5 text-[10px] font-black">
                    {pendingCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t-[3px] border-[#000000] space-y-2.5 bg-[#FFFDF5]">
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-none border-2 border-[#000000] bg-[#FFFFFF] text-xs font-black uppercase cursor-pointer shadow-[2px_2px_0px_#000000]"
          >
            <span className="flex items-center gap-2">
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              Order Alert
            </span>
            <span className={soundEnabled ? 'bg-[#A3E635] px-1 border border-black' : ''}>
              {soundEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          <Link href="/" className="block">
            <Button variant="secondary" size="sm" className="w-full">
              Customer Storefront
            </Button>
          </Link>
          <Button
            variant="danger"
            size="sm"
            className="w-full"
            onClick={async () => {
              await logout();
              router.push('/login');
            }}
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </Button>
        </div>
      </aside>

      {/* Mobile Header + Nav */}
      <div className="md:hidden border-b-[3px] border-[#000000] bg-[#FFDE00] p-3 space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-black uppercase text-base text-[#000000]">
            {store?.name || 'Seller Studio'}
          </div>
          <div className="flex items-center gap-2">
            {pendingCount > 0 && (
              <Link href="/seller/orders">
                <Badge variant="error">
                  <Bell className="h-3 w-3" /> {pendingCount} New
                </Badge>
              </Link>
            )}
            <Link href="/">
              <Button size="sm" variant="secondary">
                Storefront
              </Button>
            </Link>
          </div>
        </div>
        <div className="flex overflow-x-auto gap-1.5 pb-1">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/seller' ? pathname === '/seller' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'px-3 py-1.5 rounded-none text-xs font-black uppercase whitespace-nowrap border-2 border-[#000000]',
                  active
                    ? 'bg-[#000000] text-[#FFDE00]'
                    : 'bg-[#FFFFFF] text-[#000000]'
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto space-y-6">
        {store && store.approval_status !== 'approved' && (
          <div className="rounded-none border-[3px] border-[#000000] bg-[#F1B84A] p-4 text-sm text-[#000000] font-black uppercase shadow-[5px_5px_0px_#000000]">
            Store Approval Status: <span>{store.approval_status}</span>. Hidden from customers until
            approved by Platform Admin.
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
