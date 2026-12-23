'use client';

import { BadgeCheck, ChevronRight, X } from 'lucide-react';
import ExplorePlans from '@/components/plans/ExplorePlans';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import UrlQuery from '@/components/UrlQuery';
import MapSheet, { useSheetSnap } from '@/components/MapSheet';
import ObstacleGlyph from '@/components/line/ObstacleGlyph';
import SpotThumb from '@/components/SpotThumb';
import SpotMapClient from '@/components/SpotMapClient';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSessions, SELF_ID } from '@/lib/sessions';
import { useSettings } from '@/lib/settings';
import { checkSpotProximity } from '@/lib/proximity';
import { useSearch } from '@/lib/search';
import { useAuth } from '@/components/AuthProvider';
import { getOwnPendingSpots, getSpots as getSpotsInBrowser } from '@/lib/api.client';
import type { Obstacle, Spot } from '@/types';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

type FilterId = 'all' | 'live' | Obstacle;

const FILTER_PILLS: { id: FilterId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'live', label: 'Live now' },
  { id: 'Stairs', label: 'Stairs' },
  { id: 'Rail', label: 'Rails' },
  { id: 'Ledge', label: 'Ledges' },
  { id: 'Ramp', label: 'Ramps' },
  { id: 'Flatground', label: 'Flatground' },
];

function FilterPill({
  pill,
  active,
  onClick,
}: {
  pill: (typeof FILTER_PILLS)[0];
  active: boolean;
  onClick: () => void;
}) {
  const isObstacle = pill.id !== 'all' && pill.id !== 'live';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors',
        active
          ? 'bg-foreground text-background'
          : 'bg-secondary text-foreground hover:bg-foreground/15'
      )}
    >
      {pill.id === 'live' && <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />}
      {isObstacle && <ObstacleGlyph obstacle={pill.id} />}
      {pill.label}
    </button>
  );
}

function SpotRow({
  spot,
  liveCount,
  hovered,
  selected,
  onSelect,
  onOpen,
  onHover,
}: {
  spot: Spot;
  liveCount: number;
  hovered: boolean;
  selected: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onHover: (hovering: boolean) => void;
}) {
  return (
    <li
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      className={cn(
        '-mx-2 flex items-center rounded-[18px] transition-colors',
        selected ? 'bg-secondary' : hovered && 'bg-secondary/60'
      )}
    >
      {/* First tap shows the spot on the map, the second one opens it. */}
      <button
        type="button"
        onClick={() => (selected ? onOpen() : onSelect())}
        aria-pressed={selected}
        aria-label={`${selected ? 'Open' : 'Show'} ${spot.name}${selected ? '' : ' on the map'}, ${
          liveCount > 0 ? `${liveCount} skating now` : 'nobody there right now'
        }`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-[18px] p-2 text-left"
      >
        <SpotThumb spot={spot} className="h-14 w-14" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1">
            <span className="truncate font-semibold leading-snug">{spot.name}</span>
            {spot.verified && (
              <BadgeCheck className="h-4 w-4 shrink-0 text-muted" aria-label="Verified" />
            )}
          </span>
          <span className="mt-0.5 flex items-center gap-2 text-sm text-muted">
            <span className="truncate">{spot.area}</span>
            <span className="flex shrink-0 items-center gap-1 overflow-hidden">
              {spot.obstacles.slice(0, 3).map((o) => (
                <ObstacleGlyph key={o} obstacle={o} className="h-3.5 w-5" />
              ))}
            </span>
          </span>
        </span>
        {liveCount > 0 && (
          <span className="flex h-9 min-w-[36px] shrink-0 items-center justify-center rounded-full bg-accent px-2.5 font-display text-base font-extrabold tabular-nums text-accent-foreground">
            {liveCount}
          </span>
        )}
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
}

export default function ExploreClient({ spots: serverSpots }: { spots: Spot[] }) {
  const router = useRouter();
  const { sessions, startSession } = useSessions();
  const { settings } = useSettings();
  const { user, ready: authReady } = useAuth();
  // The server sends approved spots only, so the page can be cached for
  // everyone. Spots you added that are still waiting for review are yours
  // alone, so they are added here.
  const [ownSpots, setOwnSpots] = useState<Spot[]>([]);
  // Safety net: if the cached page came with no spots (e.g. the database
  // refused the public read), load them in the browser instead.
  const [browserSpots, setBrowserSpots] = useState<Spot[] | null>(null);
  useEffect(() => {
    if (serverSpots.length > 0) return;
    let cancelled = false;
    getSpotsInBrowser()
      .then((all) => {
        if (!cancelled) setBrowserSpots(all);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [serverSpots, user]);
  const publicSpots = browserSpots ?? serverSpots;
  useEffect(() => {
    if (!user) {
      setOwnSpots([]);
      return;
    }
    let cancelled = false;
    const publicIds = new Set(publicSpots.map((s) => s.id));
    getOwnPendingSpots(user.id)
      .then((own) => {
        if (!cancelled) setOwnSpots(own.filter((s) => !publicIds.has(s.id)));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, publicSpots]);
  const spots = useMemo(
    () => (ownSpots.length ? [...publicSpots, ...ownSpots] : publicSpots),
    [publicSpots, ownSpots]
  );
  const [activePills, setActivePills] = useState<Set<FilterId>>(
    () => new Set<FilterId>(['all'])
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ id: string; request: number } | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [sessionSpot, setSessionSpot] = useState<string>(spots[0]?.id ?? '');
  const [starting, setStarting] = useState(false);

  const panelRef = useRef<HTMLElement | null>(null);
  const { snap, setSnap } = useSheetSnap('explore');

  // How far to shift a focused spot so the floating panel does not cover it.
  function getFocusOffset(): [number, number] {
    const panel = panelRef.current;
    if (!panel) return [0, 0];
    return window.matchMedia('(min-width: 1024px)').matches
      ? [(panel.offsetWidth + 24) / 2, 0]
      : // Focusing drops a full sheet to half, so never shift by more than that.
        [0, -(Math.min(panel.offsetHeight, window.innerHeight * 0.52) / 2)];
  }

  // What is being typed right now wins; ?q= covers a shared link or a reload.
  const { query: liveQuery, setQuery: setSharedQuery } = useSearch();
  const [urlQuery, setUrlQuery] = useState('');
  const searchQuery = (liveQuery || urlQuery).toLowerCase().trim();

  function togglePill(id: FilterId) {
    setActivePills((prev) => {
      const next = new Set(prev);
      if (id === 'all') {
        next.clear();
        next.add('all');
        return next;
      }
      next.delete('all');
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      if (next.size === 0) next.add('all');
      return next;
    });
  }

  const liveCountFor = (id: string): number =>
    sessions[id]?.members.length ?? 0;

  const filtered = useMemo(() => {
    let result = spots;

    // Filter by search query (name or area)
    if (searchQuery) {
      result = result.filter((spot) =>
        spot.name.toLowerCase().includes(searchQuery) ||
        spot.area.toLowerCase().includes(searchQuery)
      );
    }

    const showAll = activePills.has('all') || activePills.size === 0;
    if (!showAll) {
      result = result.filter((spot) => {
        const liveOk = !activePills.has('live') || liveCountFor(spot.id) > 0;
        const obstacleOk = Array.from(activePills)
          .filter((p): p is Obstacle => p !== 'live')
          .every((obs) => spot.obstacles.includes(obs));
        return liveOk && obstacleOk;
      });
    }
    return [...result].sort(
      (a, b) => liveCountFor(b.id) - liveCountFor(a.id)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spots, activePills, sessions, searchQuery]);

  // Map markers use the same live counts as the list, so both always agree.
  const mapSpots = useMemo(
    () => filtered.map((s) => ({ ...s, liveCount: liveCountFor(s.id) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filtered, sessions]
  );

  function focusSpot(id: string) {
    setSelectedId(id);
    // Fully open, the sheet would hide the very pin that was asked for.
    if (snap === 'full') setSnap('half');
    // A selected spot is likely to be opened next, so fetch its page now.
    router.prefetch(`/spot/${id}`);
    setFocusRequest((current) => ({
      id,
      request: (current?.request ?? 0) + 1,
    }));
  }

  function openSessionDialog() {
    if (selectedId) setSessionSpot(selectedId);
    setSessionOpen(true);
  }

  const liveSpots = filtered.filter((s) => liveCountFor(s.id) > 0);
  const quietSpots = filtered.filter((s) => liveCountFor(s.id) === 0);
  // The headline counts the whole city, whatever is filtered below it.
  const skatingNow = spots.reduce((sum, s) => sum + liveCountFor(s.id), 0);
  const busySpots = spots.filter((s) => liveCountFor(s.id) > 0).length;

  function renderRow(spot: Spot) {
    return (
      <SpotRow
        key={spot.id}
        spot={spot}
        liveCount={liveCountFor(spot.id)}
        hovered={hoveredId === spot.id}
        selected={selectedId === spot.id}
        onSelect={() => focusSpot(spot.id)}
        onOpen={() => router.push(`/spot/${spot.id}`)}
        onHover={(on) => setHoveredId(on ? spot.id : null)}
      />
    );
  }

  async function handleStartSession() {
    if (!sessionSpot) return;
    if (!authReady) return;
    if (!user) {
      toast('Sign in to start a session');
      router.push(`/login?redirect=${encodeURIComponent(`/spot/${sessionSpot}`)}`);
      return;
    }
    if (settings.ghostMode) {
      toast.error('Ghost mode is on. Turn it off to start a session.');
      return;
    }

    const target = spots.find((s) => s.id === sessionSpot);
    if (!target) {
      toast.error("Couldn't find that spot. Pick another one.");
      return;
    }

    setStarting(true);
    const nearby = await checkSpotProximity(target);
    if (!nearby.ok) {
      setStarting(false);
      toast.error(nearby.message);
      return;
    }

    const named = settings.showByName;
    startSession(sessionSpot, {
      id: SELF_ID,
      named,
      ...(named && user
        ? { name: user.name, stance: user.stance, level: user.level }
        : {}),
    });
    setSessionOpen(false);
    toast.success('Session started');
    router.push(`/spot/${sessionSpot}`);
    setStarting(false);
  }

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <UrlQuery onChange={setUrlQuery} />
      {/* The map is the page background; the header, spot panel and nav float over it. */}
      <section className="map-full absolute inset-0" aria-label="Map of spots">
        <SpotMapClient
          spots={mapSpots}
          selectedId={selectedId}
          focusRequest={focusRequest}
          hoveredId={hoveredId}
          onSelect={focusSpot}
          onHover={setHoveredId}
          onView={(id) => router.push(`/spot/${id}`)}
          height="100%"
          fullBleed
          getFocusOffset={getFocusOffset}
        />
      </section>

      <MapSheet
        label="Find spots"
        panelRef={panelRef}
        snap={snap}
        onSnapChange={setSnap}
        hidden={sessionOpen}
        header={
          <div className="flex items-center justify-between gap-3">
            <h1 className="min-w-0">
              <span className="type-poster block truncate text-[26px] leading-[1.25]">
                {skatingNow > 0 ? `${skatingNow} skating now` : 'Quiet right now'}
              </span>
              <span className="mt-0.5 block truncate text-sm font-normal text-muted">
                {skatingNow > 0
                  ? `At ${busySpots} of ${spots.length} Lagos spots`
                  : `${spots.length} Lagos spots, all yours`}
              </span>
            </h1>
            <Button
              variant="live"
              onClick={openSessionDialog}
              className="shrink-0 px-5"
              aria-label="Start a skate session"
              data-tour="start-session"
            >
              Start
            </Button>
          </div>
        }
      >
        <div
          className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5"
          role="group"
          aria-label="Filter spots"
        >
          {FILTER_PILLS.map((pill) => (
            <FilterPill
              key={pill.id}
              pill={pill}
              active={activePills.has(pill.id)}
              onClick={() => togglePill(pill.id)}
            />
          ))}
        </div>

        {searchQuery && (
          <p className="mt-3 flex items-center justify-between gap-2 text-sm">
            <span className="min-w-0 truncate text-muted">
              Results for <span className="font-semibold text-foreground">{searchQuery}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setSharedQuery('');
                router.push('/explore');
              }}
              className="flex h-11 shrink-0 items-center gap-1 rounded-full px-2 font-semibold"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Clear search
            </button>
          </p>
        )}

        <div className="mt-5 flex flex-col gap-6">
          <ExplorePlans />

          {filtered.length === 0 && (
            <div className="py-6">
              <p className="font-semibold">
                {searchQuery ? `No spots match “${searchQuery}”` : 'No spots match those filters'}
              </p>
              <p className="mt-1 text-sm text-muted">
                Clear a filter, or add the spot if it is missing from the map.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => setActivePills(new Set<FilterId>(['all']))}>
                  Reset filters
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/add-spot">Add a spot</Link>
                </Button>
              </div>
            </div>
          )}

          {liveSpots.length > 0 && (
            <section aria-labelledby="live-spots-heading">
              <h2 id="live-spots-heading" className="text-sm font-semibold">
                Live now
              </h2>
              <ul className="mt-1 flex flex-col">{liveSpots.map(renderRow)}</ul>
            </section>
          )}

          {quietSpots.length > 0 && (
            <section aria-labelledby="quiet-spots-heading">
              <h2 id="quiet-spots-heading" className="text-sm font-semibold">
                {liveSpots.length > 0 ? 'Nobody there yet' : 'All spots'}
              </h2>
              <ul className="mt-1 flex flex-col">{quietSpots.map(renderRow)}</ul>
            </section>
          )}
        </div>
      </MapSheet>

      <Dialog open={sessionOpen} onOpenChange={setSessionOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Which spot are you at?</DialogTitle>
            <DialogDescription>
              We check your location once to confirm you are there, then other skaters can see the
              session.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 py-2">
            <label htmlFor="session-spot" className="text-sm font-semibold">
              Spot
            </label>
            <Select value={sessionSpot} onValueChange={setSessionSpot}>
              <SelectTrigger id="session-spot" className="w-full">
                <SelectValue placeholder="Select a spot" />
              </SelectTrigger>
              <SelectContent>
                {spots.map((spot) => (
                  <SelectItem key={spot.id} value={spot.id}>
                    {spot.name}, {spot.area}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSessionOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="live"
              onClick={handleStartSession}
              disabled={starting || !sessionSpot}
            >
              {starting ? 'Checking you are there…' : 'Start session'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
