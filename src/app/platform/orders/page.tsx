'use client';

import React, { useEffect, useState } from 'react';
import { PlatformShell } from '@/components/platform/platform-shell';
import { Badge, Input, Select } from '@/components/ui/primitives';
import { Order, SellerStore } from '@/types/domain';
import { formatINR } from '@/lib/utils';

export default function PlatformOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [stores, setStores] = useState<SellerStore[]>([]);
  const [q, setQ] = useState('');
  const [sellerFilter, setSellerFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [fulfilmentFilter, setFulfilmentFilter] = useState('all');

  useEffect(() => {
    fetch('/api/platform/overview', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setOrders(d.orders || []);
          setStores(d.stores || []);
        }
      })
      .catch(() => {});
  }, []);

  const filtered = orders.filter((o) => {
    if (sellerFilter !== 'all' && o.seller_id !== sellerFilter) return false;
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (fulfilmentFilter !== 'all' && o.fulfilment_method !== fulfilmentFilter) return false;
    if (
      q.trim() &&
      !o.order_number.toLowerCase().includes(q.toLowerCase()) &&
      !(o.customer_name || '').toLowerCase().includes(q.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <PlatformShell>
      <div>
        <h1 className="text-3xl font-black tracking-tight">Marketplace Orders</h1>
        <p className="text-sm text-[#3B332B]">Monitor all orders across every hostel seller.</p>
      </div>

      <div className="brutal-card p-4 grid sm:grid-cols-4 gap-3">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search Order # or customer..."
        />
        <Select value={sellerFilter} onChange={(e) => setSellerFilter(e.target.value)}>
          <option value="all">All Sellers</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="pending_acceptance">Pending Acceptance</option>
          <option value="accepted">Accepted</option>
          <option value="preparing">Preparing</option>
          <option value="ready">Ready</option>
          <option value="out_for_delivery">Out for Delivery</option>
          <option value="completed">Completed</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </Select>
        <Select value={fulfilmentFilter} onChange={(e) => setFulfilmentFilter(e.target.value)}>
          <option value="all">All Fulfilment</option>
          <option value="delivery">Delivery</option>
          <option value="pickup">Pickup</option>
        </Select>
      </div>

      <div className="brutal-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FDF6EC] border-b-2 border-[#000000] text-[#3B332B] uppercase">
              <tr>
                <th className="p-3">Order #</th>
                <th className="p-3">Seller</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Fulfilment</th>
                <th className="p-3">Payment</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#000000]">
              {filtered.map((o) => (
                <tr key={o.id}>
                  <td className="p-3 font-mono font-bold text-[#000000]">{o.order_number}</td>
                  <td className="p-3 font-semibold">{o.seller_name}</td>
                  <td className="p-3">{o.customer_name}</td>
                  <td className="p-3 uppercase">{o.fulfilment_method}</td>
                  <td className="p-3 uppercase">
                    {o.payment_method} · {o.payment_status.replace(/_/g, ' ')}
                  </td>
                  <td className="p-3">
                    <Badge
                      variant={
                        o.status === 'completed'
                          ? 'success'
                          : o.status === 'rejected' || o.status === 'cancelled'
                            ? 'error'
                            : 'warning'
                      }
                    >
                      {o.status.replace(/_/g, ' ').toUpperCase()}
                    </Badge>
                  </td>
                  <td className="p-3 text-right font-mono font-bold">{formatINR(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PlatformShell>
  );
}

