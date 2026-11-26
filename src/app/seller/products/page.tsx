'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, Edit3, Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { SellerShell } from '@/components/seller/seller-shell';
import { Badge, Button, Input, Select } from '@/components/ui/primitives';
import { SellerProduct } from '@/types/domain';
import { calculateProfitMetrics, formatINR } from '@/lib/utils';
import { parseCsvLine } from '@/lib/security';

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
  const [loading, setLoading] = useState(true);
  const [showCsv, setShowCsv] = useState(false);
  const [csvRows, setCsvRows] = useState<ParsedCsvRow[]>([]);
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update'>('skip');
  const [importing, setImporting] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/seller/workspace', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setProducts(data.products || []);
    }
    setLoading(false);
  }, []);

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
          <Button variant="secondary" onClick={() => setShowCsv(!showCsv)}>
            <Upload className="h-4 w-4" /> Bulk CSV Upload
          </Button>
          <Link href="/seller/products/new">
            <Button>
              <Plus className="h-4 w-4" /> Add Product
            </Button>
          </Link>
        </div>
      </div>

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

