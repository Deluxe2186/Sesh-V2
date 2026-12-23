'use client';

import { Ghost, LogOut, User, Users, MoreVertical } from 'lucide-react';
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

  return (
    <div className="rounded-[16px] border bg-surface p-6 card-hover hover-lift-sm animate-fade-in-up stagger-1">
      {/* Count */}
      <div className="flex items-end gap-3 animate-scale-in stagger-1">
        <span className="text-5xl font-bold leading-none font-display transition-colors duration-normal group-hover:text-accent">
          {count}
        </span>
        <span className="pb-1 text-sm font-medium text-muted">skating now</span>
      </div>

      {count > 0 ? (
        <p className="mt-2 text-sm text-muted stagger-2 animate-fade-in-up">
          Session started {session ? relativeDuration(session.startedAt) : ''}
        </p>
      ) : (
        <p className="mt-2 text-sm text-muted stagger-2 animate-fade-in-up">No session yet. Start one.</p>
      )}

      {/* Avatars */}
      {count > 0 && (
        <div className="mt-4 flex flex-wrap gap-2 animate-stagger-fade-in">
          {avatars.map((a, index) => (
            <button
              type="button"
              key={a.id}
              onClick={() => (a.id === SELF_ID ? router.push('/profile') : openProfile(a))}
              disabled={!a.named}
              aria-label={a.named ? (a.id === SELF_ID ? 'Your profile' : `View ${a.name}'s profile`) : 'Anonymous skater'}
              className={`flex h-10 w-10 disabled:cursor-default items-center justify-center rounded-full text-xs font-bold transition-all duration-fast hover:scale-110 hover:shadow-lg press-scale stagger-1 animate-fade-in-up ${
                a.named
                  ? 'bg-accent text-accent-foreground'
                  : 'border bg-background text-muted'
              }`}
              title={a.named ? a.name : 'Anonymous skater'}
              style={{ animationDelay: `${index * 50}ms` }}
            >
              {a.named ? a.initials : <User className="h-4 w-4 transition-transform duration-fast hover:rotate-12" />}
            </button>
          ))}
        </div>
      )}

      {/* Who's here */}
      {count > 0 && (
        <div className="mt-4 animate-stagger-fade-in">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted stagger-1 animate-fade-in-up">
            Who&apos;s here
          </h3>
          {namedMembers.length > 0 ? (
            <ul className="mt-2 flex flex-col gap-2">
              {namedMembers.map((m, index) => (
                <li key={m.id} className="flex items-center gap-2 text-sm stagger-1 animate-fade-in-up hover-lift-sm press-scale transition-all duration-fast" style={{ animationDelay: `${index * 60}ms` }}>
                  {m.id === SELF_ID ? (
                    <Link
                      href="/profile"
                      className="-mx-1 flex min-w-0 items-center gap-2 rounded-full px-1 py-0.5 transition-colors hover:bg-secondary"
                      aria-label="Your profile"
                    >
                      <MemberSummary m={m} you />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openProfile(m)}
                      className="-mx-1 flex min-w-0 items-center gap-2 rounded-full px-1 py-0.5 text-left transition-colors hover:bg-secondary"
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
                          className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-secondary hover:text-foreground"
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
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted stagger-1 animate-fade-in-up">
              Skaters here are not showing their names.
            </p>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="mt-5 animate-stagger-fade-in">
        {ghost ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 rounded-[12px] border border-border bg-background p-3 text-sm text-muted animate-fade-in-up stagger-1">
              <Ghost className="h-4 w-4 shrink-0 transition-transform duration-fast hover:scale-110" />
              <span>
                Ghost mode is on. You are hidden and not counted.
              </span>
            </div>
            <Button
              variant="outline"
              className="w-full rounded-full press-scale stagger-2 animate-fade-in-up"
              onClick={() => toggle('ghostMode')}
            >
              Turn off ghost mode
            </Button>
          </div>
        ) : isJoined ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 rounded-[12px] bg-accent/10 p-3 text-sm font-medium text-accent animate-fade-in-up stagger-1">
              <Users className="h-4 w-4 shrink-0 transition-transform duration-fast hover:scale-110" />
              You&apos;re in this session
            </div>
            <ShareButton
              payload={() => spotShare(spot, countRef.current, true)}
              label="Tell your crew you're here"
              variant="default"
              className="w-full stagger-2 animate-fade-in-up"
            />
            <Button
              variant="outline"
              className="w-full rounded-full press-scale stagger-2 animate-fade-in-up"
              onClick={handleLeave}
            >
              <LogOut className="mr-2 h-4 w-4 transition-transform duration-fast hover:-translate-x-1" />
              Leave session
            </Button>
          </div>
        ) : count > 0 ? (
          <Button
            className="w-full rounded-full press-scale hover-lift stagger-1 animate-fade-in-up"
            onClick={handleJoin}
            disabled={checking}
          >
            {checking ? 'Checking you are here...' : 'Join session'}
          </Button>
        ) : (
          <Button
            className="w-full rounded-full press-scale hover-lift stagger-1 animate-fade-in-up"
            onClick={handleJoin}
            disabled={checking}
          >
            {checking ? 'Checking you are here...' : 'Start the first session'}
          </Button>
        )}
      </div>

      {!isJoined && (
        <ShareButton
          payload={() => spotShare(spot, countRef.current)}
          label={count > 0 ? 'Share this session' : 'Share this spot'}
          variant="ghost"
          className="mt-2 w-full text-muted hover:text-foreground"
        />
      )}

      {/* Footnote */}
      <p className="mt-4 text-xs leading-[150%] text-muted stagger-2 animate-fade-in-up">
        Anyone near this spot is counted automatically while Sesh is open. Turn
        on ghost mode to stay hidden.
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
    </div>
  );
}

function MemberSummary({ m, you = false }: { m: AvatarRow; you?: boolean }) {
  return (
    <>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-accent-foreground transition-transform duration-fast hover:scale-110">
        {m.initials}
      </span>
      <span className="truncate font-medium">
        {m.name}
        {you && <span className="font-normal text-muted"> (you)</span>}
      </span>
      {m.stance && <span className="shrink-0 text-muted">{m.stance}</span>}
      {m.level && <span className="shrink-0 text-muted">· {m.level}</span>}
    </>
  );
}
