'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Save, Settings } from 'lucide-react';
import { toast } from 'sonner';
import { PlatformShell } from '@/components/platform/platform-shell';
import { Button, Input } from '@/components/ui/primitives';
import { Campus, Category, Hostel, PlatformSettings } from '@/types/domain';

export default function PlatformSettingsPage() {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [newCampusName, setNewCampusName] = useState('');
  const [newCampusCode, setNewCampusCode] = useState('');
  const [newCatName, setNewCatName] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/platform/overview', { cache: 'no-store' });
    if (res.ok) {
      const d = await res.json();
      setSettings(d.settings);
      setCampuses(d.campuses || []);
      setHostels(d.hostels || []);
      setCategories(d.categories || []);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const res = await fetch('/api/platform/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast.success('Platform settings saved');
    } else {
      toast.error(data.error || 'Failed to save platform settings');
    }
  };

  const addCampus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampusName || !newCampusCode) return;
    const res = await fetch('/api/platform/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ add_campus: { name: newCampusName, code: newCampusCode } }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setNewCampusName('');
      setNewCampusCode('');
      toast.success('Campus added');
      load();
    } else {
      toast.error(data.error || 'Failed to add campus');
    }
  };

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName) return;
    const res = await fetch('/api/platform/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ add_category: { name: newCatName } }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setNewCatName('');
      toast.success('Category added');
      load();
    } else {
      toast.error(data.error || 'Failed to add category');
    }
  };

  return (
    <PlatformShell>
      <div>
        <h1 className="text-3xl font-black tracking-tight flex items-center gap-2">
          <Settings className="h-7 w-7 text-[#000000]" /> Marketplace Settings
        </h1>
        <p className="text-sm text-[#3B332B]">
          Configure global commissions, reservation expiry, campuses, hostels, and categories.
        </p>
      </div>

      {settings && (
        <form onSubmit={saveSettings} className="brutal-card p-6 space-y-4 max-w-2xl">
          <h2 className="font-bold text-lg">Global Configuration</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Platform Name</label>
              <Input
                value={settings.platform_name}
                onChange={(e) => setSettings({ ...settings, platform_name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Default Commission (%)</label>
              <Input
                type="number"
                value={settings.default_commission_rate}
                onChange={(e) =>
                  setSettings({ ...settings, default_commission_rate: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">
                Stock Reservation Expiry (mins)
              </label>
              <Input
                type="number"
                value={settings.reservation_expiry_minutes}
                onChange={(e) =>
                  setSettings({ ...settings, reservation_expiry_minutes: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Support Email</label>
              <Input
                value={settings.support_email}
                onChange={(e) => setSettings({ ...settings, support_email: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">
                Developer Name (Buy Me a Coffee)
              </label>
              <Input
                value={settings.developer_name || ''}
                onChange={(e) => setSettings({ ...settings, developer_name: e.target.value })}
                placeholder="HostelBites Dev"
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">
                Developer UPI ID (Buy Me a Coffee)
              </label>
              <Input
                value={settings.developer_upi_id || ''}
                onChange={(e) => setSettings({ ...settings, developer_upi_id: e.target.value })}
                placeholder="yourname@okicici"
              />
            </div>
          </div>
          <Button type="submit">
            <Save className="h-4 w-4" /> Save Configuration
          </Button>
        </form>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <div className="brutal-card p-5 space-y-4">
          <h2 className="font-bold text-base">Campuses ({campuses.length}) & Hostels ({hostels.length})</h2>
          <div className="space-y-1 text-xs">
            {campuses.map((c) => (
              <div key={c.id} className="font-semibold">
                {c.name} ({c.code}) — {hostels.filter((h) => h.campus_id === c.id).length} hostels
              </div>
            ))}
          </div>
          <form onSubmit={addCampus} className="flex gap-2 pt-2">
            <Input
              value={newCampusName}
              onChange={(e) => setNewCampusName(e.target.value)}
              placeholder="Campus Name"
            />
            <Input
              value={newCampusCode}
              onChange={(e) => setNewCampusCode(e.target.value)}
              placeholder="CODE"
              className="w-24"
            />
            <Button type="submit" size="sm">
              <Plus className="h-4 w-4" />
            </Button>
          </form>
        </div>

        <div className="brutal-card p-5 space-y-4">
          <h2 className="font-bold text-base">Product Categories ({categories.length})</h2>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <span
                key={c.id}
                className="px-2.5 py-1 rounded-none border border-[#000000] bg-[#F5DECD] text-xs font-semibold"
              >
                {c.name}
              </span>
            ))}
          </div>
          <form onSubmit={addCategory} className="flex gap-2 pt-2">
            <Input
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="New Category Name"
            />
            <Button type="submit" size="sm">
              <Plus className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>
    </PlatformShell>
  );
}

