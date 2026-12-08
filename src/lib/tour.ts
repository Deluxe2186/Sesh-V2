// The welcome tour new skaters see on the map after onboarding.
// A pending flag is set when onboarding ends (saved or skipped), so only new
// accounts get it automatically. Settings can replay it at any time.

const PENDING_KEY = 'sesh-tour-pending';
export const START_TOUR_EVENT = 'sesh:start-tour';

export function markTourPending(): void {
  try {
    localStorage.setItem(PENDING_KEY, '1');
  } catch {
    // Storage can be blocked (private mode); the tour is optional.
  }
}

export function isTourPending(): boolean {
  try {
    return localStorage.getItem(PENDING_KEY) === '1';
  } catch {
    return false;
  }
}

export function clearTourPending(): void {
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    // ignore
  }
}

/** Replays the tour: the map page opens it on arrival. */
export function replayTour(): void {
  markTourPending();
  window.dispatchEvent(new Event(START_TOUR_EVENT));
}
