'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { SellerShell } from '@/components/seller/seller-shell';
import { Button, Input, Select } from '@/components/ui/primitives';
import { SellerExpense, SellerProduct, StockPurchase } from '@/types/domain';
import { formatINR } from '@/lib/utils';

export default function SellerPurchasesPage() {
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [purchases, setPurchases] = useState<StockPurchase[]>([]);
  const [expenses, setExpenses] = useState<SellerExpense[]>([]);

  const [productId, setProductId] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [quantity, setQuantity] = useState('50');
  const [totalCost, setTotalCost] = useState('700');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  const [expCat, setExpCat] = useState<'packaging' | 'delivery' | 'utilities' | 'other'>('packaging');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/seller/workspace', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setProducts(data.products || []);
      setPurchases(data.stockPurchases || []);
      setExpenses(data.expenses || []);
      setProductId((prev) => prev || data.products?.[0]?.id || '');
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const unitCostPreview =
    Number(quantity) > 0 ? (Number(totalCost) / Number(quantity)).toFixed(2) : '0.00';

  const handleRecordPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/seller/purchases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'purchase',
        product_id: productId,
        supplier_name: supplierName,
        quantity: Number(quantity),
        total_cost: Number(totalCost),
        purchase_date: purchaseDate,
        notes,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      toast.success(
        `Restocked ${quantity} units @ ₹${data.purchase.unit_cost}/unit. Weighted avg cost: ₹${data.product.average_buying_cost}`
      );
      setSupplierName('');
      setNotes('');
      load();
    } else {
      toast.error(data.error || 'Failed to record purchase');
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/seller/purchases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'expense',
        category: expCat,
        description: expDesc,
        amount: Number(expAmount),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast.success('Operational expense recorded');
      setExpDesc('');
      setExpAmount('');
      load();
    } else {
      toast.error(data.error || 'Failed to add expense');
    }
  };

  return (
    <SellerShell onWorkspaceRefresh={load}>
      <div>
        <h1 className="text-3xl font-black tracking-tight flex items-center gap-2">
          <Receipt className="h-7 w-7 text-[#000000]" /> Stock Purchases & Expenses
        </h1>
        <p className="text-sm text-[#3B332B]">
          Record wholesale restocks with automatic weighted-average cost calculation. Past completed
          order snapshots remain unchanged.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <form onSubmit={handleRecordPurchase} className="brutal-card p-5 space-y-4">
          <h2 className="font-bold text-lg">Record Wholesale Purchase</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#3B332B] mb-1">Product</label>
              <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Stock: {p.stock_quantity}, Avg: ₹{p.average_buying_cost})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Supplier Name</label>
              <Input
                required
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="Campus Gate Wholesaler"
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Purchase Date</label>
              <Input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Quantity</label>
              <Input
                type="number"
                min="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Total Purchase Cost (₹)</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                required
                value={totalCost}
                onChange={(e) => setTotalCost(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#3B332B] mb-1">Notes</label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Batch / invoice details"
              />
            </div>
          </div>

          <div className="rounded-none border border-[#000000] bg-[#F5DECD] p-3 flex justify-between text-xs">
            <span className="text-[#3B332B]">Calculated Unit Buying Cost</span>
            <span className="font-mono font-bold text-[#000000]">₹{unitCostPreview} / unit</span>
          </div>

          <Button type="submit" disabled={!productId || products.length === 0}>
            <Plus className="h-4 w-4" /> Record Purchase & Update Stock
          </Button>
        </form>

        <form onSubmit={handleAddExpense} className="brutal-card p-5 space-y-4">
          <h2 className="font-bold text-lg">Record Operational Expense</h2>
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Category</label>
              <Select
                value={expCat}
                onChange={(e) =>
                  setExpCat(e.target.value as 'packaging' | 'delivery' | 'utilities' | 'other')
                }
              >
                <option value="packaging">Packaging (bowls, spoons, bags)</option>
                <option value="delivery">Delivery</option>
                <option value="utilities">Gas / Electricity</option>
                <option value="other">Other</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Description</label>
              <Input
                required
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="e.g. 100 paper bowls"
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Amount (₹)</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
              />
            </div>
          </div>
          <Button type="submit" variant="secondary">
            <Plus className="h-4 w-4" /> Add Expense
          </Button>

          <div className="pt-3 border-t border-[#000000] space-y-2">
            <div className="text-xs font-bold uppercase text-[#3B332B]">Recent Expenses</div>
            {expenses.slice(0, 5).map((e) => (
              <div key={e.id} className="flex justify-between text-xs">
                <span>
                  <strong className="uppercase text-[#000000]">{e.category}</strong> · {e.description}
                </span>
                <span className="font-mono">{formatINR(e.amount)}</span>
              </div>
            ))}
          </div>
        </form>
      </div>

      {/* Purchase History */}
      <div className="space-y-3">
        <h2 className="text-xl font-black">Purchase History</h2>
        <div className="brutal-card overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FDF6EC] border-b border-[#000000] text-[#3B332B] uppercase">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Product</th>
                <th className="p-3">Supplier</th>
                <th className="p-3 text-right">Qty</th>
                <th className="p-3 text-right">Unit Cost</th>
                <th className="p-3 text-right">Total Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#000000]">
              {purchases.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 font-mono">{p.purchase_date}</td>
                  <td className="p-3 font-bold">{p.product_name}</td>
                  <td className="p-3 text-[#3B332B]">{p.supplier_name}</td>
                  <td className="p-3 text-right font-mono">{p.quantity}</td>
                  <td className="p-3 text-right font-mono">{formatINR(p.unit_cost)}</td>
                  <td className="p-3 text-right font-mono font-bold text-[#000000]">
                    {formatINR(p.total_cost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </SellerShell>
  );
}

