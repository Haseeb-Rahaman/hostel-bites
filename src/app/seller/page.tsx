'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowUpRight, Bell, CheckCircle2, PauseCircle, Power } from 'lucide-react';
import { toast } from 'sonner';
import { SellerShell } from '@/components/seller/seller-shell';
import { BurritoToggle } from '@/components/ui/burrito-toggle';
import { Badge, Button } from '@/components/ui/primitives';
import { Order, SellerAnalyticsSummary, SellerStore } from '@/types/domain';
import { formatINR } from '@/lib/utils';

export default function SellerDashboardPage() {
  const [store, setStore] = useState<SellerStore | null>(null);
  const [analytics, setAnalytics] = useState<SellerAnalyticsSummary | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const loadWorkspace = useCallback(async () => {
    const res = await fetch('/api/seller/workspace', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setStore(data.store);
      setAnalytics(data.analytics);
      setOrders(data.orders || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadWorkspace());
  }, [loadWorkspace]);

  const toggleStoreState = async (patch: Partial<SellerStore>) => {
    const res = await fetch('/api/seller/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      setStore(data.store);
      toast.success('Store status updated & synced live');
    } else {
      toast.error('Failed to update store status');
    }
  };

  const pendingOrders = orders.filter((o) => o.status === 'pending_acceptance');

  return (
    <SellerShell onWorkspaceRefresh={loadWorkspace}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Seller Dashboard</h1>
          <p className="text-sm text-[#3B332B]">
            Live store performance, incoming orders, and inventory health.
          </p>
        </div>

        {store && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2.5 border-[3px] border-[#000000] bg-[#a9cfbe] px-3 py-1.5 shadow-[4px_4px_0px_#000000] cursor-pointer">
              <span className="text-xs font-black uppercase text-[#000000]">
                {store.is_open ? 'Store Open' : 'Store Closed'}
              </span>
              <BurritoToggle
                checked={store.is_open && !store.is_paused}
                onChange={(checked) => toggleStoreState({ is_open: checked, is_paused: false })}
                ariaLabel="Toggle store open or closed"
                scale={0.32}
              />
            </label>
            <Button
              size="sm"
              variant={store.is_open && !store.is_paused ? 'primary' : 'secondary'}
              onClick={() => toggleStoreState({ is_open: true, is_paused: false })}
            >
              <Power className="h-3.5 w-3.5" /> Open
            </Button>
            <Button
              size="sm"
              variant={store.is_paused ? 'primary' : 'secondary'}
              onClick={() => toggleStoreState({ is_paused: !store.is_paused })}
            >
              <PauseCircle className="h-3.5 w-3.5" /> {store.is_paused ? 'Resume' : 'Pause'}
            </Button>
            <Button
              size="sm"
              variant={!store.is_open ? 'danger' : 'secondary'}
              onClick={() => toggleStoreState({ is_open: false, is_paused: false })}
            >
              Close Store
            </Button>
          </div>
        )}
      </div>

      {pendingOrders.length > 0 && (
        <div className="brutal-card brutal-shadow-lime p-4 bg-[#F1B84A] border-[#000000] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Bell className="h-6 w-6 text-[#000000] animate-pulse" />
            <div>
              <div className="font-black text-[#000000]">
                {pendingOrders.length} Incoming Order{pendingOrders.length > 1 ? 's' : ''} Waiting
              </div>
              <div className="text-xs text-[#000000]">
                Accept or reject promptly to confirm stock reservations.
              </div>
            </div>
          </div>
          <Link href="/seller/orders">
            <Button size="sm">Manage Orders →</Button>
          </Link>
        </div>
      )}

      {loading || !analytics ? (
        <div className="brutal-card p-10 text-center text-sm text-[#3B332B]">Loading metrics...</div>
      ) : (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Today's Sales", value: formatINR(analytics.today_sales), accent: true },
              { label: 'Gross Profit (Completed)', value: formatINR(analytics.gross_profit), accent: true },
              { label: "Today's Orders", value: String(analytics.today_orders) },
              { label: 'Avg Order Value', value: formatINR(analytics.average_order_value) },
              { label: 'Pending Orders', value: String(analytics.pending_orders) },
              { label: 'Active Orders', value: String(analytics.active_orders) },
              { label: 'Completed Orders', value: String(analytics.total_completed_orders) },
              { label: 'Inventory Cost Value', value: formatINR(analytics.inventory_value) },
            ].map((kpi) => (
              <div key={kpi.label} className="brutal-card p-4 space-y-1">
                <div className="text-xs text-[#3B332B]">{kpi.label}</div>
                <div
                  className={`text-2xl font-black font-mono ${
                    kpi.accent ? 'text-[#000000]' : 'text-[#000000]'
                  }`}
                >
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Low Stock */}
            <div className="brutal-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#92400E]" />
                  Low-Stock Products ({analytics.low_stock_products.length})
                </h2>
                <Link href="/seller/inventory" className="text-xs font-bold text-[#000000] hover:underline">
                  Restock →
                </Link>
              </div>
              {analytics.low_stock_products.length === 0 ? (
                <div className="text-xs text-[#15803D] flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" /> All products are well stocked.
                </div>
              ) : (
                <div className="space-y-2">
                  {analytics.low_stock_products.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-none border border-[#000000] bg-[#F5DECD] px-3 py-2 text-sm"
                    >
                      <span className="font-semibold">{p.name}</span>
                      <Badge variant={p.available_stock === 0 ? 'error' : 'warning'}>
                        {p.available_stock} left (min {p.low_stock_threshold})
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bestselling Products */}
            <div className="brutal-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">Bestselling Products</h2>
                <Link href="/seller/analytics" className="text-xs font-bold text-[#000000] hover:underline flex items-center gap-1">
                  Full Analytics <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {analytics.bestselling_products.length === 0 ? (
                <div className="text-xs text-[#3B332B]">Complete orders to see bestsellers.</div>
              ) : (
                <div className="space-y-2">
                  {analytics.bestselling_products.map((item) => (
                    <div
                      key={item.product_id}
                      className="flex items-center justify-between rounded-none border border-[#000000] bg-[#F5DECD] px-3 py-2 text-sm"
                    >
                      <div>
                        <div className="font-semibold">{item.name}</div>
                        <div className="text-xs text-[#3B332B]">{item.units_sold} units sold</div>
                      </div>
                      <div className="text-right font-mono">
                        <div className="font-bold">{formatINR(item.revenue)}</div>
                        <div className="text-xs text-[#15803D]">+{formatINR(item.profit)} profit</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </SellerShell>
  );
}

