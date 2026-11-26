'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';
import { PlatformShell } from '@/components/platform/platform-shell';
import { Badge, Button } from '@/components/ui/primitives';
import { formatINR } from '@/lib/utils';
import { AdminAuditLog, SellerStore } from '@/types/domain';

interface OverviewData {
  total_customers: number;
  total_sellers: number;
  active_sellers: number;
  pending_approvals: number;
  total_orders: number;
  today_orders: number;
  gross_sales: number;
  cancelled_orders: number;
  open_complaints: number;
  pending_coffee_count?: number;
  stores: SellerStore[];
  auditLogs: AdminAuditLog[];
}

export default function PlatformOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);

  useEffect(() => {
    fetch('/api/platform/overview', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .catch(() => {});
  }, []);

  return (
    <PlatformShell>
      <div>
        <h1 className="text-3xl font-black tracking-tight flex items-center gap-2">
          <ShieldCheck className="h-7 w-7 text-[#000000]" /> Marketplace Overview
        </h1>
        <p className="text-sm text-[#3B332B]">
          Real-time health of HostelBites sellers, orders, and campus operations.
        </p>
      </div>

      {!data ? (
        <div className="brutal-card p-10 text-center text-[#3B332B]">Loading overview...</div>
      ) : (
        <>
          {data.pending_approvals > 0 && (
            <div className="brutal-card p-4 border-[#000000] bg-[#F1B84A] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <AlertCircle className="h-5 w-5 text-[#92400E]" />
                <span className="text-sm font-bold text-[#92400E]">
                  {data.pending_approvals} seller store{data.pending_approvals > 1 ? 's' : ''}{' '}
                  awaiting approval before becoming publicly visible.
                </span>
              </div>
              <Link href="/platform/sellers">
                <Button size="sm">Review Applications →</Button>
              </Link>
            </div>
          )}

          {(data.pending_coffee_count ?? 0) > 0 && (
            <div className="brutal-card p-4 border-[#000000] bg-[#62CEB9] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <AlertCircle className="h-5 w-5 text-[#000000]" />
                <span className="text-sm font-bold text-[#000000]">
                  {data.pending_coffee_count} developer coffee payment
                  {data.pending_coffee_count === 1 ? '' : 's'} waiting for screenshot verification.
                </span>
              </div>
              <Link href="/platform/coffee">
                <Button size="sm">Verify Screenshots →</Button>
              </Link>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: 'Gross Marketplace Sales', value: formatINR(data.gross_sales), accent: true },
              { label: 'Active Sellers', value: `${data.active_sellers} / ${data.total_sellers}` },
              { label: 'Pending Seller Approvals', value: String(data.pending_approvals) },
              { label: 'Total Customers', value: String(data.total_customers) },
              { label: "Today's / Total Orders", value: `${data.today_orders} / ${data.total_orders}` },
              { label: 'Open Complaints', value: String(data.open_complaints) },
            ].map((k) => (
              <div key={k.label} className="brutal-card p-5 space-y-1">
                <div className="text-xs text-[#3B332B]">{k.label}</div>
                <div
                  className={`text-2xl font-black font-mono ${
                    k.accent ? 'text-[#000000]' : 'text-[#000000]'
                  }`}
                >
                  {k.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="brutal-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">Seller Stores</h2>
                <Link href="/platform/sellers" className="text-xs font-bold text-[#000000] flex items-center gap-1">
                  Manage <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="space-y-2">
                {data.stores.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-none border border-[#000000] bg-[#F5DECD] px-3 py-2 text-sm"
                  >
                    <span className="font-bold">{s.name}</span>
                    <Badge
                      variant={
                        s.approval_status === 'approved'
                          ? 'success'
                          : s.approval_status === 'pending'
                            ? 'warning'
                            : 'error'
                      }
                    >
                      {s.approval_status.toUpperCase()}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            <div className="brutal-card p-5 space-y-3">
              <h2 className="font-bold text-base">Recent Admin Audit Logs</h2>
              {data.auditLogs.length === 0 ? (
                <p className="text-xs text-[#3B332B]">No administrative actions recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.auditLogs.slice(0, 6).map((log) => (
                    <div
                      key={log.id}
                      className="rounded-none border border-[#000000] bg-[#F5DECD] p-2.5 text-xs flex justify-between"
                    >
                      <span>
                        <strong className="text-[#000000] uppercase">{log.action}</strong> ·{' '}
                        {log.entity_type} ({log.entity_id})
                      </span>
                      <span className="font-mono text-[#3B332B]">
                        {new Date(log.created_at).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </PlatformShell>
  );
}

