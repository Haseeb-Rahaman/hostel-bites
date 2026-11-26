'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Boxes, Save } from 'lucide-react';
import { toast } from 'sonner';
import { SellerShell } from '@/components/seller/seller-shell';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { InventoryEvent, SellerProduct } from '@/types/domain';

export default function SellerInventoryPage() {
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [events, setEvents] = useState<InventoryEvent[]>([]);
  const [edits, setEdits] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/seller/workspace', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setProducts(data.products || []);
      setEvents(data.inventoryEvents || []);
      const map: Record<string, number> = {};
      for (const p of (data.products || []) as SellerProduct[]) {
        map[p.id] = p.stock_quantity;
      }
      setEdits(map);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const handleBulkSave = async () => {
    setSaving(true);
    const adjustments = products
      .filter((p) => edits[p.id] !== undefined && edits[p.id] !== p.stock_quantity)
      .map((p) => ({
        product_id: p.id,
        stock_quantity: edits[p.id],
        note: 'Bulk inventory adjustment',
      }));

    if (adjustments.length === 0) {
      toast.info('No stock changes to save');
      setSaving(false);
      return;
    }

    const res = await fetch('/api/seller/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adjustments }),
    });
    setSaving(false);
    if (res.ok) {
      toast.success(`Updated ${adjustments.length} product stock levels`);
      load();
    } else {
      toast.error('Failed to save bulk stock adjustments');
    }
  };

  return (
    <SellerShell onWorkspaceRefresh={load}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight flex items-center gap-2">
            <Boxes className="h-7 w-7 text-[#000000]" /> Inventory & Stock Ledger
          </h1>
          <p className="text-sm text-[#3B332B]">
            Adjust stock in bulk and audit every reservation, completion, and restock event.
          </p>
        </div>
        <Button onClick={handleBulkSave} disabled={saving}>
          <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Bulk Adjustments'}
        </Button>
      </div>

      <div className="brutal-card overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#FDF6EC] border-b-2 border-[#000000] text-xs uppercase text-[#3B332B]">
            <tr>
              <th className="p-3.5">Product</th>
              <th className="p-3.5 text-right">Reserved</th>
              <th className="p-3.5 text-right">Available</th>
              <th className="p-3.5 text-right">Total Stock</th>
              <th className="p-3.5">Health</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#000000]">
            {products.map((p) => (
              <tr key={p.id}>
                <td className="p-3.5 font-bold">{p.name}</td>
                <td className="p-3.5 text-right font-mono text-[#92400E]">{p.reserved_quantity}</td>
                <td className="p-3.5 text-right font-mono text-[#000000] font-bold">
                  {p.available_stock}
                </td>
                <td className="p-3.5 text-right">
                  <Input
                    type="number"
                    min={p.reserved_quantity}
                    value={edits[p.id] ?? p.stock_quantity}
                    onChange={(e) =>
                      setEdits((prev) => ({ ...prev, [p.id]: Number(e.target.value) }))
                    }
                    className="w-24 ml-auto text-right font-mono"
                  />
                </td>
                <td className="p-3.5">
                  {p.available_stock === 0 ? (
                    <Badge variant="error">Sold Out</Badge>
                  ) : p.available_stock <= p.low_stock_threshold ? (
                    <Badge variant="warning">Low Stock</Badge>
                  ) : (
                    <Badge variant="success">Healthy</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3">
        <h2 className="text-xl font-black">Inventory Event Ledger</h2>
        <div className="brutal-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FDF6EC] border-b border-[#000000] text-[#3B332B] uppercase">
                <tr>
                  <th className="p-3">Time</th>
                  <th className="p-3">Product</th>
                  <th className="p-3">Event Type</th>
                  <th className="p-3 text-right">Delta</th>
                  <th className="p-3 text-right">Stock</th>
                  <th className="p-3 text-right">Reserved</th>
                  <th className="p-3">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#000000]">
                {events.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-[#3B332B]">
                      No inventory events recorded yet in this session.
                    </td>
                  </tr>
                ) : (
                  events.slice(0, 30).map((ev) => (
                    <tr key={ev.id}>
                      <td className="p-3 font-mono text-[#3B332B]">
                        {new Date(ev.created_at).toLocaleTimeString()}
                      </td>
                      <td className="p-3 font-bold">{ev.product_name}</td>
                      <td className="p-3">
                        <Badge variant="muted">{ev.event_type}</Badge>
                      </td>
                      <td
                        className={`p-3 text-right font-mono font-bold ${
                          ev.quantity_delta >= 0 ? 'text-[#15803D]' : 'text-[#92400E]'
                        }`}
                      >
                        {ev.quantity_delta >= 0 ? `+${ev.quantity_delta}` : ev.quantity_delta}
                      </td>
                      <td className="p-3 text-right font-mono">
                        {ev.previous_stock} → {ev.new_stock}
                      </td>
                      <td className="p-3 text-right font-mono">
                        {ev.previous_reserved} → {ev.new_reserved}
                      </td>
                      <td className="p-3 text-[#3B332B]">{ev.note}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </SellerShell>
  );
}

