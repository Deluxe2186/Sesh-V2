export const MIN_AGE = 18;
const BLOCK_KEY = 'sesh-age-blocked';

/** Whole years between a yyyy-mm-dd date of birth and today. NaN if the date is invalid. */
export function ageFrom(dob: string, today = new Date()): number {
  const [y, m, d] = dob.split('-').map(Number);
  const born = new Date(y, m - 1, d);
  if (!y || y < 1900 || born.getMonth() !== m - 1 || born > today) return NaN;
  const hadBirthday =
    today.getMonth() > m - 1 || (today.getMonth() === m - 1 && today.getDate() >= d);
  return today.getFullYear() - y - (hadBirthday ? 0 : 1);
}

export function isAgeBlocked(): boolean {
  try {
    return localStorage.getItem(BLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

export function blockAge() {
  try {
    localStorage.setItem(BLOCK_KEY, '1');
  } catch {}
}
