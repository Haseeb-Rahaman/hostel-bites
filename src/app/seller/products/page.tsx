'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ClipboardPaste, Download, Edit3, Plus, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { SellerShell } from '@/components/seller/seller-shell';
import { Badge, Button, Input, Select, Textarea } from '@/components/ui/primitives';
import { Category, SellerProduct } from '@/types/domain';
import { calculateProfitMetrics, formatINR } from '@/lib/utils';
import { parseCsvLine } from '@/lib/security';
import { ParsedMenuItem, parseWhatsappMenuText } from '@/lib/parse-whatsapp-menu';

interface ParsedCsvRow {
  name: string;
  category: string;
  buying_cost: number;
  selling_price: number;
  stock_quantity: number;
  low_stock_threshold: number;
  description: string;
  error?: string;
}

export default function SellerProductsPage() {
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCsv, setShowCsv] = useState(false);
  const [csvRows, setCsvRows] = useState<ParsedCsvRow[]>([]);
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update'>('skip');
  const [importing, setImporting] = useState(false);

  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [defaultSellPrice, setDefaultSellPrice] = useState('20');
  const [defaultBuyCost, setDefaultBuyCost] = useState('14');
  const [defaultStockQty, setDefaultStockQty] = useState('10');
  const [pasteDuplicateMode, setPasteDuplicateMode] = useState<'update' | 'skip'>('update');
  const [disableUnlisted, setDisableUnlisted] = useState(false);
  const [pastedRows, setPastedRows] = useState<ParsedMenuItem[]>([]);
  const [savingPaste, setSavingPaste] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/seller/workspace', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setProducts(data.products || []);
      setCategories(data.categories || []);
    }
    setLoading(false);
  }, []);

  const recomputePaste = (
    text: string,
    sell = defaultSellPrice,
    buy = defaultBuyCost,
    stock = defaultStockQty
  ) => {
    const parsed = parseWhatsappMenuText(text, {
      defaultSellingPrice: Math.max(0, Number(sell) || 0),
      defaultBuyingCost: Math.max(0, Number(buy) || 0),
      defaultStock: Math.max(0, Math.floor(Number(stock) || 0)),
    });
    const existingMap = new Map(products.map((p) => [p.name.trim().toLowerCase(), p]));
    setPastedRows(
      parsed.map((item) => {
        const existing = existingMap.get(item.name.trim().toLowerCase());
        if (!existing) return item;
        return {
          ...item,
          buying_cost: item.hasExplicitPrice ? item.buying_cost : existing.buying_cost,
          selling_price: item.hasExplicitPrice ? item.selling_price : existing.selling_price,
        };
      })
    );
  };

  const handleSavePaste = async () => {
    const valid = pastedRows.filter((r) => r.name.trim().length >= 2);
    if (valid.length === 0) {
      toast.error('Paste at least one product line to add or update');
      return;
    }
    setSavingPaste(true);
    const res = await fetch('/api/seller/products/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rows: valid.map((r) => ({
          name: r.name.trim(),
          category: r.category,
          buying_cost: r.buying_cost,
          selling_price: r.selling_price,
          stock_quantity: Math.max(0, Math.floor(r.stock_quantity)),
          low_stock_threshold: r.low_stock_threshold,
          preserve_existing_pricing: false,
        })),
        duplicateMode: pasteDuplicateMode,
        disableUnlisted,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSavingPaste(false);
    if (res.ok) {
      const s = data.summary;
      toast.success(
        `Synced menu: ${s.created} added, ${s.updated} updated${s.disabled ? `, ${s.disabled} disabled` : ''}`
      );
      setPasteText('');
      setPastedRows([]);
      setShowPaste(false);
      load();
    } else {
      toast.error(data.error || 'Failed to sync pasted menu');
    }
  };

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const handleQuickStock = async (productId: string, nextStock: number) => {
    const res = await fetch('/api/seller/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adjustments: [{ product_id: productId, stock_quantity: nextStock }] }),
    });
    if (res.ok) {
      toast.success('Stock updated & synced to customer portal');
      load();
    } else {
      toast.error('Failed to update stock');
    }
  };

  const handleToggleAvailable = async (p: SellerProduct) => {
    const res = await fetch('/api/seller/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adjustments: [{ product_id: p.id, is_available: !p.is_available }] }),
    });
    if (res.ok) {
      toast.success(p.is_available ? 'Marked unavailable' : 'Re-enabled product');
      load();
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"?`)) return;
    const res = await fetch(`/api/seller/products?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) {
      toast.success('Product deleted');
      load();
    } else {
      toast.error(data.error || 'Could not delete');
    }
  };

  const downloadSampleCsv = () => {
    const sample = [
      'name,category,buying_cost,selling_price,stock_quantity,low_stock_threshold,description',
      'Peri Peri Maggi,maggi,18,35,25,5,Spicy peri peri masala noodles',
      'Frooti 200ml,drinks,7,10,40,8,Chilled mango drink',
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hostelbites-products-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      toast.error('CSV must include a header row and at least one product row');
      return;
    }

    const parsed: ParsedCsvRow[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const [name, category, buyStr, sellStr, stockStr, threshStr, description] = cols;
      const buying_cost = Number(buyStr);
      const selling_price = Number(sellStr);
      const stock_quantity = Number(stockStr);
      const low_stock_threshold = Number(threshStr || 5);

      let error: string | undefined;
      if (!name || name.length < 2) error = 'Missing name';
      else if (Number.isNaN(buying_cost) || buying_cost < 0) error = 'Invalid buying_cost';
      else if (Number.isNaN(selling_price) || selling_price < 0) error = 'Invalid selling_price';
      else if (!Number.isInteger(stock_quantity) || stock_quantity < 0)
        error = 'Invalid stock_quantity';

      parsed.push({
        name: name || '',
        category: category || 'other-food',
        buying_cost: Number.isNaN(buying_cost) ? 0 : buying_cost,
        selling_price: Number.isNaN(selling_price) ? 0 : selling_price,
        stock_quantity: Number.isNaN(stock_quantity) ? 0 : stock_quantity,
        low_stock_threshold: Number.isNaN(low_stock_threshold) ? 5 : low_stock_threshold,
        description: description || '',
        error,
      });
    }
    setCsvRows(parsed);
  };

  const handleImportCsv = async () => {
    const validRows = csvRows.filter((r) => !r.error);
    if (validRows.length === 0) {
      toast.error('No valid rows to import');
      return;
    }
    setImporting(true);
    const res = await fetch('/api/seller/products/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows: validRows, duplicateMode }),
    });
    const data = await res.json();
    setImporting(false);
    if (res.ok) {
      toast.success(
        `Imported: ${data.summary.created} created, ${data.summary.updated} updated, ${data.summary.skipped} skipped`
      );
      setCsvRows([]);
      setShowCsv(false);
      load();
    } else {
      toast.error(data.error || 'Import failed');
    }
  };

  return (
    <SellerShell onWorkspaceRefresh={load}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Products & Pricing</h1>
          <p className="text-sm text-[#3B332B]">
            Changes here sync automatically to the customer marketplace.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={showPaste ? 'primary' : 'secondary'}
            onClick={() => {
              setShowPaste(!showPaste);
              if (!showPaste) setShowCsv(false);
            }}
          >
            <ClipboardPaste className="h-4 w-4" /> Paste Text / WhatsApp Menu
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setShowCsv(!showCsv);
              if (!showCsv) setShowPaste(false);
            }}
          >
            <Upload className="h-4 w-4" /> Bulk CSV Upload
          </Button>
          <Link href="/seller/products/new">
            <Button>
              <Plus className="h-4 w-4" /> Add Product
            </Button>
          </Link>
        </div>
      </div>

      {/* Quick Paste WhatsApp / Text Menu Drawer */}
      {showPaste && (
        <div className="brutal-card brutal-shadow-lime p-5 space-y-4 bg-[#FDF6EC]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-black text-lg">Quick Paste WhatsApp / Text Menu</h2>
              <p className="text-xs text-[#3B332B]">
                Paste your WhatsApp or Telegram snacks message directly (e.g. bulleted{' '}
                <code>* Red Lay&apos;s</code>, optional prices like <code>* Pepsi - ₹20</code>, or qty{' '}
                <code>(15)</code>). Room numbers, notes, and phone numbers are ignored automatically.
              </p>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowPaste(false)}
              aria-label="Close paste drawer"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#3B332B] mb-1">
                Default Sell Price (₹)
              </label>
              <Input
                type="number"
                min="0"
                value={defaultSellPrice}
                onChange={(e) => {
                  setDefaultSellPrice(e.target.value);
                  recomputePaste(pasteText, e.target.value, defaultBuyCost, defaultStockQty);
                }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#3B332B] mb-1">
                Default Buy Cost (₹)
              </label>
              <Input
                type="number"
                min="0"
                value={defaultBuyCost}
                onChange={(e) => {
                  setDefaultBuyCost(e.target.value);
                  recomputePaste(pasteText, defaultSellPrice, e.target.value, defaultStockQty);
                }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#3B332B] mb-1">
                Default Stock Qty
              </label>
              <Input
                type="number"
                min="0"
                value={defaultStockQty}
                onChange={(e) => {
                  setDefaultStockQty(e.target.value);
                  recomputePaste(pasteText, defaultSellPrice, defaultBuyCost, e.target.value);
                }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#3B332B] mb-1">
                Existing Products
              </label>
              <Select
                value={pasteDuplicateMode}
                onChange={(e) => setPasteDuplicateMode(e.target.value as 'update' | 'skip')}
              >
                <option value="update">Update &amp; Enable</option>
                <option value="skip">Skip Existing</option>
              </Select>
            </div>
          </div>

          <Textarea
            rows={7}
            value={pasteText}
            onChange={(e) => {
              setPasteText(e.target.value);
              recomputePaste(e.target.value);
            }}
            placeholder={`Night snacks available\n\n* Red Lay's\n* Dark Green Lay's\n* Kurkure Masala Munch - 20\n* Pepsi (15)`}
            className="font-mono text-xs"
          />

          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer text-[#3B332B]">
            <input
              type="checkbox"
              checked={disableUnlisted}
              onChange={(e) => setDisableUnlisted(e.target.checked)}
              className="accent-[#000000]"
            />
            <span>Mark my other products unavailable if they are not in this pasted list</span>
          </label>

          {pastedRows.length > 0 && (
            <div className="space-y-3">
              <div className="overflow-x-auto border-2 border-[#000000] bg-[#FFFFFF]">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F5DECD] border-b border-[#000000] text-[#3B332B] uppercase">
                    <tr>
                      <th className="p-2">Product Name</th>
                      <th className="p-2">Category</th>
                      <th className="p-2 text-right">Buy ₹</th>
                      <th className="p-2 text-right">Sell ₹</th>
                      <th className="p-2 text-right">Stock</th>
                      <th className="p-2">Action</th>
                      <th className="p-2 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#000000]">
                    {pastedRows.map((row, idx) => {
                      const isExisting = products.some(
                        (p) => p.name.trim().toLowerCase() === row.name.trim().toLowerCase()
                      );
                      return (
                        <tr key={`${row.name}-${idx}`}>
                          <td className="p-2">
                            <Input
                              value={row.name}
                              onChange={(e) =>
                                setPastedRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r))
                                )
                              }
                              className="py-1 text-xs"
                            />
                          </td>
                          <td className="p-2">
                            <Select
                              value={row.category}
                              onChange={(e) =>
                                setPastedRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, category: e.target.value } : r
                                  )
                                )
                              }
                              className="py-1 text-xs"
                            >
                              {(categories.length > 0
                                ? categories
                                : [
                                    { id: 'maggi', slug: 'maggi', name: 'Maggi' },
                                    { id: 'snacks', slug: 'snacks', name: 'Snacks' },
                                    { id: 'drinks', slug: 'drinks', name: 'Drinks' },
                                    { id: 'chocolates', slug: 'chocolates', name: 'Chocolates' },
                                    { id: 'quick-bites', slug: 'quick-bites', name: 'Quick bites' },
                                    { id: 'other-food', slug: 'other-food', name: 'Other food' },
                                  ]
                              ).map((c) => (
                                <option key={c.id} value={c.slug}>
                                  {c.name}
                                </option>
                              ))}
                            </Select>
                          </td>
                          <td className="p-2 text-right">
                            <Input
                              type="number"
                              min="0"
                              value={row.buying_cost}
                              onChange={(e) =>
                                setPastedRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, buying_cost: Number(e.target.value) || 0 } : r
                                  )
                                )
                              }
                              className="w-20 ml-auto text-right font-mono py-1 text-xs"
                            />
                          </td>
                          <td className="p-2 text-right">
                            <Input
                              type="number"
                              min="0"
                              value={row.selling_price}
                              onChange={(e) =>
                                setPastedRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, selling_price: Number(e.target.value) || 0 } : r
                                  )
                                )
                              }
                              className="w-20 ml-auto text-right font-mono py-1 text-xs"
                            />
                          </td>
                          <td className="p-2 text-right">
                            <Input
                              type="number"
                              min="0"
                              value={row.stock_quantity}
                              onChange={(e) =>
                                setPastedRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx
                                      ? { ...r, stock_quantity: Math.max(0, Math.floor(Number(e.target.value) || 0)) }
                                      : r
                                  )
                                )
                              }
                              className="w-20 ml-auto text-right font-mono py-1 text-xs"
                            />
                          </td>
                          <td className="p-2">
                            {isExisting ? (
                              <Badge variant={pasteDuplicateMode === 'update' ? 'warning' : 'muted'}>
                                {pasteDuplicateMode === 'update' ? 'Update' : 'Skip'}
                              </Badge>
                            ) : (
                              <Badge variant="success">Add New</Badge>
                            )}
                          </td>
                          <td className="p-2 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setPastedRows((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label={`Remove ${row.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[#B91C1C]" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#3B332B]">
                  Detected {pastedRows.length} product{pastedRows.length === 1 ? '' : 's'}
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setPasteText('');
                      setPastedRows([]);
                    }}
                  >
                    Clear
                  </Button>
                  <Button type="button" size="sm" onClick={handleSavePaste} disabled={savingPaste}>
                    {savingPaste ? 'Syncing Menu...' : `Add / Update ${pastedRows.length} Products`}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bulk CSV Upload Drawer */}
      {showCsv && (
        <div className="brutal-card brutal-shadow-lime p-5 space-y-4 bg-[#FDF6EC]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-lg">Bulk CSV Product Import</h2>
              <p className="text-xs text-[#3B332B]">
                Columns: name, category, buying_cost, selling_price, stock_quantity,
                low_stock_threshold, description
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={downloadSampleCsv}>
              <Download className="h-3.5 w-3.5" /> Download Sample CSV
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Input type="file" accept=".csv" onChange={handleCsvFile} className="max-w-xs" />
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#3B332B]">On duplicate name:</span>
              <Select
                value={duplicateMode}
                onChange={(e) => setDuplicateMode(e.target.value as 'skip' | 'update')}
                className="w-36"
              >
                <option value="skip">Skip existing</option>
                <option value="update">Update existing</option>
              </Select>
            </div>
          </div>

          {csvRows.length > 0 && (
            <div className="space-y-3">
              <div className="overflow-x-auto border border-[#000000] rounded-none">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F5DECD] text-[#3B332B]">
                    <tr>
                      <th className="p-2">Name</th>
                      <th className="p-2">Category</th>
                      <th className="p-2 text-right">Buy</th>
                      <th className="p-2 text-right">Sell</th>
                      <th className="p-2 text-right">Stock</th>
                      <th className="p-2">Validation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {csvRows.map((r, i) => (
                      <tr key={i} className="border-t border-[#000000]">
                        <td className="p-2 font-semibold">{r.name}</td>
                        <td className="p-2">{r.category}</td>
                        <td className="p-2 text-right font-mono">{formatINR(r.buying_cost)}</td>
                        <td className="p-2 text-right font-mono">{formatINR(r.selling_price)}</td>
                        <td className="p-2 text-right font-mono">{r.stock_quantity}</td>
                        <td className="p-2">
                          {r.error ? (
                            <Badge variant="error">{r.error}</Badge>
                          ) : (
                            <Badge variant="success">Valid</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setCsvRows([])}>
                  Clear
                </Button>
                <Button size="sm" onClick={handleImportCsv} disabled={importing}>
                  {importing ? 'Importing...' : `Import ${csvRows.filter((r) => !r.error).length} Valid Rows`}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Product Table */}
      <div className="brutal-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FDF6EC] border-b-2 border-[#000000] text-xs uppercase text-[#3B332B]">
              <tr>
                <th className="p-3.5">Product</th>
                <th className="p-3.5 text-right">Buying Cost</th>
                <th className="p-3.5 text-right">Selling Price</th>
                <th className="p-3.5 text-right">Stock (Avail / Res)</th>
                <th className="p-3.5 text-right">Profit / Unit</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#000000]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#3B332B]">
                    Loading products...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#3B332B]">
                    No products yet. Add your first item or upload a CSV.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const m = calculateProfitMetrics(p.average_buying_cost, p.selling_price, p.available_stock);
                  const soldOut = p.available_stock <= 0;
                  return (
                    <tr key={p.id} className="hover:bg-[#FFF3DC]">
                      <td className="p-3.5">
                        <div className="font-bold">{p.name}</div>
                        <div className="text-xs text-[#3B332B]">{p.unit}</div>
                      </td>
                      <td className="p-3.5 text-right font-mono text-[#3B332B]">
                        {formatINR(p.average_buying_cost)}
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-[#000000]">
                        {formatINR(p.selling_price)}
                      </td>
                      <td className="p-3.5 text-right font-mono">
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            key={`${p.id}-${p.stock_quantity}`}
                            type="number"
                            min={p.reserved_quantity}
                            defaultValue={p.stock_quantity}
                            onBlur={(e) => {
                              const val = Number(e.target.value);
                              if (!Number.isNaN(val) && val !== p.stock_quantity) {
                                handleQuickStock(p.id, val);
                              }
                            }}
                            aria-label={`Stock for ${p.name}`}
                            className="w-16 rounded-none border border-[#000000] bg-[#F5DECD] px-2 py-1 text-right text-xs"
                          />
                          <span className="text-xs text-[#3B332B]">
                            ({p.available_stock}/{p.reserved_quantity}r)
                          </span>
                        </div>
                      </td>
                      <td className="p-3.5 text-right font-mono">
                        <span className="text-[#15803D] font-bold">{formatINR(m.profitPerUnit)}</span>
                        <span className="block text-[11px] text-[#3B332B]">{m.grossMarginPct}%</span>
                      </td>
                      <td className="p-3.5">
                        {!p.is_available ? (
                          <Badge variant="muted">Disabled</Badge>
                        ) : soldOut ? (
                          <Badge variant="error">Sold out</Badge>
                        ) : (
                          <Badge variant="success">Available</Badge>
                        )}
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleToggleAvailable(p)}
                          >
                            {p.is_available ? 'Disable' : 'Enable'}
                          </Button>
                          <Link href={`/seller/products/${p.id}/edit`}>
                            <Button size="sm" variant="secondary">
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                          </Link>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(p.id, p.name)}
                            className="text-[#B91C1C]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </SellerShell>
  );
}

