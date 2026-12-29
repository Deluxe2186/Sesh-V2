'use client';

import { MapPin } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/AuthProvider';
import { Button } from '@/components/ui/button';
import { takeAutoLeft } from '@/lib/deviceSession';
import { findSpotHere, isSnoozed, snooze } from '@/lib/nearbyNudge';
import { checkSpotProximity } from '@/lib/proximity';
import { SELF_ID, useSessions } from '@/lib/sessions';
import { useSettings } from '@/lib/settings';
import { quickShare, spotShare } from '@/lib/share';
import type { Level, Spot, Stance } from '@/types';

/** One reading this often while Sesh is on screen, not a constant GPS watch. */
const CHECK_EVERY_MS = 30_000;

/**
 * Asks "You're at X. Skating?" when you open Sesh at a spot and have not
 * checked in. It never asks for location permission and never counts you
 * without a tap.
 */
export default function NearbyNudge() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { settings, ready: settingsReady } = useSettings();
  const { sessions, ready: sessionsReady, startSession, joinSession, leaveSession } =
    useSessions();

  const [spots, setSpots] = useState<Spot[]>([]);
  const [here, setHere] = useState<Spot | null>(null);
  const [busy, setBusy] = useState(false);
  // Snoozes live outside React, so this redraws after one is added.
  const [, redraw] = useState(0);

  // Live sessions are only loaded on these pages (see SessionProvider), so
  // anywhere else we could not tell whether you are already checked in.
  const onLivePage = ['/explore', '/spot', '/heatmap'].some((p) => pathname?.startsWith(p));
  const enabled =
    settingsReady &&
    settings.nearbyNudge &&
    !settings.autoJoin &&
    !settings.ghostMode &&
    !!user &&
    onLivePage;

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    import('@/lib/api')
      .then(({ getSpots }) => getSpots())
      .then((s) => {
        if (active) setSpots(s);
      })
      .catch(() => {
        // No spots, no reminder. The pages show their own loading errors.
      });
    return () => {
      active = false;
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || spots.length === 0) {
      setHere(null);
      return;
    }
    if (!navigator.geolocation || !navigator.permissions?.query) return;

    let active = true;
    let checking = false;

    async function check() {
      if (checking || document.hidden) return;
      checking = true;
      try {
        const status = await navigator.permissions.query({
          name: 'geolocation' as PermissionName,
        });
        // Reading the position in any other state would pop up a permission prompt.
        if (status.state !== 'granted') {
          if (active) setHere(null);
          return;
        }
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            maximumAge: 60_000,
            timeout: 20_000,
          })
        );
        if (active) setHere(findSpotHere(spots, pos.coords));
      } catch (error) {
        // A phone lying still can be slow to give a new reading, so a timeout
        // leaves the card as it was. Your position is checked again on the tap.
        const timedOut = (error as GeolocationPositionError | undefined)?.code === 3;
        if (active && !timedOut) setHere(null);
      } finally {
        checking = false;
      }
    }

    void check();
    const timer = setInterval(() => void check(), CHECK_EVERY_MS);
    const onVisibility = () => void check();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, spots]);

  // Tapping Leave while still at the spot should not bring the question back.
  const joinedRef = useRef<string[]>([]);
  useEffect(() => {
    const joined = Object.keys(sessions).filter((id) =>
      sessions[id].members.some((m) => m.id === SELF_ID)
    );
    const left = joinedRef.current.filter((id) => !joined.includes(id) && !takeAutoLeft(id));
    joinedRef.current = joined;
    // Moving on to another spot is not "leave me alone", and nor is logging out.
    if (user && left.length > 0 && joined.length === 0) {
      left.forEach(snooze);
      redraw((n) => n + 1);
    }
  }, [sessions, user]);

  if (!enabled || !sessionsReady || !here) return null;

  const spot = here;
  const session = sessions[spot.id];
  const count = session?.members.length ?? 0;
  const joined = session?.members.some((m) => m.id === SELF_ID) ?? false;
  if (joined || isSnoozed(spot.id)) return null;

  function handleDismiss() {
    snooze(spot.id);
    redraw((n) => n + 1);
  }

  async function handleStart() {
    if (!user) return;
    setBusy(true);
    try {
      const nearby = await checkSpotProximity(spot);
      if (!nearby.ok) {
        toast.error(nearby.message);
        return;
      }

      const elsewhere = Object.keys(sessions).filter(
        (id) => id !== spot.id && sessions[id].members.some((m) => m.id === SELF_ID)
      );
      const named = settings.showByName;
      const member = {
        id: SELF_ID,
        named,
        name: named ? user.name : undefined,
        stance: named ? (user.stance as Stance | undefined) : undefined,
        level: named ? (user.level as Level | undefined) : undefined,
      };
      const live = await (count > 0 ? joinSession : startSession)(spot.id, member);
      // You can only be at one spot, so stop counting you at the last one.
      await Promise.all(elsewhere.map((id) => leaveSession(id, SELF_ID)));

      toast.success(count > 0 ? 'You joined the session' : 'Session started', {
        description: "Tell your crew you're here",
        action: {
          label: 'Share',
          onClick: () => quickShare(spotShare(spot, live?.members.length ?? 1, true)),
        },
      });
    } catch {
      toast.error('Could not start the session. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="status"
      className="fixed inset-x-3 top-[calc(5.25rem+env(safe-area-inset-top))] z-50 mx-auto max-w-md rounded-[20px] border bg-surface p-4 shadow-xl animate-fade-in-up"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <MapPin className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words font-semibold">You&apos;re at {spot.name}. Skating?</p>
          <p className="mt-0.5 text-sm text-muted">
            {count > 0
              ? `${count} skating now. Join so the count is right.`
              : 'Start a session so others know the spot is live.'}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button
          variant="outline"
          className="min-h-[44px] flex-1 rounded-full press-scale"
          onClick={handleDismiss}
          disabled={busy}
        >
          Not now
        </Button>
        <Button
          className="min-h-[44px] flex-1 rounded-full press-scale"
          onClick={handleStart}
          disabled={busy}
        >
          {busy ? 'Checking...' : count > 0 ? 'Join session' : 'Start session'}
        </Button>
      </div>
    </div>
  );
}
