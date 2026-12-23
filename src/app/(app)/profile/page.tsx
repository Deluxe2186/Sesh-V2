'use client';

import { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { formatDuration } from '@/lib/time';
import { getSpots, getCurrentUser, updateProfile, getRecentSessions, getProfileStats } from '@/lib/api.client';
import type { ProfileStats } from '@/lib/api.client';
import type { Spot, Obstacle } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Segmented from '@/components/ui/segmented';
import SpotLine from '@/components/line/SpotLine';
import ObstacleGlyph from '@/components/line/ObstacleGlyph';
import ObstaclePicker from '@/components/line/ObstaclePicker';
import SpotThumb from '@/components/SpotThumb';
import { toast } from 'sonner';

const STANCES: { value: 'Regular' | 'Goofy'; label: string }[] = [
  { value: 'Regular', label: 'Regular' },
  { value: 'Goofy', label: 'Goofy' },
];

const LEVELS: { value: 'Beginner' | 'Intermediate' | 'Advanced'; label: string }[] = [
  { value: 'Beginner', label: 'Beginner' },
  { value: 'Intermediate', label: 'Intermediate' },
  { value: 'Advanced', label: 'Advanced' },
];

export default function ProfilePage() {
  const { user } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [recommendedSpots, setRecommendedSpots] = useState<Spot[]>([]);
  const [recentSessions, setRecentSessions] = useState<{
    spotName: string;
    area: string;
    date: string;
    durationMin: number;
  }[]>([]);
  const [profileStats, setProfileStats] = useState<ProfileStats>({
    sessionHours: 0,
    spotsVisited: 0,
    spotsAdded: 0,
    sessionsJoined: 0,
  });
  const [notifyWeekly, setNotifyWeekly] = useState(false);
  const [notifyCosmetics, setNotifyCosmetics] = useState(false);
  const [editableUser, setEditableUser] = useState<{
    name: string;
    stance: 'Regular' | 'Goofy';
    level: 'Beginner' | 'Intermediate' | 'Advanced';
    preferredObstacles: Obstacle[];
  }>({
    name: '',
    stance: 'Regular',
    level: 'Beginner',
    preferredObstacles: [],
  });
  const [fullUser, setFullUser] = useState<{
    id: string;
    name: string;
    handle: string;
    stance: 'Regular' | 'Goofy';
    level: 'Beginner' | 'Intermediate' | 'Advanced';
    preferredObstacles: Obstacle[];
  } | null>(null);

  // Early members: the first 50 signups get a badge (profiles.member_number)
  const [memberNumber, setMemberNumber] = useState<number | null>(null);
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    createClient()
      .from('profiles')
      .select('member_number')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setMemberNumber(data?.member_number ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Load spots and user data
  useEffect(() => {
    async function loadData() {
      const spotsData = await getSpots();

      // Get full user data from API
      const fullUserData = await getCurrentUser();
      setFullUser(fullUserData);

      // Generate recommended spots based on user's preferred obstacles
      if (fullUserData) {
        const userSpots = spotsData.filter((spot) =>
          spot.obstacles.some((obs) => fullUserData.preferredObstacles?.includes(obs))
        );
        // Filter out spots the user has "visited" (simulated - using spots from submissions or recent sessions)
        // For now, just take first 3 matching spots
        setRecommendedSpots(userSpots.slice(0, 3));
      } else {
        setRecommendedSpots([]);
      }

      // Fetch real recent sessions and counters from Supabase
      if (fullUserData) {
        setProfileStats(await getProfileStats(fullUserData.id));

        const recentSessionsData = await getRecentSessions(fullUserData.id);
        setRecentSessions(
          recentSessionsData.map((s) => ({
            spotName: s.spotName || 'Unknown Spot',
            area: s.area || '',
            date: new Date(s.date).toLocaleDateString(),
            durationMin: s.durationMin,
          }))
        );
      }

      // Load notification preferences from localStorage
      if (typeof window !== 'undefined') {
        const notifyWeeklyStr = localStorage.getItem('notify-weekly-challenges');
        const notifyCosmeticsStr = localStorage.getItem('notify-cosmetics');
        setNotifyWeekly(notifyWeeklyStr === 'true');
        setNotifyCosmetics(notifyCosmeticsStr === 'true');
      }
    }
    loadData();
  }, [user]);

  const handleSaveProfile = async () => {
    const result = await updateProfile({
      name: editableUser.name,
      stance: editableUser.stance,
      level: editableUser.level,
      preferred_obstacles: editableUser.preferredObstacles,
    });
    if (result.success) {
      toast.success('Profile saved');
      // Refresh user data
      const freshUser = await getCurrentUser();
      if (freshUser) setFullUser(freshUser);
      setIsEditing(false);
    } else {
      toast.error(result.error || 'Failed to save profile');
    }
  };

  const handleCancelEdit = () => {
    setEditableUser({
      name: '',
      stance: 'Regular',
      level: 'Beginner',
      preferredObstacles: [],
    });
    setIsEditing(false);
  };

  const handleEdit = () => {
    setEditableUser({
      name: fullUser?.name || '',
      stance: fullUser?.stance || 'Regular',
      level: fullUser?.level || 'Beginner',
      preferredObstacles: fullUser?.preferredObstacles || [],
    });
    setIsEditing(true);
  };

  const handleObstacleToggle = (obstacle: Obstacle) => {
    const current = editableUser.preferredObstacles || [];
    if (current.includes(obstacle)) {
      setEditableUser({
        ...editableUser,
        preferredObstacles: current.filter((o) => o !== obstacle),
      });
    } else {
      setEditableUser({
        ...editableUser,
        preferredObstacles: [...current, obstacle],
      });
    }
  };

  const handleStanceChange = (value: 'Regular' | 'Goofy') => {
    setEditableUser({ ...editableUser, stance: value });
  };

  const handleLevelChange = (value: 'Beginner' | 'Intermediate' | 'Advanced') => {
    setEditableUser({ ...editableUser, level: value });
  };

  const handleNotifyToggle = (key: 'notifyWeekly' | 'notifyCosmetics', value: boolean) => {
    if (key === 'notifyWeekly') {
      setNotifyWeekly(value);
      localStorage.setItem('notify-weekly-challenges', String(value));
    } else {
      setNotifyCosmetics(value);
      localStorage.setItem('notify-cosmetics', String(value));
    }
    toast(value ? "We'll let you know" : 'Turned off');
  };

  // Real counters from the user's own sessions and spots. Zero until they skate.
  const stats = [
    { label: 'hours in sessions', value: String(profileStats.sessionHours) },
    { label: 'sessions joined', value: String(profileStats.sessionsJoined) },
    { label: 'spots visited', value: String(profileStats.spotsVisited) },
    { label: 'spots added', value: String(profileStats.spotsAdded) },
  ];

  const shownObstacles = isEditing
    ? editableUser.preferredObstacles
    : fullUser?.preferredObstacles ?? [];
  const facts = [
    `@${user?.handle ?? ''}`,
    fullUser?.stance,
    fullUser?.level,
    memberNumber !== null && memberNumber <= 50 ? `Early member #${memberNumber}` : null,
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-5xl">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="type-poster break-words text-[clamp(2.25rem,7vw,4.5rem)] leading-[0.95]">
            {fullUser?.name || user?.name}
          </h1>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-base text-muted">
            {facts.map((fact) => (
              <li key={fact as string}>{fact}</li>
            ))}
          </ul>
        </div>
        {!isEditing && (
          <Button variant="outline" onClick={handleEdit} className="self-start sm:self-auto">
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Edit profile
          </Button>
        )}
      </header>

      {/* Your own line, drawn from the obstacles you like. */}
      {shownObstacles.length > 0 && (
        <SpotLine obstacles={shownObstacles} labels draw className="-mx-4 mt-8 lg:mx-0" />
      )}

      {isEditing ? (
        <form
          className="mt-10 rounded-[28px] border bg-surface p-5 sm:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSaveProfile();
          }}
        >
          <h2 className="font-display text-xl font-bold">Edit profile</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="profile-name" className="mb-2 block text-sm font-semibold">
                Name
              </label>
              <Input
                id="profile-name"
                autoComplete="name"
                value={editableUser.name}
                onChange={(e) => setEditableUser({ ...editableUser, name: e.target.value })}
              />
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold" aria-hidden="true">
                Stance
              </p>
              <Segmented
                label="Stance"
                value={editableUser.stance}
                onChange={handleStanceChange}
                options={STANCES}
              />
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold" aria-hidden="true">
                Level
              </p>
              <Segmented
                label="Level"
                value={editableUser.level}
                onChange={handleLevelChange}
                options={LEVELS}
              />
            </div>
            <div className="sm:col-span-2">
              <p id="profile-obstacles" className="mb-2 text-sm font-semibold">
                What do you like to skate?
              </p>
              <ObstaclePicker
                labelledBy="profile-obstacles"
                value={editableUser.preferredObstacles}
                onToggle={handleObstacleToggle}
                className="sm:grid-cols-5 lg:grid-cols-9"
              />
            </div>
          </div>
          <div className="mt-8 flex gap-2">
            <Button type="submit">Save profile</Button>
            <Button type="button" variant="ghost" onClick={handleCancelEdit}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <dl className="mt-10 grid grid-cols-2 gap-y-6 border-y py-6 sm:grid-cols-4 sm:divide-x">
          {stats.map((stat) => (
            <div key={stat.label} className="flex flex-col-reverse sm:px-6 sm:first:pl-0">
              <dt className="mt-1 text-sm text-muted">{stat.label}</dt>
              <dd className="type-poster text-[40px] leading-none tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <section aria-labelledby="recommended-heading" className="mt-12">
        <h2 id="recommended-heading" className="font-display text-xl font-bold">
          Spots you might like
        </h2>
        {recommendedSpots.length > 0 ? (
          <ul className="mt-4 grid gap-x-5 gap-y-8 sm:grid-cols-3">
            {recommendedSpots.map((spot) => {
              const matches = spot.obstacles.filter((o) =>
                fullUser?.preferredObstacles?.includes(o)
              );
              return (
                <li key={spot.id}>
                  <Link href={`/spot/${spot.id}`} className="group block rounded-[24px]">
                    <SpotThumb spot={spot} className="aspect-[4/3] w-full rounded-[24px]" />
                    <span className="mt-3 block truncate text-lg font-semibold leading-snug group-hover:underline group-hover:underline-offset-4">
                      {spot.name}
                    </span>
                    <span className="block text-[15px] text-muted">{spot.area}</span>
                    <span className="mt-1.5 flex items-center gap-2 text-[15px]">
                      <ObstacleGlyph obstacle={matches[0]} />
                      {matches.join(', ')}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 max-w-prose text-[15px] text-muted">
            Pick the obstacles you like in Edit profile, and spots that have them show up here.
          </p>
        )}
      </section>

      <section aria-labelledby="recent-heading" className="mt-12">
        <h2 id="recent-heading" className="font-display text-xl font-bold">
          Recent sessions
        </h2>
        {recentSessions.length > 0 ? (
          <ul className="mt-2 divide-y">
            {recentSessions.map((session, i) => (
              <li key={i} className="flex items-center justify-between gap-4 py-3.5">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{session.spotName}</span>
                  <span className="block truncate text-sm text-muted">{session.area}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold tabular-nums">
                    {formatDuration(session.durationMin)}
                  </span>
                  <span className="block text-sm text-muted">{session.date}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 max-w-prose text-[15px] text-muted">
            Sessions you join show up here.{' '}
            <Link href="/explore" className="font-semibold text-foreground underline underline-offset-4">
              Find one
            </Link>
          </p>
        )}
      </section>

      <section aria-labelledby="soon-heading" className="mt-12">
        <h2 id="soon-heading" className="font-display text-xl font-bold">
          Coming soon
        </h2>
        <ul className="mt-2 divide-y">
          <SoonRow
            title="Weekly challenges"
            body="Land the trick of the week and win prizes from brands"
            pressed={notifyWeekly}
            onChange={(value) => handleNotifyToggle('notifyWeekly', value)}
          />
          <SoonRow
            title="Avatar and board customization"
            body="Earn cosmetics through session hours"
            pressed={notifyCosmetics}
            onChange={(value) => handleNotifyToggle('notifyCosmetics', value)}
          />
        </ul>
      </section>
    </div>
  );
}

function SoonRow({
  title,
  body,
  pressed,
  onChange,
}: {
  title: string;
  body: string;
  pressed: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <li className="flex items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        <p className="text-[15px] text-muted">{body}</p>
      </div>
      <Button
        variant={pressed ? 'default' : 'outline'}
        aria-pressed={pressed}
        aria-label={`Notify me about ${title.toLowerCase()}`}
        onClick={() => onChange(!pressed)}
        className="shrink-0"
      >
        Notify me
      </Button>
    </li>
  );
}
