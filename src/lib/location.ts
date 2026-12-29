'use client';

import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useSettings } from '@/lib/settings';
import { useSessions } from '@/lib/sessions';
import { useAuth } from '@/components/AuthProvider';
import type { Spot } from '@/types';

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export const JOIN_RADIUS_M = 75;
/** Further than the 150m allowed for starting, so GPS drift cannot flip you out. */
export const LEAVE_RADIUS_M = 200;
/** Readings vaguer than this never auto-join you anywhere. */
export const MAX_JOIN_ACCURACY_M = 100;

export function useAutoJoin(spots: Spot[]): void {
  const { settings } = useSettings();
  const { getSessionForSpot, startSession, joinSession, leaveSession } =
    useSessions();
  const { user } = useAuth();

  const watchIdRef = useRef<number | null>(null);
  const joinedSpotRef = useRef<string | null>(null);

  useEffect(() => {
    if (!settings.autoJoin || settings.ghostMode) {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined') {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      if (joinedSpotRef.current) {
        leaveSession(joinedSpotRef.current, 'self');
        joinedSpotRef.current = null;
      }
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return;
    }

    function buildMember() {
      const named = settings.showByName;
      return {
        id: 'self',
        named,
        name: named ? user?.name : undefined,
        stance: named ? user?.stance : undefined,
        level: named ? user?.level : undefined,
      };
    }

    function handlePosition(pos: GeolocationPosition) {
      const { latitude, longitude, accuracy } = pos.coords;

      let nearest: Spot | null = null;
      let nearestDist = Infinity;
      for (const spot of spots) {
        const d = haversineMeters(latitude, longitude, spot.lat, spot.lng);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = spot;
        }
      }

      // A rough reading (cell towers, wifi) can be off by hundreds of metres.
      // Only let a reading sharp enough to tell spots apart join you.
      if (nearest && nearestDist <= JOIN_RADIUS_M && accuracy <= MAX_JOIN_ACCURACY_M) {
        if (joinedSpotRef.current !== nearest.id) {
          // Moved straight on to another spot: stop counting you at the last one.
          if (joinedSpotRef.current) {
            leaveSession(joinedSpotRef.current, 'self');
          }
          const existing = getSessionForSpot(nearest.id);
          if (existing) {
            joinSession(nearest.id, buildMember());
          } else {
            startSession(nearest.id, buildMember());
          }
          joinedSpotRef.current = nearest.id;
          toast.success(
            `You're at ${nearest.name}. You're being counted.`
          );
        }
        return;
      }

      const joinedId = joinedSpotRef.current;
      if (!joinedId) return;
      const joined = spots.find((spot) => spot.id === joinedId);
      if (!joined) return;

      // AutoLeave ends the session. Here we only forget the spot, so coming
      // back counts you again.
      const joinedDist = haversineMeters(latitude, longitude, joined.lat, joined.lng);
      if (joinedDist - accuracy > LEAVE_RADIUS_M) joinedSpotRef.current = null;
    }

    function handleError(err: GeolocationPositionError) {
      if (err.code === err.PERMISSION_DENIED) {
        // Silently ignore — user denied location.
      }
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      handlePosition,
      handleError,
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 27000 }
    );

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    settings.autoJoin,
    settings.ghostMode,
    settings.showByName,
    spots,
    user,
  ]);
}

/**
 * Nigeria's bounding box, with a small margin so border towns are not cut off.
 * Sesh is a Lagos app today, but a country-sized box means Abuja or Port
 * Harcourt need no change here, while still ruling out a pin dropped in
 * another continent.
 */
export const NIGERIA_BOUNDS = {
  south: 3.9,
  west: 2.5,
  north: 14.1,
  east: 14.8,
} as const;

/** Leaflet wants [[south, west], [north, east]]. */
export const NIGERIA_LEAFLET_BOUNDS: [[number, number], [number, number]] = [
  [NIGERIA_BOUNDS.south, NIGERIA_BOUNDS.west],
  [NIGERIA_BOUNDS.north, NIGERIA_BOUNDS.east],
];

/** Zoomed out past this and you are looking at other countries. */
export const NIGERIA_MIN_ZOOM = 6;

export function isInNigeria(lat: number, lng: number): boolean {
  return (
    lat >= NIGERIA_BOUNDS.south &&
    lat <= NIGERIA_BOUNDS.north &&
    lng >= NIGERIA_BOUNDS.west &&
    lng <= NIGERIA_BOUNDS.east
  );
}
