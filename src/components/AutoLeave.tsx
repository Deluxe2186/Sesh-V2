'use client';

import { useEffect } from 'react';
import { toast } from 'sonner';
import { createLeaveTracker } from '@/lib/autoLeave';
import { getDeviceSpot } from '@/lib/deviceSession';
import { SELF_ID, useSessions } from '@/lib/sessions';
import type { Spot } from '@/types';

/** One reading this often while Sesh is on screen, not a constant GPS watch. */
const CHECK_EVERY_MS = 30_000;
/** Sooner once a reading puts you away from the spot, to confirm it. */
const RECHECK_MS = 12_000;
/** How often to save that you are still at the spot. */
const SAVE_EVERY_MS = 60_000;

/**
 * Ends your session once you have left the spot, however you joined it. Phones
 * stop web apps from reading location in the background, so this runs while
 * Sesh is on screen and catches up when you open it again. It never asks for
 * location permission.
 */
export default function AutoLeave({ spots }: { spots: Spot[] }) {
  const { sessions, markAtSpot, endLeftSession } = useSessions();

  const joinedId = Object.keys(sessions).find(
    (id) => id === getDeviceSpot() && sessions[id].members.some((m) => m.id === SELF_ID)
  );
  const spot = spots.find((s) => s.id === joinedId);
  const { id, name, lat, lng } = spot ?? {};

  useEffect(() => {
    if (id === undefined || lat === undefined || lng === undefined) return;
    if (!navigator.geolocation || !navigator.permissions?.query) return;

    const spotId = id;
    const read = createLeaveTracker({ lat, lng });
    let active = true;
    let checking = false;
    let savedAt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function check() {
      if (!active || checking || document.hidden) return;
      checking = true;
      clearTimeout(timer);
      let next = CHECK_EVERY_MS;
      try {
        const status = await navigator.permissions.query({
          name: 'geolocation' as PermissionName,
        });
        // Reading the position in any other state would pop up a permission prompt.
        if (status.state !== 'granted') return;
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            maximumAge: 5_000,
            timeout: 20_000,
          })
        );
        if (!active) return;
        const now = Date.now();
        const presence = read(pos.coords, now);
        if (presence === 'here' && now - savedAt >= SAVE_EVERY_MS) {
          savedAt = now;
          await markAtSpot(spotId);
        } else if (presence === 'away') {
          next = RECHECK_MS;
        } else if (presence === 'left' && (await endLeftSession(spotId))) {
          toast(`You've left ${name}, so your session ended.`);
        }
      } catch {
        // No reading this time. Try again on the next check.
      } finally {
        checking = false;
        if (active) timer = setTimeout(() => void check(), next);
      }
    }

    void check();
    const onVisibility = () => void check();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [id, name, lat, lng, markAtSpot, endLeftSession]);

  return null;
}
