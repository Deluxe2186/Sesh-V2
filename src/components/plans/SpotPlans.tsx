'use client';

import { CalendarPlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import PlanCard from '@/components/plans/PlanCard';
import PlanSessionDialog from '@/components/plans/PlanSessionDialog';
import { usePlans } from '@/components/plans/usePlans';
import { Button } from '@/components/ui/button';
import type { Spot } from '@/types';

/** "Planned sessions" on a spot page, with the "Plan a session" button. */
export default function SpotPlans({ spot }: { spot: Spot }) {
  const router = useRouter();
  const { plans, loading, refresh, signedIn } = usePlans(spot.id);
  const [planning, setPlanning] = useState(false);

  function openPlanner() {
    if (!signedIn) {
      router.push(`/login?redirect=${encodeURIComponent(`/spot/${spot.id}`)}`);
      return;
    }
    setPlanning(true);
  }

  return (
    <section
      aria-labelledby="spot-plans-heading"
      className="rounded-[16px] border bg-surface p-5 animate-fade-in-up stagger-2"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="spot-plans-heading"
          className="text-sm font-semibold uppercase tracking-wide text-muted"
        >
          Planned sessions
        </h2>
        {!loading && plans.length > 0 && (
          <span className="text-xs text-muted tabular-nums">{plans.length} coming up</span>
        )}
      </div>

      {loading ? (
        <div className="mt-3 h-20 animate-pulse rounded-[12px] bg-secondary" />
      ) : !signedIn ? (
        <p className="mt-2 text-sm text-muted">
          Sign in to see who&apos;s planning to skate here, or plan a session yourself.
        </p>
      ) : plans.length === 0 ? (
        <p className="mt-2 text-sm text-muted">
          Nothing planned yet. Pick a time and get the crew out.
        </p>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          {plans.map((plan) => (
            <PlanCard key={plan.id} plan={plan} onChanged={refresh} />
          ))}
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        className="mt-4 w-full rounded-full press-scale"
        onClick={openPlanner}
      >
        <CalendarPlus className="h-4 w-4" />
        {signedIn ? 'Plan a session' : 'Sign in to plan a session'}
      </Button>

      {signedIn && (
        <PlanSessionDialog
          spot={spot}
          open={planning}
          onOpenChange={setPlanning}
          onCreated={refresh}
        />
      )}
    </section>
  );
}
