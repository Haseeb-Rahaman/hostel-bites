import { NextResponse } from 'next/server';
import { getMarketplaceCatalog } from '@/lib/data/repository';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || undefined;
  const category = searchParams.get('category') || undefined;
  const openNow = searchParams.get('openNow') === 'true';
  const pickupOnly = searchParams.get('pickup') === 'true';
  const deliveryOnly = searchParams.get('delivery') === 'true';
  const under50 = searchParams.get('under50') === 'true';
  const campusId = searchParams.get('campusId') || undefined;
  const hostelId = searchParams.get('hostelId') || undefined;
  const sort = (searchParams.get('sort') as 'popular' | 'price_asc' | 'price_desc' | 'prep_time') || 'popular';

  const data = await getMarketplaceCatalog({
    q,
    category,
    openNow,
    pickupOnly,
    deliveryOnly,
    under50,
    campusId,
    hostelId,
    sort,
  });

  return NextResponse.json(data);
}

