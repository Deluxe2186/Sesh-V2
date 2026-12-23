'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { deleteMyAccount } from '@/lib/account';
import { getBlockedUsers, unblockUser, type BlockedUser } from '@/lib/moderation';
import { useSettings } from '@/lib/settings';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import Segmented from '@/components/ui/segmented';
import { SettingRow, SettingsSection, SwitchRow } from '@/components/settings/parts';
import { getCachedSpotsCount, clearOfflineCache } from '@/lib/offlineCache';
import { updateProfile } from '@/lib/api.client';
import { toast } from 'sonner';
import { replayTour } from '@/lib/tour';
import ShareButton from '@/components/ShareButton';
import NotificationSettings from '@/components/NotificationSettings';
import { inviteShare } from '@/lib/share';

const THEME_MODES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'auto', label: 'Auto' },
] as const;

export default function SettingsPage() {
  const { user, logOut } = useAuth();
  const { settings, update, toggle } = useSettings();
  const router = useRouter();

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [newName, setNewName] = useState('');
  const [showLocationPermissionDialog, setShowLocationPermissionDialog] = useState(false);
  const [cachedSpotsCount, setCachedSpotsCount] = useState(0);

  // Load cached spots count on mount
  useEffect(() => {
    setCachedSpotsCount(getCachedSpotsCount());
  }, []);

  // Load user data for editing
  useEffect(() => {
    if (user) {
      setNewName(user.name);
    }
  }, [user]);

  const { start: nightStart, end: nightEnd } = settings.themeAutoRules.night;
  const hour = new Date().getHours();
  const isNight = hour >= parseInt(nightStart, 10) || hour < parseInt(nightEnd, 10);

  const handleSaveProfile = async () => {
    if (!user) return;
    try {
      const result = await updateProfile({ name: newName });
      if (result.success) {
        setIsEditingProfile(false);
        toast.success('Profile saved');
      } else {
        toast.error(result.error || 'Failed to save profile');
      }
    } catch (error) {
      toast.error('Failed to save profile');
    }
  };

  const handleCancelEdit = () => {
    setNewName(user?.name || '');
    setIsEditingProfile(false);
  };

  const handleAutoJoinToggle = (enabled: boolean) => {
    if (enabled) {
      // Request location permission
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          () => {
            // Permission granted
            toggle('autoJoin');
          },
          (error) => {
            if (error.code === error.PERMISSION_DENIED) {
              // Permission denied - show dialog with instructions
              setShowLocationPermissionDialog(true);
            } else {
              // Other error - still toggle off
              toggle('autoJoin');
            }
          },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 }
        );
      } else {
        // Geolocation not supported
        toggle('autoJoin');
      }
    } else {
      toggle('autoJoin');
    }
  };

  const handleClearCache = () => {
    clearOfflineCache();
    setCachedSpotsCount(0);
    toast.success('Cached data cleared');
  };

  const [blocked, setBlocked] = useState<BlockedUser[]>([]);
  const [blockedLoading, setBlockedLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getBlockedUsers()
      .then((list) => {
        if (!cancelled) setBlocked(list);
      })
      .catch(() => {
        if (!cancelled) setBlocked([]);
      })
      .finally(() => {
        if (!cancelled) setBlockedLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleUnblock = async (person: BlockedUser) => {
    try {
      await unblockUser(person.id);
      setBlocked((current) => current.filter((p) => p.id !== person.id));
      toast.success(`${person.name} unblocked`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not unblock them');
    }
  };

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    if (deleteText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    try {
      await deleteMyAccount();
      await logOut();
      // A full page load, so nothing fetched while logged in is reused.
      window.location.assign('/?deleted=1');
    } catch (error) {
      setDeleting(false);
      toast.error(
        error instanceof Error ? error.message : 'Could not delete your account'
      );
    }
  };

  const handleLogOut = async () => {
    await logOut();
    // A full page load, so nothing fetched while logged in is reused.
    window.location.assign('/login');
  };

  const visibility = settings.ghostMode
    ? 'Nothing. You are hidden and not counted.'
    : settings.showByName
      ? 'Your name, stance and level, in the session list.'
      : 'One more skater in the count, without your name.';

  return (
    <div className="mx-auto w-full min-w-0 max-w-4xl">
      <h1 className="type-poster mb-8 text-[clamp(2.25rem,7vw,4.5rem)] leading-[0.95]">Settings</h1>

      <SettingsSection title="Appearance" description="How Sesh looks on this device.">
        <div className="py-4">
          <Segmented
            label="Theme"
            value={settings.theme}
            onChange={(theme) => update({ theme })}
            options={THEME_MODES}
            className="max-w-sm"
          />
          {settings.theme === 'auto' && (
            <p className="mt-3 text-[15px] text-muted">
              Light in the day, dark from {settings.themeAutoRules.night.start}. Right now it is{' '}
              {isNight ? 'dark' : 'light'}.
            </p>
          )}
        </div>
      </SettingsSection>

      <SettingsSection title="Privacy" description="What others see about you in sessions.">
        <div className="py-4">
          <p className="text-sm text-muted">What others see right now</p>
          <p className="mt-0.5 font-display text-lg font-bold leading-snug" aria-live="polite">
            {visibility}
          </p>
          <p className="mt-1 text-[15px] text-muted">
            Your exact position is never shown to other skaters.
          </p>
        </div>
        <SwitchRow
          title="Ghost mode"
          description="Hide yourself completely. You are not counted in any session."
          checked={settings.ghostMode}
          onChange={() => toggle('ghostMode')}
        />
        <SwitchRow
          title="Show me by name in sessions"
          description="Everyone nearby is counted. Turn this on to be listed with your stance and level."
          checked={settings.showByName}
          onChange={() => toggle('showByName')}
        />
        <SwitchRow
          title="Auto-join sessions near a spot"
          description="Counts you when you are near a spot. Works only while Sesh is open."
          checked={settings.autoJoin}
          onChange={handleAutoJoinToggle}
          disabled={settings.ghostMode}
        />
        <SettingRow
          title="Blocked skaters"
          description={
            blockedLoading
              ? 'Loading…'
              : blocked.length === 0
                ? 'You have not blocked anyone.'
                : 'You will not see them in live sessions.'
          }
        >
          {blocked.length > 0 && (
            <ul className="mt-2 flex flex-col">
              {blocked.map((person) => (
                <li key={person.id} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="min-w-0 break-words text-[15px]">
                    <span className="font-medium">{person.name}</span>
                    {person.handle && <span className="ml-2 text-muted">@{person.handle}</span>}
                  </span>
                  <Button variant="outline" onClick={() => handleUnblock(person)}>
                    Unblock
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </SettingRow>
      </SettingsSection>

      <NotificationSettings />

      <SettingsSection title="Data" description="How much mobile data Sesh uses.">
        <SwitchRow
          title="Low data mode"
          description="Weather loads only when you ask, videos don't preview, and maps don't animate."
          checked={settings.lowDataMode}
          onChange={() => toggle('lowDataMode')}
        />
        <SettingRow
          title="Saved on this device"
          description={`${cachedSpotsCount} spot${cachedSpotsCount !== 1 ? 's' : ''} saved for when you are offline.`}
          action={
            <Button variant="outline" onClick={handleClearCache} disabled={cachedSpotsCount === 0}>
              Clear
            </Button>
          }
        />
      </SettingsSection>

      <SettingsSection title="Account" description="Your details, and signing out.">
        {isEditingProfile ? (
          <form
            className="py-4"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSaveProfile();
            }}
          >
            <Label htmlFor="settings-name" className="mb-2 block text-sm font-semibold">
              Name
            </Label>
            <Input
              id="settings-name"
              autoFocus
              autoComplete="name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <div className="mt-3 flex gap-2">
              <Button type="submit">Save profile</Button>
              <Button type="button" variant="ghost" onClick={handleCancelEdit}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <SettingRow
            title={user?.name ?? ''}
            description={
              <span className="break-all">
                @{user?.handle}
                <br />
                {user?.email}
              </span>
            }
            action={
              <Button variant="outline" onClick={() => setIsEditingProfile(true)}>
                Edit name
              </Button>
            }
          />
        )}
        <SettingRow
          title="Invite skaters"
          description="Sesh works when your crew checks it too. Send them the link."
          action={<ShareButton payload={inviteShare} label="Invite" />}
        />
        <SettingRow
          title="App tour"
          description="A quick walkthrough of the map, live sessions and ghost mode."
          action={
            <Button
              variant="outline"
              onClick={() => {
                replayTour();
                router.push('/explore');
              }}
            >
              Replay
            </Button>
          }
        />
        <SettingRow
          title="Log out"
          description="You can keep browsing spots without an account."
          action={
            <Button variant="outline" onClick={handleLogOut}>
              Log out
            </Button>
          }
        />
        <SettingRow
          title="Delete your account"
          description="Removes your profile, sessions and settings, and cannot be undone. Spots you added stay on the map, without your name."
          action={
            !confirmDelete && (
              <Button
                variant="ghost"
                className="text-destructive hover:bg-destructive/10"
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </Button>
            )
          }
        >
          {confirmDelete && (
            <div className="mt-4">
              <Label htmlFor="confirm-delete" className="mb-2 block text-sm font-semibold">
                Type DELETE to confirm
              </Label>
              <Input
                id="confirm-delete"
                type="text"
                value={deleteText}
                onChange={(e) => setDeleteText(e.target.value)}
                autoComplete="off"
                autoFocus
                placeholder="DELETE"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="destructive"
                  disabled={deleteText.trim().toUpperCase() !== 'DELETE' || deleting}
                  onClick={handleDeleteAccount}
                >
                  {deleting ? 'Deleting…' : 'Delete my account for good'}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setConfirmDelete(false);
                    setDeleteText('');
                  }}
                  disabled={deleting}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </SettingRow>
      </SettingsSection>

      <Dialog open={showLocationPermissionDialog} onOpenChange={setShowLocationPermissionDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Location is blocked</DialogTitle>
            <DialogDescription>
              Auto-join needs your location to know when you are at a spot. Allow location for Sesh
              in your browser settings, then turn this on again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setShowLocationPermissionDialog(false)}>OK</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
