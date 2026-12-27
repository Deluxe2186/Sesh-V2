'use client';

import { Bell, BellRing } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/AuthProvider';
import PushHelpDialog from '@/components/push/PushHelpDialog';
import {
  enablePush,
  follow,
  getLiveSessionPush,
  isFollowing,
  pushPermission,
  pushSupport,
  unfollow,
  type EnableResult,
} from '@/lib/push';
import { cn } from '@/lib/utils';

const FOLLOW_MESSAGES: Record<Exclude<EnableResult, 'enabled' | 'ios-needs-home-screen'>, string> = {
  denied:
    'Notifications are blocked for Sesh. Allow them in your browser settings to get alerts.',
  dismissed: 'Turn on alerts in Settings whenever you want them.',
  unsupported: "This browser can't show notifications. You'll still see sessions in Sesh.",
  failed: "Notifications couldn't be set up. Try again from Settings.",
};

/** "Follow" on a spot page. Asks for notification permission only on tap. */
export default function FollowButton({ spot }: { spot: { id: string; name: string } }) {
  const router = useRouter();
  const { user, ready } = useAuth();
  const [following, setFollowing] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      setFollowing(false);
      return;
    }
    let alive = true;
    isFollowing(spot.id)
      .then((f) => alive && setFollowing(f))
      .catch(() => alive && setFollowing(false));
    return () => {
      alive = false;
    };
  }, [ready, user, spot.id]);

  async function handleFollow() {
    if (!user) {
      toast('Sign in to follow spots');
      router.push(`/login?redirect=${encodeURIComponent(`/spot/${spot.id}`)}`);
      return;
    }
    setBusy(true);
    // Start the permission prompt straight from the tap (Safari requires it),
    // and save the follow at the same time.
    const support = pushSupport();
    const pushResult: Promise<EnableResult> =
      support !== 'supported'
        ? Promise.resolve(support)
        : pushPermission() === 'denied'
          ? Promise.resolve('denied')
          : enablePush();
    try {
      await follow(spot.id);
    } catch {
      setBusy(false);
      toast.error('Could not follow this spot. Try again.');
      return;
    }
    setFollowing(true);
    const result = await pushResult;
    setBusy(false);

    if (result === 'enabled') {
      const alertsOn = await getLiveSessionPush().catch(() => true);
      toast.success(`Following ${spot.name}`, {
        description: alertsOn
          ? "We'll tell you when someone starts a session here."
          : 'Session alerts are off. Turn them on in Settings to get notified.',
      });
    } else if (result === 'ios-needs-home-screen') {
      toast.success(`Following ${spot.name}`);
      setHelpOpen(true);
    } else {
      toast.success(`Following ${spot.name}`, { description: FOLLOW_MESSAGES[result] });
    }
  }

  async function handleUnfollow() {
    setBusy(true);
    try {
      await unfollow(spot.id);
      setFollowing(false);
      toast(`Unfollowed ${spot.name}`);
    } catch {
      toast.error('Could not unfollow. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const Icon = following ? BellRing : Bell;

  return (
    <>
      <button
        type="button"
        onClick={following ? handleUnfollow : handleFollow}
        disabled={busy || following === null}
        aria-pressed={Boolean(following)}
        className={cn(
          'inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-fast press-scale disabled:opacity-60',
          following
            ? 'bg-accent text-accent-foreground'
            : 'border border-accent text-accent hover:bg-accent/10'
        )}
      >
        <Icon className="h-3.5 w-3.5" />
        {following ? 'Following' : 'Follow'}
      </button>
      <PushHelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </>
  );
}
