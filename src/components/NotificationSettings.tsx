'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/AuthProvider';
import { SettingRow, SettingsSection, SwitchRow } from '@/components/settings/parts';
import { Button } from '@/components/ui/button';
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

/** Settings section: how Sesh reaches you. */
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
    <SettingsSection title="Notifications" description="How Sesh tells you a session is on.">
      <SwitchRow
        title="Session reminders by email"
        description={
          <>
            For sessions you planned or said you&apos;re in for: one about 2 hours before, one when
            it starts
            {user?.email ? (
              <>
                {' '}
                (to <span className="break-all">{user.email}</span>)
              </>
            ) : (
              ''
            )}
            .
          </>
        }
        checked={emailOn ?? true}
        onChange={toggleEmail}
        disabled={emailOn === null || saving}
      />
      <SwitchRow
        title="Tell me when someone starts a session at a spot I follow"
        description="A push notification, at most once every 3 hours per spot. It never says who."
        checked={pushOn ?? true}
        onChange={togglePush}
        disabled={pushOn === null}
      >
        {pushOn && device !== 'checking' && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-[16px] bg-secondary px-4 py-3 text-[15px]">
            <span className="min-w-0 flex-1 basis-48">{deviceText[device]}</span>
            {device === 'off' && <Button onClick={turnOnDevice}>Turn on here</Button>}
            {device === 'ios-needs-home-screen' && (
              <Button onClick={() => setHelpOpen(true)}>Show me how</Button>
            )}
          </div>
        )}
      </SwitchRow>
      <SettingRow
        title="Spots you follow"
        description={
          follows?.length === 0 ? 'None yet. Tap Follow on a spot page to get alerts for it.' : undefined
        }
      >
        {follows === null ? (
          <div className="shimmer mt-2 h-10 rounded-[10px]" />
        ) : (
          follows.length > 0 && (
            <ul className="mt-1 flex flex-col">
              {follows.map((f) => (
                <li key={f.spotId} className="flex items-center gap-3 py-0.5">
                  <Link
                    href={`/spot/${f.spotId}`}
                    className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 text-[15px] hover:underline"
                  >
                    <span className="truncate font-medium">{f.name}</span>
                    {f.area && <span className="shrink-0 text-muted">{f.area}</span>}
                  </Link>
                  <Button
                    variant="ghost"
                    aria-label={`Unfollow ${f.name}`}
                    className="-mr-3 text-muted"
                    onClick={() => handleUnfollow(f)}
                  >
                    Unfollow
                  </Button>
                </li>
              ))}
            </ul>
          )
        )}
      </SettingRow>
      <PushHelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </SettingsSection>
  );
}
