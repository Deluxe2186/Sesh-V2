'use client';

import { EyeOff, User, MoreVertical } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/AuthProvider';
import { useSessions, SELF_ID } from '@/lib/sessions';
import { useSettings } from '@/lib/settings';
import { checkSpotProximity } from '@/lib/proximity';
import { blockUser } from '@/lib/moderation';
import ReportDialog from '@/components/ReportDialog';
import SkaterProfileSheet, { type SessionSkater } from '@/components/spot/SkaterProfileSheet';
import ShareButton from '@/components/ShareButton';
import { quickShare, spotShare } from '@/lib/share';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { relativeDuration } from '@/lib/time';
import type { Level, Spot, Stance } from '@/types';

interface AvatarRow {
  id: string;
  named: boolean;
  initials: string;
  name?: string;
  stance?: Stance;
  level?: Level;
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

export default function LiveSessionCard({ spot }: { spot: Spot }) {
  const spotId = spot.id;
  const router = useRouter();
  const { user, ready: authReady } = useAuth();
  const { settings, toggle } = useSettings();
  const { sessions, getSessionForSpot, startSession, joinSession, leaveSession } =
    useSessions();

  const session = getSessionForSpot(spotId);
  const count = session?.members.length ?? 0;
  const isJoined = session?.members.some((m) => m.id === SELF_ID) ?? false;
  const ghost = settings.ghostMode;
  const [checking, setChecking] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ id: string; name: string } | null>(null);
  const [profileTarget, setProfileTarget] = useState<SessionSkater | null>(null);
  // Read at tap time so the share text has the count as it is then.
  const countRef = useRef(count);
  countRef.current = count;

  async function handleBlock(memberId: string, name: string) {
    try {
      await blockUser(memberId);
      toast.success(`${name} blocked. You will not see them in sessions.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not block them');
    }
  }

  // Named members carry their user id once you're signed in (live_sessions()
  // hides it from signed-out visitors, who get an anon- key instead).
  function openProfile(m: AvatarRow) {
    if (!m.named || !m.name || m.id === SELF_ID) return;
    if (!user || m.id.startsWith('anon-')) {
      toast('Sign in to see skater profiles');
      return;
    }
    setProfileTarget({ id: m.id, name: m.name, stance: m.stance, level: m.level });
  }

  function buildMember() {
    const named = settings.showByName;
    return {
      id: SELF_ID,
      named,
      name: named ? user?.name : undefined,
      stance: named ? (user?.stance as Stance | undefined) : undefined,
      level: named ? (user?.level as Level | undefined) : undefined,
    };
  }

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

    try {
      if (session) {
        await joinSession(spotId, buildMember());
      } else {
        await startSession(spotId, buildMember());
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
    toast("You left the session");
  }

  const avatars: AvatarRow[] = (session?.members ?? []).map((m) => ({
    id: m.id,
    named: m.named,
    initials: getInitials(m.name),
    name: m.name,
    stance: m.stance,
    level: m.level,
  }));

  const namedMembers = avatars.filter((a) => a.named);

  const live = count > 0;
  const unnamed = count - namedMembers.length;
  // The card turns orange while someone is skating, so it needs its own quiet text.
  const quietText = live ? 'text-accent-foreground/85' : 'text-muted';
  const rowHover = live ? 'hover:bg-black/10' : 'hover:bg-secondary';

  return (
    <section
      aria-label="Live session"
      className={cn(
        'rounded-[28px] p-6 transition-colors duration-500',
        live ? 'on-live bg-accent text-accent-foreground' : 'border bg-surface'
      )}
    >
      <p className="flex items-baseline gap-3" aria-live="polite">
        {live ? (
          <>
            <span className="type-poster text-[84px] leading-[0.8] tabular-nums">{count}</span>
            <span className="font-display text-xl font-bold leading-tight">
              skating
              <br />
              right now
            </span>
          </>
        ) : (
          <span className="type-poster text-[28px] leading-tight">Nobody here yet</span>
        )}
      </p>
      <p className={cn('mt-3 text-[15px]', quietText)}>
        {session && live
          ? `Session started ${relativeDuration(session.startedAt)}`
          : 'At the spot? Start a session and people nearby will see it.'}
      </p>

      {live && (
        <ul className="mt-4 flex flex-col" aria-label="Who's here">
          {namedMembers.map((m) => (
            <li key={m.id} className="flex items-center gap-1">
              {m.id === SELF_ID ? (
                <Link
                  href="/profile"
                  className={cn('-mx-2 flex min-h-[48px] min-w-0 flex-1 items-center gap-3 rounded-full px-2 transition-colors', rowHover)}
                  aria-label="Your profile"
                >
                  <MemberSummary m={m} you />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => openProfile(m)}
                  className={cn('-mx-2 flex min-h-[48px] min-w-0 flex-1 items-center gap-3 rounded-full px-2 text-left transition-colors', rowHover)}
                  aria-label={`View ${m.name}'s profile`}
                >
                  <MemberSummary m={m} />
                </button>
              )}
              {m.id !== SELF_ID && m.name && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label={`Options for ${m.name}`}
                      className={cn('-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors', rowHover)}
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem
                      onClick={() => setReportTarget({ id: m.id, name: m.name as string })}
                    >
                      Report
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-destructive"
                      onClick={() => handleBlock(m.id, m.name as string)}
                    >
                      Block
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </li>
          ))}
          {unnamed > 0 && (
            <li className="flex min-h-[48px] items-center gap-3 text-[15px]">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-current">
                <User className="h-4 w-4" aria-hidden="true" />
              </span>
              {namedMembers.length > 0 ? `${unnamed} more` : unnamed}
              {unnamed === 1 ? ' skater not showing a name' : ' skaters not showing names'}
            </li>
          )}
        </ul>
      )}

      <div className="mt-5 flex flex-col gap-2">
        {ghost ? (
          <>
            <p className="flex items-center gap-2 text-[15px] font-medium">
              <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              Ghost mode is on, so you are not counted.
            </p>
            <Button className="w-full" onClick={() => toggle('ghostMode')}>
              Turn off ghost mode
            </Button>
          </>
        ) : isJoined ? (
          <>
            <ShareButton
              payload={() => spotShare(spot, countRef.current, true)}
              label="Tell your crew you're here"
              variant="default"
              className="w-full"
            />
            <Button variant="ghost" className={cn('w-full', rowHover)} onClick={handleLeave}>
              Leave session
            </Button>
          </>
        ) : (
          <Button
            variant={live ? 'default' : 'live'}
            size="lg"
            className="w-full"
            onClick={handleJoin}
            disabled={checking}
          >
            {checking ? 'Checking you are here…' : live ? 'Join session' : 'Start a session'}
          </Button>
        )}
        {!isJoined && (
          <ShareButton
            payload={() => spotShare(spot, countRef.current)}
            label={live ? 'Share this session' : 'Share this spot'}
            variant="ghost"
            className={cn('w-full', rowHover)}
          />
        )}
      </div>

      <p className={cn('mt-4 text-[13px] leading-relaxed', quietText)}>
        Anyone near this spot is counted while Sesh is open. Ghost mode keeps you out of it.
      </p>

      <SkaterProfileSheet
        skater={profileTarget}
        onOpenChange={(next) => {
          if (!next) setProfileTarget(null);
        }}
        onReport={(sk) => {
          setProfileTarget(null);
          setReportTarget({ id: sk.id, name: sk.name });
        }}
        onBlock={(sk) => {
          setProfileTarget(null);
          void handleBlock(sk.id, sk.name);
        }}
      />

      <ReportDialog
        open={reportTarget !== null}
        onOpenChange={(next) => {
          if (!next) setReportTarget(null);
        }}
        subject={reportTarget?.name ?? 'this skater'}
        reportedUserId={reportTarget?.id}
        spotId={spotId}
      />
    </section>
  );
}

function MemberSummary({ m, you = false }: { m: AvatarRow; you?: boolean }) {
  return (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-foreground text-xs font-bold text-white">
        {m.initials}
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[15px] font-semibold">
          {m.name}
          {you && ' (you)'}
        </span>
        {(m.stance || m.level) && (
          <span className="block truncate text-[13px]">
            {[m.stance, m.level].filter(Boolean).join(', ')}
          </span>
        )}
      </span>
    </>
  );
}
