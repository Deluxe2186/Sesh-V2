'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  startTransition,
} from 'react';
import { createClient } from '@/lib/supabase/client';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { clearDeviceSpot, noteAutoLeft, setDeviceSpot } from '@/lib/deviceSession';
import type { LiveSession, SessionMember } from '@/types';

const SESSION_MAX_AGE_MS = 4 * 60 * 60 * 1000; // 4 hours
const SESSION_POLL_INTERVAL_MS = 15_000; // safety-net refresh so every device stays in sync

interface SessionContextValue {
  sessions: Record<string, LiveSession>;
  ready: boolean;
  startSession: (
    spotId: string,
    member: SessionMember
  ) => Promise<LiveSession>;
  joinSession: (
    spotId: string,
    member: SessionMember
  ) => Promise<LiveSession>;
  leaveSession: (spotId: string, memberId: string) => Promise<void>;
  /** Saves that you were just confirmed at the spot. */
  markAtSpot: (spotId: string) => Promise<void>;
  /** Ends your session at the last time you were confirmed there. False if it could not. */
  endLeftSession: (spotId: string) => Promise<boolean>;
  getSessionForSpot: (spotId: string) => LiveSession | null;
  getLiveCount: (spotId: string) => number;
  // Dev tools (only available when NEXT_PUBLIC_DEV_TOOLS=true)
  addMockMember?: (spotId: string) => Promise<void>;
  removeMockMember?: (spotId: string) => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

const SELF_ID = 'self';

// Browser client singleton
let supabaseClient: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!supabaseClient) supabaseClient = createClient();
  return supabaseClient;
}

interface SessionRow {
  id: string;
  spot_id: string;
  /** Null for anonymous joins and for signed-out viewers (see live_sessions()). */
  user_id: string | null;
  started_at: string;
  ended_at: string | null;
  hidden?: boolean;
  member_name: string | null;
  member_stance: string | null;
  member_level: string | null;
}

/**
 * Turns the active `sessions` rows (one row per user) into one LiveSession per spot,
 * with EVERY user at that spot listed in `members`.
 *
 * - The current user is always shown as SELF_ID.
 * - Other users are shown by name/stance/level only if they chose to share them
 *   when they joined (member_name is null when they joined anonymously).
 */
function mapSupabaseSessions(
  rows: SessionRow[],
  currentUserId: string | null,
  blockedIds: Set<string> = new Set()
): Record<string, LiveSession> {
  const bySpot: Record<string, SessionRow[]> = {};

  for (const row of rows) {
    if (row.ended_at || row.hidden) continue;
    // Someone you blocked should not show up at a spot, or in its count.
    if (row.user_id && blockedIds.has(row.user_id)) continue;
    if (Date.now() - new Date(row.started_at).getTime() > SESSION_MAX_AGE_MS) continue;
    if (!bySpot[row.spot_id]) bySpot[row.spot_id] = [];
    bySpot[row.spot_id].push(row);
  }

  const map: Record<string, LiveSession> = {};

  for (const [spotId, spotRows] of Object.entries(bySpot)) {
    // Oldest first, so the session "started" time is when the first person arrived
    spotRows.sort(
      (a, b) => new Date(a.started_at).getTime() - new Date(b.started_at).getTime()
    );

    const seenUsers = new Set<string>();
    const members: SessionMember[] = [];

    for (const row of spotRows) {
      // Anonymous rows carry no user_id; the database already allows only one
      // live session per person per spot, so the row id is a fine stand-in.
      const key = row.user_id ?? `anon-${row.id}`;
      if (seenUsers.has(key)) continue; // one member per user
      seenUsers.add(key);

      const isSelf = !!currentUserId && row.user_id === currentUserId;
      const named = !!row.member_name;

      members.push({
        id: isSelf ? SELF_ID : key,
        named,
        name: named ? (row.member_name as string) : undefined,
        stance: named ? (row.member_stance as SessionMember['stance']) : undefined,
        level: named ? (row.member_level as SessionMember['level']) : undefined,
      });
    }

    map[spotId] = {
      id: spotRows[0].id,
      spotId,
      startedAt: spotRows[0].started_at,
      members,
    };
  }

  return map;
}

/**
 * The DB only accepts handles matching: ^[a-z0-9_]{3,30}$
 * (constraint profiles_handle_format). Hyphens, dots, spaces, caps are NOT allowed.
 */
function toValidHandle(raw: string | undefined | null, fallbackSeed: string): string {
  let h = (raw ?? '').toLowerCase().replace(/[^a-z0-9_]/g, '');
  if (h.length < 3) {
    const seed = fallbackSeed.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 8);
    h = `user_${seed || 'x'}`;
  }
  return h.slice(0, 30);
}

function withRandomSuffix(base: string): string {
  const suffix = Math.random().toString(36).slice(2, 8).replace(/[^a-z0-9]/g, 'x');
  // base (max 23) + "_" + 6 chars = max 30
  return `${base.slice(0, 23)}_${suffix}`;
}

/**
 * Makes sure a row exists in `profiles` for this user (sessions.user_id references it).
 * Tries the user's handle first, then handle + random suffix if the handle is taken.
 */
async function ensureProfile(
  supabase: ReturnType<typeof getSupabase>,
  user: { id: string; name: string; handle: string }
): Promise<void> {
  const { data: existing } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', user.id)
    .maybeSingle();

  if (existing) return;

  const baseHandle = toValidHandle(user.handle, user.id);
  const candidates = [
    baseHandle,
    withRandomSuffix(baseHandle),
    withRandomSuffix(baseHandle),
    withRandomSuffix(baseHandle),
  ];

  let lastMessage = '';
  for (const handle of candidates) {
    const { error } = await supabase.from('profiles').insert({
      id: user.id,
      name: user.name || handle,
      handle,
      share_location: false,
      onboarding_completed: false,
    });

    if (!error) return;

    lastMessage = error.message;
    console.error('Failed to create profile:', error.message, error.details, error.hint);

    if (error.code === '23505') {
      // Unique violation. Either the profile now exists (created by the trigger or
      // another request), or this handle is taken. Check, then try the next handle.
      const { data: nowExists } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .maybeSingle();
      if (nowExists) return;
      continue;
    }

    // Any other error (RLS, bad column, etc.) will not be fixed by changing the handle.
    break;
  }

  throw new Error(`Failed to create user profile: ${lastMessage}`);
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  // Sessions that really exist in the database (everyone's, not just this user's)
  const [remoteSessions, setRemoteSessions] = useState<Record<string, LiveSession>>({});
  // Dev-tools only: fake members that live in this browser and never touch the database
  const [mockMembers, setMockMembers] = useState<
    Record<string, { startedAt: string; members: SessionMember[] }>
  >({});
  const [ready, setReady] = useState(false);
  const { user, ready: authReady } = useAuth();

  // The provider sits in the root layout, so it also wrapped the landing page,
  // /terms, /privacy and the auth pages — none of which show live sessions.
  // Every visitor to the marketing site was making a Supabase query it never
  // used, which is where the console errors on the landing page came from.
  const pathname = usePathname();
  const needsSessions = ['/explore', '/spot', '/heatmap'].some((prefix) =>
    pathname?.startsWith(prefix)
  );
  const userId = user?.id ?? null;

  const lastSnapshotRef = useRef('');
  const requestCounterRef = useRef(0);
  const blockedRef = useRef<Set<string>>(new Set());

  /**
   * Loads every active session from the database and rebuilds the per-spot member lists.
   * The database is the source of truth, so this is what keeps all devices in sync.
   */
  const refreshSessions = useCallback(async (): Promise<Record<string, LiveSession> | null> => {
    const requestId = ++requestCounterRef.current;
    const supabase = getSupabase();

    if (userId) {
      const { data: blocks } = await supabase
        .from('user_blocks')
        .select('blocked_id')
        .eq('blocker_id', userId);
      blockedRef.current = new Set((blocks ?? []).map((b) => b.blocked_id as string));
    } else {
      blockedRef.current = new Set();
    }

    // live_sessions() hides who anonymous skaters are and drops anyone on
    // either side of a block (migration 0021). Until that migration has run,
    // fall back to reading the table directly.
    let { data, error }: { data: SessionRow[] | null; error: { message: string; code?: string } | null } =
      await supabase.rpc('live_sessions');
    if (error) {
      const fallback = await supabase
        .from('sessions')
        .select('*')
        .is('ended_at', null)
        .eq('hidden', false)
        .gte('started_at', new Date(Date.now() - SESSION_MAX_AGE_MS).toISOString());
      data = fallback.data as SessionRow[] | null;
      error = fallback.error;
    }

    if (error) {
      console.error(
        `Failed to load sessions: ${error.message}${
          error.code ? ` (${error.code})` : ''
        }`
      );
      return null;
    }

    const mapped = mapSupabaseSessions(
      (data ?? []) as SessionRow[],
      userId,
      blockedRef.current
    );

    // Ignore this result if a newer refresh already started (avoids stale data winning)
    if (requestId !== requestCounterRef.current) return mapped;

    // Only update state when something actually changed (avoids pointless re-renders)
    const snapshot = JSON.stringify(mapped);
    if (snapshot !== lastSnapshotRef.current) {
      lastSnapshotRef.current = snapshot;
      setRemoteSessions(mapped);
    }
    return mapped;
  }, [userId]);

  // Initial load + realtime + safety-net refreshes
  useEffect(() => {
    if (!authReady) return; // Wait for auth to be ready
    if (!needsSessions) {
      // Nothing to load here, so do not block consumers. Not urgent, so it
      // never forces React to drop server HTML it is still hydrating.
      startTransition(() => setReady(true));
      return;
    }

    let active = true;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const supabase = getSupabase();

    const refresh = () => {
      if (active) void refreshSessions();
    };

    // Several events can arrive together, so wait a moment and refresh once
    const scheduleRefresh = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(refresh, 250);
    };

    refreshSessions().finally(() => {
      if (active) startTransition(() => setReady(true));
    });

    // After migration 0021 other people's sessions are private, so the
    // database sends an empty "changed" broadcast on this public channel
    // whenever anyone joins or leaves, and we reload through live_sessions().
    const channel = supabase
      .channel('sessions-live')
      .on('broadcast', { event: 'changed' }, scheduleRefresh)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          refresh(); // catch anything that happened while connecting
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('Realtime sessions channel problem:', status);
        }
      });

    // Row changes still arrive for rows this viewer may read: everyone's
    // before migration 0021, only your own after it. Kept on its own channel
    // and only when signed in, so a refused table subscription can never take
    // the broadcast above down with it.
    // No row filter: Supabase Realtime filters can't express "ended_at is null",
    // and a filter would also hide the "session ended" updates we need to see.
    const rowChannel = userId
      ? supabase
          .channel('sessions-rows')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'sessions' },
            scheduleRefresh
          )
          .subscribe()
      : null;

    // Safety net: Realtime does not tell other devices when a session ends, so also
    // refresh every 15 seconds, when the tab becomes visible, and when it regains focus.
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, SESSION_POLL_INTERVAL_MS);

    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);

    return () => {
      active = false;
      if (debounceTimer) clearTimeout(debounceTimer);
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      void supabase.removeChannel(channel);
      if (rowChannel) void supabase.removeChannel(rowChannel);
    };
  }, [authReady, needsSessions, refreshSessions, userId]);

  // What the rest of the app sees: real sessions plus any dev-tool mock members
  const sessions = useMemo<Record<string, LiveSession>>(() => {
    const spotIds = Object.keys(mockMembers);
    if (spotIds.length === 0) return remoteSessions;

    const merged: Record<string, LiveSession> = { ...remoteSessions };
    for (const spotId of spotIds) {
      const mock = mockMembers[spotId];
      if (!mock || mock.members.length === 0) continue;
      const base = merged[spotId];
      merged[spotId] = base
        ? { ...base, members: [...base.members, ...mock.members] }
        : { id: `mock-${spotId}`, spotId, startedAt: mock.startedAt, members: mock.members };
    }
    return merged;
  }, [remoteSessions, mockMembers]);

  const startSession = useCallback(
    async (spotId: string, member: SessionMember): Promise<LiveSession> => {
      if (!user) throw new Error('Must be logged in to start a session');

      const supabase = getSupabase();

      // Ensure profile exists (handle case where trigger didn't run)
      await ensureProfile(supabase, user);

      const memberFields = {
        member_name: member.named ? member.name ?? null : null,
        member_stance: member.named ? member.stance ?? null : null,
        member_level: member.named ? member.level ?? null : null,
      };

      // Check if user already has an active session at this spot
      const { data: existingRows } = await supabase
        .from('sessions')
        .select('id')
        .eq('spot_id', spotId)
        .eq('user_id', user.id)
        .is('ended_at', null)
        .eq('hidden', false)
        .gte('started_at', new Date(Date.now() - SESSION_MAX_AGE_MS).toISOString())
        .limit(1);

      const existing = existingRows?.[0];

      let row: SessionRow;
      if (existing) {
        // Update existing session with new member info
        const { data: updated, error } = await supabase
          .from('sessions')
          .update(memberFields)
          .eq('id', existing.id)
          .select()
          .single();

        if (error) throw error;
        row = updated as SessionRow;
      } else {
        // Create new session
        const { data: created, error } = await supabase
          .from('sessions')
          .insert({
            spot_id: spotId,
            user_id: user.id,
            started_at: new Date().toISOString(),
            ...memberFields,
            hidden: false,
          })
          .select()
          .single();

        if (error) throw error;
        row = created as SessionRow;
      }

      setDeviceSpot(spotId);

      // Reload from the database so this device immediately sees everyone else too
      const latest = await refreshSessions();
      return (
        latest?.[spotId] ??
        mapSupabaseSessions([row], user.id, blockedRef.current)[spotId]
      );
    },
    [user, refreshSessions]
  );

  const joinSession = useCallback(
    async (spotId: string, member: SessionMember): Promise<LiveSession> => {
      return startSession(spotId, member);
    },
    [startSession]
  );

  // Remove only THIS user from the spot right away; everyone else stays
  const removeSelf = useCallback((spotId: string) => {
    clearDeviceSpot(spotId);
    setRemoteSessions((prev) => {
      const current = prev[spotId];
      if (!current) return prev;
      const members = current.members.filter((m) => m.id !== SELF_ID);
      const next = { ...prev };
      if (members.length === 0) {
        delete next[spotId];
      } else {
        next[spotId] = { ...current, members };
      }
      return next;
    });
  }, []);

  const leaveSession = useCallback(
    async (spotId: string, memberId: string): Promise<void> => {
      if (memberId !== SELF_ID) return; // Only support leaving self for now
      if (!user) return;

      const supabase = getSupabase();

      const { error } = await supabase
        .from('sessions')
        .update({ ended_at: new Date().toISOString() })
        .eq('spot_id', spotId)
        .eq('user_id', user.id)
        .is('ended_at', null);

      if (error) console.error('Failed to leave session:', error);

      removeSelf(spotId);
      await refreshSessions();
    },
    [user, refreshSessions, removeSelf]
  );

  const markAtSpot = useCallback(async (spotId: string): Promise<void> => {
    // A missed save only makes the end time a little early.
    await getSupabase().rpc('mark_at_spot', { p_spot_id: spotId });
  }, []);

  const endLeftSession = useCallback(
    async (spotId: string): Promise<boolean> => {
      const { error } = await getSupabase().rpc('end_left_session', { p_spot_id: spotId });
      // PGRST202: migration 0028 has not run yet, so end it the ordinary way.
      if (error && error.code !== 'PGRST202') return false;
      noteAutoLeft(spotId);
      if (error) {
        await leaveSession(spotId, SELF_ID);
      } else {
        removeSelf(spotId);
        await refreshSessions();
      }
      return true;
    },
    [leaveSession, refreshSessions, removeSelf]
  );

  const getSessionForSpot = useCallback(
    (spotId: string): LiveSession | null => {
      return sessions[spotId] ?? null;
    },
    [sessions]
  );

  const getLiveCount = useCallback(
    (spotId: string): number => {
      // Each member is one person at the spot
      return sessions[spotId]?.members.length ?? 0;
    },
    [sessions]
  );

  // Dev tools - only available when NEXT_PUBLIC_DEV_TOOLS=true.
  // Mock members are kept in this browser only, so they never create fake rows in the database.
  const addMockMember = useCallback(async (spotId: string): Promise<void> => {
    if (process.env.NEXT_PUBLIC_DEV_TOOLS !== 'true') return;

    setMockMembers((prev) => {
      const current = prev[spotId];
      const mock: SessionMember = { id: `mock-${Date.now()}`, named: false };
      return {
        ...prev,
        [spotId]: {
          startedAt: current?.startedAt ?? new Date().toISOString(),
          members: [...(current?.members ?? []), mock],
        },
      };
    });
  }, []);

  const removeMockMember = useCallback(async (spotId: string): Promise<void> => {
    if (process.env.NEXT_PUBLIC_DEV_TOOLS !== 'true') return;

    setMockMembers((prev) => {
      const current = prev[spotId];
      if (!current || current.members.length === 0) return prev;

      const members = current.members.slice(0, -1);
      const next = { ...prev };
      if (members.length === 0) {
        delete next[spotId];
      } else {
        next[spotId] = { ...current, members };
      }
      return next;
    });
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      sessions,
      ready,
      startSession,
      joinSession,
      leaveSession,
      markAtSpot,
      endLeftSession,
      getSessionForSpot,
      getLiveCount,
      addMockMember: process.env.NEXT_PUBLIC_DEV_TOOLS === 'true' ? addMockMember : undefined,
      removeMockMember: process.env.NEXT_PUBLIC_DEV_TOOLS === 'true' ? removeMockMember : undefined,
    }),
    [
      sessions,
      ready,
      startSession,
      joinSession,
      leaveSession,
      markAtSpot,
      endLeftSession,
      getSessionForSpot,
      getLiveCount,
      addMockMember,
      removeMockMember,
    ]
  );

  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSessions(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSessions must be used within a SessionProvider');
  }
  return ctx;
}

export { SELF_ID };