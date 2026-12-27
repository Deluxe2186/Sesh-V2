/* Sesh service worker: caches the app shell and static files, shows a
   friendly offline page when a page cannot load, and shows push
   notifications for spots you follow. Map tiles are never cached. */
const VERSION = 'sesh-v2';
const SHELL_CACHE = `${VERSION}-shell`;
const STATIC_CACHE = `${VERSION}-static`;

const SHELL_URLS = [
  '/offline',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];

/** The scripts, styles and fonts a page's HTML asks for. */
function filesIn(html) {
  const found = html.match(/static\/(?:chunks|css|media)\/[^"'\\\s<>]+\.(?:js|css|woff2)/g) || [];
  return Array.from(new Set(found)).map((file) => `/_next/${file}`);
}

// The offline page needs its own scripts and styles saved with it. Without
// them it breaks instead of saying there is no signal.
async function saveOfflineFiles() {
  const page = await caches.match('/offline');
  if (!page) return;
  const files = filesIn(await page.text());
  const cache = await caches.open(STATIC_CACHE);
  await Promise.all(
    files.map((file) => cache.add(file).catch(() => {}))
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => saveOfflineFiles().catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith(VERSION))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    /\.(?:css|js|woff2?|png|jpg|jpeg|svg|webp|ico)$/.test(url.pathname)
  );
}

// On a weak signal a request can hang for minutes without failing, which left
// the app on a blank launch screen even though a saved copy was right here.
// After this long, show the saved copy if there is one; if not, keep waiting.
const PAGE_WAIT_MS = 6000;
// Someone reloading wants the newest page, so hold out for it much longer.
const RELOAD_WAIT_MS = 20000;
// The server decides who sees these, so a slow answer is never replaced.
const SERVER_CHECKED = /^\/(login|signup|add-spot|backroom|auth)(\/|$)/;

async function loadPage(event) {
  const { request } = event;
  const network = fetch(request);
  // Keeps the worker alive until the page is saved, even if a saved copy was
  // shown first. Failures are dealt with below.
  event.waitUntil(
    network
      .then(async (response) => {
        if (!response.ok) return;
        const copy = response.clone();
        const cache = await caches.open(SHELL_CACHE);
        await cache.put(request, copy);
      })
      .catch(() => {})
  );

  try {
    if (SERVER_CHECKED.test(new URL(request.url).pathname)) return await network;
    const wait = request.cache === 'default' ? PAGE_WAIT_MS : RELOAD_WAIT_MS;
    const slow = new Promise((resolve) => setTimeout(resolve, wait));
    const first = await Promise.race([network, slow]);
    if (first) return first;
    return (await caches.match(request)) || (await network);
  } catch {
    return (
      (await caches.match(request)) ||
      (await caches.match('/offline')) ||
      Response.error()
    );
  }
}

// A map page sends this once its map is up (see saveForOffline.ts). The files
// go first, and the page only if all of them were saved: a page without its
// scripts would open broken, which is worse than the offline page.
async function savePage(page, files) {
  const shell = await caches.open(SHELL_CACHE);
  if (await shell.match(page)) return;
  const response = await fetch(page);
  if (!response.ok) return;
  const wanted = filesIn(await response.clone().text());
  // If a new version went live while the app was open, this page is the new one
  // but `files` are the old one's. The webpack file's name changes whenever a
  // file that loads later does, such as the map, so it must be the same one.
  const version = wanted.find((file) => file.includes('/chunks/webpack-'));
  if (!version || !files.includes(version)) return;
  const statics = await caches.open(STATIC_CACHE);
  await Promise.all(
    Array.from(new Set(files.concat(wanted))).map(async (file) => {
      if (!(await statics.match(file))) await statics.add(file);
    })
  );
  await shell.put(page, response);
}

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type !== 'save-page') return;
  event.waitUntil(savePage(data.page, data.files).catch(() => {}));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Only handle our own origin. This leaves map tiles, weather and
  // everything else to the network.
  if (url.origin !== self.location.origin) return;

  // Pages: network first, fall back to a cached copy, then the offline page
  if (request.mode === 'navigate') {
    event.respondWith(loadPage(event));
    return;
  }

  // Static files: serve from cache, refresh in the background
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          const network = fetch(request)
            .then((response) => {
              if (response.ok) cache.put(request, response.clone());
              return response;
            })
            .catch(() => cached);
          return cached || network;
        })
      )
    );
  }
});

// ------------------------------------------------------------ notifications
// Sent by netlify/functions/live-session-push. The payload only ever holds
// a spot and a count, never who is skating.

function sameOriginUrl(raw) {
  try {
    const url = new URL(raw || '/explore', self.location.origin);
    return url.origin === self.location.origin ? url.href : `${self.location.origin}/explore`;
  } catch {
    return `${self.location.origin}/explore`;
  }
}

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = typeof data.title === 'string' && data.title ? data.title : 'Sesh';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof data.body === 'string' ? data.body : 'A session just started.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      // One notification per spot: a newer one replaces the old one.
      tag: typeof data.tag === 'string' ? data.tag : 'sesh',
      renotify: true,
      data: { url: sameOriginUrl(data.url) },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = sameOriginUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      // Reuse an open Sesh tab or the home screen app if there is one.
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
          return client
            .focus()
            .then((focused) => (focused && 'navigate' in focused ? focused.navigate(target) : focused))
            .catch(() => self.clients.openWindow(target));
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
