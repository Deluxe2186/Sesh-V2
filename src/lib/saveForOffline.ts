const MAP_PAGES = ['/explore', '/heatmap'];
const CHECK_MS = 250;

/**
 * Asks the service worker to save the map page on screen, so it opens with no
 * signal. The worker saves pages it sees being opened, but it misses two: the
 * very first visit, which starts before the worker does, and a map reached by
 * a link inside the app, which never asks for the page itself.
 *
 * Waits for the map to be up, because only then has every script it needs
 * arrived. Returns a cancel.
 */
export function saveForOffline(pathname: string): () => void {
  if (!('serviceWorker' in navigator) || !MAP_PAGES.includes(pathname)) return () => {};
  const timer = window.setInterval(() => {
    const worker = navigator.serviceWorker.controller;
    if (!worker || !document.querySelector('.leaflet-container')) return;
    window.clearInterval(timer);
    const files = performance
      .getEntriesByType('resource')
      .map((entry) => new URL(entry.name))
      .filter((url) => url.origin === window.location.origin)
      .map((url) => url.pathname)
      .filter((path) => path.startsWith('/_next/static/'));
    worker.postMessage({ type: 'save-page', page: pathname, files: Array.from(new Set(files)) });
  }, CHECK_MS);
  return () => window.clearInterval(timer);
}
