'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Clock, ImagePlus, Maximize2, QrCode, Trash2, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { CustomerShell } from '@/components/customer/customer-shell';
import { useAuth, useCart } from '@/components/providers/app-providers';
import { Badge, Button, Input, Select, Textarea } from '@/components/ui/primitives';
import { Campus, FulfilmentMethod, Hostel, PaymentMethod, SellerStore } from '@/types/domain';
import { formatINR } from '@/lib/utils';

const ParkRideCanvas = dynamic(
  () => import('@/components/customer/park-ride-canvas').then((m) => m.ParkRideCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full flex items-center justify-center bg-[#dce9df] text-xs font-bold uppercase text-[#222222]">
        Loading 3D Delivery Ride...
      </div>
    ),
  }
);

export default function CheckoutPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { cart, subtotal, clearCart } = useCart();

  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [store, setStore] = useState<SellerStore | null>(null);
  const [catalogLoaded, setCatalogLoaded] = useState(false);

  const [fulfilment, setFulfilment] = useState<FulfilmentMethod>('delivery');
  const [campusId, setCampusId] = useState('campus-amrita-amaravati');
  const [hostelId, setHostelId] = useState('hostel-boys');
  const [block, setBlock] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [instructions, setInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [upiReference, setUpiReference] = useState('');
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const compressImage = (img: HTMLImageElement, maxDim: number, quality: number): string => {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  };

  const handleScreenshotChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      toast.error('Please select a PNG, JPG, or WebP screenshot');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Screenshot must be under 10 MB');
      e.target.value = '';
      return;
    }
    setUploadingProof(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.onload = () => {
          const rawUrl = String(reader.result || '');
          const img = new Image();
          img.onload = () => {
            let compressed = compressImage(img, 1200, 0.8);
            if (compressed.length > 1_350_000) {
              compressed = compressImage(img, 900, 0.55);
            }
            resolve(compressed || rawUrl);
          };
          img.onerror = () => reject(new Error('Unsupported image format'));
          img.src = rawUrl;
        };
        reader.readAsDataURL(file);
      });
      if (dataUrl.length > 1_450_000) {
        toast.error('Screenshot is still too large after compression. Please crop or use a smaller image.');
        return;
      }
      setPaymentProofUrl(dataUrl);
      toast.success('Payment screenshot attached');
    } catch {
      toast.error('Could not process screenshot');
    } finally {
      setUploadingProof(false);
      e.target.value = '';
    }
  };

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
          if (found?.delivery_hostel_ids && found.delivery_hostel_ids.length > 0) {
            setHostelId((prev) =>
              found.delivery_hostel_ids!.includes(prev) ? prev : found.delivery_hostel_ids![0]
            );
          } else if (found?.hostel_id) {
            setHostelId(found.hostel_id);
          }
          if (found && !found.delivery_enabled && found.pickup_enabled) {
            setFulfilment('pickup');
          }
          if (found && !found.upi_id?.trim()) {
            setPaymentMethod('cash');
          }
        }
        setCatalogLoaded(true);
      })
      .catch(() => setCatalogLoaded(true));
  }, [cart.sellerId]);

  useEffect(() => {
    if (user) {
      void Promise.resolve().then(() => {
        if (user.default_campus_id) setCampusId(user.default_campus_id);
        if (user.default_hostel_id) {
          if (!store?.delivery_hostel_ids?.length || store.delivery_hostel_ids.includes(user.default_hostel_id)) {
            setHostelId(user.default_hostel_id);
          }
        }
        if (user.default_block) setBlock(user.default_block);
        if (user.default_room) setRoomNumber(user.default_room);
      });
    }
  }, [user, store]);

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
          payment_proof_url: paymentProofUrl,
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

  const storeMissing = catalogLoaded && Boolean(cart.sellerId) && !store;
  const storeClosed = store ? !store.is_open || store.is_paused : false;
  const belowMinOrder = Boolean(store && subtotal < store.min_order_amount);
  const upiConfigured = Boolean(store?.upi_id?.trim());
  const outsideZone = Boolean(
    fulfilment === 'delivery' &&
      store?.delivery_hostel_ids &&
      store.delivery_hostel_ids.length > 0 &&
      !store.delivery_hostel_ids.includes(hostelId)
  );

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

        {storeMissing && (
          <div className="rounded-none border-2 border-[#000000] bg-[#E6753E]/25 p-4 text-sm font-semibold text-[#B91C1C]">
            This seller store is no longer available or is awaiting approval.
          </div>
        )}

        {storeClosed && (
          <div className="rounded-none border-2 border-[#000000] bg-[#E6753E]/25 p-4 text-sm font-semibold text-[#B91C1C]">
            {store?.name} is currently closed or paused. Orders cannot be placed right now.
          </div>
        )}

        {belowMinOrder && store && (
          <div className="rounded-none border-2 border-[#000000] bg-[#F1B84A] p-4 text-sm font-semibold text-[#92400E]">
            Minimum order for {store.name} is {formatINR(store.min_order_amount)}. Add{' '}
            {formatINR(store.min_order_amount - subtotal)} more in your tray to continue.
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
                    {outsideZone && (
                      <p className="text-[11px] font-bold text-[#B91C1C] mt-1">
                        This seller delivers only to:{' '}
                        {hostels
                          .filter((h) => store?.delivery_hostel_ids?.includes(h.id))
                          .map((h) => h.name)
                          .join(', ')}
                      </p>
                    )}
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
                  disabled={catalogLoaded && !upiConfigured}
                  onClick={() => setPaymentMethod('upi')}
                  className={`p-3 rounded-none border-2 text-left cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-2 ${
                    paymentMethod === 'upi'
                      ? 'border-[#000000] bg-[#F1B84A]'
                      : 'border-[#000000] bg-[#F5DECD]'
                  }`}
                >
                  <QrCode className="h-5 w-5 text-[#000000]" />
                  <div>
                    <div className="font-bold text-sm">UPI Transfer</div>
                    <div className="text-xs text-[#3B332B]">
                      {!catalogLoaded || upiConfigured ? 'Pay to seller UPI ID' : 'UPI not configured'}
                    </div>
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

              {paymentMethod === 'upi' && upiConfigured && (
                <div className="rounded-none border border-[#000000] bg-[#F5DECD] p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#3B332B]">Seller UPI ID</span>
                    <span className="font-mono font-bold text-[#000000]">
                      {store?.upi_id}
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
                  <div className="space-y-2">
                    <label className="block text-xs text-[#3B332B]">
                      Payment Screenshot (Optional)
                    </label>
                    {!paymentProofUrl ? (
                      <label className="flex items-center justify-center gap-2 border-[2px] border-dashed border-[#000000] bg-[#FDF6EC] px-4 py-3 text-xs font-bold uppercase text-[#000000] cursor-pointer hover:bg-[#F1B84A] transition-colors">
                        <ImagePlus className="h-4 w-4" />
                        <span>{uploadingProof ? 'Processing...' : 'Upload Payment Screenshot'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleScreenshotChange}
                          disabled={uploadingProof}
                          className="sr-only"
                        />
                      </label>
                    ) : (
                      <div className="border-2 border-[#000000] bg-[#FDF6EC] p-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={paymentProofUrl}
                            alt="Uploaded UPI payment screenshot"
                            className="h-14 w-14 object-cover border border-[#000000] shrink-0"
                          />
                          <div className="text-xs min-w-0">
                            <div className="font-bold text-[#000000]">Screenshot Attached</div>
                            <div className="text-[#3B332B] truncate">Ready to submit with order</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPaymentProofUrl('')}
                          className="inline-flex items-center gap-1 border-2 border-[#000000] bg-[#E6753E] px-2.5 py-1 text-xs font-bold uppercase text-[#000000] cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex items-start gap-2 text-xs text-[#92400E]">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      Submitting a UPI reference or payment screenshot marks your payment as{' '}
                      <strong>Awaiting Verification</strong>. The seller will verify receipt before
                      marking it paid.
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Summary + 3D Delivery Ride */}
          <div className="md:col-span-5 space-y-5">
            <div className="brutal-card brutal-shadow-lime p-5 space-y-4 bg-[#FDF6EC]">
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
                disabled={submitting || storeClosed || storeMissing || belowMinOrder || outsideZone || !user}
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? 'Placing Order...' : `Place Order · ${formatINR(total)}`}
              </Button>
            </div>

            <div className="brutal-card overflow-hidden bg-[#FDF6EC]">
              <div className="flex items-center justify-between px-3 py-2 border-b-[3px] border-[#000000] bg-[#62CEB9]">
                <span className="text-xs font-black uppercase text-[#000000]">
                  Campus Express Rider
                </span>
                <Link
                  href="/ride"
                  className="inline-flex items-center gap-1 text-[11px] font-black uppercase text-[#000000] hover:underline"
                >
                  <Maximize2 className="h-3 w-3" /> Fullscreen
                </Link>
              </div>
              <div className="h-[260px]">
                <ParkRideCanvas />
              </div>
            </div>
          </div>
        </form>
      </div>
    </CustomerShell>
  );
}

