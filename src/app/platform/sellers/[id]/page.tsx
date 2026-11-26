'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Save } from 'lucide-react';
import { toast } from 'sonner';
import { PlatformShell } from '@/components/platform/platform-shell';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { Order, Profile, SellerProduct, SellerStore } from '@/types/domain';
import { formatINR } from '@/lib/utils';

export default function PlatformSellerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [store, setStore] = useState<SellerStore | null>(null);
  const [owner, setOwner] = useState<Profile | null>(null);
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [commission, setCommission] = useState('5');

  const load = useCallback(async () => {
    const res = await fetch(`/api/platform/sellers/${id}`, { cache: 'no-store' });
    if (res.ok) {
      const d = await res.json();
      setStore(d.store);
      setOwner(d.owner);
      setProducts(d.products || []);
      setOrders(d.orders || []);
      setCommission(String(d.store?.commission_rate ?? 5));
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const handleSaveCommission = async () => {
    const res = await fetch(`/api/platform/sellers/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ commission_rate: Number(commission) }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast.success('Commission updated & logged');
      load();
    } else {
      toast.error(data.error || 'Failed to update commission');
    }
  };

  return (
    <PlatformShell>
      <Link
        href="/platform/sellers"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3B332B] hover:text-[#000000]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Sellers
      </Link>

      {!store ? (
        <div className="brutal-card p-8 text-center text-[#3B332B]">Loading seller details...</div>
      ) : (
        <div className="space-y-6">
          <div className="brutal-card p-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black">{store.name}</h1>
                <Badge variant="lime">{store.approval_status.toUpperCase()}</Badge>
              </div>
              <p className="text-sm text-[#3B332B] mt-1">{store.description}</p>
              {owner && (
                <p className="text-xs text-[#3B332B] mt-2">
                  Owner: {owner.full_name} ({owner.email} · {owner.phone})
                </p>
              )}
            </div>

            <div className="flex items-end gap-2">
              <div>
                <label className="block text-xs text-[#3B332B] mb-1">Commission (%)</label>
                <Input
                  type="number"
                  value={commission}
                  onChange={(e) => setCommission(e.target.value)}
                  className="w-24 font-mono"
                />
              </div>
              <Button size="sm" onClick={handleSaveCommission}>
                <Save className="h-3.5 w-3.5" /> Save
              </Button>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="brutal-card p-5 space-y-3">
              <h2 className="font-bold">Products ({products.length})</h2>
              <div className="space-y-2 text-xs">
                {products.map((p) => (
                  <div key={p.id} className="flex justify-between border-b border-[#000000] pb-2">
                    <span className="font-bold">{p.name}</span>
                    <span className="font-mono">
                      Buy {formatINR(p.average_buying_cost)} · Sell {formatINR(p.selling_price)} ·
                      Stock {p.stock_quantity}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="brutal-card p-5 space-y-3">
              <h2 className="font-bold">Recent Orders ({orders.length})</h2>
              <div className="space-y-2 text-xs">
                {orders.map((o) => (
                  <div key={o.id} className="flex justify-between border-b border-[#000000] pb-2">
                    <span className="font-mono font-bold">{o.order_number}</span>
                    <span>{o.status}</span>
                    <span className="font-mono text-[#000000]">{formatINR(o.total)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </PlatformShell>
  );
}

