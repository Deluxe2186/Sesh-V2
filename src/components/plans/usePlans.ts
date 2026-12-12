'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { fetchPlans, type PlannedSession } from '@/lib/plans';

/** Upcoming plans for a spot (or all spots). Empty when signed out. */
export function usePlans(spotId?: string) {
  const { user, ready } = useAuth();
  const [plans, setPlans] = useState<PlannedSession[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) {
      setPlans([]);
      setLoading(false);
      return;
    }
    try {
      setPlans(await fetchPlans(spotId));
    } catch {
      // Before migration 0022 runs, or offline: just show no plans.
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, [user, spotId]);

  useEffect(() => {
    if (!ready) return;
    refresh();
  }, [ready, refresh]);

  return { plans, loading: loading || !ready, refresh, signedIn: Boolean(user) };
}
