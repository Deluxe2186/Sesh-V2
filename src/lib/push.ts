// Web push for "a session started at a spot you follow".
//
// Permission is only ever asked for after a tap (Follow, or the settings
// switch), never on page load. On iPhone and iPad, web push only works once
// Sesh is added to the home screen and opened from there (iOS 16.4+).

import { createClient } from '@/lib/supabase/client';

let client: ReturnType<typeof createClient> | null = null;
function supabase() {
  if (!client) client = createClient();
  return client;
}

// ----------------------------------------------------------- device checks

export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac; touch gives it away.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
}

export type PushSupport =
  | 'supported'
  /** iPhone/iPad in the browser: works only from the home screen app. */
  | 'ios-needs-home-screen'
  | 'unsupported';

export function pushSupport(): PushSupport {
  if (typeof window === 'undefined') return 'unsupported';
  const capable =
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (isIos() && !isStandalone()) return 'ios-needs-home-screen';
  return capable ? 'supported' : 'unsupported';
}

export type PushPermission = NotificationPermission | 'unavailable';

export function pushPermission(): PushPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unavailable';
  return Notification.permission;
}

// ------------------------------------------------------------- subscribe

function vapidKey(): Uint8Array | null {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!key) return null;
  const padded = (key + '='.repeat((4 - (key.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing) return existing;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch {
    return null;
  }
}

export type EnableResult =
  | 'enabled'
  | 'denied'
  | 'dismissed'
  | 'ios-needs-home-screen'
  | 'unsupported'
  | 'failed';

/**
 * Asks for permission (call straight from a tap: Safari needs the gesture)
 * and saves this device's subscription to the signed-in account.
 */
export async function enablePush(): Promise<EnableResult> {
  const support = pushSupport();
  if (support !== 'supported') return support;
  const key = vapidKey();
  if (!key) return 'unsupported';

  // Ask first, before any network call, while the tap still counts.
  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission === 'denied') return 'denied';
  if (permission !== 'granted') return 'dismissed';

  try {
    const reg = await registration();
    if (!reg) return 'failed';
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    }
    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return 'failed';
    const { error } = await supabase().rpc('save_push_subscription', {
      p_endpoint: json.endpoint,
      p_p256dh: json.keys.p256dh,
      p_auth: json.keys.auth,
      p_user_agent: navigator.userAgent.slice(0, 300),
    });
    return error ? 'failed' : 'enabled';
  } catch {
    return 'failed';
  }
}

/** True when this browser has a subscription saved to the signed-in account. */
export async function deviceSubscribed(): Promise<boolean> {
  if (pushSupport() !== 'supported' || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return false;
    const { data } = await supabase()
      .from('push_subscriptions')
      .select('id')
      .eq('endpoint', sub.endpoint)
      .maybeSingle();
    return Boolean(data);
  } catch {
    return false;
  }
}

/** On log out: stop this device getting the account's alerts. */
export async function forgetThisDevice(): Promise<void> {
  try {
    if (!('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await supabase().from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  } catch {
    // Never block logging out.
  }
}

// --------------------------------------------------------------- follows

export async function isFollowing(spotId: string): Promise<boolean> {
  const { data, error } = await supabase()
    .from('spot_follows')
    .select('spot_id')
    .eq('spot_id', spotId)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function follow(spotId: string): Promise<void> {
  const { error } = await supabase().from('spot_follows').insert({ spot_id: spotId });
  // Already following (double tap, second tab) is fine.
  if (error && error.code !== '23505') throw error;
}

export async function unfollow(spotId: string): Promise<void> {
  const { error } = await supabase().from('spot_follows').delete().eq('spot_id', spotId);
  if (error) throw error;
}

export interface FollowedSpot {
  spotId: string;
  name: string;
  area: string;
}

export async function followedSpots(): Promise<FollowedSpot[]> {
  const { data, error } = await supabase()
    .from('spot_follows')
    .select('spot_id, created_at, spots(name, area)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  type Row = { spot_id: string; spots: { name: string; area: string } | { name: string; area: string }[] | null };
  return ((data ?? []) as Row[]).map((r) => {
    const spot = Array.isArray(r.spots) ? r.spots[0] : r.spots;
    return { spotId: r.spot_id, name: spot?.name ?? 'Spot', area: spot?.area ?? '' };
  });
}

// ------------------------------------------------------- settings switch

export async function getLiveSessionPush(): Promise<boolean> {
  const { data, error } = await supabase()
    .from('notification_prefs')
    .select('push_live_sessions')
    .maybeSingle();
  if (error) throw error;
  return data?.push_live_sessions ?? true;
}

export async function setLiveSessionPush(userId: string, on: boolean): Promise<void> {
  const { error } = await supabase()
    .from('notification_prefs')
    .upsert(
      { user_id: userId, push_live_sessions: on, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
  if (error) throw error;
}
