import type { Metadata } from 'next';
import SpotDetail from '@/components/spot/SpotDetail';
import PendingSpotFallback from '@/components/spot/PendingSpotFallback';
import { getSpotServer as getSpot, getSpotIdsServer } from '@/lib/api.server';

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const spot = await getSpot(params.id);
  if (!spot) return { title: 'Spot not found' };
  const description = `${spot.name} in ${spot.area}, Lagos. See when it's busy, conditions and the best time to go.`;
  const shareTitle = `${spot.name} · ${spot.area}, Lagos`;
  // The preview image comes from ./opengraph-image.tsx and ./twitter-image.tsx,
  // which Next adds to these tags on its own. It never shows live counts.
  return {
    title: spot.name,
    description,
    alternates: { canonical: `/spot/${spot.id}` },
    openGraph: {
      title: shareTitle,
      description,
      url: `/spot/${spot.id}`,
      siteName: 'Sesh',
      type: 'website',
      locale: 'en_NG',
    },
    twitter: {
      card: 'summary_large_image',
      title: shareTitle,
      description,
    },
  };
}

// Served from cache and refreshed in the background; live counts and
// sessions are fetched in the browser.
export const revalidate = 60;

// Build every approved spot's page at deploy time, so even the first visit
// is served from cache. Spots approved later are built on their first visit
// and cached from then on.
export async function generateStaticParams() {
  const ids = await getSpotIdsServer();
  return ids.map((id) => ({ id }));
}

export default async function SpotPage({
  params,
}: {
  params: { id: string };
}) {
  const spot = await getSpot(params.id);
  // Not approved (or not real): the owner of a pending spot can still see
  // it, loaded in their browser. Everyone else gets "Spot not found".
  if (!spot) return <PendingSpotFallback id={params.id} />;

  return <SpotDetail spot={spot} />;
}
