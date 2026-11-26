'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download } from 'lucide-react';
import { SellerShell } from '@/components/seller/seller-shell';
import { Button } from '@/components/ui/primitives';
import { SellerAnalyticsSummary } from '@/types/domain';
import { formatINR } from '@/lib/utils';
import { sanitizeCsvCell } from '@/lib/security';

export default function SellerAnalyticsPage() {
  const [analytics, setAnalytics] = useState<SellerAnalyticsSummary | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/seller/workspace', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setAnalytics(data.analytics);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const exportCsv = () => {
    if (!analytics) return;
    const rows = [
      ['Metric', 'Value'],
      ['Today Sales', String(analytics.today_sales)],
      ['Weekly Sales', String(analytics.weekly_sales)],
      ['Monthly Sales', String(analytics.monthly_sales)],
      ['Completed Orders', String(analytics.total_completed_orders)],
      ['Cost of Goods Sold (COGS)', String(analytics.cogs)],
      ['Gross Profit', String(analytics.gross_profit)],
      ['Gross Margin %', String(analytics.gross_margin_pct)],
      ['Operational Expenses', String(analytics.total_expenses)],
      ['Estimated Net Profit', String(analytics.net_profit)],
      ['Current Inventory Value', String(analytics.inventory_value)],
    ];
    const csv = rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hostelbites-profit-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <SellerShell onWorkspaceRefresh={load}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight flex items-center gap-2">
            <BarChart3 className="h-7 w-7 text-[#000000]" /> Profit & Business Analytics
          </h1>
          <p className="text-sm text-[#3B332B]">
            Calculated strictly from completed orders using immutable buying-cost snapshots.
          </p>
        </div>
        <Button variant="secondary" onClick={exportCsv} disabled={!analytics}>
          <Download className="h-4 w-4" /> Export CSV Report
        </Button>
      </div>

      {!analytics ? (
        <div className="brutal-card p-8 text-center text-[#3B332B]">Loading analytics...</div>
      ) : (
        <div className="space-y-6">
          {/* Revenue & Profit */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="brutal-card p-4">
              <div className="text-xs text-[#3B332B]">Today / Weekly / Monthly Sales</div>
              <div className="text-xl font-black font-mono text-[#000000] mt-1">
                {formatINR(analytics.today_sales)}
              </div>
              <div className="text-xs font-mono text-[#3B332B] mt-1">
                7d: {formatINR(analytics.weekly_sales)} · 30d: {formatINR(analytics.monthly_sales)}
              </div>
            </div>

            <div className="brutal-card p-4">
              <div className="text-xs text-[#3B332B]">Cost of Goods Sold (COGS)</div>
              <div className="text-xl font-black font-mono mt-1">{formatINR(analytics.cogs)}</div>
              <div className="text-xs text-[#3B332B] mt-1">
                Based on historical cost snapshots
              </div>
            </div>

            <div className="brutal-card p-4 border-[#000000]">
              <div className="text-xs text-[#3B332B]">Gross Profit (Revenue − COGS)</div>
              <div className="text-2xl font-black font-mono text-[#15803D] mt-1">
                {formatINR(analytics.gross_profit)}
              </div>
              <div className="text-xs font-mono text-[#15803D] mt-1">
                {analytics.gross_margin_pct}% Gross Margin
              </div>
            </div>

            <div className="brutal-card p-4 border-[#000000]">
              <div className="text-xs text-[#3B332B]">Net Profit (Gross Profit − Expenses)</div>
              <div className="text-2xl font-black font-mono text-[#000000] mt-1">
                {formatINR(analytics.net_profit)}
              </div>
              <div className="text-xs font-mono text-[#3B332B] mt-1">
                Expenses: {formatINR(analytics.total_expenses)}
              </div>
            </div>
          </div>

          {/* Product Breakdown */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="brutal-card p-5 space-y-3">
              <h2 className="font-bold text-base">Top Profitable & Bestselling Products</h2>
              {analytics.bestselling_products.length === 0 ? (
                <p className="text-xs text-[#3B332B]">No completed orders yet.</p>
              ) : (
                <div className="space-y-2">
                  {analytics.bestselling_products.map((p) => (
                    <div
                      key={p.product_id}
                      className="flex justify-between items-center rounded-none border border-[#000000] bg-[#F5DECD] p-3 text-sm"
                    >
                      <div>
                        <div className="font-bold">{p.name}</div>
                        <div className="text-xs text-[#3B332B]">{p.units_sold} units sold</div>
                      </div>
                      <div className="text-right font-mono">
                        <div>{formatINR(p.revenue)} rev</div>
                        <div className="text-xs text-[#15803D]">+{formatINR(p.profit)} profit</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="brutal-card p-5 space-y-3">
              <h2 className="font-bold text-base">Slow-Moving Products (0 Completed Sales)</h2>
              {analytics.slow_moving_products.length === 0 ? (
                <p className="text-xs text-[#15803D]">All products have recorded sales!</p>
              ) : (
                <div className="space-y-2">
                  {analytics.slow_moving_products.map((p) => (
                    <div
                      key={p.id}
                      className="flex justify-between items-center rounded-none border border-[#000000] bg-[#F5DECD] p-3 text-sm"
                    >
                      <span className="font-semibold">{p.name}</span>
                      <span className="font-mono text-xs text-[#3B332B]">
                        {p.stock_quantity} in stock
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </SellerShell>
  );
}

