'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ImagePlus, MapPin, ShieldAlert, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/components/AuthProvider';
import {
  addSpotMedia,
  getSubmissions,
  isAdmin as checkAdmin,
  removeSpotMedia,
  setSpotStatus,
  type ReviewMedia,
  type ReviewSpot,
} from '@/lib/admin';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type Filter = ReviewSpot['status'] | 'all';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'pending_review', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
];

const STATUS_LABEL: Record<ReviewSpot['status'], string> = {
  pending_review: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

function MediaStrip({
  spot,
  onChanged,
}: {
  spot: ReviewSpot;
  onChanged: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleRemove(media: ReviewMedia) {
    setBusy(true);
    try {
      await removeSpotMedia(media);
      toast.success('Photo removed');
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not remove it');
    } finally {
      setBusy(false);
    }
  }

  async function handleAdd(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(files)) {
        await addSpotMedia(spot.id, file);
      }
      toast.success(files.length > 1 ? 'Photos added' : 'Photo added');
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          Photos and video
          <span className="ml-2 text-xs font-normal text-muted">
            {spot.media.length} file{spot.media.length === 1 ? '' : 's'}
          </span>
        </p>
        <Button
          type="button"
          variant="outline"
          className="min-h-[40px] rounded-full press-scale"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          <ImagePlus className="mr-2 h-4 w-4" />
          Add
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          onChange={(e) => handleAdd(e.target.files)}
        />
      </div>

      {spot.media.length === 0 ? (
        <p className="mt-3 rounded-[12px] border border-dashed p-4 text-sm text-muted">
          No files on this spot yet.
        </p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-3">
          {spot.media.map((media) => (
            <li key={media.id} className="relative">
              <div className="h-24 w-24 overflow-hidden rounded-[12px] border bg-secondary">
                {media.kind === 'video' ? (
                  <video
                    src={media.url}
                    className="h-full w-full object-cover"
                    muted
                    playsInline
                    preload="metadata"
                  />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={media.url}
                    alt={`${spot.name} submission`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                )}
              </div>
              <button
                type="button"
                onClick={() => handleRemove(media)}
                disabled={busy}
                aria-label="Remove this file"
                className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border bg-surface text-muted shadow-sm transition-colors hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              {media.kind === 'video' && (
                <span className="absolute bottom-1 left-1 rounded-full bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
                  Video
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SubmissionCard({
  spot,
  onChanged,
}: {
  spot: ReviewSpot;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);

  async function decide(status: ReviewSpot['status']) {
    setBusy(true);
    try {
      await setSpotStatus(spot.id, status);
      toast.success(status === 'approved' ? 'Spot approved' : 'Spot rejected');
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save that');
    } finally {
      setBusy(false);
    }
  }

  const submitted = new Date(spot.createdAt).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <article className="rounded-[16px] border bg-surface p-5 animate-fade-in-up">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold font-display">{spot.name}</h2>
          <p className="text-sm text-muted">
            {spot.area} · submitted {submitted}
            {spot.submittedBy ? ` by @${spot.submittedBy.handle}` : ''}
          </p>
        </div>
        <Badge
          variant={
            spot.status === 'approved'
              ? 'success'
              : spot.status === 'rejected'
                ? 'destructive'
                : 'warning'
          }
        >
          {STATUS_LABEL[spot.status]}
        </Badge>
      </header>

      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">Obstacles</dt>
          <dd className="min-w-0">{spot.obstacles.join(', ') || '—'}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">Surface</dt>
          <dd>{spot.surface || '—'}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">Shelter</dt>
          <dd>{spot.shelter || '—'}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">Best time</dt>
          <dd className="min-w-0">{spot.bestTime || '—'}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">Security</dt>
          <dd className="min-w-0">
            {spot.securityLevel || '—'}
            {spot.securityNote ? ` — ${spot.securityNote}` : ''}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">Pin</dt>
          <dd className="min-w-0">
            {spot.lat.toFixed(5)}, {spot.lng.toFixed(5)}
            {spot.approximateLocation ? ' (approximate)' : ''}
          </dd>
        </div>
      </dl>

      {spot.notes && (
        <div className="mt-4">
          <p className="text-sm font-medium">Description</p>
          <p className="mt-1 whitespace-pre-line text-sm text-muted">{spot.notes}</p>
        </div>
      )}

      {spot.howToFind && (
        <div className="mt-3">
          <p className="text-sm font-medium">How to find it</p>
          <p className="mt-1 whitespace-pre-line text-sm text-muted">{spot.howToFind}</p>
        </div>
      )}

      <MediaStrip spot={spot} onChanged={onChanged} />

      <footer className="mt-5 flex flex-wrap items-center gap-2 border-t pt-4">
        {spot.status !== 'approved' && (
          <Button
            type="button"
            className="min-h-[44px] rounded-full press-scale"
            onClick={() => decide('approved')}
            disabled={busy}
          >
            <Check className="mr-2 h-4 w-4" />
            Approve
          </Button>
        )}
        {spot.status !== 'rejected' && (
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] rounded-full press-scale"
            onClick={() => decide('rejected')}
            disabled={busy}
          >
            <X className="mr-2 h-4 w-4" />
            Reject
          </Button>
        )}
        {spot.status === 'approved' && (
          <Link href={`/spot/${spot.id}`} className="ml-auto">
            <Button variant="ghost" className="min-h-[44px] rounded-full press-scale">
              View on Sesh
            </Button>
          </Link>
        )}
      </footer>
    </article>
  );
}

export default function BackroomPage() {
  const { user, ready } = useAuth();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [spots, setSpots] = useState<ReviewSpot[]>([]);
  const [filter, setFilter] = useState<Filter>('pending_review');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      setAllowed(false);
      return;
    }
    let cancelled = false;
    checkAdmin().then((result) => {
      if (!cancelled) setAllowed(result);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, user]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setSpots(await getSubmissions(filter === 'all' ? undefined : filter));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load submissions');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  if (!ready || allowed === null) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
        <p className="text-sm text-muted">Loading…</p>
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16 text-center animate-fade-in-up">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border">
          <ShieldAlert className="h-6 w-6 text-muted" />
        </div>
        <h1 className="text-xl font-bold font-display">Nothing here</h1>
        <p className="mt-2 text-sm text-muted">
          This page is for reviewing spot submissions and your account cannot do that.
        </p>
        <Link href="/explore" className="mt-6 inline-block">
          <Button className="rounded-full press-scale">Back to the map</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold font-display">Review queue</h1>
        <p className="mt-1 text-sm text-muted">
          Every spot anyone has submitted. Approving one puts it on the map.
        </p>
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter submissions">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setFilter(option.value)}
            aria-pressed={filter === option.value}
            className={cn(
              'min-h-[40px] rounded-full border px-4 text-sm font-medium transition-all duration-fast press-scale',
              filter === option.value
                ? 'border-accent bg-accent text-accent-foreground'
                : 'border-border bg-surface hover:border-accent/40'
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-muted">Loading submissions…</p>
      ) : spots.length === 0 ? (
        <div className="rounded-[16px] border border-dashed p-10 text-center">
          <MapPin className="mx-auto mb-3 h-6 w-6 text-muted" />
          <p className="text-sm font-medium">Nothing to review</p>
          <p className="mt-1 text-sm text-muted">
            {filter === 'pending_review'
              ? 'No submissions are waiting.'
              : 'No spots with that status.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {spots.map((spot) => (
            <SubmissionCard key={spot.id} spot={spot} onChanged={load} />
          ))}
        </div>
      )}
    </div>
  );
}
