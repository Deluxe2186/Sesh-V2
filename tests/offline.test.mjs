import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeClock, loadTs } from './load-ts.mjs';

function setup({ supported = true } = {}) {
  const clock = fakeClock();
  const sent = [];
  const page = { mapUp: true, worker: { postMessage: (m) => sent.push(m) } };
  const entries = ['/_next/static/chunks/map.js', '/_next/static/chunks/map.js', '/api/spots'].map(
    (path) => ({ name: `https://sesh.test${path}` })
  );
  entries.push({ name: 'https://tile.test/_next/static/other.js' });
  const { saveForOffline } = loadTs('src/lib/saveForOffline.ts', {
    globals: {
      URL,
      window: { ...clock, location: { origin: 'https://sesh.test' } },
      navigator: supported ? { serviceWorker: { get controller() { return page.worker; } } } : {},
      document: { querySelector: () => (page.mapUp ? {} : null) },
      performance: { getEntriesByType: () => entries },
    },
  });
  return { clock, sent, page, saveForOffline };
}

test('a map page is saved once, with only its own scripts', async () => {
  const { clock, sent, saveForOffline } = setup();
  saveForOffline('/explore');
  await clock.tick(20000);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].page, '/explore');
  assert.deepEqual([...sent[0].files], ['/_next/static/chunks/map.js']);
});

test('waits for the service worker and for the map', async () => {
  const { clock, sent, page, saveForOffline } = setup();
  const { worker } = page;
  page.worker = null;
  page.mapUp = false;
  saveForOffline('/heatmap');
  await clock.tick(10000);
  page.worker = worker;
  await clock.tick(10000);
  assert.equal(sent.length, 0);
  page.mapUp = true;
  await clock.tick(2000);
  assert.equal(sent.length, 1);
});

test('other pages, a page already left and old browsers save nothing', async () => {
  const { clock, sent, saveForOffline } = setup();
  saveForOffline('/settings');
  saveForOffline('/explore')();
  await clock.tick(10000);
  assert.equal(sent.length, 0);
  const old = setup({ supported: false });
  old.saveForOffline('/explore');
  assert.equal(old.clock.pending(), 0);
});
