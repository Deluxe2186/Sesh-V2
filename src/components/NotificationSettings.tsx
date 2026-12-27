'use client';

import { Bell, BellRing } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/AuthProvider';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import PushHelpDialog from '@/components/push/PushHelpDialog';
import { getEmailReminders, setEmailReminders } from '@/lib/plans';
import {
  deviceSubscribed,
  enablePush,
  followedSpots,
  getLiveSessionPush,
  pushPermission,
  pushSupport,
  setLiveSessionPush,
  unfollow,
  type EnableResult,
  type FollowedSpot,
  type PushSupport,
} from '@/lib/push';

type DeviceState = Exclude<PushSupport, 'supported'> | 'denied' | 'off' | 'on' | 'checking';

const ENABLE_ERRORS: Partial<Record<EnableResult, string>> = {
  denied: 'Notifications are blocked. Allow them for Sesh in your browser settings.',
  dismissed: 'No problem. Turn this on again whenever you want alerts.',
  unsupported: "This browser can't show notifications.",
  failed: "Couldn't turn on notifications. Try again.",
};

/** Settings card: how Sesh reaches you. */
export default function NotificationSettings() {
  const { user } = useAuth();
  const [emailOn, setEmailOn] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [pushOn, setPushOn] = useState<boolean | null>(null);
  const [device, setDevice] = useState<DeviceState>('checking');
  const [follows, setFollows] = useState<FollowedSpot[] | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const checkDevice = useCallback(async () => {
    const support = pushSupport();
    if (support !== 'supported') {
      setDevice(support);
      return;
    }
    if (pushPermission() === 'denied') {
      setDevice('denied');
      return;
    }
    setDevice((await deviceSubscribed()) ? 'on' : 'off');
  }, []);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    getLiveSessionPush()
      .then((on) => alive && setPushOn(on))
      .catch(() => alive && setPushOn(true));
    followedSpots()
      .then((list) => alive && setFollows(list))
      .catch(() => alive && setFollows([]));
    checkDevice();
    return () => {
      alive = false;
    };
  }, [user, checkDevice]);

  async function turnOnDevice(): Promise<boolean> {
    const result = await enablePush();
    if (result === 'enabled') {
      setDevice('on');
      return true;
    }
    if (result === 'ios-needs-home-screen') setHelpOpen(true);
    else toast.error(ENABLE_ERRORS[result] ?? ENABLE_ERRORS.failed!);
    await checkDevice();
    return false;
  }

  async function togglePush(next: boolean) {
    if (!user) return;
    // Ask for permission first, straight from the tap.
    if (next && device !== 'on') await turnOnDevice();
    setPushOn(next);
    try {
      await setLiveSessionPush(user.id, next);
      toast.success(next ? 'Session alerts on' : 'Session alerts off');
    } catch {
      setPushOn(!next);
      toast.error('Could not save that. Try again.');
    }
  }

  async function handleUnfollow(spot: FollowedSpot) {
    try {
      await unfollow(spot.spotId);
      setFollows((list) => (list ?? []).filter((f) => f.spotId !== spot.spotId));
      toast(`Unfollowed ${spot.name}`);
    } catch {
      toast.error('Could not unfollow. Try again.');
    }
  }

  const deviceText: Record<DeviceState, string> = {
    checking: '',
    on: 'Notifications are on for this device.',
    off: 'Notifications are not on for this device yet.',
    denied: 'Notifications are blocked for Sesh on this device. Allow them in your browser or phone settings.',
    'ios-needs-home-screen':
      'On iPhone, alerts only work after you add Sesh to your home screen and open it from there.',
    unsupported: "This browser can't show notifications. Try Chrome on Android, or Sesh from your iPhone home screen.",
  };

  useEffect(() => {
    if (!user) return;
    let alive = true;
    getEmailReminders()
      .then((on) => alive && setEmailOn(on))
      .catch(() => alive && setEmailOn(true));
    return () => {
      alive = false;
    };
  }, [user]);

  async function toggleEmail(next: boolean) {
    if (!user) return;
    setEmailOn(next);
    setSaving(true);
    try {
      await setEmailReminders(user.id, next);
      toast.success(next ? 'Session reminders on' : 'Session reminders off');
    } catch {
      setEmailOn(!next);
      toast.error('Could not save that. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="rounded-[12px] p-0 card-hover hover-lift-sm stagger-3 animate-fade-in-up">
      <CardHeader className="p-4 sm:p-6">
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-accent" />
          Notifications
        </CardTitle>
        <CardDescription>Choose how Sesh lets you know a session is on.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5 px-4 pb-4 pt-0 sm:space-y-6 sm:px-6 sm:pb-6">
        <div className="-mx-3 flex items-center justify-between gap-4 rounded-lg px-3 py-2 transition-all duration-fast hover:bg-accent/5">
          <div className="min-w-0 flex-1">
            <p className="font-medium">Session reminders by email</p>
            <p className="text-sm text-muted">
              For sessions you planned or said you&apos;re in for: one email about 2 hours
              before, one when it starts{user?.email ? <> (to <span className="break-all">{user.email}</span>)</> : ''}.
            </p>
          </div>
          <Switch
            checked={emailOn ?? true}
            onCheckedChange={toggleEmail}
            disabled={emailOn === null || saving}
            aria-label="Session reminders by email"
            className="shrink-0 press-scale"
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="font-medium">Tell me when someone starts a session at a spot I follow</p>
              <p className="text-sm text-muted">
                A push notification, at most once every 3 hours per spot. It never says who.
              </p>
            </div>
            <Switch
              checked={pushOn ?? true}
              onCheckedChange={togglePush}
              disabled={pushOn === null}
              aria-label="Tell me when someone starts a session at a spot I follow"
              className="shrink-0 press-scale"
            />
          </div>

          {pushOn && device !== 'checking' && (
            <div
              className={`flex flex-wrap items-center gap-3 rounded-[12px] border p-3 text-sm ${
                device === 'on' ? 'border-live/40 text-foreground' : 'text-muted'
              }`}
            >
              <BellRing className={`h-4 w-4 shrink-0 ${device === 'on' ? 'text-live' : 'text-muted'}`} />
              <span className="min-w-0 flex-1">{deviceText[device]}</span>
              {device === 'off' && (
                <Button size="sm" className="press-scale" onClick={turnOnDevice}>
                  Turn on here
                </Button>
              )}
              {device === 'ios-needs-home-screen' && (
                <Button size="sm" variant="outline" className="press-scale" onClick={() => setHelpOpen(true)}>
                  Show me how
                </Button>
              )}
            </div>
          )}

          <div>
            <p className="text-sm font-medium">Spots you follow</p>
            {follows === null ? (
              <div className="mt-2 h-10 animate-pulse rounded-[8px] bg-secondary" />
            ) : follows.length === 0 ? (
              <p className="mt-1 text-sm text-muted">
                None yet. Tap <strong>Follow</strong> on a spot page to get alerts for it.
              </p>
            ) : (
              <ul className="mt-1 divide-y">
                {follows.map((f) => (
                  <li key={f.spotId} className="flex min-h-[44px] items-center gap-3">
                    <Link href={`/spot/${f.spotId}`} className="min-w-0 flex-1 truncate text-sm hover:text-accent">
                      <span className="font-medium">{f.name}</span>
                      {f.area && <span className="text-muted"> · {f.area}</span>}
                    </Link>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-muted hover:text-destructive"
                      onClick={() => handleUnfollow(f)}
                    >
                      Unfollow
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </CardContent>
      <PushHelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </Card>
  );
}
