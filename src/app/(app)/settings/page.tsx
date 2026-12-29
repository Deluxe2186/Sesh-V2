'use client';

import { useEffect, useState } from 'react';
import { Sun, Moon, Monitor, User, LogOut, Shield, Wifi, WifiOff, Trash2, Save, Settings as SettingsIcon, AlertTriangle, Compass } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { deleteMyAccount } from '@/lib/account';
import { getBlockedUsers, unblockUser, type BlockedUser } from '@/lib/moderation';
import { useSettings } from '@/lib/settings';
import type { User as UserType } from '@/types';
import type { SeshUser } from '@/lib/auth';

// Extended user type for editing that includes email
interface EditableUser {
  name: string;
  email: string;
}
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '@/components/ui/toggle-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { getCachedSpotsCount, clearOfflineCache } from '@/lib/offlineCache';
import { updateProfile } from '@/lib/api.client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { replayTour } from '@/lib/tour';
import ShareButton from '@/components/ShareButton';
import NotificationSettings from '@/components/NotificationSettings';
import { inviteShare } from '@/lib/share';
import CookieSettingsButton from '@/components/consent/CookieSettingsButton';

const THEME_MODES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'auto', label: 'Auto', icon: Monitor },
] as const;

const TIME_RULES = [
  { key: 'day', label: 'Day', time: '06:00–11:59', theme: 'Light' },
  { key: 'noon', label: 'Noon', time: '12:00–17:59', theme: 'Light' },
  { key: 'night', label: 'Night', time: '18:00–05:59', theme: 'Dark' },
] as const;

function getCurrentTimePeriod(autoRules: { day: { start: string; end: string }; noon: { start: string; end: string }; night: { start: string; end: string } }) {
  const now = new Date();
  const hours = now.getHours();

  const nightStart = parseInt(autoRules.night.start.split(':')[0], 10);
  const nightEnd = parseInt(autoRules.night.end.split(':')[0], 10);
  const dayStart = parseInt(autoRules.day.start.split(':')[0], 10);
  const dayEnd = parseInt(autoRules.day.end.split(':')[0], 10);
  const noonStart = parseInt(autoRules.noon.start.split(':')[0], 10);
  const noonEnd = parseInt(autoRules.noon.end.split(':')[0], 10);

  // Check if current hour is in night period (spans midnight)
  const isNight = hours >= 18 || hours < 6; // Default fallback
  // Actually use the configured night start/end
  const actualNightStart = parseInt(autoRules.night.start.split(':')[0], 10);
  const actualNightEnd = parseInt(autoRules.night.end.split(':')[0], 10);
  const isNightActual = hours >= actualNightStart || hours < actualNightEnd;

  const actualDayStart = parseInt(autoRules.day.start.split(':')[0], 10);
  const actualDayEnd = parseInt(autoRules.day.end.split(':')[0], 10);
  const actualNoonStart = parseInt(autoRules.noon.start.split(':')[0], 10);
  const actualNoonEnd = parseInt(autoRules.noon.end.split(':')[0], 10);

  let period: 'day' | 'noon' | 'night';
  if (isNightActual) {
    period = 'night';
  } else if (hours >= actualDayStart && hours <= actualDayEnd) {
    period = 'day';
  } else if (hours >= actualNoonStart && hours <= actualNoonEnd) {
    period = 'noon';
  } else {
    period = 'day'; // Default fallback
  }

  return { period, theme: { day: 'Light', noon: 'Light', night: 'Dark' }[period] };
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function SettingsPage() {
  const { user, logOut } = useAuth();
  const { settings, update, toggle } = useSettings();
  const router = useRouter();

  const [editableUser, setEditableUser] = useState<EditableUser>({
  name: '',
  email: '',
});
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [newEmail, setNewEmail] = useState('');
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
      setEditableUser({
        name: user.name,
        email: user.email || '',
      });
      setNewName(user.name);
      setNewEmail(user.email || '');
    }
  }, [user]);

  // Current time period for Auto theme
  const currentPeriod = getCurrentTimePeriod(settings.themeAutoRules);

  const handleSaveProfile = async () => {
    if (!user) return;
    try {
      const result = await updateProfile({ name: newName });
      if (result.success) {
        setEditableUser({
          name: newName,
          email: newEmail,
        });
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
    setEditableUser({
      name: user?.name || '',
      email: user?.email || '',
    });
    setNewName(user?.name || '');
    setNewEmail(user?.email || '');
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

  const getPrivacyPreview = () => {
    if (settings.ghostMode) {
      return {
        title: 'Nothing. You are hidden and not counted.',
        description: 'Ghost mode is on. You won\'t appear in any session lists or headcounts.',
        variant: 'destructive' as const,
      };
    }
    if (settings.showByName) {
      return {
        title: 'Your initials, stance and level appear in the session list.',
        description: 'Other skaters nearby can see who you are.',
        variant: 'default' as const,
      };
    }
    return {
      title: 'You are counted in the headcount, but not named.',
      description: 'Others see a headcount increase but not your identity.',
      variant: 'secondary' as const,
    };
  };

  const privacyPreview = getPrivacyPreview();

  return (
    <div className="mx-auto w-full max-w-3xl min-w-0 space-y-4 sm:space-y-6 animate-stagger-fade-in">
      {/* Header */}
      <div className="stagger-1 animate-fade-in-up">
        <h1 className="text-2xl font-bold font-display">Settings</h1>
        <p className="mt-1 text-sm text-muted">
          Manage your appearance, privacy, data usage, and account.
        </p>
      </div>

      {/* APPEARANCE Card */}
      <Card className="rounded-[12px] p-0 card-hover hover-lift-sm stagger-2 animate-fade-in-up">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="flex items-center gap-2 stagger-1 animate-fade-in-up">
            <SettingsIcon className="h-5 w-5 text-accent transition-transform duration-fast hover:rotate-90" />
            Appearance
          </CardTitle>
          <CardDescription className="stagger-2 animate-fade-in-up">
            Choose how Sesh looks on your device.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 px-4 pb-4 pt-0 sm:space-y-6 sm:px-6 sm:pb-6">
          {/* Theme Selector */}
          <div className="stagger-3 animate-fade-in-up">
            <Label className="text-sm font-medium mb-3 block">Theme</Label>
            <ToggleGroup
              type="single"
              value={settings.theme}
              onValueChange={(value) => update({ theme: value as 'light' | 'dark' | 'auto' })}
              className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto"
            >
              {THEME_MODES.map((mode, index) => (
                <ToggleGroupItem
                  key={mode.value}
                  value={mode.value}
                  className="flex min-w-0 items-center justify-center gap-1.5 px-2 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground press-scale transition-all duration-fast stagger-1 animate-fade-in-up sm:gap-2 sm:px-3"
                  style={{ animationDelay: `${index * 60}ms` }}
                >
                  <mode.icon className="h-4 w-4 shrink-0 transition-transform duration-fast hover:scale-110" />
                  <span className="truncate">{mode.label}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>

            {/* Auto Theme Rules - shown when Auto is selected */}
            {settings.theme === 'auto' && (
              <div className="mt-3 rounded-lg border bg-secondary p-4 space-y-3 stagger-4 animate-fade-in-up">
                <div className="flex flex-wrap items-center justify-between gap-2 stagger-1 animate-fade-in-up">
                  <span className="text-sm font-medium">Auto rules</span>
                  <Badge variant="outline" className="max-w-full text-xs press-scale">
                    Right now: {currentPeriod.period.charAt(0).toUpperCase() + currentPeriod.period.slice(1)}, using {currentPeriod.theme}
                  </Badge>
                </div>
                <div className="grid gap-2 stagger-2 animate-fade-in-up">
                  {TIME_RULES.map((rule, index) => {
                    const ruleConfig = settings.themeAutoRules[rule.key as keyof typeof settings.themeAutoRules];
                    const isCurrent = currentPeriod.period === rule.key;
                    return (
                      <div
                        key={rule.key}
                        className={cn(
                          'flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg p-3 text-sm transition-all duration-fast press-scale',
                          isCurrent ? 'bg-accent/10 border-accent' : 'bg-background hover:bg-accent/5'
                        )}
                        style={{ animationDelay: `${index * 50}ms` }}
                      >
                        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="w-12 shrink-0 font-medium sm:w-16">{rule.label}</span>
                          <span className="whitespace-nowrap text-muted">{rule.time}</span>
                          <Badge variant="outline" className="shrink-0 text-xs press-scale">
                            {rule.theme}
                          </Badge>
                        </div>
                        {isCurrent && (
                          <div className="flex shrink-0 items-center gap-1 text-accent text-xs stagger-1 animate-fade-in-up">
                            <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
                            Active
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-muted stagger-3 animate-fade-in-up">
                  Auto switches theme based on time of day. Edit the time ranges in the theme config if needed.
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* PRIVACY Card */}
      <Card className="rounded-[12px] p-0 card-hover hover-lift-sm stagger-3 animate-fade-in-up">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="flex items-center gap-2 stagger-1 animate-fade-in-up">
            <Shield className="h-5 w-5 text-accent transition-transform duration-fast hover:scale-110" />
            Privacy
          </CardTitle>
          <CardDescription className="stagger-2 animate-fade-in-up">
            Control what others can see about you in sessions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 px-4 pb-4 pt-0 sm:space-y-6 sm:px-6 sm:pb-6">
          {/* Cookies and storage */}
          <div className="-mx-3 flex items-center justify-between gap-4 rounded-lg px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="font-medium">Cookies and storage</p>
              <p className="text-sm text-muted">
                See what Sesh uses and change your choice.
              </p>
            </div>
            <CookieSettingsButton className="min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-semibold hover:bg-surface-elevated" />
          </div>

          {/* Ghost Mode */}
          <div className="-mx-3 flex items-center justify-between gap-4 stagger-1 animate-fade-in-up transition-all duration-fast hover:bg-accent/5 rounded-lg px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="font-medium">Ghost mode</p>
              <p className="text-sm text-muted">
                Hide yourself completely. You are not counted in any session.
              </p>
            </div>
            <Switch
              checked={settings.ghostMode}
              onCheckedChange={() => toggle('ghostMode')}
              aria-label="Ghost mode"
              className="shrink-0 press-scale"
            />
          </div>

          {/* Show by Name */}
          <div className="-mx-3 flex items-center justify-between gap-4 stagger-2 animate-fade-in-up transition-all duration-fast hover:bg-accent/5 rounded-lg px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="font-medium">Show me by name in sessions</p>
              <p className="text-sm text-muted">
                Everyone nearby is counted. Turn this on to appear in the list with your initials, stance and level.
              </p>
            </div>
            <Switch
              checked={settings.showByName}
              onCheckedChange={() => toggle('showByName')}
              aria-label="Show me by name in sessions"
              className="shrink-0 press-scale"
            />
          </div>

          {/* Auto-join Sessions */}
          <div className="-mx-3 flex items-center justify-between gap-4 stagger-3 animate-fade-in-up transition-all duration-fast hover:bg-accent/5 rounded-lg px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="font-medium">Auto-join sessions near a spot</p>
              <p className="text-sm text-muted">
                Counts you automatically when you are near a spot. Works only while Sesh is open. Sessions always end once Sesh sees you have left.
              </p>
            </div>
            <Switch
              checked={settings.autoJoin}
              onCheckedChange={handleAutoJoinToggle}
              disabled={settings.ghostMode}
              aria-label="Auto-join sessions near a spot"
              className="shrink-0 press-scale"
            />
          </div>

          {/* Nearby reminder */}
          <div className="-mx-3 flex items-center justify-between gap-4 stagger-3 animate-fade-in-up transition-all duration-fast hover:bg-accent/5 rounded-lg px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="font-medium">Remind me when I&apos;m at a spot</p>
              <p className="text-sm text-muted">
                {settings.autoJoin
                  ? 'Not needed while auto-join is on.'
                  : 'Asks if you want to start a session. You are only counted if you tap yes. Works only while Sesh is open and location is allowed.'}
              </p>
            </div>
            <Switch
              checked={settings.nearbyNudge}
              onCheckedChange={() => toggle('nearbyNudge')}
              disabled={settings.ghostMode || settings.autoJoin}
              aria-label="Remind me when I'm at a spot"
              className="shrink-0 press-scale"
            />
          </div>

          {/* What Others Can See Preview */}
          <div className="rounded-lg border bg-surface p-4 stagger-4 animate-fade-in-up transition-all duration-fast hover:border-accent/30">
            <p className="text-sm font-medium mb-3">What others can see</p>
            <div className={cn(
              'rounded-lg p-3 text-sm transition-all duration-fast',
              privacyPreview.variant === 'destructive' && 'bg-destructive/10 text-foreground border border-destructive/40',
              privacyPreview.variant === 'default' && 'bg-accent/10 text-foreground border border-accent/40',
              privacyPreview.variant === 'secondary' && 'bg-secondary text-foreground border border-border'
            )}>
              <p className="font-medium">{privacyPreview.title}</p>
              <p className="mt-1 text-xs text-muted">{privacyPreview.description}</p>
            </div>
            <p className="mt-3 text-xs text-muted">
              Your exact position is never shown to other skaters.
            </p>
          </div>

          {/* Blocked skaters */}
          <div className="border-t pt-4">
            <p className="font-medium">Blocked skaters</p>
            <p className="mt-1 text-sm text-muted">
              You will not see them in live sessions.
            </p>

            {blockedLoading ? (
              <p className="mt-3 text-sm text-muted">Loading…</p>
            ) : blocked.length === 0 ? (
              <p className="mt-3 text-sm text-muted">You have not blocked anyone.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {blocked.map((person) => (
                  <li
                    key={person.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
                  >
                    <span className="min-w-0 break-words">
                      <span className="font-medium">{person.name}</span>
                      {person.handle && (
                        <span className="ml-2 text-sm text-muted">@{person.handle}</span>
                      )}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full press-scale"
                      onClick={() => handleUnblock(person)}
                    >
                      Unblock
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>

      <NotificationSettings />

      {/* DATA Card */}
      <Card className="rounded-[12px] p-0 card-hover hover-lift-sm stagger-4 animate-fade-in-up">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="flex items-center gap-2 stagger-1 animate-fade-in-up">
            <Wifi className="h-5 w-5 text-accent transition-transform duration-fast hover:scale-110" />
            Data
          </CardTitle>
          <CardDescription className="stagger-2 animate-fade-in-up">
            Control how Sesh uses your mobile data.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 px-4 pb-4 pt-0 sm:space-y-6 sm:px-6 sm:pb-6">
          {/* Low Data Mode */}
          <div className="-mx-3 flex items-center justify-between gap-4 stagger-1 animate-fade-in-up transition-all duration-fast hover:bg-accent/5 rounded-lg px-3 py-2">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary transition-transform duration-fast hover:scale-110">
                <WifiOff className="h-5 w-5 text-muted" />
              </div>
              <div className="min-w-0">
                <p className="font-medium">Low data mode</p>
                <p className="text-sm text-muted">
                  Weather only loads when you ask for it, and heatmap animations are turned off.
                </p>
              </div>
            </div>
            <Switch
              checked={settings.lowDataMode}
              onCheckedChange={() => toggle('lowDataMode')}
              aria-label="Low data mode"
              className="shrink-0 press-scale"
            />
          </div>

          {/* When low data mode is on, show what it affects */}
          {settings.lowDataMode && (
            <div className="rounded-lg bg-accent/10 border border-accent/20 p-4 space-y-2 stagger-2 animate-fade-in-up">
              <p className="text-sm font-medium text-accent">Low data mode is active</p>
              <ul className="text-sm text-muted space-y-1 pl-4 list-disc animate-stagger-fade-in">
                <li className="stagger-1 animate-fade-in-up">Weather shows &quot;Load weather&quot; button instead of auto-fetching</li>
                <li className="stagger-2 animate-fade-in-up">Heatmap animations are turned off</li>
              </ul>
            </div>
          )}

          {/* Saved on this Device */}
          <div className="flex flex-col items-start gap-3 border-t pt-4 stagger-3 animate-fade-in-up sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <p className="font-medium">Saved on this device</p>
              <p className="text-sm text-muted">
                {cachedSpotsCount} spot{cachedSpotsCount !== 1 ? 's' : ''} cached for offline access.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleClearCache}
              disabled={cachedSpotsCount === 0}
              className="shrink-0 rounded-full press-scale hover-lift"
            >
              <Trash2 className="mr-2 h-4 w-4 transition-transform duration-fast hover:rotate-12" />
              Clear saved data
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ACCOUNT Card */}
      <Card className="rounded-[12px] p-0 card-hover hover-lift-sm stagger-5 animate-fade-in-up">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="flex items-center gap-2 stagger-1 animate-fade-in-up">
            <User className="h-5 w-5 text-accent transition-transform duration-fast hover:scale-110" />
            Account
          </CardTitle>
          <CardDescription className="stagger-2 animate-fade-in-up">
            Manage your profile and sign out.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 px-4 pb-4 pt-0 sm:space-y-6 sm:px-6 sm:pb-6">
          {/* Profile Info */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 stagger-1 animate-fade-in-up">
            <Avatar className="h-14 w-14 shrink-0 sm:h-16 sm:w-16 transition-transform duration-fast hover:scale-105 press-scale">
              <AvatarFallback className="text-2xl font-bold bg-accent text-accent-foreground">
                {user ? getInitials(user.name) : '?'}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              {isEditingProfile ? (
                <>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="text-xl font-bold font-display bg-transparent border-none outline-none focus:ring-2 focus:ring-accent rounded px-1 w-full transition-all duration-fast"
                  />
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="mt-1 text-sm text-muted bg-transparent border-none outline-none focus:ring-2 focus:ring-accent rounded px-1 w-full transition-all duration-fast"
                  />
                </>
              ) : (
                <>
                  <h2 className="truncate text-xl font-bold font-display">{user?.name}</h2>
                  <p className="truncate text-sm text-muted">@{user?.handle}</p>
                </>
              )}
            </div>
            <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
              {isEditingProfile ? (
                <>
                  <Button variant="outline" size="sm" onClick={handleCancelEdit} className="press-scale">
                    Cancel
                  </Button>
                  <Button size="sm" onClick={handleSaveProfile} className="press-scale hover-lift">
                    <Save className="mr-2 h-4 w-4 transition-transform duration-fast hover:rotate-90" />
                    Save
                  </Button>
                </>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setIsEditingProfile(true)} className="press-scale hover-lift">
                  Edit profile
                </Button>
              )}
            </div>
          </div>

          {/* Username and Email */}
          {!isEditingProfile && (
            <div className="-mx-3 grid gap-1 sm:grid-cols-2 sm:gap-4 stagger-2 animate-fade-in-up">
              <div className="transition-all duration-fast hover:bg-accent/5 rounded-lg p-3">
                <Label className="text-sm text-muted">Username</Label>
                <p className="mt-1 break-all font-medium text-muted">@{user?.handle}</p>
              </div>
              <div className="transition-all duration-fast hover:bg-accent/5 rounded-lg p-3">
                <Label className="text-sm text-muted">Email</Label>
                <p className="mt-1 break-all font-medium">{user?.email}</p>
              </div>
            </div>
          )}

          {/* Invite */}
          <div className="flex flex-col items-start gap-3 border-t pt-4 stagger-3 animate-fade-in-up sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <p className="font-medium">Invite skaters</p>
              <p className="text-sm text-muted">
                Sesh works when your crew checks it too. Send them the link.
              </p>
            </div>
            <ShareButton payload={inviteShare} label="Invite" size="sm" className="shrink-0 hover-lift" />
          </div>

          {/* App tour */}
          <div className="flex flex-col items-start gap-3 border-t pt-4 stagger-3 animate-fade-in-up sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <p className="font-medium">App tour</p>
              <p className="text-sm text-muted">
                A quick walkthrough of the map, live sessions and ghost mode.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                replayTour();
                router.push('/explore');
              }}
              className="shrink-0 rounded-full press-scale hover-lift"
            >
              <Compass className="mr-2 h-4 w-4" />
              Replay tour
            </Button>
          </div>

          {/* Log Out */}
          <div className="pt-4 border-t stagger-3 animate-fade-in-up">
            <Button
              variant="destructive"
              className="w-full rounded-full press-scale hover-lift"
              onClick={handleLogOut}
            >
              <LogOut className="mr-2 h-4 w-4 transition-transform duration-fast hover:-translate-x-1" />
              Log out
            </Button>
          </div>

          {/* Delete account */}
          <div className="rounded-[12px] border border-destructive/30 bg-destructive/5 p-4 stagger-4 animate-fade-in-up">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">Delete your account</p>
                <p className="mt-1 text-sm text-muted">
                  This removes your profile, your sessions and your settings, and cannot be
                  undone. Spots you added stay on the map for other skaters, without your name.
                </p>

                {!confirmDelete ? (
                  <Button
                    variant="outline"
                    className="mt-4 min-h-[44px] rounded-full border-destructive/40 text-destructive press-scale hover:bg-destructive/10"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete account
                  </Button>
                ) : (
                  <div className="mt-4 space-y-3">
                    <Label htmlFor="confirm-delete" className="text-sm">
                      Type DELETE to confirm
                    </Label>
                    <input
                      id="confirm-delete"
                      type="text"
                      value={deleteText}
                      onChange={(e) => setDeleteText(e.target.value)}
                      autoComplete="off"
                      className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-destructive"
                      placeholder="DELETE"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="destructive"
                        className="min-h-[44px] rounded-full press-scale"
                        disabled={deleteText.trim().toUpperCase() !== 'DELETE' || deleting}
                        onClick={handleDeleteAccount}
                      >
                        {deleting ? 'Deleting…' : 'Delete my account for good'}
                      </Button>
                      <Button
                        variant="ghost"
                        className="min-h-[44px] rounded-full press-scale"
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
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}