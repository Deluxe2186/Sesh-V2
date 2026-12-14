'use client';

import { Check, MapPin, X, Zap, Search } from 'lucide-react';
import ExplorePlans from '@/components/plans/ExplorePlans';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import UrlQuery from '@/components/UrlQuery';
import PhotoPlaceholder from '@/components/PhotoPlaceholder';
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
import { PanelCollapseToggle, usePanelCollapsed } from '@/components/PanelCollapseToggle';
import { cropStyle } from '@/lib/media-crop';
import { useSessions, SELF_ID } from '@/lib/sessions';
import { useSettings } from '@/lib/settings';
import { checkSpotProximity } from '@/lib/proximity';
import { useSearch } from '@/lib/search';
import { useAuth } from '@/components/AuthProvider';
import { getOwnPendingSpots, getSpots as getSpotsInBrowser } from '@/lib/api.client';
import type { Obstacle, Spot } from '@/types';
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

function FilterPill({ pill, active, onClick }: { pill: typeof FILTER_PILLS[0]; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[44px] rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all duration-fast ease-out press-scale lg:min-h-0 ${
        active
          ? 'border-accent bg-accent text-accent-foreground shadow-sm'
          : 'bg-surface text-muted hover:text-foreground hover:bg-surface-elevated hover:border-accent/30'
      }`}
      aria-pressed={active}
    >
      {pill.label}
    </button>
  );
}

function SpotCard({ spot, liveCount, isHighlighted, isSelected, onClick, onDoubleClick }: {
  spot: Spot;
  liveCount: number;
  isHighlighted: boolean;
  isSelected: boolean;
  onClick: () => void;
  onDoubleClick?: () => void;
}) {
  // State-based tap handling:
  // - First tap on unselected spot: select + zoom (onClick)
  // - Tap on already-selected spot: navigate (onDoubleClick)
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (isSelected) {
      // Already selected → second tap navigates
      e.preventDefault();
      onDoubleClick?.();
    } else {
      // Not selected → first tap selects + zooms
      onClick();
    }
  };

  // Handle double-click for desktop (direct navigation)
  const handleDoubleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    onDoubleClick?.();
  };

  return (
    <article
      className={`shrink-0 rounded-[20px] border bg-surface p-3 transition-all duration-normal ease-out card-hover hover-lift ${
        isHighlighted ? 'border-accent ring-1 ring-accent shadow-md' : ''
      }`}
    >
      <button
        type="button"
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        aria-pressed={isSelected}
        aria-label={`Show ${spot.name} on map`}
        className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 rounded-[8px]"
      >
        <div className="flex gap-3">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[8px] transition-transform duration-normal group-hover:scale-[1.02]">
            {spot.media[0] ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={spot.media[0].url}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover"
                style={cropStyle(spot.media[0])}
              />
            ) : (
              <PhotoPlaceholder label="" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h2 className="truncate font-semibold font-display transition-colors duration-fast group-hover:text-accent">
                {spot.name}
              </h2>
              {spot.verified && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent transition-all duration-fast group-hover:bg-accent/20">
                  <Check className="h-3 w-3" />
                  Verified
                </span>
              )}
            </div>
            <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
              <MapPin className="h-3 w-3 flex-shrink-0" />
              {spot.area}
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              {spot.obstacles.map((o) => (
                <span
                  key={o}
                  className="rounded-full border px-2 py-0.5 text-[11px] text-muted transition-all duration-fast group-hover:border-accent/50 group-hover:text-accent"
                >
                  {o}
                </span>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs">
              {liveCount > 0 ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-[var(--live)] animate-pulse" />
                  <span className="font-semibold text-[var(--live)]">
                    {liveCount} skating now
                  </span>
                </>
              ) : (
                <span className="text-muted">No session yet</span>
              )}
            </div>
          </div>
        </div>
      </button>
      <div className="mt-2 flex justify-end">
        <Link
          href={`/spot/${spot.id}`}
          className="rounded-full px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          View spot
        </Link>
      </div>
    </article>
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
  const [bannerOpen, setBannerOpen] = useState(true);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [sessionSpot, setSessionSpot] = useState<string>(spots[0]?.id ?? '');
  const [starting, setStarting] = useState(false);

  const panelRef = useRef<HTMLElement | null>(null);
  const { collapsed, toggle: toggleCollapsed } = usePanelCollapsed('explore');

  // How far to shift a focused spot so the floating panel does not cover it.
  function getFocusOffset(): [number, number] {
    const panel = panelRef.current;
    if (!panel) return [0, 0];
    return window.matchMedia('(min-width: 1024px)').matches
      ? [(panel.offsetWidth + 24) / 2, 0]
      : [0, -(panel.offsetHeight / 2)];
  }

  // What is being typed right now wins; ?q= covers a shared link or a reload.
  const { query: liveQuery } = useSearch();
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
    // A selected spot is likely to be opened next, so fetch its page now.
    router.prefetch(`/spot/${id}`);
    setFocusRequest((current) => ({
      id,
      request: (current?.request ?? 0) + 1,
    }));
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

      {/* Floating spot panel: bottom sheet on phones, left column on desktop. */}
      <aside
        ref={panelRef}
        aria-label="Find spots"
        // Hidden outright while the session dialog is open. A translucent
        // overlay alone still left this panel's text legible underneath.
        aria-hidden={sessionOpen}
        className={`absolute inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 flex ${
          sessionOpen ? 'pointer-events-none opacity-0' : ''
        } ${
          collapsed ? 'h-auto lg:bottom-auto' : 'h-[40dvh] lg:bottom-24'
        } flex-col overflow-hidden rounded-[28px] border bg-surface/90 shadow-xl backdrop-blur-md animate-fade-in-up lg:left-6 lg:right-auto lg:top-24 lg:h-auto lg:w-[380px]`}
      >
        <div
          className={`flex shrink-0 items-center justify-between gap-3 px-4 py-3 ${
            collapsed ? '' : 'border-b'
          }`}
        >
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold font-display">Spots near you</h1>
            <p className="truncate text-xs text-muted">Sorted by live activity</p>
          </div>
          <button
            type="button"
            onClick={() => setSessionOpen(true)}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground shadow-lg press-scale sm:px-4"
            aria-label="Start a skate session"
            data-tour="start-session"
          >
            <Zap className="h-4 w-4 shrink-0" />
            {/* The panel stays narrow even on desktop, so the long label only
                appears where it fits without squeezing the heading. */}
            <span className="hidden sm:inline">Start a session</span>
            <span className="sm:hidden">Start</span>
          </button>
          <PanelCollapseToggle
            collapsed={collapsed}
            onToggle={toggleCollapsed}
            controls="explore-spot-list"
            label="the spot list"
          />
        </div>

        <div
          id="explore-spot-list"
          className={`${
            collapsed ? 'hidden' : 'flex'
          } min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-3`}
        >
        <div className="flex-shrink-0 flex flex-wrap gap-2 animate-stagger-fade-in" role="group" aria-label="Filter spots">
          {FILTER_PILLS.map((pill, index) => (
            <FilterPill
              key={pill.id}
              pill={pill}
              active={activePills.has(pill.id)}
              onClick={() => togglePill(pill.id)}
            />
          ))}
        </div>

        {/* Search indicator */}
        {searchQuery && (
          <div className="flex items-center gap-2 animate-fade-in-up">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1.5 text-sm font-medium text-accent">
              <Search className="h-3 w-3" />
              Searching for &ldquo;{searchQuery}&rdquo;
              <button
                type="button"
                onClick={() => router.push('/explore')}
                className="ml-1 rounded-full p-0.5 hover:bg-accent/20 transition-colors"
                aria-label="Clear search"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          </div>
        )}

        <ExplorePlans />

        <div className="flex shrink-0 flex-col gap-3 animate-stagger-fade-in">
          {filtered.length === 0 ? (
            <div className="rounded-[12px] border bg-surface p-8 text-center animate-fade-in-up">
              <p className="text-sm font-medium">No spots match those filters</p>
              <p className="mt-1 text-sm text-muted">
                Try clearing a filter or pick a different obstacle.
              </p>
              <Button
                variant="outline"
                className="mt-4 rounded-full press-scale"
                onClick={() => setActivePills(new Set<FilterId>(['all']))}
              >
                Reset filters
              </Button>
            </div>
          ) : (
            filtered.map((spot, index) => {
              const liveCount = liveCountFor(spot.id);
              const isHighlighted = selectedId === spot.id || hoveredId === spot.id;
              return (
                <SpotCard
                  key={spot.id}
                  spot={spot}
                  liveCount={liveCount}
                  isHighlighted={isHighlighted}
                  isSelected={selectedId === spot.id}
                  onClick={() => focusSpot(spot.id)}
                  onDoubleClick={() => router.push(`/spot/${spot.id}`)}
                />
              );
            })
          )}
        </div>

        {bannerOpen && (
          <div className="flex shrink-0 items-center gap-3 rounded-[20px] border bg-surface p-4 animate-fade-in-up hover-lift-sm" style={{ animationDelay: '200ms' }}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
              <MapPin className="h-4 w-4" />
            </span>
            <p className="flex-1 text-sm">
              Visiting Lagos? Open Sesh to see where the session is.
            </p>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setBannerOpen(false)}
              className="rounded-full p-1 text-muted hover:text-foreground hover:bg-surface-elevated transition-colors duration-fast press-scale"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        </div>
      </aside>

      <Dialog open={sessionOpen} onOpenChange={setSessionOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Are you at a skate spot?</DialogTitle>
            <DialogDescription>
              Pick where you are and start a session so other skaters can find
              you. We check your location to confirm you are at the spot.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 py-2 animate-stagger-fade-in">
            <label className="text-sm font-medium stagger-1 animate-fade-in-up">Spot</label>
            <Select value={sessionSpot} onValueChange={setSessionSpot}>
              <SelectTrigger className="w-full press-scale">
                <SelectValue placeholder="Select a spot" />
              </SelectTrigger>
              <SelectContent className="animate-fade-in-up">
                {spots.map((spot) => (
                  <SelectItem key={spot.id} value={spot.id}>
                    {spot.name} — {spot.area}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter className="animate-stagger-fade-in">
            <Button
              variant="outline"
              className="rounded-full press-scale stagger-1 animate-fade-in-up"
              onClick={() => setSessionOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="rounded-full press-scale stagger-2 animate-fade-in-up"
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