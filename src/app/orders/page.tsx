'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Package } from 'lucide-react';
import { CustomerShell } from '@/components/customer/customer-shell';
import { useAuth, useRealtime } from '@/components/providers/app-providers';
import { Badge, Button } from '@/components/ui/primitives';
import { Order } from '@/types/domain';
import { formatINR } from '@/lib/utils';

export default function OrdersListPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    const res = await fetch('/api/orders', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!authLoading) {
      void Promise.resolve().then(() => {
        if (user) void loadOrders();
        else setLoading(false);
      });
    }
  }, [authLoading, loadOrders, user]);

  useRealtime(
    useCallback(
      (evt) => {
        if (evt.channel === 'orders' && user) {
          loadOrders();
        }
      },
      [loadOrders, user]
    )
  );

  return (
    <CustomerShell>
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <h1 className="text-3xl font-black tracking-tight">My Orders</h1>

        {!user && !authLoading ? (
          <div className="brutal-card p-10 text-center space-y-4">
            <p className="text-sm text-[#3B332B]">Sign in to track your live hostel orders.</p>
            <Link href="/login?redirect=/orders">
              <Button>Sign In</Button>
            </Link>
          </div>
        ) : loading ? (
          <div className="brutal-card p-10 text-center text-sm text-[#3B332B]">Loading orders...</div>
        ) : orders.length === 0 ? (
          <div className="brutal-card p-10 text-center space-y-4">
            <Package className="h-10 w-10 mx-auto text-[#3B332B]" />
            <p className="text-sm text-[#3B332B]">You haven’t placed any orders yet.</p>
            <Link href="/explore">
              <Button>Order Now</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <Link
                key={order.id}
                href={`/orders/${order.id}`}
                className="brutal-card-hover p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 block"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-[#000000]">
                      {order.order_number}
                    </span>
                    <Badge
                      variant={
                        order.status === 'completed'
                          ? 'success'
                          : order.status === 'rejected' || order.status === 'cancelled'
                            ? 'error'
                            : 'warning'
                      }
                    >
                      {order.status.replace(/_/g, ' ').toUpperCase()}
                    </Badge>
                    {!['cancelled', 'rejected'].includes(order.status) &&
                      (order.payment_status === 'pending' || order.payment_status === 'failed') && (
                        <Badge variant="lime">PAY VIA UPI →</Badge>
                      )}
                  </div>
                  <div className="font-bold text-base">{order.seller_name}</div>
                  <div className="text-xs text-[#3B332B]">
                    {order.items?.length || 0} items · {order.fulfilment_method.toUpperCase()} ·{' '}
                    {new Date(order.created_at).toLocaleString()}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="font-mono font-black text-lg">{formatINR(order.total)}</div>
                    <div className="text-[11px] text-[#3B332B] uppercase">
                      {order.payment_method} · {order.payment_status.replace(/_/g, ' ')}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#000000]" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </CustomerShell>
  );
}

