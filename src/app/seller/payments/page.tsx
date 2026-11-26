'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { SellerShell } from '@/components/seller/seller-shell';
import { PaymentProofViewer } from '@/components/customer/payment-proof-viewer';
import { Badge, Button } from '@/components/ui/primitives';
import { Order } from '@/types/domain';
import { formatINR } from '@/lib/utils';

export default function SellerPaymentsPage() {
  const [orders, setOrders] = useState<Order[]>([]);

  const load = useCallback(async () => {
    const res = await fetch('/api/seller/workspace', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders || []);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const handlePaymentAction = async (
    orderId: string,
    action: 'verify_upi' | 'reject_upi' | 'mark_cash_collected' | 'refund'
  ) => {
    const res = await fetch(`/api/seller/payments/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast.success('Payment status updated');
      load();
    } else {
      toast.error(data.error || 'Failed to update payment');
    }
  };

  const awaitingUpi = orders.filter(
    (o) => o.payment_method === 'upi' && (o.payment_status === 'awaiting_verification' || o.payment_status === 'pending')
  );
  const cashPending = orders.filter(
    (o) => o.payment_method === 'cash' && o.payment_status === 'cash_pending'
  );
  const settled = orders.filter(
    (o) => o.payment_status === 'verified' || o.payment_status === 'cash_collected' || o.payment_status === 'refunded'
  );

  return (
    <SellerShell onWorkspaceRefresh={load}>
      <div>
        <h1 className="text-3xl font-black tracking-tight flex items-center gap-2">
          <CreditCard className="h-7 w-7 text-[#000000]" /> Payment Verification & Cash Ledger
        </h1>
        <p className="text-sm text-[#3B332B]">
          UPI references submitted by customers remain unverified until you confirm receipt in your
          bank/UPI app.
        </p>
      </div>

      {/* Awaiting UPI Verification */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#92400E]">
          UPI Payments Awaiting Verification ({awaitingUpi.length})
        </h2>
        {awaitingUpi.length === 0 ? (
          <div className="brutal-card p-6 text-xs text-[#3B332B]">No pending UPI verifications.</div>
        ) : (
          <div className="space-y-3">
            {awaitingUpi.map((o) => (
              <div
                key={o.id}
                className="brutal-card p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="font-mono font-bold text-[#000000]">{o.order_number}</div>
                  <div className="text-sm font-semibold">
                    {o.customer_name} · {formatINR(o.total)}
                  </div>
                  <div className="text-xs font-mono text-[#3B332B]">
                    UTR / Reference: {o.upi_reference || 'Not provided'}
                  </div>
                  {o.payment_proof_url && (
                    <PaymentProofViewer
                      url={o.payment_proof_url}
                      showThumbnail
                      label="View Payment Screenshot"
                    />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={() => handlePaymentAction(o.id, 'verify_upi')}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Confirm & Verify UPI
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => handlePaymentAction(o.id, 'reject_upi')}
                  >
                    <XCircle className="h-3.5 w-3.5" /> Mark Failed
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Cash Collection */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Cash Orders Pending Collection ({cashPending.length})</h2>
        {cashPending.length === 0 ? (
          <div className="brutal-card p-6 text-xs text-[#3B332B]">No outstanding cash orders.</div>
        ) : (
          <div className="space-y-3">
            {cashPending.map((o) => (
              <div
                key={o.id}
                className="brutal-card p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="font-mono font-bold">{o.order_number}</div>
                  <div className="text-sm font-semibold">
                    {o.customer_name} · {formatINR(o.total)}
                  </div>
                </div>
                <Button size="sm" onClick={() => handlePaymentAction(o.id, 'mark_cash_collected')}>
                  Mark Cash Received
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Settled */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Verified & Settled ({settled.length})</h2>
        <div className="brutal-card overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FDF6EC] border-b border-[#000000] text-[#3B332B] uppercase">
              <tr>
                <th className="p-3">Order</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Method</th>
                <th className="p-3">Reference</th>
                <th className="p-3 text-right">Amount</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#000000]">
              {settled.map((o) => (
                <tr key={o.id}>
                  <td className="p-3 font-mono font-bold">{o.order_number}</td>
                  <td className="p-3">{o.customer_name}</td>
                  <td className="p-3 uppercase">{o.payment_method}</td>
                  <td className="p-3 font-mono text-[#3B332B]">{o.upi_reference || '—'}</td>
                  <td className="p-3 text-right font-mono font-bold">{formatINR(o.total)}</td>
                  <td className="p-3">
                    <Badge variant={o.payment_status === 'refunded' ? 'error' : 'success'}>
                      {o.payment_status.replace(/_/g, ' ').toUpperCase()}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </SellerShell>
  );
}

