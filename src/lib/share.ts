// Share text and links for Sesh.
//
// PRIVACY: everything built here can end up in a group chat, so it only ever
// uses spot data and counts. Never pass a skater's name, handle or user id
// into these helpers (sessions can be joined anonymously; see migration 0021).

import { toast } from 'sonner';

export interface SharePayload {
  title: string;
  text: string;
  url: string;
}

/** Where the share came from, so ?utm_campaign shows which button works. */
export type ShareContext = 'live' | 'spot' | 'started' | 'invite' | 'plan';

function origin(): string {
  if (typeof window !== 'undefined') return window.location.origin;
  return process.env.NEXT_PUBLIC_SITE_URL || 'https://seshng.netlify.app';
}

function withUtm(path: string, context: ShareContext): string {
  const url = new URL(path, origin());
  url.searchParams.set('utm_source', 'share');
  url.searchParams.set('utm_campaign', context);
  return url.toString();
}

function skaters(n: number): string {
  return n === 1 ? '1 skater' : `${n} skaters`;
}

/**
 * Share text for a spot, from what is happening there right now.
 * `started` is for the person who just started or joined the session.
 */
export function spotShare(
  spot: { id: string; name: string },
  liveCount: number,
  started = false
): SharePayload {
  const path = `/spot/${encodeURIComponent(spot.id)}`;
  if (started) {
    return {
      title: spot.name,
      text:
        liveCount > 1
          ? `${skaters(liveCount)} at ${spot.name} right now. Come through.`
          : `Session going at ${spot.name} right now. Come through.`,
      url: withUtm(path, 'started'),
    };
  }
  if (liveCount > 0) {
    return {
      title: spot.name,
      text: `${skaters(liveCount)} at ${spot.name} right now. Come through.`,
      url: withUtm(path, 'live'),
    };
  }
  return {
    title: spot.name,
    text: `${spot.name} is a spot on Sesh. See when it's busy.`,
    url: withUtm(path, 'spot'),
  };
}

/** A planned session, e.g. "Sat 4pm at Ogba spot. 5 going. Come through." */
export function planShare(
  plan: { spotId: string; spotName: string; goingCount: number },
  when: string
): SharePayload {
  const going = plan.goingCount > 1 ? ` ${plan.goingCount} going.` : '';
  return {
    title: `${plan.spotName}, ${when}`,
    text: `${when} at ${plan.spotName}.${going} Come through.`,
    url: withUtm(`/spot/${encodeURIComponent(plan.spotId)}`, 'plan'),
  };
}

export function inviteShare(): SharePayload {
  return {
    title: 'Sesh',
    text: "Sesh shows which Lagos skate spots are busy right now. Check it before you head out.",
    url: withUtm('/', 'invite'),
  };
}

export function canNativeShare(payload?: SharePayload): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  if (payload && typeof navigator.canShare === 'function') {
    try {
      return navigator.canShare(payload);
    } catch {
      return false;
    }
  }
  return true;
}

export type NativeShareResult = 'shared' | 'cancelled' | 'failed';

/** Opens the phone's share menu. A cancelled share is normal, not an error. */
export async function nativeShare(payload: SharePayload): Promise<NativeShareResult> {
  try {
    await navigator.share(payload);
    return 'shared';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    return 'failed';
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the old way (some in-app browsers block the API).
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export async function copyLink(payload: SharePayload): Promise<void> {
  if (await copyText(payload.url)) toast.success('Link copied');
  else toast.error("Couldn't copy the link");
}

/**
 * Share without a popover to anchor to (e.g. from a toast button):
 * native share menu if there is one, otherwise copy the link.
 */
export async function quickShare(payload: SharePayload): Promise<void> {
  if (canNativeShare(payload)) {
    const result = await nativeShare(payload);
    if (result !== 'failed') return;
  }
  await copyLink(payload);
}

/** Links for the desktop fallback menu. */
export function shareTargets(payload: SharePayload) {
  const text = encodeURIComponent(payload.text);
  const url = encodeURIComponent(payload.url);
  const both = encodeURIComponent(`${payload.text} ${payload.url}`);
  return [
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${both}` },
    { id: 'telegram', label: 'Telegram', href: `https://t.me/share/url?url=${url}&text=${text}` },
    { id: 'x', label: 'X', href: `https://x.com/intent/tweet?text=${text}&url=${url}` },
    {
      id: 'email',
      label: 'Email',
      href: `mailto:?subject=${encodeURIComponent(payload.title)}&body=${encodeURIComponent(
        `${payload.text}\n\n${payload.url}`
      )}`,
    },
  ] as const;
}
