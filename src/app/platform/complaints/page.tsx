'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, LifeBuoy } from 'lucide-react';
import { toast } from 'sonner';
import { PlatformShell } from '@/components/platform/platform-shell';
import { Badge, Button } from '@/components/ui/primitives';
import { SupportTicket } from '@/types/domain';

export default function PlatformComplaintsPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  const load = useCallback(async () => {
    const res = await fetch('/api/platform/overview', { cache: 'no-store' });
    if (res.ok) {
      const d = await res.json();
      setTickets(d.tickets || []);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const resolveTicket = async (t: SupportTicket) => {
    const note = prompt('Resolution note:', 'Refunded / resolved with seller');
    if (note === null) return;
    const res = await fetch(`/api/platform/tickets/${t.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'resolved', resolution_note: note }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast.success('Ticket marked resolved');
      load();
    } else {
      toast.error(data.error || 'Failed to resolve ticket');
    }
  };

  return (
    <PlatformShell>
      <div>
        <h1 className="text-3xl font-black tracking-tight flex items-center gap-2">
          <LifeBuoy className="h-7 w-7 text-[#000000]" /> Complaints & Support Tickets
        </h1>
        <p className="text-sm text-[#3B332B]">Investigate and resolve student and seller issues.</p>
      </div>

      <div className="space-y-3">
        {tickets.map((t) => (
          <div key={t.id} className="brutal-card p-5 flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-base">{t.subject}</span>
                <Badge variant={t.status === 'resolved' ? 'success' : 'warning'}>
                  {t.status.toUpperCase()}
                </Badge>
              </div>
              <p className="text-sm text-[#3B332B]">{t.message}</p>
              <div className="text-xs text-[#3B332B]">
                Submitted by {t.user_name || t.user_id} · {new Date(t.created_at).toLocaleString()}
              </div>
              {t.resolution_note && (
                <div className="text-xs text-[#15803D] pt-1">
                  Resolution: {t.resolution_note}
                </div>
              )}
            </div>

            {t.status !== 'resolved' && (
              <Button size="sm" onClick={() => resolveTicket(t)}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Resolve Ticket
              </Button>
            )}
          </div>
        ))}
      </div>
    </PlatformShell>
  );
}

