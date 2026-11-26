'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Coffee, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { PlatformShell } from '@/components/platform/platform-shell';
import { PaymentProofViewer } from '@/components/customer/payment-proof-viewer';
import { Badge, Button } from '@/components/ui/primitives';
import { COFFEE_MENU } from '@/lib/coffee-menu';
import { CoffeeSupportEntry, CoffeeVerificationStatus } from '@/types/domain';
import { cn, formatINR } from '@/lib/utils';

export default function PlatformCoffeePage() {
  const [entries, setEntries] = useState<CoffeeSupportEntry[]>([]);
  const [filter, setFilter] = useState<'all' | CoffeeVerificationStatus>('pending');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/platform/coffee', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setEntries(data.entries || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const handleVerify = async (id: string, status: 'verified' | 'rejected') => {
    setBusyId(id);
    try {
      const res = await fetch('/api/platform/coffee', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Action failed');
        return;
      }
      setEntries(data.entries || []);
      toast.success(
        status === 'verified'
          ? 'Verified & published to the live Coffee Wall!'
          : 'Submission marked rejected'
      );
    } finally {
      setBusyId(null);
    }
  };

  const filtered = entries.filter((e) => (filter === 'all' ? true : e.status === filter));
  const pendingCount = entries.filter((e) => e.status === 'pending').length;
  const verifiedTotal = entries
    .filter((e) => e.status === 'verified')
    .reduce((acc, e) => acc + e.amount_inr, 0);

  return (
    <PlatformShell>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight flex items-center gap-2">
            <Coffee className="h-7 w-7 text-[#000000]" /> Developer Coffee Verification
          </h1>
          <p className="text-sm text-[#3B332B]">
            Verify uploaded UPI screenshots before publishing supporters to /coffee.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="warning">{pendingCount} Pending</Badge>
          <Badge variant="lime">Verified: {formatINR(verifiedTotal)}</Badge>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['pending', 'verified', 'rejected', 'all'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={cn(
              'px-3 py-1.5 border-2 border-[#000000] text-xs font-black uppercase cursor-pointer',
              filter === tab
                ? 'bg-[#222222] text-[#F1B84A] shadow-[3px_3px_0px_#000000]'
                : 'bg-[#FDF6EC] text-[#000000] hover:bg-[#F1B84A]'
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="brutal-card p-8 text-center text-[#3B332B]">Loading submissions...</div>
      ) : filtered.length === 0 ? (
        <div className="brutal-card p-8 text-center text-sm text-[#3B332B]">
          No {filter === 'all' ? '' : filter} coffee submissions found.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((entry) => {
            const drink = COFFEE_MENU[entry.coffee_type] || COFFEE_MENU.espresso;
            return (
              <div
                key={entry.id}
                className="brutal-card p-4 bg-[#FDF6EC] flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-black text-base text-[#000000]">
                      {entry.supporter_name}
                    </span>
                    {entry.hostel_tag && (
                      <Badge variant="default">{entry.hostel_tag}</Badge>
                    )}
                    <Badge
                      variant={
                        entry.status === 'verified'
                          ? 'success'
                          : entry.status === 'pending'
                            ? 'warning'
                            : 'error'
                      }
                    >
                      {entry.status.toUpperCase()}
                    </Badge>
                    <Badge variant="lime">{formatINR(entry.amount_inr)}</Badge>
                  </div>

                  <div className="text-xs font-semibold text-[#3B332B]">
                    {entry.cups}× {drink.emoji} {drink.label}
                    {entry.upi_reference && (
                      <span className="ml-2 font-mono text-[#000000]">
                        • UTR: {entry.upi_reference}
                      </span>
                    )}
                    {entry.game_score > 0 && (
                      <span className="ml-2 font-mono">• Game: {entry.game_score} pts</span>
                    )}
                  </div>

                  {entry.note && (
                    <p className="text-xs italic text-[#000000] bg-[#F5DECD] border border-[#000000] px-2 py-1 inline-block">
                      &ldquo;{entry.note}&rdquo;
                    </p>
                  )}

                  <div>
                    <PaymentProofViewer
                      url={entry.payment_proof_url}
                      label="Inspect Payment Screenshot"
                      showThumbnail
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {entry.status !== 'verified' && (
                    <Button
                      size="sm"
                      disabled={busyId === entry.id}
                      onClick={() => handleVerify(entry.id, 'verified')}
                    >
                      <CheckCircle2 className="h-4 w-4" /> Verify &amp; Publish
                    </Button>
                  )}
                  {entry.status !== 'rejected' && (
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busyId === entry.id}
                      onClick={() => handleVerify(entry.id, 'rejected')}
                    >
                      <XCircle className="h-4 w-4" /> Reject
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </PlatformShell>
  );
}

