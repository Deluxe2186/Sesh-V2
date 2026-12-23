'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { getSpots } from '@/lib/api.client';
import type { Spot, BusyByTime } from '@/types';
import MapSheet, { useSheetSnap } from '@/components/MapSheet';
import SeshLoader from '@/components/SeshLoader';
import Segmented from '@/components/ui/segmented';
import HeatmapMapClient from '@/components/HeatmapMapClient';
import ActivityLegend from '@/components/ActivityLegend';
import { expectedVisits, getActivityLevel } from '@/lib/heatmapStyle';
import { cn } from '@/lib/utils';

const TIME_OF_DAY_OPTIONS = [
  { value: 'morning' as keyof BusyByTime, label: 'Morning' },
  { value: 'afternoon' as keyof BusyByTime, label: 'Afternoon' },
  { value: 'evening' as keyof BusyByTime, label: 'Evening' },
  { value: 'night' as keyof BusyByTime, label: 'Night' },
] as const;

export default function HeatmapClient({ initialSpots }: { initialSpots: Spot[] }) {
  // Comes with the cached page, so the map can draw straight away.
  const [spots, setSpots] = useState<Spot[]>(initialSpots);
  const [timeOfDay, setTimeOfDay] = useState<keyof BusyByTime>('evening');
  const [isWeekend, setIsWeekend] = useState(false);
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ id: string; request: number } | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const { snap, setSnap } = useSheetSnap('heatmap');
  const router = useRouter();

  // Push a focused spot out from under the floating panel.
  function getFocusOffset(): [number, number] {
    const panel = panelRef.current;
    if (!panel) return [0, 0];
    return window.matchMedia('(min-width: 1024px)').matches
      ? [(panel.offsetWidth + 24) / 2, 0]
      : [0, -(Math.min(panel.offsetHeight, window.innerHeight * 0.52) / 2)];
  }

  // First click picks a spot and zooms to it. Clicking the same one again opens it.
  function handleListClick(id: string) {
    if (selectedSpotId === id) {
      router.push(`/spot/${id}`);
    } else {
      focusSpot(id);
    }
  }

  function focusSpot(id: string) {
    setSelectedSpotId(id);
    if (snap === 'full') setSnap('half');
    setFocusRequest((current) => ({ id, request: (current?.request ?? 0) + 1 }));
  }

  // Load spots after mount; never update React state during render.
  const loadSpots = useCallback(async () => {
    try {
      const spotsData = await getSpots();
      setSpots(spotsData);
    } catch (error) {
      console.error('Failed to load heatmap spots:', error);
    }
  }, []);

  // Only when the server had nothing to send (e.g. it could not reach the
  // database while building the page).
  useEffect(() => {
    if (initialSpots.length === 0) void loadSpots();
  }, [loadSpots, initialSpots.length]);

  // The five busiest spots for the chosen time.
  const topSpots = useMemo(
    () =>
      spots
        .map((spot) => ({
          ...spot,
          effectiveVisits: expectedVisits(spot, timeOfDay, isWeekend),
        }))
        .sort((a, b) => b.effectiveVisits - a.effectiveVisits)
        .slice(0, 5),
    [spots, timeOfDay, isWeekend]
  );

  const timeLabel =
    TIME_OF_DAY_OPTIONS.find((t) => t.value === timeOfDay)?.label.toLowerCase() ?? timeOfDay;
  const max = topSpots[0]?.effectiveVisits ?? 0;

  if (spots.length === 0) {
    return <SeshLoader label="Loading the heatmap…" className="flex-1" />;
  }

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      {/* The map is the page background; the header, sheet and nav float over it. */}
      <section className="map-full absolute inset-0" aria-label="Heatmap of skate activity">
        <HeatmapMapClient
          spots={spots}
          timeOfDay={timeOfDay}
          isWeekend={isWeekend}
          selectedSpotId={selectedSpotId}
          focusRequest={focusRequest}
          onSpotClick={focusSpot}
          onView={(id) => router.push(`/spot/${id}`)}
          height="100%"
          fullBleed
          getFocusOffset={getFocusOffset}
        />
      </section>

      <MapSheet
        label="Heatmap filters and busiest spots"
        panelRef={panelRef}
        snap={snap}
        onSnapChange={setSnap}
        header={
          <h1 className="min-w-0">
            <span className="type-poster block truncate text-[26px] leading-[1.25]">
              {isWeekend ? 'Weekend' : 'Weekday'} {timeLabel}s
            </span>
            <span className="mt-0.5 block truncate text-sm font-normal text-muted">
              {max > 0
                ? `Busiest at ${topSpots[0].name}`
                : 'No visits recorded for this time yet'}
            </span>
          </h1>
        }
      >
        <div className="flex flex-col gap-3">
          <Segmented
            label="Days"
            value={isWeekend ? 'weekend' : 'weekday'}
            onChange={(value) => setIsWeekend(value === 'weekend')}
            options={[
              { value: 'weekday', label: 'Weekdays' },
              { value: 'weekend', label: 'Weekends' },
            ]}
          />
          <Segmented
            label="Time of day"
            value={timeOfDay}
            onChange={setTimeOfDay}
            options={TIME_OF_DAY_OPTIONS}
          />
        </div>

        <div className="mt-5">
          <ActivityLegend />
        </div>

        <h2 className="mt-6 text-sm font-semibold">Busiest spots</h2>
        <ol className="mt-1 flex flex-col">
          {topSpots.map((spot) => {
            const selected = selectedSpotId === spot.id;
            const visits = Math.round(spot.effectiveVisits);
            return (
              <li
                key={spot.id}
                className={cn(
                  '-mx-2 flex items-center rounded-[16px] transition-colors',
                  selected ? 'bg-secondary' : 'hover:bg-secondary/60'
                )}
              >
                <button
                  type="button"
                  onClick={() => handleListClick(spot.id)}
                  aria-pressed={selected}
                  aria-label={`${selected ? 'Open' : 'Show'} ${spot.name}${selected ? '' : ' on the map'}, ${visits} visits`}
                  className="min-w-0 flex-1 rounded-[16px] px-2 py-3 text-left"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-[15px] font-semibold">{spot.name}</span>
                    <span className="shrink-0 text-sm tabular-nums text-muted">{visits} visits</span>
                  </span>
                  <span className="mt-2 block h-1.5" aria-hidden="true">
                    <span
                      className="block h-full rounded-r-[4px] transition-[width] duration-500"
                      style={{
                        width: `${max > 0 ? Math.max((spot.effectiveVisits / max) * 100, 1) : 0}%`,
                        background: getActivityLevel(max > 0 ? spot.effectiveVisits / max : 0).color,
                      }}
                    />
                  </span>
                </button>
                <Link
                  href={`/spot/${spot.id}`}
                  aria-label={`Open ${spot.name}`}
                  className="flex h-11 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:text-foreground"
                >
                  <ChevronRight className="h-5 w-5" />
                </Link>
              </li>
            );
          })}
        </ol>

        <p className="mt-4 text-[13px] text-muted">
          Based on early data. It gets sharper as more people skate.
        </p>
      </MapSheet>
    </div>
  );
}
