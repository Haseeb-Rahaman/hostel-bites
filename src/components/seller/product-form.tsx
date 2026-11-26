'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calculator, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Input, Select, Textarea } from '@/components/ui/primitives';
import { Category, SellerProduct } from '@/types/domain';
import { calculateProfitMetrics, formatINR } from '@/lib/utils';

export function ProductForm({
  categories,
  initialProduct,
}: {
  categories: Category[];
  initialProduct?: SellerProduct | null;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialProduct?.name || '');
  const [description, setDescription] = useState(initialProduct?.description || '');
  const [categoryId, setCategoryId] = useState(
    initialProduct?.category_id || categories[0]?.id || ''
  );
  const [sku, setSku] = useState(initialProduct?.sku || '');
  const [unit, setUnit] = useState(initialProduct?.unit || 'piece');
  const [imageUrl, setImageUrl] = useState(initialProduct?.image_url || '');
  const [buyingCost, setBuyingCost] = useState(String(initialProduct?.buying_cost ?? 14));
  const [sellingPrice, setSellingPrice] = useState(String(initialProduct?.selling_price ?? 25));
  const [stockQuantity, setStockQuantity] = useState(String(initialProduct?.stock_quantity ?? 20));
  const [lowStockThreshold, setLowStockThreshold] = useState(
    String(initialProduct?.low_stock_threshold ?? 5)
  );
  const [isAvailable, setIsAvailable] = useState(initialProduct?.is_available ?? true);
  const [saving, setSaving] = useState(false);

  const numBuy = Number(buyingCost) || 0;
  const numSell = Number(sellingPrice) || 0;
  const numStock = Number(stockQuantity) || 0;
  const metrics = calculateProfitMetrics(numBuy, numSell, numStock);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/seller/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: initialProduct?.id,
          name,
          description,
          category_id: categoryId || null,
          sku,
          unit,
          image_url: imageUrl.trim(),
          buying_cost: numBuy,
          selling_price: numSell,
          stock_quantity: Math.max(0, Math.floor(numStock)),
          low_stock_threshold: Math.max(0, Math.floor(Number(lowStockThreshold) || 5)),
          is_available: isAvailable,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to save product');
        setSaving(false);
        return;
      }
      toast.success(initialProduct ? 'Product updated & synced!' : 'Product added & synced!');
      router.push('/seller/products');
    } catch {
      toast.error('Network error');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 space-y-5">
        <div className="brutal-card p-5 space-y-4">
          <h2 className="font-bold text-lg">Product Information</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#3B332B] mb-1">Product Name *</label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Classic Masala Maggi"
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Category</label>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#3B332B] mb-1">SKU / Code</label>
                <Input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="MC-01" />
              </div>
              <div>
                <label className="block text-xs text-[#3B332B] mb-1">Unit</label>
                <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="bowl / pack" />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#3B332B] mb-1">Description</label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Hot masala noodles with..."
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#3B332B] mb-1">Image URL (optional)</label>
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Leave blank to show item name text"
              />
            </div>
          </div>
        </div>

        <div className="brutal-card p-5 space-y-4">
          <h2 className="font-bold text-lg">Pricing & Inventory</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Buying Cost per Unit (₹) *</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                required
                value={buyingCost}
                onChange={(e) => setBuyingCost(e.target.value)}
              />
              <p className="text-[11px] text-[#3B332B] mt-1">Private — never shown to customers.</p>
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Selling Price per Unit (₹) *</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                required
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Stock Quantity *</label>
              <Input
                type="number"
                min={initialProduct?.reserved_quantity ?? 0}
                required
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Low-Stock Alert Threshold</label>
              <Input
                type="number"
                min="0"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={isAvailable}
              onChange={(e) => setIsAvailable(e.target.checked)}
              className="h-4 w-4 accent-[#000000]"
            />
            <span>Product is active and purchasable on customer storefront</span>
          </label>
        </div>
      </div>

      {/* Live Profit Calculator */}
      <div className="lg:col-span-4 space-y-4">
        <div className="brutal-card brutal-shadow-lime p-5 space-y-4 bg-[#FDF6EC] sticky top-6">
          <div className="flex items-center gap-2 text-[#000000] font-black">
            <Calculator className="h-5 w-5" />
            Automatic Profit Preview
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-[#3B332B]">Profit per Unit</span>
              <span
                className={`font-mono font-black text-base ${
                  metrics.profitPerUnit >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {formatINR(metrics.profitPerUnit)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#3B332B]">Gross Margin</span>
              <span className="font-mono font-bold text-[#000000]">{metrics.grossMarginPct}%</span>
            </div>
            <div className="border-t border-[#000000] pt-3 flex justify-between">
              <span className="text-[#3B332B]">Expected Profit ({numStock} units)</span>
              <span className="font-mono font-black text-lg text-[#000000]">
                {formatINR(metrics.expectedGrossProfit)}
              </span>
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : initialProduct ? 'Update Product' : 'Save Product'}
          </Button>
        </div>
      </div>
    </form>
  );
}

