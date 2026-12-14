'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import NotFound from '@/app/not-found';
import SpotDetail from '@/components/spot/SpotDetail';
import { getSpot } from '@/lib/api.client';
import type { Spot } from '@/types';

/**
 * The server only renders approved spots, so its pages can be cached and
 * shared by everyone. A spot that is still waiting for review is visible only
 * to the person who added it, so it is loaded here with their own session.
 * Anyone else sees the usual "Spot not found".
 */
export default function PendingSpotFallback({ id }: { id: string }) {
  const { user, ready } = useAuth();
  const [spot, setSpot] = useState<Spot | null | undefined>(undefined);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      setSpot(null);
      return;
    }
    let cancelled = false;
    getSpot(id).then((s) => {
      if (!cancelled) setSpot(s ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [id, user, ready]);

  if (spot === undefined) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
      </div>
    );
  }
  if (spot === null) return <NotFound />;
  return <SpotDetail spot={spot} />;
}
