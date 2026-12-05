'use client';

import { createClient } from '@/lib/supabase/client';

export const REPORT_REASONS = [
  'Harassment or bullying',
  'Threats or violence',
  'Fake spot or fake session',
  'Sexual or explicit content',
  'Spam',
  'Something else',
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export interface BlockedUser {
  id: string;
  name: string;
  handle: string;
}

/** Ids this user has blocked. Empty when signed out. */
export async function getBlockedIds(): Promise<string[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('user_blocks')
    .select('blocked_id')
    .eq('blocker_id', user.id);

  if (error) return [];
  return (data ?? []).map((row) => row.blocked_id as string);
}

/** Blocked people with enough detail to list them in Settings. */
export async function getBlockedUsers(): Promise<BlockedUser[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('user_blocks')
    .select('blocked_id, profiles:blocked_id (name, handle)')
    .eq('blocker_id', user.id);

  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => {
    const raw = row as unknown as {
      blocked_id: string;
      profiles: { name: string | null; handle: string | null } | { name: string | null; handle: string | null }[] | null;
    };
    const profile = Array.isArray(raw.profiles) ? raw.profiles[0] : raw.profiles;
    return {
      id: raw.blocked_id,
      name: profile?.name ?? 'Unknown skater',
      handle: profile?.handle ?? '',
    };
  });
}

export async function blockUser(blockedId: string): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to block someone');
  if (user.id === blockedId) throw new Error("You can't block yourself");

  const { error } = await supabase
    .from('user_blocks')
    .upsert({ blocker_id: user.id, blocked_id: blockedId });
  if (error) throw new Error(error.message);
}

export async function unblockUser(blockedId: string): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in first');

  const { error } = await supabase
    .from('user_blocks')
    .delete()
    .eq('blocker_id', user.id)
    .eq('blocked_id', blockedId);
  if (error) throw new Error(error.message);
}

/** A report is about a person, a spot, or both. */
export async function submitReport(input: {
  reportedUserId?: string;
  spotId?: string;
  reason: ReportReason;
  detail?: string;
}): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to report');
  if (!input.reportedUserId && !input.spotId) {
    throw new Error('Nothing to report');
  }

  const { error } = await supabase.from('abuse_reports').insert({
    reporter_id: user.id,
    reported_user_id: input.reportedUserId ?? null,
    spot_id: input.spotId ?? null,
    reason: input.reason,
    detail: input.detail?.trim() || null,
  });
  if (error) throw new Error(error.message);
}
