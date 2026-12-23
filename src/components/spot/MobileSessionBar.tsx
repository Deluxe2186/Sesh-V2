'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/AuthProvider';
import { Button } from '@/components/ui/button';
import ShareButton from '@/components/ShareButton';
import { quickShare, spotShare } from '@/lib/share';
import { SELF_ID, useSessions } from '@/lib/sessions';
import { useSettings } from '@/lib/settings';
import { checkSpotProximity } from '@/lib/proximity';
import { cn } from '@/lib/utils';
import type { Level, Spot, Stance } from '@/types';

// Floating pill above the nav (phones only): live count + Join / Leave.
export default function MobileSessionBar({
  spot,
  hidden = false,
}: {
  spot: Spot;
  /** True while the full session card is on screen: one Join button is enough. */
  hidden?: boolean;
}) {
  const spotId = spot.id;
  const router = useRouter();
  const { user, ready: authReady } = useAuth();
  const { settings, toggle } = useSettings();
  const { getSessionForSpot, startSession, joinSession, leaveSession } =
    useSessions();

  const session = getSessionForSpot(spotId);
  const count = session?.members.length ?? 0;
  const isJoined = session?.members.some((m) => m.id === SELF_ID) ?? false;
  const ghost = settings.ghostMode;
  const [checking, setChecking] = useState(false);
  const countRef = useRef(count);
  countRef.current = count;

  async function handleJoin() {
    if (ghost) return;
    if (!authReady) return;
    if (!user) {
      toast('Sign in to join a session');
      router.push(`/login?redirect=${encodeURIComponent(`/spot/${spotId}`)}`);
      return;
    }

    setChecking(true);
    const nearby = await checkSpotProximity(spot);
    setChecking(false);
    if (!nearby.ok) {
      toast.error(nearby.message);
      return;
    }

    const named = settings.showByName;
    const member = {
      id: SELF_ID,
      named,
      name: named ? user?.name : undefined,
      stance: named ? (user?.stance as Stance | undefined) : undefined,
      level: named ? (user?.level as Level | undefined) : undefined,
    };
    try {
      if (session) {
        await joinSession(spotId, member);
      } else {
        await startSession(spotId, member);
      }
    } catch {
      toast.error('Could not start the session. Try again.');
      return;
    }
    toast.success(session ? 'You joined the session' : 'Session started', {
      description: "Tell your crew you're here",
      action: {
        label: 'Share',
        onClick: () => quickShare(spotShare(spot, countRef.current, true)),
      },
    });
  }

  function handleLeave() {
    leaveSession(spotId, SELF_ID);
    toast('You left the session');
  }

  return (
    <div
      aria-hidden={hidden}
      className={cn(
        'fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center gap-2 rounded-full py-2 pl-5 pr-2 shadow-lg transition-[background-color,opacity,transform,visibility] duration-300 lg:hidden',
        hidden && 'invisible translate-y-3 opacity-0',
        count > 0 ? 'on-live bg-accent text-accent-foreground' : 'border bg-surface'
      )}
    >
      <p className="min-w-0 flex-1 truncate font-semibold">
        {count > 0 ? (
          <>
            <span className="type-poster text-xl tabular-nums">{count}</span> skating now
          </>
        ) : (
          'Nobody here yet'
        )}
      </p>
      <ShareButton
        iconOnly
        variant="ghost"
        label={isJoined ? "Tell your crew you're here" : `Share ${spot.name}`}
        payload={() => spotShare(spot, countRef.current, isJoined)}
        className="hover:bg-black/10"
      />
      {ghost ? (
        <Button onClick={() => toggle('ghostMode')}>Turn off ghost</Button>
      ) : isJoined ? (
        <Button onClick={handleLeave}>Leave</Button>
      ) : (
        <Button variant={count > 0 ? 'default' : 'live'} onClick={handleJoin} disabled={checking}>
          {checking ? 'Checking…' : count > 0 ? 'Join' : 'Start session'}
        </Button>
      )}
    </div>
  );
}
