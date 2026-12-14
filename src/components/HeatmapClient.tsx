'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MapPin, Sunrise, Sun, Sunset, Moon, Calendar } from 'lucide-react';
import { getSpots } from '@/lib/api.client';
import type { Spot, BusyByTime } from '@/types';
import { PanelCollapseToggle, usePanelCollapsed } from '@/components/PanelCollapseToggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import HeatmapMapClient from '@/components/HeatmapMapClient';
import ActivityLegend from '@/components/ActivityLegend';
import { cn } from '@/lib/utils';

const TIME_OF_DAY_OPTIONS = [
  { value: 'morning' as keyof BusyByTime, label: 'Morning', icon: Sunrise },
  { value: 'afternoon' as keyof BusyByTime, label: 'Afternoon', icon: Sun },
  { value: 'evening' as keyof BusyByTime, label: 'Evening', icon: Sunset },
  { value: 'night' as keyof BusyByTime, label: 'Night', icon: Moon },
] as const;

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function HeatmapClient({ initialSpots }: { initialSpots: Spot[] }) {
  // Comes with the cached page, so the map can draw straight away.
  const [spots, setSpots] = useState<Spot[]>(initialSpots);
  const [timeOfDay, setTimeOfDay] = useState<keyof BusyByTime>('evening');
  const [isWeekend, setIsWeekend] = useState(false);
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ id: string; request: number } | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const { collapsed, toggle: toggleCollapsed } = usePanelCollapsed('heatmap');
  const router = useRouter();

  // Push a focused spot out from under the floating panel.
  function getFocusOffset(): [number, number] {
    const panel = panelRef.current;
    if (!panel) return [0, 0];
    return window.matchMedia('(min-width: 1024px)').matches
      ? [(panel.offsetWidth + 24) / 2, 0]
      : [0, -(panel.offsetHeight / 2)];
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

  // Determine the busiest spot for the current time filter
  const busiestSpot = useMemo(() => {
    if (spots.length === 0) return null;

    return spots.reduce((busiest, spot) => {
      const timeVisits = spot.busyByTime[timeOfDay];
      // If weekend, average Saturday and Sunday from busyByDay
      const dayVisits = isWeekend
        ? (spot.busyByDay[5] + spot.busyByDay[6]) / 2
        : spot.busyByDay.slice(0, 5).reduce((a, b) => a + b, 0) / 5;

      const weight = isWeekend ? 0.7 : 0.3;
      const effectiveVisits = timeVisits * weight + dayVisits * (1 - weight);
      const currentBusiestVisits = busiest.busyByTime[timeOfDay];
      const currentDayVisits = isWeekend
        ? (busiest.busyByDay[5] + busiest.busyByDay[6]) / 2
        : busiest.busyByDay.slice(0, 5).reduce((a, b) => a + b, 0) / 5;
      const currentEffectiveVisits = currentBusiestVisits * weight + currentDayVisits * (1 - weight);

      return effectiveVisits > currentEffectiveVisits ? spot : busiest;
    }, spots[0]);
  }, [spots, timeOfDay, isWeekend]);

  // Top 5 spots ranked by effective visits for current filter
  const topSpots = useMemo(() => {
    if (spots.length === 0) return [];

    const weight = isWeekend ? 0.7 : 0.3;

    return [...spots]
      .map((spot) => {
        const timeVisits = spot.busyByTime[timeOfDay];
        const dayVisits = isWeekend
          ? (spot.busyByDay[5] + spot.busyByDay[6]) / 2
          : spot.busyByDay.slice(0, 5).reduce((a, b) => a + b, 0) / 5;
        const effectiveVisits = timeVisits * weight + dayVisits * (1 - weight);
        return { spot, effectiveVisits };
      })
      .sort((a, b) => b.effectiveVisits - a.effectiveVisits)
      .slice(0, 5)
      .map((item, index) => ({
        ...item.spot,
        rank: index + 1,
        effectiveVisits: item.effectiveVisits,
      }));
  }, [spots, timeOfDay, isWeekend]);

  // Generate the description sentence
  const description = useMemo(() => {
    if (!busiestSpot) return 'Select a time to see the busiest spots.';

    const timeLabel = TIME_OF_DAY_OPTIONS.find(t => t.value === timeOfDay)?.label || timeOfDay;
    const dayLabel = isWeekend ? 'Weekends' : 'Weekdays';

    return `${timeLabel} is the busiest time at ${busiestSpot.name} on ${dayLabel}.`;
  }, [busiestSpot, timeOfDay, isWeekend]);

  // If spots aren't loaded yet, show loading state
  if (spots.length === 0) {
    return (
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4">
        <div className="rounded-[28px] border bg-surface/90 p-8 text-center shadow-xl backdrop-blur-md">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-accent">
            <div className="h-6 w-6 animate-spin rounded-full border-4 border-accent border-t-transparent" />
          </div>
          <h1 className="text-lg font-bold font-display">Heatmap</h1>
          <p className="mt-1 text-sm text-muted">Loading Lagos skate spots…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      {/* The map is the page background; the header, panels and nav float over it. */}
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

      {/* Floating panels: one bottom sheet on phones, two pills in a left column on desktop. */}
      <aside
        ref={panelRef}
        aria-label="Heatmap filters and top spots"
        className={`absolute inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 flex ${
          collapsed
            ? 'h-auto overflow-visible lg:bottom-auto'
            : 'h-[40dvh] overflow-y-auto lg:bottom-24'
        } flex-col overscroll-contain rounded-[28px] border bg-surface/90 shadow-xl backdrop-blur-md animate-fade-in-up lg:pointer-events-none lg:left-6 lg:right-auto lg:top-24 lg:h-auto lg:w-[380px] lg:gap-3 lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none lg:backdrop-blur-none`}
      >
        {/* Controls */}
        <div
          className={`shrink-0 space-y-4 p-4 lg:pointer-events-auto lg:rounded-[28px] lg:border lg:bg-surface/90 lg:p-5 lg:shadow-xl lg:backdrop-blur-md ${
            collapsed ? '' : 'border-b'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold font-display lg:text-xl">Heatmap</h1>
              <p className="truncate text-xs text-muted">
                Skate activity across {spots.length} Lagos spots
              </p>
            </div>
            <PanelCollapseToggle
              collapsed={collapsed}
              onToggle={toggleCollapsed}
              controls="heatmap-controls heatmap-top-spots heatmap-legend"
              label="the heatmap filters"
            />
          </div>

          <div id="heatmap-controls" className={collapsed ? 'hidden' : 'space-y-4'}>
          {/* Time of Day Selector */}
          <div>
            <p className="mb-3 text-sm font-medium">Time of day</p>
            <ToggleGroup
              type="single"
              value={timeOfDay}
              onValueChange={(value) => value && setTimeOfDay(value as keyof BusyByTime)}
              className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap"
            >
              {TIME_OF_DAY_OPTIONS.map((option) => (
                <ToggleGroupItem
                  key={option.value}
                  value={option.value}
                  className="flex items-center gap-1.5 rounded-full data-[state=on]:bg-accent data-[state=on]:text-accent-foreground"
                >
                  <option.icon className="h-4 w-4" />
                  {option.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          {/* Weekdays/Weekends Selector */}
          <div>
            <p className="mb-3 text-sm font-medium">Day type</p>
            <ToggleGroup
              type="single"
              value={isWeekend ? 'weekend' : 'weekday'}
              onValueChange={(value) => value && setIsWeekend(value === 'weekend')}
              className="flex gap-2"
            >
              <ToggleGroupItem
                value="weekday"
                className="rounded-full data-[state=on]:bg-accent data-[state=on]:text-accent-foreground"
              >
                <Calendar className="mr-2 h-4 w-4" />
                Weekdays
              </ToggleGroupItem>
              <ToggleGroupItem
                value="weekend"
                className="rounded-full data-[state=on]:bg-accent data-[state=on]:text-accent-foreground"
              >
                <Calendar className="mr-2 h-4 w-4" />
                Weekends
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {/* Description Sentence */}
          <p className="border-t pt-3 text-sm text-muted">{description}</p>
          </div>
        </div>

        {/* Top Spots This Week */}
        <div
          id="heatmap-top-spots"
          className={`min-w-0 p-4 lg:pointer-events-auto lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:rounded-[28px] lg:border lg:bg-surface/90 lg:p-5 lg:shadow-xl lg:backdrop-blur-md ${
            collapsed ? 'hidden' : ''
          }`}
        >
          <h2 className="flex min-w-0 items-start gap-2 text-base font-semibold leading-snug">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <span className="min-w-0">Top spots this week</span>
          </h2>
          <ol className="mt-3 flex min-w-0 flex-col gap-2">
            {topSpots.map((spot) => {
              const isSelected = selectedSpotId === spot.id;
              return (
                <li
                  key={spot.id}
                  className={cn(
                    'flex min-w-0 items-center gap-2 rounded-2xl border pr-2 transition-colors hover:border-accent',
                    isSelected && 'border-accent bg-accent/5'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => handleListClick(spot.id)}
                    aria-pressed={isSelected}
                    aria-label={isSelected ? `Open ${spot.name}` : `Show ${spot.name} on the map`}
                    className="flex min-w-0 flex-1 items-start gap-2 rounded-2xl px-3 py-2.5 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span className="w-5 shrink-0 font-bold text-accent">{spot.rank}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block whitespace-normal break-words font-medium leading-snug">{spot.name}</span>
                      <span className="block text-xs text-muted">{Math.round(spot.effectiveVisits)} visits</span>
                    </span>
                  </button>
                  <Link
                    href={`/spot/${spot.id}`}
                    className="shrink-0 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground press-scale"
                  >
                    View spot
                  </Link>
                </li>
              );
            })}
          </ol>

          {/* Note under the list */}
          <p className="mt-3 text-center text-xs text-muted">
            Activity is based on early data and grows as more skaters join.
          </p>
        </div>

        {/* Legend inside the sheet on phones */}
        <div
          id="heatmap-legend"
          className={`border-t p-4 lg:hidden ${collapsed ? 'hidden' : ''}`}
        >
          <ActivityLegend flat />
        </div>
      </aside>

      {/* Legend as its own floating card, bottom right of the map, on desktop */}
      <div className="pointer-events-none absolute bottom-[9rem] right-4 z-10 hidden w-44 lg:block">
        <ActivityLegend className="pointer-events-auto" />
      </div>
    </div>
  );
}
