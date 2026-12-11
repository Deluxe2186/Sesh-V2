'use client';

import { Ghost } from 'lucide-react';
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
import type { Level, Spot, Stance } from '@/types';

// Floating pill above the nav (phones only): live count + Join / Leave.
export default function MobileSessionBar({ spot }: { spot: Spot }) {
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
    <div className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-full border bg-surface/90 py-2 pl-5 pr-2 shadow-lg backdrop-blur-md lg:hidden animate-slide-in-up">
      <div className="mx-auto flex max-w-xl items-center gap-3 animate-stagger-fade-in">
        <div className="flex min-w-0 flex-1 items-center gap-2 text-sm stagger-1 animate-fade-in-up">
          <span
            className={`h-2 w-2 shrink-0 rounded-full transition-all duration-normal ${
              count > 0 ? 'bg-live animate-pulse' : 'bg-muted'
            }`}
          />
          <span className="font-semibold transition-all duration-fast">{count}</span>
          <span className="truncate text-muted">skating now</span>
        </div>
        <ShareButton
          iconOnly
          variant="ghost"
          label={isJoined ? "Tell your crew you're here" : `Share ${spot.name}`}
          payload={() => spotShare(spot, countRef.current, isJoined)}
          className="text-muted hover:text-foreground"
        />
        {ghost ? (
          <Button
            variant="outline"
            className="min-h-[44px] rounded-full press-scale hover-lift stagger-2 animate-fade-in-up"
            onClick={() => toggle('ghostMode')}
          >
            <Ghost className="mr-2 h-4 w-4 transition-transform duration-fast hover:scale-110" />
            Ghost mode off
          </Button>
        ) : isJoined ? (
          <Button
            variant="outline"
            className="min-h-[44px] rounded-full press-scale hover-lift stagger-2 animate-fade-in-up"
            onClick={handleLeave}
          >
            Leave
          </Button>
        ) : (
          <Button
            className="min-h-[44px] rounded-full press-scale hover-lift stagger-2 animate-fade-in-up"
            onClick={handleJoin}
            disabled={checking}
          >
            {checking ? 'Checking...' : count > 0 ? 'Join' : 'Start session'}
          </Button>
        )}
      </div>
    </div>
  );
}