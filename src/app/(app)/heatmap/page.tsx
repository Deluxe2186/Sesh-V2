import { getSpotsServer as getSpots } from '@/lib/api.server';
import HeatmapClient from '@/components/HeatmapClient';

// Same as Explore: served from cache and refreshed in the background, so
// opening the heatmap does not wait for the spots to load in the browser.
export const revalidate = 60;

export default async function HeatmapPage() {
  const spots = await getSpots();
  return <HeatmapClient initialSpots={spots} />;
}
