import { Suspense } from 'react';
import { connection } from 'next/server';
import { getCoffeeSupportSummaryDemo } from '@/lib/data/demo-store';
import { getMarketplaceCatalog } from '@/lib/data/repository';
import { HomeClient } from '@/components/customer/home-client';

async function HomeData() {
  await connection();
  const [data, coffee] = await Promise.all([
    getMarketplaceCatalog(),
    Promise.resolve(getCoffeeSupportSummaryDemo()),
  ]);
  return <HomeClient initialData={data} initialCoffeeCups={coffee.total_cups} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5DECD] flex items-center justify-center text-sm text-[#3B332B]">
          Loading HostelBites marketplace...
        </div>
      }
    >
      <HomeData />
    </Suspense>
  );
}
