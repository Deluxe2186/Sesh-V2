// Planned sessions ("Ogba, Sat 4pm, 5 going").
//
// Times are entered and shown in Lagos time (WAT, UTC+1, no daylight saving)
// whatever the phone's own time zone is, and stored as UTC.
//
// PRIVACY: plans come from upcoming_plans() (migration 0022), which gives
// counts and only the names of people who chose to show them.

import { createClient } from '@/lib/supabase/client';

export const LAGOS_TZ = 'Africa/Lagos';
const WAT_OFFSET_HOURS = 1;
export const PLAN_NOTE_MAX = 140;
export const PLAN_MAX_DAYS_AHEAD = 30;
export const PLAN_MAX_ACTIVE = 3;

export type RsvpStatus = 'going' | 'not_going';

export interface PlannedSession {
  id: string;
  spotId: string;
  spotName: string;
  spotArea: string;
  startsAt: string;
  note: string | null;
  creatorName: string | null;
  isMine: boolean;
  myStatus: RsvpStatus | null;
  goingCount: number;
  goingNames: string[];
}

interface PlanRow {
  id: string;
  spot_id: string;
  spot_name: string;
  spot_area: string;
  starts_at: string;
  note: string | null;
  creator_name: string | null;
  is_mine: boolean;
  my_status: RsvpStatus | null;
  going_count: number;
  going_names: string[] | null;
}

let client: ReturnType<typeof createClient> | null = null;
function supabase() {
  if (!client) client = createClient();
  return client;
}

// ------------------------------------------------------------------ time

/** "2026-12-14" + "16:00" in Lagos time -> UTC ISO string. */
export function watToIso(date: string, time: string): string | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const ms = Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1] - WAT_OFFSET_HOURS, +t[2]);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/** A UTC instant as a Lagos calendar date, "YYYY-MM-DD". */
export function watDate(at: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: LAGOS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}

function parts(iso: string) {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const out: Record<string, string> = {};
  for (const p of fmt.formatToParts(new Date(iso))) out[p.type] = p.value;
  return out;
}

/** "4pm" or "4:30pm" in Lagos time. */
export function watClock(iso: string): string {
  const p = parts(iso);
  const minute = p.minute === '00' ? '' : `:${p.minute}`;
  return `${p.hour}${minute}${(p.dayPeriod ?? '').toLowerCase().replace(/\s/g, '')}`;
}

/** Short label: "Today 4pm", "Tomorrow 4pm", "Sat 4pm", or "Sat 3 Jan, 4pm". */
export function planWhen(iso: string, now = new Date()): string {
  const day = watDate(new Date(iso));
  const today = watDate(now);
  const tomorrow = watDate(new Date(now.getTime() + 86_400_000));
  const clock = watClock(iso);
  if (day === today) return `Today ${clock}`;
  if (day === tomorrow) return `Tomorrow ${clock}`;
  const p = parts(iso);
  const days = (new Date(iso).getTime() - now.getTime()) / 86_400_000;
  return days < 6 ? `${p.weekday} ${clock}` : `${p.weekday} ${p.day} ${p.month}, ${clock}`;
}

export function goingLabel(n: number): string {
  return `${n} going`;
}

// ------------------------------------------------------------------- api

function mapRow(r: PlanRow): PlannedSession {
  return {
    id: r.id,
    spotId: r.spot_id,
    spotName: r.spot_name,
    spotArea: r.spot_area,
    startsAt: r.starts_at,
    note: r.note,
    creatorName: r.creator_name,
    isMine: r.is_mine,
    myStatus: r.my_status,
    goingCount: r.going_count,
    goingNames: r.going_names ?? [],
  };
}

const ERRORS: Record<string, string> = {
  plan_in_past: 'That time has already passed. Pick a later one.',
  plan_too_far: `Plans can be up to ${PLAN_MAX_DAYS_AHEAD} days ahead.`,
  plan_limit: `You can have ${PLAN_MAX_ACTIVE} upcoming plans at once. Cancel one first.`,
  plan_cancelled: 'This plan was called off.',
  plan_over: 'This session already happened.',
  plan_own: "It's your plan. Cancel it instead.",
  plan_not_found: "This plan isn't available any more.",
};

export function planErrorMessage(error: unknown): string {
  const message =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message)
      : '';
  for (const [code, text] of Object.entries(ERRORS)) {
    if (message.includes(code)) return text;
  }
  if (message.includes('row-level security')) return 'You can only plan at approved spots.';
  if (message.includes('note_length')) return `Keep the note under ${PLAN_NOTE_MAX} characters.`;
  return 'Something went wrong. Try again.';
}

/** Upcoming plans, for one spot or all of them. Signed-in only. */
export async function fetchPlans(spotId?: string): Promise<PlannedSession[]> {
  const { data, error } = await supabase().rpc(
    'upcoming_plans',
    spotId ? { p_spot_id: spotId } : {}
  );
  if (error) throw error;
  return ((data ?? []) as PlanRow[]).map(mapRow);
}

export async function createPlan(input: {
  spotId: string;
  startsAt: string;
  note: string;
  showName: boolean;
}): Promise<void> {
  const note = input.note.replace(/\s+/g, ' ').trim();
  const { error } = await supabase()
    .from('planned_sessions')
    .insert({
      spot_id: input.spotId,
      starts_at: input.startsAt,
      note: note || null,
      show_name: input.showName,
    });
  if (error) throw error;
}

export async function cancelPlan(planId: string): Promise<void> {
  const { error } = await supabase()
    .from('planned_sessions')
    .update({ cancelled_at: new Date().toISOString() })
    .eq('id', planId);
  if (error) throw error;
}

export async function setRsvp(
  planId: string,
  status: RsvpStatus,
  showName: boolean
): Promise<void> {
  const { error } = await supabase()
    .from('planned_session_rsvps')
    .upsert(
      { plan_id: planId, status, show_name: status === 'going' && showName },
      { onConflict: 'plan_id,user_id' }
    );
  if (error) throw error;
}

// ---------------------------------------------------- email reminder switch

export async function getEmailReminders(): Promise<boolean> {
  const { data, error } = await supabase()
    .from('notification_prefs')
    .select('email_reminders')
    .maybeSingle();
  if (error) throw error;
  return data?.email_reminders ?? true; // on until someone turns it off
}

export async function setEmailReminders(userId: string, on: boolean): Promise<void> {
  const { error } = await supabase()
    .from('notification_prefs')
    .upsert(
      { user_id: userId, email_reminders: on, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
  if (error) throw error;
}
