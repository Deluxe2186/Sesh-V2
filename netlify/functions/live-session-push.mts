// Netlify function: push "a session started at a spot you follow".
//
// Called by the database (trigger sessions_live_push, migration 0023) with
// just the new session's id and a shared secret. It never trusts the
// caller for anything else: who to notify comes from
// claim_live_session_push(), which also enforces the 3-hour limit, skips the
// skater who started it, and leaves out anyone either of them blocked.
//
// Pushes carry the spot and a count only, never a name. Subscriptions the
// push service says are gone (404/410) are deleted.

import { createClient } from '@supabase/supabase-js';
import { timingSafeEqual } from 'node:crypto';
import webpush from 'web-push';

interface PushRow {
  user_id: string;
  spot_id: string;
  spot_name: string;
  live_count: number;
  subscription_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PARALLEL = 20;

function env(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : undefined;
}

function secretMatches(given: string | null, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function pushMessage(row: Pick<PushRow, 'spot_id' | 'spot_name' | 'live_count'>) {
  const body =
    row.live_count > 1
      ? `${row.live_count} skaters there now. Come through.`
      : 'A session just started. Come through.';
  return {
    title: `Session at ${row.spot_name}`,
    body,
    url: `/spot/${encodeURIComponent(row.spot_id)}?utm_source=push&utm_campaign=live`,
    tag: `live-${row.spot_id}`,
  };
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const secret = env('PUSH_WEBHOOK_SECRET');
  const supabaseUrl = env('SUPABASE_URL') ?? env('NEXT_PUBLIC_SUPABASE_URL');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const vapidPublic = env('NEXT_PUBLIC_VAPID_PUBLIC_KEY') ?? env('VAPID_PUBLIC_KEY');
  const vapidPrivate = env('VAPID_PRIVATE_KEY');
  const vapidSubject = env('VAPID_SUBJECT') ?? 'mailto:hello@example.com';

  if (!secret || !supabaseUrl || !serviceKey || !vapidPublic || !vapidPrivate) {
    console.error('live-session-push: missing env vars');
    return Response.json({ ok: false, error: 'not configured' }, { status: 500 });
  }
  if (!secretMatches(request.headers.get('x-sesh-webhook-secret'), secret)) {
    return Response.json({ ok: false }, { status: 401 });
  }

  let sessionId: unknown;
  try {
    sessionId = ((await request.json()) as { session_id?: unknown }).session_id;
  } catch {
    sessionId = null;
  }
  if (typeof sessionId !== 'string' || !UUID.test(sessionId)) {
    return Response.json({ ok: false, error: 'bad request' }, { status: 400 });
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.rpc('claim_live_session_push', {
    p_session_id: sessionId,
  });
  if (error) {
    console.error('live-session-push: claim failed', error.message);
    return Response.json({ ok: false, error: 'claim failed' }, { status: 500 });
  }

  const rows = (data ?? []) as PushRow[];
  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

  let sent = 0;
  const dead: string[] = [];
  const delivered: string[] = [];

  for (let i = 0; i < rows.length; i += PARALLEL) {
    const batch = rows.slice(i, i + PARALLEL);
    const results = await Promise.allSettled(
      batch.map((row) =>
        webpush.sendNotification(
          { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          JSON.stringify(pushMessage(row)),
          // Stale after 30 minutes: by then the session may be over.
          { TTL: 1800, urgency: 'high' }
        )
      )
    );
    results.forEach((result, index) => {
      const row = batch[index];
      if (result.status === 'fulfilled') {
        sent += 1;
        delivered.push(row.subscription_id);
        return;
      }
      const status = (result.reason as { statusCode?: number })?.statusCode;
      if (status === 404 || status === 410) dead.push(row.subscription_id);
      else console.error('live-session-push: send failed', status ?? 'network');
    });
  }

  if (dead.length) {
    await supabase.from('push_subscriptions').delete().in('id', dead);
  }
  if (delivered.length) {
    await supabase
      .from('push_subscriptions')
      .update({ last_success_at: new Date().toISOString() })
      .in('id', delivered);
  }

  // Counts only: no ids or endpoints in the logs.
  console.log('live-session-push', { devices: rows.length, sent, removed: dead.length });
  return Response.json({ ok: true, devices: rows.length, sent, removed: dead.length });
}
