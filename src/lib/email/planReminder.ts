// Reminder email for a planned session. Used by the Netlify scheduled
// function in netlify/functions/plan-reminders.mts, so it must stay free of
// Next.js and browser imports and use relative paths only.
//
// PRIVACY: counts only. Never put a skater's name or id in an email.

export type ReminderKind = 'before' | 'start';

export interface PlanReminderInput {
  kind: ReminderKind;
  siteUrl: string;
  spotId: string;
  spotName: string;
  spotArea: string;
  startsAt: string;
  goingCount: number;
  unsubscribeToken: string;
}

export interface BuiltEmail {
  subject: string;
  html: string;
  text: string;
  headers: Record<string, string>;
}

const TZ = 'Africa/Lagos';
const ACCENT = '#FF5A1F';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** "4pm" / "4:30pm" in Lagos time. */
export function watClock(iso: string): string {
  const p: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(new Date(iso))) {
    p[part.type] = part.value;
  }
  const minute = p.minute === '00' ? '' : `:${p.minute}`;
  return `${p.hour}${minute}${(p.dayPeriod ?? '').toLowerCase().replace(/\s/g, '')}`;
}

/** "Sat 14 Dec, 4pm WAT" */
export function watLong(iso: string): string {
  const day = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(iso));
  return `${day}, ${watClock(iso)} WAT`;
}

function link(siteUrl: string, path: string, campaign: string, source = 'email'): string {
  const url = new URL(path, siteUrl);
  url.searchParams.set('utm_source', source);
  url.searchParams.set('utm_campaign', campaign);
  return url.toString();
}

export function buildPlanReminder(input: PlanReminderInput): BuiltEmail {
  const spotPath = `/spot/${encodeURIComponent(input.spotId)}`;
  const openUrl = link(input.siteUrl, spotPath, 'plan_reminder');
  // The same link the in-app ShareButton gives out.
  const shareUrl = link(input.siteUrl, spotPath, 'plan', 'share');
  const unsubscribeUrl = new URL('/unsubscribe', input.siteUrl);
  unsubscribeUrl.searchParams.set('token', input.unsubscribeToken);
  const oneClickUrl = new URL('/api/unsubscribe', input.siteUrl);
  oneClickUrl.searchParams.set('token', input.unsubscribeToken);

  const clock = watClock(input.startsAt);
  const when = watLong(input.startsAt);
  const going = input.goingCount === 1 ? '1 skater going' : `${input.goingCount} skaters going`;

  const subject =
    input.kind === 'before'
      ? `${input.spotName} at ${clock}. ${going}.`
      : `${input.spotName} is on now. ${going}.`;
  const headline =
    input.kind === 'before' ? `Session at ${input.spotName} soon` : `Session at ${input.spotName} is on`;
  const lead =
    input.kind === 'before'
      ? `Starts ${when}. ${going}. Time to get your board.`
      : `It started at ${clock} WAT. ${going}. Come through.`;

  const shareText = `${clock} at ${input.spotName}. ${going}. Come through.`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`;
  const telegram = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F6F4EF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111111;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F4EF;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border:1px solid #D4D0C8;border-radius:16px;">
<tr><td style="padding:24px 24px 0;font-size:20px;font-weight:700;letter-spacing:-0.5px;">sesh<span style="color:${ACCENT};">.</span></td></tr>
<tr><td style="padding:16px 24px 0;">
<h1 style="margin:0;font-size:24px;line-height:1.2;">${esc(headline)}</h1>
<p style="margin:8px 0 0;font-size:16px;line-height:1.5;color:#555555;">${esc(lead)}</p>
</td></tr>
<tr><td style="padding:16px 24px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF3F0;border-radius:12px;">
<tr><td style="padding:14px 16px;font-size:15px;line-height:1.5;">
<strong>${esc(input.spotName)}</strong><br>
<span style="color:#555555;">${esc(input.spotArea)}, Lagos</span><br>
<span style="color:#555555;">${esc(when)}</span>
</td></tr></table>
</td></tr>
<tr><td style="padding:20px 24px 0;">
<a href="${esc(openUrl)}" style="display:inline-block;background:${ACCENT};color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:999px;">Open the spot</a>
</td></tr>
<tr><td style="padding:20px 24px 0;font-size:14px;line-height:1.6;color:#555555;">
Bring your crew:
<a href="${esc(whatsapp)}" style="color:${ACCENT};font-weight:600;">WhatsApp</a> ·
<a href="${esc(telegram)}" style="color:${ACCENT};font-weight:600;">Telegram</a> ·
<a href="${esc(shareUrl)}" style="color:${ACCENT};font-weight:600;">share link</a>
</td></tr>
<tr><td style="padding:24px;font-size:12px;line-height:1.5;color:#777777;">
You get this because you planned this session or said you're in.
<a href="${esc(unsubscribeUrl.toString())}" style="color:#777777;">Turn off session reminders</a>.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    headline,
    '',
    lead,
    '',
    `${input.spotName}, ${input.spotArea}, Lagos`,
    when,
    '',
    `Open the spot: ${openUrl}`,
    `Bring your crew: ${shareUrl}`,
    '',
    `Turn off session reminders: ${unsubscribeUrl.toString()}`,
  ].join('\n');

  return {
    subject,
    html,
    text,
    headers: {
      'List-Unsubscribe': `<${oneClickUrl.toString()}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
}
