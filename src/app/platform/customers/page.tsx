'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Ban, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import { PlatformShell } from '@/components/platform/platform-shell';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { Profile } from '@/types/domain';

export default function PlatformCustomersPage() {
  const [customers, setCustomers] = useState<Profile[]>([]);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/platform/overview', { cache: 'no-store' });
    if (res.ok) {
      const d = await res.json();
      setCustomers(d.customers || []);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const toggleRestrict = async (c: Profile) => {
    const reason = !c.is_restricted
      ? prompt('Document reason for restricting this customer account:', 'Repeated fake UPI references')
      : '';
    if (!c.is_restricted && reason === null) return;

    const res = await fetch(`/api/platform/customers/${c.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        is_restricted: !c.is_restricted,
        restriction_reason: reason || '',
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast.success(c.is_restricted ? 'Customer unrestricted' : 'Customer restricted');
      load();
    } else {
      toast.error(data.error || 'Failed to update customer status');
    }
  };

  const filtered = customers.filter(
    (c) =>
      !q.trim() ||
      c.full_name.toLowerCase().includes(q.toLowerCase()) ||
      c.email.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <PlatformShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Customer Management</h1>
          <p className="text-sm text-[#3B332B]">
            Search student profiles and restrict abusive accounts with documented reasons.
          </p>
        </div>
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name or email..."
          className="max-w-xs"
        />
      </div>

      <div className="brutal-card overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#FDF6EC] border-b-2 border-[#000000] text-xs uppercase text-[#3B332B]">
            <tr>
              <th className="p-3.5">Name</th>
              <th className="p-3.5">Email</th>
              <th className="p-3.5">Phone</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#000000]">
            {filtered.map((c) => (
              <tr key={c.id}>
                <td className="p-3.5 font-bold">{c.full_name}</td>
                <td className="p-3.5 font-mono text-xs text-[#3B332B]">{c.email}</td>
                <td className="p-3.5 font-mono text-xs">{c.phone}</td>
                <td className="p-3.5">
                  {c.is_restricted ? (
                    <Badge variant="error">RESTRICTED: {c.restriction_reason}</Badge>
                  ) : (
                    <Badge variant="success">ACTIVE</Badge>
                  )}
                </td>
                <td className="p-3.5 text-right">
                  <Button
                    size="sm"
                    variant={c.is_restricted ? 'secondary' : 'danger'}
                    onClick={() => toggleRestrict(c)}
                  >
                    {c.is_restricted ? (
                      <>
                        <CheckCircle className="h-3.5 w-3.5" /> Unrestrict
                      </>
                    ) : (
                      <>
                        <Ban className="h-3.5 w-3.5" /> Restrict
                      </>
                    )}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PlatformShell>
  );
}

