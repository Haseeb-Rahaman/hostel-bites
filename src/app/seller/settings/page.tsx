'use client';

import React, { useEffect, useState } from 'react';
import { ImagePlus, Save, Settings, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { SellerShell } from '@/components/seller/seller-shell';
import { Button, Input, Textarea } from '@/components/ui/primitives';
import { processImageFileToDataUrl } from '@/lib/image-upload';
import { Hostel, SellerStore } from '@/types/domain';

export default function SellerSettingsPage() {
  const [store, setStore] = useState<SellerStore | null>(null);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/seller/workspace', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setStore(d.store);
        setHostels(d.hostels || []);
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;
    setSaving(true);
    const res = await fetch('/api/seller/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: store.name,
        description: store.description,
        logo_url: (store.logo_url || '').trim(),
        banner_url: (store.banner_url || '').trim(),
        pickup_location: store.pickup_location,
        is_open: store.is_open,
        is_paused: store.is_paused,
        prep_time_minutes: Number(store.prep_time_minutes),
        min_order_amount: Number(store.min_order_amount),
        pickup_enabled: store.pickup_enabled,
        delivery_enabled: store.delivery_enabled,
        delivery_fee: Number(store.delivery_fee),
        order_capacity: Number(store.order_capacity),
        upi_id: (store.upi_id || '').trim(),
        upi_qr_url: (store.upi_qr_url || '').trim(),
        operating_hours: store.operating_hours,
        delivery_hostel_ids: store.delivery_hostel_ids || [],
      }),
    });
    setSaving(false);
    if (res.ok) {
      toast.success('Store settings saved & synced');
    } else {
      const d = await res.json().catch(() => ({}));
      toast.error(d.error || 'Failed to save settings');
    }
  };

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !store) return;
    setUploadingQr(true);
    try {
      const dataUrl = await processImageFileToDataUrl(file, {
        maxDataUrlLength: 1_450_000,
        primaryDim: 900,
        primaryQuality: 0.85,
        fallbackDim: 640,
        fallbackQuality: 0.65,
      });
      setStore({ ...store, upi_qr_url: dataUrl });
      toast.success('UPI QR code uploaded — click Save Settings to publish');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not process QR image');
    } finally {
      setUploadingQr(false);
      e.target.value = '';
    }
  };

  if (!store) {
    return (
      <SellerShell>
        <div className="p-8 text-center text-[#3B332B]">Loading settings...</div>
      </SellerShell>
    );
  }

  const toggleHostel = (hid: string) => {
    const current = store.delivery_hostel_ids || [];
    const next = current.includes(hid) ? current.filter((x) => x !== hid) : [...current, hid];
    setStore({ ...store, delivery_hostel_ids: next });
  };

  return (
    <SellerShell>
      <div>
        <h1 className="text-3xl font-black tracking-tight flex items-center gap-2">
          <Settings className="h-7 w-7 text-[#000000]" /> Store Settings
        </h1>
        <p className="text-sm text-[#3B332B]">
          Control store hours, fulfilment options, delivery zones, and UPI payment details.
        </p>
      </div>

      <form onSubmit={handleSave} className="brutal-card p-6 space-y-5 max-w-3xl">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#3B332B] mb-1">Store Name</label>
            <Input
              value={store.name}
              onChange={(e) => setStore({ ...store, name: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#3B332B] mb-1">Description</label>
            <Textarea
              rows={2}
              value={store.description}
              onChange={(e) => setStore({ ...store, description: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs text-[#3B332B] mb-1">Store Banner URL (optional)</label>
            <Input
              value={store.banner_url || ''}
              onChange={(e) => setStore({ ...store, banner_url: e.target.value })}
              placeholder="Leave blank to show store name text"
            />
          </div>
          <div>
            <label className="block text-xs text-[#3B332B] mb-1">Store Logo URL (optional)</label>
            <Input
              value={store.logo_url || ''}
              onChange={(e) => setStore({ ...store, logo_url: e.target.value })}
              placeholder="Optional logo image URL"
            />
          </div>
          <div>
            <label className="block text-xs text-[#3B332B] mb-1">Pickup Location</label>
            <Input
              value={store.pickup_location}
              onChange={(e) => setStore({ ...store, pickup_location: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs text-[#3B332B] mb-1">Seller UPI ID</label>
            <Input
              value={store.upi_id}
              onChange={(e) => setStore({ ...store, upi_id: e.target.value })}
              placeholder="yourname@okicici"
            />
          </div>
          <div className="sm:col-span-2 space-y-2 border-2 border-[#000000] bg-[#FDF6EC] p-3.5">
            <label className="block text-xs font-bold text-[#000000]">
              Seller UPI QR Code (customers scan this to pay you directly)
            </label>
            {store.upi_qr_url?.trim() ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-[#000000] bg-[#FFF9EB] p-3">
                <div className="flex items-center gap-3 min-w-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={store.upi_qr_url.trim()}
                    alt="Seller UPI QR preview"
                    className="h-24 w-24 object-contain border-2 border-[#000000] bg-[#FFFFFF] p-1 shrink-0"
                  />
                  <div className="text-xs min-w-0">
                    <div className="font-black text-[#000000]">UPI QR Ready</div>
                    <div className="text-[#3B332B] max-w-[240px] truncate">
                      {store.upi_qr_url.startsWith('data:image/')
                        ? 'Shown on checkout & customer order pages'
                        : store.upi_qr_url}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <label className="inline-flex items-center gap-1.5 border-2 border-[#000000] bg-[#F1B84A] px-2.5 py-1.5 text-xs font-bold uppercase text-[#000000] cursor-pointer hover:bg-[#62CEB9] transition-colors">
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>{uploadingQr ? 'Uploading...' : 'Replace QR'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleQrUpload}
                      disabled={uploadingQr}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setStore({ ...store, upi_qr_url: '' })}
                    className="inline-flex items-center gap-1 border-2 border-[#000000] bg-[#E6753E] px-2.5 py-1.5 text-xs font-bold uppercase text-[#000000] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 border-[2px] border-dashed border-[#000000] bg-[#FFF9EB] px-4 py-3 text-xs font-bold uppercase text-[#000000] cursor-pointer hover:bg-[#F1B84A] transition-colors">
                <ImagePlus className="h-4 w-4" />
                <span>{uploadingQr ? 'Processing QR...' : 'Upload UPI QR Image (PNG, JPG, WebP)'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleQrUpload}
                  disabled={uploadingQr}
                  className="sr-only"
                />
              </label>
            )}
            {!store.upi_qr_url?.startsWith('data:image/') && (
              <Input
                value={store.upi_qr_url || ''}
                onChange={(e) => setStore({ ...store, upi_qr_url: e.target.value })}
                placeholder="Or paste QR image URL (https://...)"
              />
            )}
          </div>
          <div>
            <label className="block text-xs text-[#3B332B] mb-1">Prep Time (minutes)</label>
            <Input
              type="number"
              value={store.prep_time_minutes}
              onChange={(e) => setStore({ ...store, prep_time_minutes: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-xs text-[#3B332B] mb-1">Minimum Order (₹)</label>
            <Input
              type="number"
              value={store.min_order_amount}
              onChange={(e) => setStore({ ...store, min_order_amount: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-xs text-[#3B332B] mb-1">Delivery Fee (₹)</label>
            <Input
              type="number"
              value={store.delivery_fee}
              onChange={(e) => setStore({ ...store, delivery_fee: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-xs text-[#3B332B] mb-1">Order Capacity</label>
            <Input
              type="number"
              value={store.order_capacity}
              onChange={(e) => setStore({ ...store, order_capacity: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-xs text-[#3B332B] mb-1">Opens At</label>
            <Input
              value={store.operating_hours.open}
              onChange={(e) =>
                setStore({ ...store, operating_hours: { ...store.operating_hours, open: e.target.value } })
              }
            />
          </div>
          <div>
            <label className="block text-xs text-[#3B332B] mb-1">Closes At</label>
            <Input
              value={store.operating_hours.close}
              onChange={(e) =>
                setStore({ ...store, operating_hours: { ...store.operating_hours, close: e.target.value } })
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={store.pickup_enabled}
              onChange={(e) => setStore({ ...store, pickup_enabled: e.target.checked })}
              className="accent-[#000000]"
            />
            Pickup Enabled
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={store.delivery_enabled}
              onChange={(e) => setStore({ ...store, delivery_enabled: e.target.checked })}
              className="accent-[#000000]"
            />
            Delivery Enabled
          </label>
        </div>

        <div className="space-y-2 pt-2">
          <label className="block text-xs text-[#3B332B]">Delivery Hostel Zones</label>
          <div className="flex flex-wrap gap-2">
            {hostels.map((h) => {
              const active = (store.delivery_hostel_ids || []).includes(h.id);
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => toggleHostel(h.id)}
                  className={`px-3 py-1.5 rounded-none border text-xs font-bold cursor-pointer ${
                    active
                      ? 'border-[#000000] bg-[#F1B84A] text-[#000000]'
                      : 'border-[#000000] bg-[#F5DECD] text-[#3B332B]'
                  }`}
                >
                  {h.name}
                </button>
              );
            })}
          </div>
        </div>

        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Settings'}
        </Button>
      </form>
    </SellerShell>
  );
}

