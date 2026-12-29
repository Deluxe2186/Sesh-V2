'use client';

import { haversineMeters } from '@/lib/location';

/** How close you have to be to a spot to start or join a session there. */
export const SESSION_RADIUS_M = 150;

/**
 * Phone GPS in Lagos is often tens of metres out, so a poor fix gets some
 * slack. Capped, so a very bad reading cannot wave someone through from home.
 */
export const MAX_ACCURACY_SLACK_M = 100;

/** How long to wait for a fix before giving up. */
const FIX_TIMEOUT_MS = 12000;

export type ProximityResult =
  | { ok: true; distance: number }
  | {
      ok: false;
      reason: 'unsupported' | 'denied' | 'unavailable' | 'too-far';
      message: string;
      distance?: number;
    };

function readableDistance(metres: number): string {
  if (metres < 1000) return `${Math.round(metres / 10) * 10}m`;
  return `${(metres / 1000).toFixed(1)}km`;
}

function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: FIX_TIMEOUT_MS,
      maximumAge: 30000,
    });
  });
}

/**
 * Checks the viewer is physically at a spot before they start or join a
 * session there. Called on the tap rather than watched continuously, so it
 * costs one fix and no battery in the background.
 */
export async function checkSpotProximity(spot: {
  name?: string;
  lat: number;
  lng: number;
}): Promise<ProximityResult> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return {
      ok: false,
      reason: 'unsupported',
      message: "This browser can't share your location, so sessions can't be verified here.",
    };
  }

  let position: GeolocationPosition;
  try {
    position = await currentPosition();
  } catch (error) {
    const code = (error as GeolocationPositionError | undefined)?.code;
    if (code === 1) {
      return {
        ok: false,
        reason: 'denied',
        message: 'Allow location access to start a session. It confirms you are actually at the spot.',
      };
    }
    return {
      ok: false,
      reason: 'unavailable',
      message: "Couldn't get your location. Move into the open and try again.",
    };
  }

  const { latitude, longitude, accuracy } = position.coords;
  const distance = haversineMeters(latitude, longitude, spot.lat, spot.lng);
  const slack = Math.min(accuracy || 0, MAX_ACCURACY_SLACK_M);

  if (distance > SESSION_RADIUS_M + slack) {
    return {
      ok: false,
      reason: 'too-far',
      distance,
      message: `You are about ${readableDistance(distance)} away. Get within ${SESSION_RADIUS_M}m of the spot to start a session.`,
    };
  }

  return { ok: true, distance };
}
