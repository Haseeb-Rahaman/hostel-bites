'use client';

import React, { useEffect, useState } from 'react';
import { Save, Settings } from 'lucide-react';
import { toast } from 'sonner';
import { SellerShell } from '@/components/seller/seller-shell';
import { Button, Input, Textarea } from '@/components/ui/primitives';
import { Hostel, SellerStore } from '@/types/domain';

export default function SellerSettingsPage() {
  const [store, setStore] = useState<SellerStore | null>(null);
  const [hostels, setHostels] = useState<Hostel[]>([]);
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
        upi_id: store.upi_id,
        operating_hours: store.operating_hours,
        delivery_hostel_ids: store.delivery_hostel_ids || [],
      }),
    });
    setSaving(false);
    if (res.ok) {
      toast.success('Store settings saved & synced');
    } else {
      toast.error('Failed to save settings');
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
            />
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

