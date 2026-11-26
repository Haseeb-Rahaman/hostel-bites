'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, ChefHat, PackageCheck, Truck, X } from 'lucide-react';
import { toast } from 'sonner';
import { SellerShell } from '@/components/seller/seller-shell';
import { PaymentProofViewer } from '@/components/customer/payment-proof-viewer';
import { Badge, Button } from '@/components/ui/primitives';
import { Order, OrderStatus } from '@/types/domain';
import { formatINR } from '@/lib/utils';

const TABS: Array<{ key: string; label: string; statuses: OrderStatus[] }> = [
  { key: 'new', label: 'New', statuses: ['pending_acceptance'] },
  { key: 'accepted', label: 'Accepted', statuses: ['accepted'] },
  { key: 'preparing', label: 'Preparing', statuses: ['preparing'] },
  { key: 'ready', label: 'Ready', statuses: ['ready'] },
  { key: 'out', label: 'Out for Delivery', statuses: ['out_for_delivery'] },
  { key: 'completed', label: 'Completed', statuses: ['completed'] },
  { key: 'cancelled', label: 'Cancelled / Rejected', statuses: ['cancelled', 'rejected'] },
];

export default function SellerOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeTab, setActiveTab] = useState('new');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await fetch('/api/seller/workspace', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const transition = async (orderId: string, nextStatus: OrderStatus, note?: string) => {
    const res = await fetch(`/api/seller/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ next_status: nextStatus, note }),
    });
    const data = await res.json();
    if (res.ok) {
      toast.success(`Order moved to ${nextStatus.replace(/_/g, ' ')}`);
      load();
    } else {
      toast.error(data.error || 'Failed to update order');
    }
  };

  const handleReject = (orderId: string) => {
    const reason = prompt('Reason for rejecting this order:', 'Item out of stock');
    if (reason === null) return;
    transition(orderId, 'rejected', reason || 'Rejected by seller');
  };

  const tabDef = TABS.find((t) => t.key === activeTab) || TABS[0];
  const visibleOrders = orders.filter((o) => tabDef.statuses.includes(o.status));

  return (
    <SellerShell onWorkspaceRefresh={load}>
      <div>
        <h1 className="text-3xl font-black tracking-tight">Order Management</h1>
        <p className="text-sm text-[#3B332B]">
          Process incoming orders. Status changes push to customers in real time.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const count = orders.filter((o) => t.statuses.includes(o.status)).length;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`px-3 py-2 rounded-none border-2 text-xs font-bold cursor-pointer flex items-center gap-1.5 ${
                activeTab === t.key
                  ? 'bg-[#F1B84A] text-[#000000] border-[#000000]'
                  : 'bg-[#FDF6EC] text-[#3B332B] border-[#000000] hover:text-[#000000]'
              }`}
            >
              <span>{t.label}</span>
              <span className="font-mono opacity-80">({count})</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="brutal-card p-8 text-center text-[#3B332B]">Loading orders...</div>
      ) : visibleOrders.length === 0 ? (
        <div className="brutal-card p-10 text-center text-sm text-[#3B332B]">
          No orders in &quot;{tabDef.label}&quot;.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {visibleOrders.map((o) => (
            <div key={o.id} className="brutal-card p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-[#000000]">{o.order_number}</span>
                      <Badge variant="muted">{o.fulfilment_method.toUpperCase()}</Badge>
                    </div>
                    <div className="text-xs text-[#3B332B] mt-0.5">
                      {new Date(o.created_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-black text-lg">{formatINR(o.total)}</div>
                    <Badge
                      variant={
                        o.payment_status === 'verified' || o.payment_status === 'cash_collected'
                          ? 'success'
                          : 'warning'
                      }
                    >
                      {o.payment_method.toUpperCase()} · {o.payment_status.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                </div>

                <div className="rounded-none border border-[#000000] bg-[#F5DECD] p-3 text-xs space-y-1">
                  <div className="font-bold text-[#000000]">
                    {o.customer_name} · {o.customer_phone}
                  </div>
                  {o.fulfilment_method === 'delivery' && (
                    <div className="text-[#3B332B]">
                      {o.hostel_name || 'Hostel'} · Block {o.block}, Room {o.room_number}
                    </div>
                  )}
                  {o.delivery_instructions && (
                    <div className="text-[#000000]">Note: &quot;{o.delivery_instructions}&quot;</div>
                  )}
                  {o.payment_method === 'upi' && (o.upi_reference || o.payment_proof_url) && (
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      {o.upi_reference && (
                        <span className="font-mono text-[#000000]">UTR: {o.upi_reference}</span>
                      )}
                      {o.payment_proof_url && (
                        <PaymentProofViewer url={o.payment_proof_url} label="View Payment Screenshot" />
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1 text-sm">
                  {o.items?.map((item) => (
                    <div key={item.id} className="flex justify-between">
                      <span>
                        {item.quantity} × {item.product_name_snapshot}
                      </span>
                      <span className="font-mono">{formatINR(item.line_total)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#000000] flex flex-wrap gap-2">
                {o.status === 'pending_acceptance' && (
                  <>
                    <Button size="sm" onClick={() => transition(o.id, 'accepted')}>
                      <Check className="h-3.5 w-3.5" /> Accept
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => handleReject(o.id)}>
                      <X className="h-3.5 w-3.5" /> Reject
                    </Button>
                  </>
                )}
                {o.status === 'accepted' && (
                  <Button size="sm" onClick={() => transition(o.id, 'preparing')}>
                    <ChefHat className="h-3.5 w-3.5" /> Start Preparation
                  </Button>
                )}
                {o.status === 'preparing' && (
                  <Button size="sm" onClick={() => transition(o.id, 'ready')}>
                    <PackageCheck className="h-3.5 w-3.5" /> Mark Ready
                  </Button>
                )}
                {o.status === 'ready' && o.fulfilment_method === 'delivery' && (
                  <Button size="sm" onClick={() => transition(o.id, 'out_for_delivery')}>
                    <Truck className="h-3.5 w-3.5" /> Dispatch Delivery
                  </Button>
                )}
                {((o.status === 'ready' && o.fulfilment_method === 'pickup') ||
                  o.status === 'out_for_delivery') && (
                  <Button size="sm" onClick={() => transition(o.id, 'completed')}>
                    <Check className="h-3.5 w-3.5" />{' '}
                    {o.fulfilment_method === 'pickup' ? 'Complete Pickup' : 'Complete Delivery'}
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </SellerShell>
  );
}

