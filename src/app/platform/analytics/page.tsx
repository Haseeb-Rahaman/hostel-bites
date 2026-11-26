'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { PlatformShell } from '@/components/platform/platform-shell';
import { AdminAuditLog, Order, SellerStore } from '@/types/domain';
import { formatINR } from '@/lib/utils';

export default function PlatformAnalyticsPage() {
  const [stores, setStores] = useState<SellerStore[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);

  useEffect(() => {
    fetch('/api/platform/overview', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setStores(d.stores || []);
          setOrders(d.orders || []);
          setAuditLogs(d.auditLogs || []);
        }
      })
      .catch(() => {});
  }, []);

  const completed = orders.filter((o) => o.status === 'completed');
  const gmv = completed.reduce((acc, o) => acc + o.total, 0);

  return (
    <PlatformShell>
      <div>
        <h1 className="text-3xl font-black tracking-tight flex items-center gap-2">
          <BarChart3 className="h-7 w-7 text-[#000000]" /> Marketplace Trends & Audit Log
        </h1>
        <p className="text-sm text-[#3B332B]">
          Gross Merchandise Value (GMV) and administrative audit trail.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="brutal-card p-5">
          <div className="text-xs text-[#3B332B]">Completed GMV</div>
          <div className="text-2xl font-black font-mono text-[#000000]">{formatINR(gmv)}</div>
        </div>
        <div className="brutal-card p-5">
          <div className="text-xs text-[#3B332B]">Total Approved Stores</div>
          <div className="text-2xl font-black font-mono">
            {stores.filter((s) => s.approval_status === 'approved').length}
          </div>
        </div>
        <div className="brutal-card p-5">
          <div className="text-xs text-[#3B332B]">Completion Rate</div>
          <div className="text-2xl font-black font-mono">
            {orders.length ? `${Math.round((completed.length / orders.length) * 100)}%` : '0%'}
          </div>
        </div>
      </div>

      <div className="brutal-card p-5 space-y-3">
        <h2 className="font-bold text-lg">Admin Audit Logs</h2>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-[#3B332B]">No audit events recorded yet.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex justify-between rounded-none border border-[#000000] bg-[#F5DECD] p-3"
              >
                <span>
                  <strong className="text-[#000000] uppercase">{log.action}</strong> on{' '}
                  {log.entity_type} ({log.entity_id})
                </span>
                <span className="font-mono text-[#3B332B]">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </PlatformShell>
  );
}

