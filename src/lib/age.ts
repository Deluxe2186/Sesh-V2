export const MIN_AGE = 18;
// Stores when an under-age attempt happened. The block lifts after a day, so an
// honest typo does not lock someone out for good.
const BLOCK_KEY = 'sesh-age-blocked-at';
const BLOCK_MS = 24 * 60 * 60 * 1000;

/** Whole years between a yyyy-mm-dd date of birth and today. NaN if the date is invalid. */
export function ageFrom(dob: string, today = new Date()): number {
  const [y, m, d] = dob.split('-').map(Number);
  const born = new Date(y, m - 1, d);
  if (!y || y < 1900 || born.getMonth() !== m - 1 || born > today) return NaN;
  const hadBirthday =
    today.getMonth() > m - 1 || (today.getMonth() === m - 1 && today.getDate() >= d);
  return today.getFullYear() - y - (hadBirthday ? 0 : 1);
}

export function isAgeBlocked(now = Date.now()): boolean {
  try {
    const at = Number(localStorage.getItem(BLOCK_KEY));
    return at > 0 && now - at < BLOCK_MS;
  } catch {
    return false;
  }
}

export function blockAge() {
  try {
    localStorage.setItem(BLOCK_KEY, String(Date.now()));
  } catch {}
}
