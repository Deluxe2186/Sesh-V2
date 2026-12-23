'use client';

import { BadgeCheck, ChevronLeft, ChevronRight, Flag, Navigation, PencilLine, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import ConditionsCard from '@/components/spot/ConditionsCard';
import DevTools from '@/components/spot/DevTools';
import MobileSessionBar from '@/components/spot/MobileSessionBar';
import LiveSessionCard from '@/components/spot/LiveSessionCard';
import RecentSessions from '@/components/spot/RecentSessions';
import SecurityCard from '@/components/spot/SecurityCard';
import SpotVideo from '@/components/spot/SpotVideo';
import SpotLine from '@/components/line/SpotLine';
import BestTimeCard from '@/components/spot/BestTimeCard';
import SpotSection from '@/components/spot/SpotSection';
import { Button } from '@/components/ui/button';
import ReportDialog from '@/components/ReportDialog';
import ShareButton from '@/components/ShareButton';
import FollowButton from '@/components/push/FollowButton';
import SuggestEditDialog from '@/components/spot/SuggestEditDialog';
import SpotMapClient from '@/components/SpotMapClient';
import SpotPlans from '@/components/plans/SpotPlans';
import { cropStyle } from '@/lib/media-crop';
import { useSessions } from '@/lib/sessions';
import { spotShare } from '@/lib/share';
import { cn } from '@/lib/utils';
import type { Spot, SpotMedia } from '@/types';

export default function SpotDetail({ spot }: { spot: Spot }) {
  const [reporting, setReporting] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(
    spot.media[0]?.id ?? null
  );
  const selectedMedia =
    spot.media.find((m) => m.id === selectedMediaId) ?? spot.media[0] ?? null;
  const [viewerId, setViewerId] = useState<string | null>(null);
  const images = useMemo(() => spot.media.filter((m) => m.kind === 'image'), [spot.media]);
  const viewerIndex = images.findIndex((m) => m.id === viewerId);
  const { getLiveCount } = useSessions();
  const [liveCount, setLiveCount] = useState(0);
  const [selectedMapSpotId, setSelectedMapSpotId] = useState(spot.id);
  const [focusRequest, setFocusRequest] = useState<{ id: string; request: number } | null>(null);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const [cardVisible, setCardVisible] = useState(false);
  useEffect(() => {
    const card = cardRef.current;
    if (!card || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setCardVisible(entry.isIntersecting), {
      threshold: 0.15,
    });
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (viewerId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewerId(null);
      const i = images.findIndex((m) => m.id === viewerId);
      if (e.key === 'ArrowRight' && images.length) setViewerId(images[(i + 1) % images.length].id);
      if (e.key === 'ArrowLeft' && images.length)
        setViewerId(images[(i - 1 + images.length) % images.length].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewerId, images]);

  useEffect(() => {
    setLiveCount(getLiveCount(spot.id));
    setSelectedMapSpotId(spot.id);
    setFocusRequest((current) => ({ id: spot.id, request: (current?.request ?? 0) + 1 }));
  }, [getLiveCount, spot.id]);

  function focusSpotOnMap(id: string) {
    setSelectedMapSpotId(id);
    setFocusRequest((current) => ({ id, request: (current?.request ?? 0) + 1 }));
  }

  const mapSpots = useMemo(() => [{ ...spot, liveCount }], [spot, liveCount]);

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}`;

  const gallery =
    spot.media.length === 0 ? (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] bg-secondary p-6">
        <p className="text-[15px]">
          <span className="font-semibold">No photos yet.</span> Been here? Show people what it looks
          like.
        </p>
        <Button onClick={() => setSuggesting(true)}>Add a photo</Button>
      </div>
    ) : (
      <>
        {/* Phones: swipe through everything, edge to edge. */}
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 sm:hidden">
          {spot.media.map((item, index) => (
            <div
              key={item.id}
              className={cn(
                'relative aspect-[4/3] shrink-0 snap-center overflow-hidden rounded-[20px] bg-secondary',
                spot.media.length > 1 ? 'w-[88%]' : 'w-full'
              )}
            >
              {renderMedia(item, `${spot.name}, photo ${index + 1} of ${spot.media.length}`, index > 0)}
            </div>
          ))}
        </div>

        <div className="hidden sm:block">
          {selectedMedia && (
            <div className="aspect-[3/2] overflow-hidden rounded-[28px] bg-secondary">
              {renderMedia(selectedMedia, spot.name)}
            </div>
          )}
          {spot.media.length > 1 && (
            <div className="no-scrollbar -m-1 mt-2 flex gap-2 overflow-x-auto p-1">
              {spot.media.map((item, index) => {
                const current = item.id === selectedMedia?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedMediaId(item.id)}
                    aria-label={`Show ${item.kind === 'video' ? 'video' : 'photo'} ${index + 1}`}
                    aria-current={current}
                    className={cn(
                      'h-20 w-28 shrink-0 overflow-hidden rounded-[14px] bg-secondary ring-foreground transition-opacity',
                      current ? 'ring-2' : 'opacity-70 hover:opacity-100'
                    )}
                  >
                    {item.kind === 'video' ? (
                      <SpotVideo src={item.url} className="h-full w-full object-cover" thumbnail />
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.url}
                        alt=""
                        className="h-full w-full object-cover"
                        style={cropStyle(item)}
                        loading="lazy"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </>
    );

  function renderMedia(item: SpotMedia, alt: string, lazy = false) {
    if (item.kind === 'video') {
      return <SpotVideo key={item.id} src={item.url} className="h-full w-full object-cover" />;
    }
    return (
      <button
        type="button"
        onClick={() => setViewerId(item.id)}
        aria-label={`View full photo: ${alt}`}
        className="block h-full w-full cursor-zoom-in overflow-hidden"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.url}
          alt={alt}
          className="h-full w-full object-cover"
          style={cropStyle(item)}
          loading={lazy ? 'lazy' : 'eager'}
        />
      </button>
    );
  }

  return (
    <div className="mx-auto max-w-6xl pb-20 lg:pb-0">
      {viewerIndex >= 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full photo"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90"
          onClick={() => setViewerId(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={images[viewerIndex].url}
            alt={spot.name}
            className="max-h-full max-w-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            aria-label="Close"
            onClick={() => setViewerId(null)}
            className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white"
          >
            <X className="h-5 w-5" />
          </button>
          {images.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewerId(images[(viewerIndex - 1 + images.length) % images.length].id);
                }}
                className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewerId(images[(viewerIndex + 1) % images.length].id);
                }}
                className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      )}

      <Link
        href="/explore"
        className="-ml-2 inline-flex min-h-[44px] items-center gap-1 rounded-full px-2 text-sm font-semibold text-muted transition-colors hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        All spots
      </Link>

      <header className="mt-1 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="type-poster text-balance break-words text-[clamp(2.25rem,7vw,4.5rem)] leading-[0.95]">
            {spot.name}
          </h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-muted">
            <span>{spot.area}, Lagos</span>
            {spot.verified && (
              <span className="flex items-center gap-1.5">
                <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                Verified
              </span>
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <a href={directionsUrl} target="_blank" rel="noopener noreferrer">
              <Navigation className="h-4 w-4" aria-hidden="true" />
              Directions
            </a>
          </Button>
          <FollowButton spot={spot} />
          <ShareButton
            iconOnly
            label={`Share ${spot.name}`}
            payload={() => spotShare(spot, getLiveCount(spot.id))}
          />
        </div>
      </header>

      {/* The spot itself, drawn from its obstacles. The board only rolls while
          somebody is skating there. */}
      <SpotLine
        obstacles={spot.obstacles}
        rolling={liveCount > 0}
        labels
        draw
        className="-mx-4 mt-6 lg:mx-0 lg:mt-8"
      />

      <div className="mt-8 grid gap-8 lg:mt-12 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
        {/* On phones: photos, then who is here, then the details. */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          {gallery}
        </div>

        <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <div ref={cardRef}>
            <LiveSessionCard spot={spot} />
          </div>
          <SpotPlans spot={spot} />
          <DevTools spotId={spot.id} />
        </div>

        <div className="flex min-w-0 flex-col gap-10 lg:col-start-1">
          <SpotSection title="The spot">
            <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-3">
              {[
                ['Surface', spot.surface],
                ['Shelter', spot.shelter],
                ['Best time', spot.bestTime],
              ].map(([term, value]) => (
                <div key={term}>
                  <dt className="text-sm text-muted">{term}</dt>
                  <dd className="mt-0.5 text-lg font-semibold leading-snug">{value || 'Not known'}</dd>
                </div>
              ))}
            </dl>
            {spot.tips.length > 0 && (
              <>
                <h3 className="mt-7 text-sm text-muted">Tips from skaters</h3>
                <ul className="mt-2 flex max-w-prose flex-col gap-2 text-[15px] leading-relaxed">
                  {spot.tips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </>
            )}
          </SpotSection>

          <ConditionsCard spot={spot} />
          <BestTimeCard spot={spot} />
          <SecurityCard spot={spot} />

          <SpotSection
            title="Getting there"
            aside={
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center text-sm font-semibold underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
              >
                Get directions
              </a>
            }
          >
            <div className="relative h-[300px] overflow-hidden rounded-[24px] border sm:h-[380px]">
              <SpotMapClient
                spots={mapSpots}
                selectedId={selectedMapSpotId}
                focusRequest={focusRequest}
                onSelect={focusSpotOnMap}
                showHoverCard={false}
                height="100%"
              />
            </div>
          </SpotSection>

          <RecentSessions spotId={spot.id} />

          <div className="flex flex-wrap gap-2 border-t pt-5">
            <Button variant="ghost" className="-ml-3" onClick={() => setSuggesting(true)}>
              <PencilLine className="h-4 w-4" aria-hidden="true" />
              Suggest an edit
            </Button>
            <Button variant="ghost" onClick={() => setReporting(true)}>
              <Flag className="h-4 w-4" aria-hidden="true" />
              Report this spot
            </Button>
          </div>
        </div>
      </div>

      <MobileSessionBar spot={spot} hidden={cardVisible} />

      <SuggestEditDialog spot={spot} open={suggesting} onOpenChange={setSuggesting} />

      <ReportDialog
        open={reporting}
        onOpenChange={setReporting}
        subject={spot.name}
        spotId={spot.id}
      />
    </div>
  );
}