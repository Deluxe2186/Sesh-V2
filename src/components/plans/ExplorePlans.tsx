'use client';

import Link from 'next/link';
import { usePlans } from '@/components/plans/usePlans';
import { goingLabel, planWhen } from '@/lib/plans';

/**
 * Upcoming plans across all spots, at the top of the Explore list:
 * "Sat 4pm · Ogba spot · 5 going". Hidden when there are none.
 */
export default function ExplorePlans() {
  const { plans, loading } = usePlans();
  if (loading || plans.length === 0) return null;

  return (
    <section
      aria-labelledby="explore-plans-heading"
      
    >
      <h2
        id="explore-plans-heading"
        className="text-sm font-semibold"
      >
        Planned
      </h2>
      <ul className="mt-1 flex flex-col">
        {plans.slice(0, 4).map((plan) => (
          <li key={plan.id}>
            <Link
              href={`/spot/${plan.spotId}`}
              className="flex min-h-[44px] items-center gap-2 -mx-2 rounded-[10px] px-2 text-sm transition-colors hover:bg-secondary"
            >
              <span className="shrink-0 font-semibold">{planWhen(plan.startsAt)}</span>
              <span className="min-w-0 flex-1 truncate text-muted">{plan.spotName}</span>
              <span
                className={`shrink-0 text-xs font-semibold tabular-nums ${
                  plan.myStatus === 'going' ? 'text-foreground' : 'text-muted'
                }`}
              >
                {plan.myStatus === 'going' ? "You're in" : goingLabel(plan.goingCount)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
