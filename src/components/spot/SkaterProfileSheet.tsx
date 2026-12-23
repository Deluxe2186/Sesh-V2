'use client';

import { useEffect, useState } from 'react';
import { Clock, MapPin, Plus, Star, Users, Flag, Ban } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getSessionProfile, type SessionProfile } from '@/lib/api.client';
import type { Level, Stance } from '@/types';

export interface SessionSkater {
  id: string;
  name: string;
  stance?: Stance;
  level?: Level;
}

interface Props {
  /** The skater to show, or null when closed. */
  skater: SessionSkater | null;
  onOpenChange: (open: boolean) => void;
  onReport?: (skater: SessionSkater) => void;
  onBlock?: (skater: SessionSkater) => void;
}

function getInitials(name?: string): string {
  if (!name) return '?';
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function memberSince(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

/**
 * A skater's profile, opened from a spot's "Who's here" list.
 * Shows what the session already knows straight away, then fills in the rest.
 */
export default function SkaterProfileSheet({
  skater,
  onOpenChange,
  onReport,
  onBlock,
}: Props) {
  const [profile, setProfile] = useState<SessionProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  const skaterId = skater?.id ?? null;

  useEffect(() => {
    if (!skaterId) return;
    let cancelled = false;
    setProfile(null);
    setUnavailable(false);
    setLoading(true);
    getSessionProfile(skaterId)
      .then((p) => {
        if (cancelled) return;
        setProfile(p);
        setUnavailable(!p);
      })
      .catch(() => {
        if (!cancelled) setUnavailable(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [skaterId]);

  const name = profile?.name ?? skater?.name ?? '';
  const stance = profile?.stance ?? skater?.stance;
  const level = profile?.level ?? skater?.level;
  const since = memberSince(profile?.joinedAt ?? null);

  const stats = profile?.stats
    ? [
        { label: 'Session hours', value: `${profile.stats.sessionHours}h`, icon: Clock },
        { label: 'Spots visited', value: String(profile.stats.spotsVisited), icon: MapPin },
        { label: 'Spots added', value: String(profile.stats.spotsAdded), icon: Plus },
        { label: 'Sessions joined', value: String(profile.stats.sessionsJoined), icon: Users },
      ]
    : null;

  return (
    <Sheet open={skater !== null} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="text-left">
          <div className="flex items-center gap-4 pt-2">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-accent text-xl font-bold text-accent-foreground">
              {getInitials(name)}
            </span>
            <div className="min-w-0">
              <SheetTitle className="truncate font-display text-2xl">{name}</SheetTitle>
              <SheetDescription className="text-muted">
                {profile?.handle ? `@${profile.handle}` : loading ? ' ' : 'Skating here now'}
              </SheetDescription>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <Badge variant="secondary" className="gap-1">
              <span className="h-2 w-2 rounded-full bg-accent" />
              Skating here now
            </Badge>
            {profile?.memberNumber != null && profile.memberNumber <= 50 && (
              <Badge className="gap-1 bg-accent/10 text-accent hover:bg-accent/10">
                <Star className="h-3 w-3" />
                Early member #{profile.memberNumber}
              </Badge>
            )}
            {since && <Badge variant="outline">On Sesh since {since}</Badge>}
          </div>
        </SheetHeader>

        {/* Counters */}
        <div className="mt-6 grid grid-cols-2 gap-3">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-[72px] rounded-[12px]" />
              ))
            : stats?.map((s) => (
                <div key={s.label} className="rounded-[12px] border bg-surface p-3">
                  <div className="flex items-center gap-2 text-muted">
                    <s.icon className="h-4 w-4 text-accent" />
                    <span className="text-xs">{s.label}</span>
                  </div>
                  <p className="mt-1 font-display text-2xl font-bold">{s.value}</p>
                </div>
              ))}
        </div>

        {unavailable && !loading && (
          <p className="mt-4 text-sm text-muted">
            This skater&apos;s full profile isn&apos;t available right now.
          </p>
        )}

        {/* Skater details */}
        <dl className="mt-6 grid grid-cols-2 gap-4">
          <div>
            <dt className="text-sm text-muted">Stance</dt>
            <dd className="mt-1 font-medium">{stance ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Level</dt>
            <dd className="mt-1 font-medium">{level ?? '—'}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-sm text-muted">Preferred obstacles</dt>
            <dd className="mt-2 flex flex-wrap gap-1.5">
              {loading ? (
                <Skeleton className="h-6 w-32 rounded-full" />
              ) : profile?.preferredObstacles?.length ? (
                profile.preferredObstacles.map((o) => (
                  <Badge key={o} variant="outline">
                    {o}
                  </Badge>
                ))
              ) : (
                <span className="text-sm text-muted">None picked yet</span>
              )}
            </dd>
          </div>
        </dl>

        {skater && (onReport || onBlock) && (
          <div className="mt-8 flex gap-2 border-t pt-4">
            {onReport && (
              <Button
                variant="outline"
                className="flex-1 rounded-full"
                onClick={() => onReport(skater)}
              >
                <Flag className="mr-2 h-4 w-4" />
                Report
              </Button>
            )}
            {onBlock && (
              <Button
                variant="outline"
                className="flex-1 rounded-full text-destructive hover:text-destructive"
                onClick={() => onBlock(skater)}
              >
                <Ban className="mr-2 h-4 w-4" />
                Block
              </Button>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
