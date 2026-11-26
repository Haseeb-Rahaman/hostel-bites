'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Clock, Maximize2, PackageCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { CustomerShell } from '@/components/customer/customer-shell';
import { ParkRideCanvas } from '@/components/customer/park-ride-canvas';
import { PaymentProofViewer } from '@/components/customer/payment-proof-viewer';
import { UpiPaymentPanel } from '@/components/customer/upi-payment-panel';
import { Badge, Button } from '@/components/ui/primitives';
import { Order, OrderStatus } from '@/types/domain';
import { formatINR } from '@/lib/utils';
import { useAuth, useRealtime } from '@/components/providers/app-providers';

const DELIVERY_STAGES: Array<{ key: OrderStatus; label: string }> = [
  { key: 'pending_acceptance', label: 'Pending Acceptance' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready for Dispatch' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'completed', label: 'Completed' },
];

const PICKUP_STAGES: Array<{ key: OrderStatus; label: string }> = [
  { key: 'pending_acceptance', label: 'Pending Acceptance' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready for Pickup' },
  { key: 'completed', label: 'Completed' },
];

export default function OrderTrackingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [sellerPayment, setSellerPayment] = useState<{
    name: string;
    upi_id: string;
    upi_qr_url: string;
  } | null>(null);
  const [upiReference, setUpiReference] = useState('');
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  const loadOrder = useCallback(async () => {
    const res = await fetch(`/api/orders/${id}`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setOrder(data.order);
      setSellerPayment(data.sellerPayment || null);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(() => loadOrder());
  }, [loadOrder]);

  useRealtime(
    useCallback(
      (evt) => {
        if (evt.channel === 'orders' && evt.payload?.orderId === id) {
          loadOrder();
        }
      },
      [id, loadOrder]
    )
  );

  const handleCancel = async () => {
    setCancelling(true);
    const res = await fetch(`/api/orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel', reason: 'Cancelled by customer' }),
    });
    const data = await res.json();
    if (res.ok) {
      setOrder(data.order);
      toast.success('Order cancelled and stock released');
    } else {
      toast.error(data.error || 'Could not cancel order');
    }
    setCancelling(false);
  };

  const handleSubmitOrderUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentProofUrl) {
      toast.error('Please upload your UPI payment screenshot first');
      return;
    }
    setSubmittingPayment(true);
    try {
      const res = await fetch(`/api/orders/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit_upi_payment',
          payment_proof_url: paymentProofUrl,
          upi_reference: upiReference.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to submit payment screenshot');
        return;
      }
      setOrder(data.order);
      setPaymentProofUrl('');
      setUpiReference('');
      toast.success('Payment screenshot sent! Seller will verify receipt shortly.');
    } catch {
      toast.error('Network error while submitting payment');
    } finally {
      setSubmittingPayment(false);
    }
  };

  if (loading) {
    return (
      <CustomerShell>
        <div className="mx-auto max-w-3xl px-4 py-12 text-center text-[#3B332B]">
          Loading live order status...
        </div>
      </CustomerShell>
    );
  }

  if (!order) {
    return (
      <CustomerShell>
        <div className="mx-auto max-w-3xl px-4 py-12 text-center space-y-4">
          <h1 className="text-2xl font-black">Order Not Found</h1>
          <Link href="/orders">
            <Button>Back to Orders</Button>
          </Link>
        </div>
      </CustomerShell>
    );
  }

  const stages = order.fulfilment_method === 'pickup' ? PICKUP_STAGES : DELIVERY_STAGES;
  const currentIdx = stages.findIndex((s) => s.key === order.status);
  const isTerminalNegative = order.status === 'rejected' || order.status === 'cancelled';
  const sellerHasUpi = Boolean(sellerPayment?.upi_id?.trim() || sellerPayment?.upi_qr_url?.trim());
  const isOrderOwner = Boolean(user && order.customer_id === user.id);
  const canSubmitUpiPayment =
    isOrderOwner &&
    !isTerminalNegative &&
    sellerHasUpi &&
    (order.payment_status === 'pending' ||
      order.payment_status === 'failed' ||
      order.payment_status === 'cash_pending');

  return (
    <CustomerShell>
      <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
        <Link
          href="/orders"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3B332B] hover:text-[#000000]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to My Orders
        </Link>

        <div className="brutal-card brutal-shadow-lime p-6 space-y-5 bg-[#FDF6EC]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-[#000000]">
                  {order.order_number}
                </span>
                <Badge variant="lime">LIVE TRACKING</Badge>
              </div>
              <h1 className="text-2xl font-black mt-1">{order.seller_name}</h1>
              <p className="text-xs text-[#3B332B]">
                {order.fulfilment_method === 'delivery'
                  ? `Delivery to ${order.hostel_name || 'Hostel'} Block ${order.block}, Room ${order.room_number}`
                  : 'Self Pickup'}
              </p>
            </div>

            <div className="text-right">
              <div className="font-mono text-2xl font-black text-[#000000]">
                {formatINR(order.total)}
              </div>
              <div className="text-xs text-[#3B332B] flex items-center justify-end gap-1 mt-1">
                <Clock className="h-3.5 w-3.5 text-[#000000]" />
                Est. {order.estimated_prep_minutes} mins
              </div>
            </div>
          </div>

          {/* Status Timeline */}
          {isTerminalNegative ? (
            <div className="rounded-none border-2 border-[#000000] bg-[#E6753E]/25 p-4 flex items-center gap-3">
              <XCircle className="h-6 w-6 text-[#B91C1C] shrink-0" />
              <div>
                <div className="font-bold text-[#B91C1C] uppercase text-sm">
                  Order {order.status}
                </div>
                {order.rejection_reason && (
                  <p className="text-xs text-[#000000] mt-0.5">Reason: {order.rejection_reason}</p>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              {stages.map((stage, idx) => {
                const done = currentIdx >= idx;
                const active = currentIdx === idx;
                return (
                  <div key={stage.key} className="flex items-center gap-3">
                    <div
                      className={`h-7 w-7 rounded-none border-2 flex items-center justify-center shrink-0 ${
                        done
                          ? 'bg-[#F1B84A] border-[#000000] text-[#000000]'
                          : 'bg-[#F5DECD] border-[#000000] text-[#3B332B]'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <span className="text-xs font-mono">{idx + 1}</span>
                      )}
                    </div>
                    <div className="flex-1 flex items-center justify-between">
                      <span
                        className={`text-sm font-bold ${
                          active ? 'text-[#000000]' : done ? 'text-[#000000]' : 'text-[#3B332B]'
                        }`}
                      >
                        {stage.label}
                      </span>
                      {active && <Badge variant="lime">CURRENT</Badge>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {order.status === 'pending_acceptance' && (
            <div className="pt-2 border-t border-[#000000] flex justify-end">
              <Button variant="danger" size="sm" onClick={handleCancel} disabled={cancelling}>
                {cancelling ? 'Cancelling...' : 'Cancel Order'}
              </Button>
            </div>
          )}
        </div>

        {!isTerminalNegative && order.status !== 'completed' && (
          <div className="brutal-card overflow-hidden bg-[#FDF6EC]">
            <div className="flex items-center justify-between px-4 py-2 border-b-[3px] border-[#000000] bg-[#62CEB9]">
              <span className="text-xs font-black uppercase text-[#000000]">
                {order.status === 'out_for_delivery'
                  ? 'Rider En Route to Your Hostel!'
                  : 'Express Delivery Simulation'}
              </span>
              <Link
                href="/ride"
                className="inline-flex items-center gap-1 text-[11px] font-black uppercase text-[#000000] hover:underline"
              >
                <Maximize2 className="h-3 w-3" /> Fullscreen
              </Link>
            </div>
            <div className="h-[280px]">
              <ParkRideCanvas />
            </div>
          </div>
        )}

        {/* Payment & Items */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="brutal-card p-5 space-y-3">
            <h2 className="font-bold text-sm uppercase tracking-wider text-[#3B332B]">
              Order Items
            </h2>
            <div className="space-y-2 text-sm">
              {order.items?.map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span>
                    {item.quantity} × {item.product_name_snapshot}
                  </span>
                  <span className="font-mono">{formatINR(item.line_total)}</span>
                </div>
              ))}
              <div className="border-t border-[#000000] pt-2 flex justify-between text-xs text-[#3B332B]">
                <span>Delivery Fee</span>
                <span className="font-mono">{formatINR(order.delivery_fee)}</span>
              </div>
              <div className="flex justify-between font-black">
                <span>Total</span>
                <span className="font-mono text-[#000000]">{formatINR(order.total)}</span>
              </div>
            </div>
          </div>

          <div className="brutal-card p-5 space-y-3">
            <h2 className="font-bold text-sm uppercase tracking-wider text-[#3B332B]">
              Payment Status
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#3B332B]">Method</span>
                <span className="font-bold uppercase">{order.payment_method}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#3B332B]">Status</span>
                <Badge
                  variant={
                    order.payment_status === 'verified' ||
                    order.payment_status === 'cash_collected'
                      ? 'success'
                      : order.payment_status === 'failed'
                        ? 'error'
                        : 'warning'
                  }
                >
                  {order.payment_status.replace(/_/g, ' ').toUpperCase()}
                </Badge>
              </div>
              {order.upi_reference && (
                <div className="flex justify-between text-xs">
                  <span className="text-[#3B332B]">UPI Ref</span>
                  <span className="font-mono">{order.upi_reference}</span>
                </div>
              )}
              {order.payment_proof_url && (
                <div className="pt-1 space-y-1">
                  <div className="text-xs text-[#3B332B]">Payment Screenshot</div>
                  <PaymentProofViewer url={order.payment_proof_url} showThumbnail label="View Full Screenshot" />
                </div>
              )}
              <div className="pt-2 flex items-center gap-2 text-xs text-[#3B332B]">
                <PackageCheck className="h-4 w-4 text-[#000000]" />
                <span>Updates automatically in real time — no refresh needed.</span>
              </div>
            </div>
          </div>
        </div>

        {canSubmitUpiPayment && sellerPayment && (
          <form onSubmit={handleSubmitOrderUpi} className="brutal-card p-5 bg-[#FDF6EC] space-y-4">
            <div>
              <h2 className="font-black text-base uppercase text-[#000000]">
                Pay {sellerPayment.name} via UPI
              </h2>
              <p className="text-xs text-[#3B332B]">
                Scan the seller&apos;s QR or pay via UPI app, then upload your payment screenshot
                below to submit for verification.
              </p>
            </div>
            <UpiPaymentPanel
              payeeName={sellerPayment.name}
              upiId={sellerPayment.upi_id}
              qrImageUrl={sellerPayment.upi_qr_url}
              amountInr={order.total}
              paymentNote={`HostelBites Order ${order.order_number}`}
              upiReference={upiReference}
              onUpiReferenceChange={setUpiReference}
              paymentProofUrl={paymentProofUrl}
              onPaymentProofChange={setPaymentProofUrl}
              proofRequired
              qrAlt={`${sellerPayment.name} UPI QR Code`}
            />
            <Button type="submit" size="lg" className="w-full" disabled={submittingPayment}>
              <CheckCircle2 className="h-4 w-4" />
              {submittingPayment
                ? 'Submitting Payment...'
                : `Submit Payment Screenshot (${formatINR(order.total)})`}
            </Button>
          </form>
        )}
      </div>
    </CustomerShell>
  );
}

