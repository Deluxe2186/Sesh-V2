/**
 * Returns `wanted` only if it is a path on this site, otherwise `fallback`.
 *
 * Browsers treat a backslash like a slash, so "/\evil.com" means
 * "//evil.com", another website. Checking for a leading "/" is not enough:
 * resolve it against our own origin and make sure it stays here.
 */
export function safeRedirect(wanted: string | null | undefined, fallback = '/explore'): string {
  if (!wanted || !wanted.startsWith('/') || wanted.includes('\\')) return fallback;
  if (typeof window === 'undefined') return wanted.startsWith('//') ? fallback : wanted;
  try {
    const url = new URL(wanted, window.location.origin);
    if (url.origin !== window.location.origin) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
