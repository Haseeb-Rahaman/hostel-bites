'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  BarChart3,
  Coffee,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react';
import { useAuth } from '@/components/providers/app-providers';
import { Button, Input } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/platform', label: 'Overview', icon: LayoutDashboard },
  { href: '/platform/sellers', label: 'Sellers', icon: Store },
  { href: '/platform/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/platform/customers', label: 'Customers', icon: Users },
  { href: '/platform/complaints', label: 'Complaints', icon: LifeBuoy },
  { href: '/platform/coffee', label: 'Coffee Tips', icon: Coffee },
  { href: '/platform/analytics', label: 'Trends & Audit', icon: BarChart3 },
  { href: '/platform/settings', label: 'Settings', icon: Settings },
];

export function PlatformShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, hasPlatformAdmin, refreshAuth, logout } = useAuth();
  const [adminEmail, setAdminEmail] = useState('admin@hostelbites.in');
  const [adminName, setAdminName] = useState('Platform Admin');
  const [adminPassword, setAdminPassword] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen brutal-bg-grid p-12 text-center font-black uppercase text-[#000000]">
        Loading Platform Admin...
      </div>
    );
  }

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingAdmin(true);
    try {
      const res = await fetch('/api/platform/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: adminEmail,
          full_name: adminName,
          password: adminPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not create Platform Admin');
        return;
      }
      await refreshAuth();
      toast.success('Initial Platform Admin created & signed in!');
    } catch {
      toast.error('Network error during admin setup');
    } finally {
      setCreatingAdmin(false);
    }
  };

  if (!user && hasPlatformAdmin === false) {
    return (
      <div className="min-h-screen brutal-bg-grid flex items-center justify-center p-4">
        <div className="brutal-card max-w-md w-full p-6 space-y-4 bg-[#FDF6EC]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-8 w-8 text-[#000000]" />
            <div>
              <h1 className="text-xl font-black uppercase">Initial Platform Admin Setup</h1>
              <p className="text-xs text-[#3B332B]">
                No admin exists yet on this server. Claim the Platform Admin role below.
              </p>
            </div>
          </div>
          <form onSubmit={handleBootstrapAdmin} className="space-y-3">
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Admin Name *</label>
              <Input
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Platform Admin"
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Admin Email *</label>
              <Input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@hostelbites.in"
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">
                Admin Password * (min 8 chars)
              </label>
              <Input
                type="password"
                required
                minLength={8}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Enter a strong password"
              />
            </div>
            <Button type="submit" className="w-full" size="lg" disabled={creatingAdmin}>
              {creatingAdmin ? 'Creating Admin...' : 'Create Platform Admin & Enter'}
            </Button>
          </form>
          <p className="text-[11px] text-[#3B332B]">
            Deploying on Netlify? Also set <code>ADMIN_EMAIL</code>, <code>ADMIN_PASSWORD</code>,
            and <code>AUTH_SECRET</code> in Netlify Environment Variables so admin login persists
            across cold starts.
          </p>
        </div>
      </div>
    );
  }

  if (!user || user.role !== 'platform_admin') {
    return (
      <div className="min-h-screen brutal-bg-grid flex items-center justify-center p-4">
        <div className="brutal-card max-w-md w-full p-6 text-center space-y-4">
          <ShieldCheck className="h-10 w-10 mx-auto text-[#000000]" />
          <h1 className="text-2xl font-black uppercase">Platform Admin Access Required</h1>
          <p className="text-sm font-medium text-[#3F3F46]">
            Sign in with a Platform Administrator account to manage HostelBites.
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/login?redirect=/platform">
              <Button>Sign In as Admin</Button>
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
      <aside className="hidden md:flex md:w-64 md:flex-col border-r-[3px] border-[#000000] bg-[#F5DECD] shrink-0">
        <div className="diner-awning-bar" />
        <div className="p-4 border-b-[3px] border-[#000000] bg-[#62CEB9] flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icon.png"
            alt="HostelBites"
            className="h-9 w-9 object-contain mix-blend-multiply shrink-0"
          />
          <div>
            <div className="font-black uppercase text-xs leading-none text-[#000000]">
              Admin
            </div>
            <div className="text-[11px] font-black text-[#000000] mt-0.5">
              Platform Governance
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/platform' ? pathname === '/platform' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-2.5 px-3 py-2.5 rounded-none border-2 text-xs uppercase tracking-wide font-black transition-all',
                  active
                    ? 'bg-[#FFDE00] text-[#000000] border-[#000000] shadow-[4px_4px_0px_#000000]'
                    : 'border-transparent text-[#000000] hover:bg-[#FFFDF5] hover:border-[#000000]'
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t-[3px] border-[#000000] space-y-2.5 bg-[#FFFDF5]">
          <Link href="/" className="block">
            <Button variant="secondary" size="sm" className="w-full">
              Customer Marketplace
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

      {/* Mobile Nav */}
      <div className="md:hidden border-b-[3px] border-[#000000] bg-[#38BDF8] p-3 flex overflow-x-auto gap-1.5">
        {NAV_ITEMS.map((item) => {
          const active =
            item.href === '/platform' ? pathname === '/platform' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'px-3 py-1.5 rounded-none text-xs font-black uppercase whitespace-nowrap border-2 border-[#000000]',
                active ? 'bg-[#000000] text-[#FFDE00]' : 'bg-[#FFFFFF] text-[#000000]'
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto space-y-6">{children}</main>
    </div>
  );
}
