'use client';

import SpotSection from '@/components/spot/SpotSection';
import { cn } from '@/lib/utils';
import type { Spot } from '@/types';

interface Bar {
  /** Full name, for the tooltip and screen readers. */
  name: string;
  label: string;
  /** How it reads in "Busiest …". */
  phrase: string;
  value: number;
}

function timeBars({ busyByTime: t }: Spot): Bar[] {
  return [
    { name: 'Morning', label: 'Morning', phrase: 'in the morning', value: t.morning },
    { name: 'Afternoon', label: 'Afternoon', phrase: 'in the afternoon', value: t.afternoon },
    { name: 'Evening', label: 'Evening', phrase: 'in the evening', value: t.evening },
    { name: 'Night', label: 'Night', phrase: 'at night', value: t.night },
  ];
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function dayBars({ busyByDay }: Spot): Bar[] {
  return DAYS.map((name, i) => ({
    name,
    label: name.slice(0, 3),
    phrase: `on ${name}s`,
    value: busyByDay[i] ?? 0,
  }));
}

function busiest(bars: Bar[]): Bar | null {
  const top = bars.reduce((a, b) => (b.value > a.value ? b : a));
  return top.value > 0 ? top : null;
}

function BarRow({ title, bars, peak }: { title: string; bars: Bar[]; peak: Bar | null }) {
  const max = Math.max(...bars.map((b) => b.value), 1);
  return (
    <figure className="min-w-0 flex-1">
      <figcaption className="text-sm font-medium text-muted">{title}</figcaption>
      <ul className="mt-2 flex h-40 items-stretch gap-0.5 border-b">
        {bars.map((bar) => {
          const isPeak = bar.name === peak?.name;
          return (
            <li
              key={bar.name}
              tabIndex={0}
              aria-label={`${bar.name}: ${bar.value} visits`}
              className="group relative flex flex-1 flex-col items-center justify-end rounded-t-[4px]"
            >
              {/* The peak is always labelled; the rest show theirs on hover or focus. */}
              <span
                aria-hidden="true"
                className={cn(
                  'mb-1 text-xs font-semibold tabular-nums transition-opacity',
                  !isPeak && 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                )}
              >
                {bar.value}
              </span>
              <span
                className={cn(
                  'w-full max-w-[28px] rounded-t-[4px] transition-colors',
                  isPeak
                    ? 'bg-foreground'
                    : 'bg-foreground/25 group-hover:bg-foreground/50 group-focus-visible:bg-foreground/50'
                )}
                style={{ height: `${(bar.value / max) * 78}%` }}
              />
            </li>
          );
        })}
      </ul>
      <div className="mt-1.5 flex gap-0.5" aria-hidden="true">
        {bars.map((bar) => (
          <span
            key={bar.name}
            className={cn(
              'flex-1 text-center text-xs',
              bar.name === peak?.name ? 'font-semibold text-foreground' : 'text-muted'
            )}
          >
            {bar.label}
          </span>
        ))}
      </div>
    </figure>
  );
}

export default function BestTimeCard({ spot }: { spot: Spot }) {
  const times = timeBars(spot);
  const days = dayBars(spot);
  const topTime = busiest(times);
  const topDay = busiest(days);
  const phrases = [topTime?.phrase, topDay?.phrase].filter(Boolean).join(' and ');

  return (
    <SpotSection title="When it's busy">
      {phrases ? (
        <>
          <p className="text-[15px]">Busiest {phrases}.</p>
          <div className="mt-5 flex flex-col gap-8 sm:flex-row sm:gap-10">
            <BarRow title="Visits by time of day" bars={times} peak={topTime} />
            <BarRow title="Visits by day" bars={days} peak={topDay} />
          </div>
        </>
      ) : (
        <p className="text-[15px] text-muted">
          Not enough sessions here yet to say. It fills in as people skate.
        </p>
      )}
    </SpotSection>
  );
}
