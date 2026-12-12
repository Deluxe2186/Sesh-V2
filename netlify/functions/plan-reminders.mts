// Netlify scheduled function: emails reminders for planned sessions.
// Runs every 15 minutes. Server-side only: the service role key and the
// Resend key live in Netlify environment variables, never in the app.
//
// Each run asks the database for the reminders now due. The database marks
// each one as sent before returning it (claim_plan_reminders, migration
// 0022), so two runs can never send the same reminder twice. If Resend has a
// temporary problem the claims are released and the next run retries.

import { createClient } from '@supabase/supabase-js';
import { buildPlanReminder, type ReminderKind } from '../../src/lib/email/planReminder';

interface DueReminder {
  plan_id: string;
  user_id: string;
  kind: ReminderKind;
  email: string;
  unsubscribe_token: string;
  spot_id: string;
  spot_name: string;
  spot_area: string;
  starts_at: string;
  going_count: number;
}

const RESEND_BATCH_URL = 'https://api.resend.com/emails/batch';
const BATCH_SIZE = 100; // Resend's batch limit

function env(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : undefined;
}

export default async function handler(): Promise<Response> {
  const supabaseUrl = env('SUPABASE_URL') ?? env('NEXT_PUBLIC_SUPABASE_URL');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const resendKey = env('RESEND_API_KEY');
  const from = env('EMAIL_FROM');
  // URL is set by Netlify to the site's main address.
  const siteUrl = env('SITE_URL') ?? env('URL') ?? 'https://seshng.netlify.app';

  if (!supabaseUrl || !serviceKey || !resendKey || !from) {
    console.error('plan-reminders: missing env vars', {
      supabaseUrl: Boolean(supabaseUrl),
      serviceKey: Boolean(serviceKey),
      resendKey: Boolean(resendKey),
      from: Boolean(from),
    });
    return Response.json({ ok: false, error: 'not configured' }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.rpc('claim_plan_reminders');
  if (error) {
    console.error('plan-reminders: claim failed', error.message);
    return Response.json({ ok: false, error: 'claim failed' }, { status: 500 });
  }

  const due = (data ?? []) as DueReminder[];
  let sent = 0;
  let released = 0;
  let dropped = 0;

  for (let i = 0; i < due.length; i += BATCH_SIZE) {
    const chunk = due.slice(i, i + BATCH_SIZE);
    const emails = chunk.map((r) => {
      const built = buildPlanReminder({
        kind: r.kind,
        siteUrl,
        spotId: r.spot_id,
        spotName: r.spot_name,
        spotArea: r.spot_area,
        startsAt: r.starts_at,
        goingCount: r.going_count,
        unsubscribeToken: r.unsubscribe_token,
      });
      return {
        from,
        to: [r.email],
        subject: built.subject,
        html: built.html,
        text: built.text,
        headers: built.headers,
      };
    });

    let status = 0;
    try {
      const res = await fetch(RESEND_BATCH_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(emails),
      });
      status = res.status;
      if (!res.ok) {
        console.error('plan-reminders: resend error', status, (await res.text()).slice(0, 300));
      }
    } catch (err) {
      console.error('plan-reminders: resend unreachable', err instanceof Error ? err.message : err);
    }

    if (status >= 200 && status < 300) {
      sent += chunk.length;
      continue;
    }

    // Temporary trouble (network, rate limit, Resend down): release the
    // claims so the next run tries again while the reminder is still due.
    // Anything else (bad sender, bad address) would fail again: keep the
    // claim so nobody is retried every 15 minutes forever.
    const temporary = status === 0 || status === 429 || status >= 500;
    if (!temporary) {
      dropped += chunk.length;
      continue;
    }
    for (const r of chunk) {
      const { error: releaseError } = await supabase
        .from('planned_session_reminders')
        .delete()
        .match({ plan_id: r.plan_id, user_id: r.user_id, kind: r.kind });
      if (!releaseError) released += 1;
    }
  }

  // Counts only: no addresses in the logs.
  console.log('plan-reminders', { due: due.length, sent, released, dropped });
  return Response.json({ ok: true, due: due.length, sent, released, dropped });
}

export const config = {
  schedule: '*/15 * * * *',
};
