import type { Metadata } from 'next';
import { getSpotsServer as getSpots } from '@/lib/api.server';
import ExploreClient from '@/components/ExploreClient';

export const metadata: Metadata = {
  title: 'Explore spots',
  description:
    'Browse verified skate spots across Lagos and see who is skating right now.',
};

// Spots only change when one is approved or edited, but this page was
// re-rendered on the server for every visitor, querying Supabase each time.
// Netlify now serves cached HTML and revalidates in the background. Live
// session counts are not affected: those load in the browser.
export const revalidate = 60;

export default async function ExplorePage() {
  const spots = await getSpots();
  return <ExploreClient spots={spots} />;
}
