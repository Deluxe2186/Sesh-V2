import { haversineMeters, JOIN_RADIUS_M, MAX_JOIN_ACCURACY_M } from '@/lib/location';
import type { Spot } from '@/types';

/** After "Not now", or after leaving a session, stay quiet at that spot this long. */
const SNOOZE_MS = 4 * 60 * 60 * 1000;
const SNOOZE_KEY = 'sesh-nudge-snoozed';

/**
 * The closest approved spot you are standing at, or null. Same limits as
 * auto-join. A pending spot is skipped: only its author can see it.
 */
export function findSpotHere(
  spots: Spot[],
  coords: { latitude: number; longitude: number; accuracy: number }
): Spot | null {
  if (coords.accuracy > MAX_JOIN_ACCURACY_M) return null;
  let nearest: Spot | null = null;
  let nearestDist = JOIN_RADIUS_M;
  for (const spot of spots) {
    if (!spot.verified) continue;
    const d = haversineMeters(coords.latitude, coords.longitude, spot.lat, spot.lng);
    if (d <= nearestDist) {
      nearest = spot;
      nearestDist = d;
    }
  }
  return nearest;
}

// Kept in memory too, so "Not now" still holds when storage is blocked.
let snoozed: Record<string, number> | null = null;

function readSnoozed(): Record<string, number> {
  if (snoozed) return snoozed;
  let stored: Record<string, number> = {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SNOOZE_KEY) ?? '{}');
    if (parsed && typeof parsed === 'object') stored = parsed;
  } catch {
    // Storage blocked or unreadable: start fresh.
  }
  snoozed = stored;
  return stored;
}

export function isSnoozed(spotId: string): boolean {
  return (readSnoozed()[spotId] ?? 0) > Date.now();
}

export function snooze(spotId: string): void {
  const now = Date.now();
  const next: Record<string, number> = { [spotId]: now + SNOOZE_MS };
  for (const [id, until] of Object.entries(readSnoozed())) {
    if (id !== spotId && until > now) next[id] = until;
  }
  snoozed = next;
  try {
    window.localStorage.setItem(SNOOZE_KEY, JSON.stringify(next));
  } catch {
    // Still held in memory for this visit.
  }
}
