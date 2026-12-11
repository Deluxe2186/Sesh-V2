import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import SpotDetail from '@/components/spot/SpotDetail';
import { getSpotServer as getSpot } from '@/lib/api.server';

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

export default async function SpotPage({
  params,
}: {
  params: { id: string };
}) {
  const spot = await getSpot(params.id);
  if (!spot) notFound();

  return <SpotDetail spot={spot} />;
}
