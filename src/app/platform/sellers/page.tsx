'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Eye, Pause, X } from 'lucide-react';
import { toast } from 'sonner';
import { PlatformShell } from '@/components/platform/platform-shell';
import { Badge, Button } from '@/components/ui/primitives';
import { SellerStore, StoreApprovalStatus } from '@/types/domain';

export default function PlatformSellersPage() {
  const [stores, setStores] = useState<SellerStore[]>([]);

  const load = useCallback(async () => {
    const res = await fetch('/api/platform/overview', { cache: 'no-store' });
    if (res.ok) {
      const d = await res.json();
      setStores(d.stores || []);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const updateApproval = async (storeId: string, status: StoreApprovalStatus) => {
    const res = await fetch(`/api/platform/sellers/${storeId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approval_status: status }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast.success(`Store status updated to ${status}`);
      load();
    } else {
      toast.error(data.error || 'Failed to update store');
    }
  };

  return (
    <PlatformShell>
      <div>
        <h1 className="text-3xl font-black tracking-tight">Seller Management</h1>
        <p className="text-sm text-[#3B332B]">
          Approve new seller applications, suspend stores, or inspect seller performance.
        </p>
      </div>

      <div className="brutal-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FDF6EC] border-b-2 border-[#000000] text-xs uppercase text-[#3B332B]">
              <tr>
                <th className="p-3.5">Store</th>
                <th className="p-3.5">Pickup Location</th>
                <th className="p-3.5 text-right">Commission</th>
                <th className="p-3.5 text-right">Orders</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#000000]">
              {stores.map((s) => (
                <tr key={s.id}>
                  <td className="p-3.5">
                    <div className="font-bold">{s.name}</div>
                    <div className="text-xs font-mono text-[#3B332B]">/{s.slug}</div>
                  </td>
                  <td className="p-3.5 text-xs text-[#3B332B]">{s.pickup_location}</td>
                  <td className="p-3.5 text-right font-mono">{s.commission_rate}%</td>
                  <td className="p-3.5 text-right font-mono">{s.total_orders}</td>
                  <td className="p-3.5">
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
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {s.approval_status !== 'approved' && (
                        <Button size="sm" onClick={() => updateApproval(s.id, 'approved')}>
                          <Check className="h-3.5 w-3.5" /> Approve
                        </Button>
                      )}
                      {s.approval_status === 'pending' && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => updateApproval(s.id, 'rejected')}
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </Button>
                      )}
                      {s.approval_status === 'approved' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => updateApproval(s.id, 'suspended')}
                        >
                          <Pause className="h-3.5 w-3.5" /> Suspend
                        </Button>
                      )}
                      <Link href={`/platform/sellers/${s.id}`}>
                        <Button size="sm" variant="outline">
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PlatformShell>
  );
}

