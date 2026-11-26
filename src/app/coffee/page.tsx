import { Suspense } from 'react';
import { connection } from 'next/server';
import { CustomerShell } from '@/components/customer/customer-shell';
import { CoffeeGame } from '@/components/customer/coffee-game';
import { getCoffeeSupportSummaryDemo } from '@/lib/data/demo-store';
import { getMarketplaceCatalog } from '@/lib/data/repository';

async function CoffeeContent() {
  await connection();
  const [catalog, summary] = await Promise.all([
    getMarketplaceCatalog(),
    Promise.resolve(getCoffeeSupportSummaryDemo()),
  ]);

  return (
    <CustomerShell campuses={catalog.campuses} hostels={catalog.hostels}>
      <CoffeeGame initialSummary={summary} />
    </CustomerShell>
  );
}

export default function CoffeePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5DECD] flex items-center justify-center text-sm text-[#3B332B]">
          Warming up the espresso machine...
        </div>
      }
    >
      <CoffeeContent />
    </Suspense>
  );
}

