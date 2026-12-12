'use client';

import { CalendarClock } from 'lucide-react';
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
      className="shrink-0 rounded-[12px] border bg-surface p-3 animate-fade-in-up"
    >
      <h2
        id="explore-plans-heading"
        className="flex items-center gap-1.5 px-1 text-xs font-semibold uppercase tracking-wide text-muted"
      >
        <CalendarClock className="h-3.5 w-3.5 text-accent" />
        Planned sessions
      </h2>
      <ul className="mt-2 flex flex-col">
        {plans.slice(0, 4).map((plan) => (
          <li key={plan.id}>
            <Link
              href={`/spot/${plan.spotId}`}
              className="flex min-h-[44px] items-center gap-2 rounded-[8px] px-1 text-sm transition-colors hover:bg-accent/5"
            >
              <span className="shrink-0 font-semibold">{planWhen(plan.startsAt)}</span>
              <span className="min-w-0 flex-1 truncate text-muted">{plan.spotName}</span>
              <span
                className={`shrink-0 text-xs font-semibold tabular-nums ${
                  plan.myStatus === 'going' ? 'text-accent' : 'text-muted'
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
