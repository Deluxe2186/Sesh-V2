// Cookie and storage consent.
//
// Essential things (login cookies, saved settings, the offline copy, and the
// record of this choice itself) never need consent and are not listed here.
// Anything that is not essential must be registered with registerNonEssential
// and must load only through its `load` function. Nothing registered runs
// until the person allows that category, and withdrawing removes the cookies
// and storage the category declared.
//
// This file has no React and no imports, so tests can load it directly.

export const CONSENT_KEY = 'sesh-consent';
export const CONSENT_EVENT = 'sesh:consent-changed';
export const OPEN_SETTINGS_EVENT = 'sesh:open-cookie-settings';
const RECORD_VERSION = 1;

export interface NonEssentialCategory {
  /** Stable id, stored in the consent record. Never change it once shipped. */
  id: string;
  /** Short name shown in the banner's choices. */
  label: string;
  /** One plain sentence saying what it does. */
  description: string;
  /** Cookie names this category sets. End a name with * to match a prefix. */
  cookies?: string[];
  /** localStorage keys this category sets. */
  storageKeys?: string[];
  /** Starts the script or feature. Runs at most once per page load. */
  load: () => void;
  /**
   * Stops anything load() started. Required, so withdrawing always stops the
   * tracking. If a script has no way to stop, reload the page here.
   */
  unload: () => void;
}

export interface ConsentRecord {
  v: typeof RECORD_VERSION;
  at: string;
  /** Category id -> allowed. Only ids that were registered when saved. */
  categories: Record<string, boolean>;
}

const registry: NonEssentialCategory[] = [];
const loaded = new Set<string>();

export function registerNonEssential(category: NonEssentialCategory): void {
  if (registry.some((c) => c.id === category.id)) return;
  registry.push(category);
}

export function listNonEssential(): NonEssentialCategory[] {
  return registry.slice();
}

/** The saved choice, or null if the person has not chosen yet (or it is unreadable). */
export function readConsent(): ConsentRecord | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const record = JSON.parse(raw);
    if (
      record &&
      record.v === RECORD_VERSION &&
      typeof record.categories === 'object' &&
      record.categories !== null
    ) {
      return record as ConsentRecord;
    }
  } catch {
    // Unreadable or blocked storage counts as no choice.
  }
  return null;
}

/**
 * True when there is something to ask: no choice yet, or a category was added
 * since the last choice. A new category stays off until it is answered.
 */
export function needsChoice(record: ConsentRecord | null = readConsent()): boolean {
  return !record || registry.some((c) => !(c.id in record.categories));
}

/** True only when this category is currently allowed. */
export function isAllowed(id: string): boolean {
  return Boolean(readConsent()?.categories[id]);
}

function normalise(choice: Record<string, boolean>): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const category of registry) out[category.id] = Boolean(choice[category.id]);
  return out;
}

/**
 * Saves a choice, then applies it to the page. Categories that are not allowed
 * are withdrawn: their cookies and storage are removed and their unload runs.
 */
export function saveConsent(choice: Record<string, boolean>): ConsentRecord {
  const record: ConsentRecord = {
    v: RECORD_VERSION,
    at: new Date().toISOString(),
    categories: normalise(choice),
  };
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
  } catch {
    // Storage blocked: the choice still applies to this page view.
  }
  applyConsent(record);
  announce();
  return record;
}

export function acceptAll(): ConsentRecord {
  return saveConsent(Object.fromEntries(registry.map((c) => [c.id, true])));
}

export function rejectNonEssential(): ConsentRecord {
  return saveConsent({});
}

/**
 * Makes the page match a choice. Call it on every page load with the saved
 * record (or null), so nothing non-essential runs without a yes.
 */
export function applyConsent(record: ConsentRecord | null = readConsent()): void {
  for (const category of registry) {
    const allowed = Boolean(record?.categories[category.id]);
    if (allowed) {
      if (!loaded.has(category.id)) {
        loaded.add(category.id);
        try {
          category.load();
        } catch {
          // One broken script must not stop the others.
          loaded.delete(category.id);
        }
      }
    } else {
      if (loaded.has(category.id)) {
        loaded.delete(category.id);
        try {
          category.unload();
        } catch {
          // Still remove what it left behind below.
        }
      }
      clearCookies(category.cookies ?? []);
      clearStorage(category.storageKeys ?? []);
    }
  }
}

/** Opens the cookie choices from anywhere, for example a footer link. */
export function openCookieSettings(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT));
}

function announce(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

function clearCookies(names: string[]): void {
  if (!names.length || typeof document === 'undefined') return;
  const present = String(document.cookie || '')
    .split(';')
    .map((part) => part.split('=')[0].trim())
    .filter(Boolean);
  for (const cookie of present) {
    const match = names.some((name) =>
      name.endsWith('*') ? cookie.startsWith(name.slice(0, -1)) : cookie === name
    );
    if (!match) continue;
    const expired = `${cookie}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    document.cookie = expired;
    // Trackers often set cookies on a parent domain (.example.com), and those
    // are only removed when the same domain is named.
    const parts = window.location.hostname.split('.');
    for (let i = 0; i < parts.length - 1; i++) {
      document.cookie = `${expired}; domain=${parts.slice(i).join('.')}`;
    }
  }
}

function clearStorage(keys: string[]): void {
  for (const key of keys) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Blocked storage has nothing to remove.
    }
  }
}
