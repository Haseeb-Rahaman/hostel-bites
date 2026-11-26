'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Clock, QrCode, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { CustomerShell } from '@/components/customer/customer-shell';
import { useAuth, useCart } from '@/components/providers/app-providers';
import { Badge, Button, Input, Select, Textarea } from '@/components/ui/primitives';
import { Campus, FulfilmentMethod, Hostel, PaymentMethod, SellerStore } from '@/types/domain';
import { formatINR } from '@/lib/utils';

export default function CheckoutPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { cart, subtotal, clearCart } = useCart();

  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [store, setStore] = useState<SellerStore | null>(null);

  const [fulfilment, setFulfilment] = useState<FulfilmentMethod>('delivery');
  const [campusId, setCampusId] = useState('campus-amrita-amaravati');
  const [hostelId, setHostelId] = useState('hostel-boys');
  const [block, setBlock] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [instructions, setInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [upiReference, setUpiReference] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch('/api/catalog', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        const loadedCampuses = (data.campuses || []) as Campus[];
        const loadedHostels = (data.hostels || []) as Hostel[];
        setCampuses(loadedCampuses);
        setHostels(loadedHostels);
        if (cart.sellerId) {
          const found = (data.stores as SellerStore[]).find((s) => s.id === cart.sellerId) || null;
          setStore(found);
          if (found?.campus_id) setCampusId(found.campus_id);
          if (found?.hostel_id) setHostelId(found.hostel_id);
          if (found && !found.delivery_enabled && found.pickup_enabled) {
            setFulfilment('pickup');
          }
        }
      })
      .catch(() => {});
  }, [cart.sellerId]);

  useEffect(() => {
    if (user) {
      void Promise.resolve().then(() => {
        if (user.default_campus_id) setCampusId(user.default_campus_id);
        if (user.default_hostel_id) setHostelId(user.default_hostel_id);
        if (user.default_block) setBlock(user.default_block);
        if (user.default_room) setRoomNumber(user.default_room);
      });
    }
  }, [user]);

  const deliveryFee = fulfilment === 'delivery' && store ? store.delivery_fee : 0;
  const total = subtotal + deliveryFee;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error('Please sign in to place an order');
      router.push('/login?redirect=/checkout');
      return;
    }
    if (!cart.sellerId || cart.items.length === 0) {
      toast.error('Your cart is empty');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seller_id: cart.sellerId,
          campus_id: campusId,
          hostel_id: hostelId,
          block,
          room_number: roomNumber,
          delivery_instructions: instructions,
          fulfilment_method: fulfilment,
          payment_method: paymentMethod,
          upi_reference: upiReference,
          items: cart.items.map((i) => ({
            product_id: i.product.id,
            quantity: i.quantity,
            expected_price: i.product.selling_price,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Checkout failed');
        setSubmitting(false);
        return;
      }

      clearCart();
      toast.success(`Order ${data.order.order_number} placed!`);
      router.push(`/orders/${data.order.id}`);
    } catch {
      toast.error('Network error while placing order');
      setSubmitting(false);
    }
  };

  if (cart.items.length === 0) {
    return (
      <CustomerShell campuses={campuses} hostels={hostels}>
        <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
          <h1 className="text-2xl font-black">Nothing to Checkout</h1>
          <p className="text-sm text-[#3B332B]">Add items from a hostel store first.</p>
          <Link href="/explore">
            <Button>Explore Stores</Button>
          </Link>
        </div>
      </CustomerShell>
    );
  }

  const storeClosed = store ? !store.is_open || store.is_paused : false;

  return (
    <CustomerShell campuses={campuses} hostels={hostels}>
      <div className="mx-auto max-w-5xl px-4 py-8 space-y-6">
        <h1 className="text-3xl font-black tracking-tight">Checkout</h1>

        {!user && (
          <div className="rounded-none border-2 border-[#000000] bg-[#F1B84A] p-4 flex items-center justify-between gap-4">
            <span className="text-sm font-semibold text-[#92400E]">
              Sign in with your HostelBites account to complete your order.
            </span>
            <Link href="/login?redirect=/checkout">
              <Button size="sm">Sign In</Button>
            </Link>
          </div>
        )}

        {storeClosed && (
          <div className="rounded-none border-2 border-[#000000] bg-[#E6753E]/25 p-4 text-sm font-semibold text-[#B91C1C]">
            {store?.name} is currently closed or paused. Orders cannot be placed right now.
          </div>
        )}

        <form onSubmit={handlePlaceOrder} className="grid md:grid-cols-12 gap-6">
          <div className="md:col-span-7 space-y-5">
            {/* Fulfilment */}
            <div className="brutal-card p-5 space-y-3">
              <h2 className="font-bold text-base">1. Fulfilment Method</h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={store ? !store.delivery_enabled : false}
                  onClick={() => setFulfilment('delivery')}
                  className={`p-3 rounded-none border-2 text-left cursor-pointer disabled:opacity-40 ${
                    fulfilment === 'delivery'
                      ? 'border-[#000000] bg-[#F1B84A]'
                      : 'border-[#000000] bg-[#F5DECD]'
                  }`}
                >
                  <div className="font-bold text-sm">Room Delivery</div>
                  <div className="text-xs text-[#3B332B]">
                    {store ? formatINR(store.delivery_fee) : '₹10'} fee
                  </div>
                </button>
                <button
                  type="button"
                  disabled={store ? !store.pickup_enabled : false}
                  onClick={() => setFulfilment('pickup')}
                  className={`p-3 rounded-none border-2 text-left cursor-pointer disabled:opacity-40 ${
                    fulfilment === 'pickup'
                      ? 'border-[#000000] bg-[#F1B84A]'
                      : 'border-[#000000] bg-[#F5DECD]'
                  }`}
                >
                  <div className="font-bold text-sm">Self Pickup</div>
                  <div className="text-xs text-[#3B332B]">Free · {store?.pickup_location}</div>
                </button>
              </div>
            </div>

            {/* Delivery Details */}
            {fulfilment === 'delivery' && (
              <div className="brutal-card p-5 space-y-4">
                <h2 className="font-bold text-base">2. Hostel Delivery Details</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#3B332B] mb-1">Campus</label>
                    <Select value={campusId} onChange={(e) => setCampusId(e.target.value)}>
                      {campuses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#3B332B] mb-1">Hostel</label>
                    <Select value={hostelId} onChange={(e) => setHostelId(e.target.value)}>
                      {hostels
                        .filter((h) => h.campus_id === campusId)
                        .map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name}
                          </option>
                        ))}
                    </Select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#3B332B] mb-1">Block / Wing</label>
                    <Input value={block} onChange={(e) => setBlock(e.target.value)} placeholder="e.g. B" />
                  </div>
                  <div>
                    <label className="block text-xs text-[#3B332B] mb-1">Room Number *</label>
                    <Input
                      required
                      value={roomNumber}
                      onChange={(e) => setRoomNumber(e.target.value)}
                      placeholder="e.g. 204"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[#3B332B] mb-1">Delivery Instructions</label>
                  <Textarea
                    rows={2}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Call on arrival, leave at door, extra oregano..."
                  />
                </div>
              </div>
            )}

            {/* Payment */}
            <div className="brutal-card p-5 space-y-4">
              <h2 className="font-bold text-base">3. Payment Method</h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('upi')}
                  className={`p-3 rounded-none border-2 text-left cursor-pointer flex items-center gap-2 ${
                    paymentMethod === 'upi'
                      ? 'border-[#000000] bg-[#F1B84A]'
                      : 'border-[#000000] bg-[#F5DECD]'
                  }`}
                >
                  <QrCode className="h-5 w-5 text-[#000000]" />
                  <div>
                    <div className="font-bold text-sm">UPI Transfer</div>
                    <div className="text-xs text-[#3B332B]">Pay to seller UPI ID</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`p-3 rounded-none border-2 text-left cursor-pointer flex items-center gap-2 ${
                    paymentMethod === 'cash'
                      ? 'border-[#000000] bg-[#F1B84A]'
                      : 'border-[#000000] bg-[#F5DECD]'
                  }`}
                >
                  <Wallet className="h-5 w-5 text-[#15803D]" />
                  <div>
                    <div className="font-bold text-sm">Cash</div>
                    <div className="text-xs text-[#3B332B]">Pay on handover</div>
                  </div>
                </button>
              </div>

              {paymentMethod === 'upi' && (
                <div className="rounded-none border border-[#000000] bg-[#F5DECD] p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#3B332B]">Seller UPI ID</span>
                    <span className="font-mono font-bold text-[#000000]">
                      {store?.upi_id || 'seller@upi'}
                    </span>
                  </div>
                  <div>
                    <label className="block text-xs text-[#3B332B] mb-1">
                      UPI Transaction / UTR Reference (Optional)
                    </label>
                    <Input
                      value={upiReference}
                      onChange={(e) => setUpiReference(e.target.value)}
                      placeholder="e.g. 429188273612"
                    />
                  </div>
                  <div className="flex items-start gap-2 text-xs text-[#92400E]">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      Submitting a UPI reference marks your payment as{' '}
                      <strong>Awaiting Verification</strong>. The seller will verify receipt before
                      marking it paid.
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Summary */}
          <div className="md:col-span-5">
            <div className="brutal-card brutal-shadow-lime p-5 space-y-4 bg-[#FDF6EC] sticky top-24">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-lg">{cart.sellerName}</h3>
                {store && (
                  <Badge variant="muted">
                    <Clock className="h-3 w-3" /> ~{store.prep_time_minutes}m
                  </Badge>
                )}
              </div>

              <div className="space-y-2 border-y border-[#000000] py-3 text-sm">
                {cart.items.map(({ product, quantity }) => (
                  <div key={product.id} className="flex justify-between">
                    <span className="text-[#3B332B]">
                      {quantity} × {product.name}
                    </span>
                    <span className="font-mono">{formatINR(product.selling_price * quantity)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-[#3B332B]">
                  <span>Subtotal</span>
                  <span className="font-mono text-[#000000]">{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#3B332B]">
                  <span>Delivery Fee</span>
                  <span className="font-mono text-[#000000]">{formatINR(deliveryFee)}</span>
                </div>
                <div className="flex justify-between font-black text-lg pt-2 border-t border-[#000000]">
                  <span>Total Payable</span>
                  <span className="font-mono text-[#000000]">{formatINR(total)}</span>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={submitting || storeClosed || !user}
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? 'Placing Order...' : `Place Order · ${formatINR(total)}`}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </CustomerShell>
  );
}

