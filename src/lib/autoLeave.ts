import { haversineMeters, LEAVE_RADIUS_M } from '@/lib/location';
import { MAX_ACCURACY_SLACK_M, SESSION_RADIUS_M } from '@/lib/proximity';

/** How long you must be away while Sesh is open before your session ends. */
const LEAVE_AFTER_MS = 2 * 60 * 1000;
/** Reopening Sesh away from the spot: a second reading this much later is enough. */
const REOPENED_LEAVE_AFTER_MS = 10 * 1000;
/** Readings further apart than this mean Sesh was closed or in a pocket. */
const REOPENED_GAP_MS = 2 * 60 * 1000;
/** Reopened this far away, on a sharp reading: no need for a second one. */
const CLEARLY_GONE_M = 1000;
const SHARP_ACCURACY_M = 100;

export interface Coords {
  latitude: number;
  longitude: number;
  accuracy: number;
}

/**
 * - `here`: at the spot.
 * - `unsure`: the reading is too vague, or on the edge, to say either way.
 * - `away`: not at the spot, but not for long enough yet.
 * - `left`: gone, so the session should end.
 */
export type Presence = 'here' | 'unsure' | 'away' | 'left';

/** Works out, one reading at a time, whether you have left a spot. */
export function createLeaveTracker(spot: { lat: number; lng: number }) {
  let lastReadingAt: number | null = null;
  let seenHere = false;
  let awaySince: number | null = null;

  return function read(coords: Coords, now: number): Presence {
    if (lastReadingAt === null || now - lastReadingAt > REOPENED_GAP_MS) {
      seenHere = false;
      awaySince = null;
    }
    lastReadingAt = now;

    const distance = haversineMeters(coords.latitude, coords.longitude, spot.lat, spot.lng);
    const accuracy = coords.accuracy || 0;

    // Only gone when even the reading's margin of error cannot put you there.
    if (distance - accuracy <= LEAVE_RADIUS_M) {
      awaySince = null;
      // The same test as starting a session.
      if (distance > SESSION_RADIUS_M + Math.min(accuracy, MAX_ACCURACY_SLACK_M)) return 'unsure';
      seenHere = true;
      return 'here';
    }

    if (!seenHere && accuracy <= SHARP_ACCURACY_M && distance > CLEARLY_GONE_M) return 'left';
    if (awaySince === null) {
      awaySince = now;
      return 'away';
    }
    const needed = seenHere ? LEAVE_AFTER_MS : REOPENED_LEAVE_AFTER_MS;
    return now - awaySince >= needed ? 'left' : 'away';
  };
}
