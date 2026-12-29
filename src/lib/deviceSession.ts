// ------------------------------------------------------- which device checks
// Only the device you started the session on follows it. Otherwise a laptop
// left open at home would end the session of the phone in your pocket.

const DEVICE_KEY = 'sesh-session-spot';
// Kept in memory too, so this still works when storage is blocked.
let deviceSpot: string | null | undefined;

export function getDeviceSpot(): string | null {
  if (deviceSpot !== undefined) return deviceSpot;
  try {
    deviceSpot = window.localStorage.getItem(DEVICE_KEY);
  } catch {
    deviceSpot = null;
  }
  return deviceSpot;
}

export function setDeviceSpot(spotId: string): void {
  deviceSpot = spotId;
  try {
    window.localStorage.setItem(DEVICE_KEY, spotId);
  } catch {
    // Still held in memory for this visit.
  }
}

/** Forgets the spot, unless you have already moved on to another one. */
export function clearDeviceSpot(spotId: string): void {
  if (getDeviceSpot() !== spotId) return;
  deviceSpot = null;
  try {
    window.localStorage.removeItem(DEVICE_KEY);
  } catch {
    // Nothing was stored.
  }
}

// ---------------------------------------------------------------- reminders
// Tapping Leave quiets the "Skating?" reminder at that spot. Being taken out
// automatically should not, so you are asked again if you come back.

const autoLeft = new Set<string>();

export function noteAutoLeft(spotId: string): void {
  autoLeft.add(spotId);
}

/** True once for each automatic leave. */
export function takeAutoLeft(spotId: string): boolean {
  return autoLeft.delete(spotId);
}
