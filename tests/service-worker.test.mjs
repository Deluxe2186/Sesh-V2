import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { fakeClock, readSource } from './load-ts.mjs';

const ORIGIN = 'https://sesh.test';

function setup({ network, saved = {}, missing = [] }) {
  const clock = fakeClock();
  const handlers = {};
  const store = new Map(Object.entries(saved));
  const key = (request) => new URL(typeof request === 'string' ? request : request.url, ORIGIN).pathname;
  const cache = {
    addAll: async (urls) => urls.forEach((u) => store.has(u) || store.set(u, reply(u))),
    add: async (url) => {
      if (missing.includes(url)) throw new Error('404');
      store.set(url, reply(url));
    },
    put: async (request, response) => void store.set(key(request), response),
    match: async (request) => store.get(key(request)),
  };
  const self = {
    addEventListener: (type, fn) => (handlers[type] = fn),
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    location: new URL(ORIGIN),
    registration: {},
  };
  vm.runInNewContext(readSource('public/sw.js'), {
    self,
    caches: { open: async () => cache, match: cache.match, keys: async () => [], delete: async () => true },
    fetch: network,
    setTimeout: clock.setTimeout,
    URL,
    Response: { error: () => 'network error' },
  });
  return {
    clock,
    store,
    async install() {
      let done;
      handlers.install({ waitUntil: (p) => (done = p) });
      await done;
    },
    async send(data) {
      let done;
      handlers.message({ data, waitUntil: (p) => (done = p) });
      await done;
    },
    open(path, cacheMode = 'default') {
      const result = {};
      handlers.fetch({
        request: { method: 'GET', mode: 'navigate', url: ORIGIN + path, cache: cacheMode, headers: new Map() },
        respondWith: (p) => p.then((r) => (result.shown = r)),
        waitUntil: () => {},
      });
      return result;
    },
  };
}

const reply = (name) => ({ name, ok: true, clone: () => reply(name), text: async () => '' });
const hangs = () => new Promise(() => {});
const fails = () => Promise.reject(new Error('offline'));

test('a page that answers is shown and saved', async () => {
  const sw = setup({ network: async () => reply('new') });
  const page = sw.open('/explore');
  await sw.clock.tick(0);
  assert.equal(page.shown.name, 'new');
  assert.equal(sw.store.get('/explore').name, 'new');
});

test('a request that hangs shows the saved copy after 6 seconds', async () => {
  const sw = setup({ network: hangs, saved: { '/explore': reply('saved') } });
  const page = sw.open('/explore');
  await sw.clock.tick(5999);
  assert.equal(page.shown, undefined);
  await sw.clock.tick(1);
  assert.equal(page.shown.name, 'saved');
});

test('a reload waits 20 seconds for the newest page', async () => {
  const sw = setup({ network: hangs, saved: { '/explore': reply('saved') } });
  const page = sw.open('/explore', 'no-cache');
  await sw.clock.tick(19999);
  assert.equal(page.shown, undefined);
  await sw.clock.tick(1);
  assert.equal(page.shown.name, 'saved');
});

test('a slow page with no saved copy keeps waiting', async () => {
  let answer;
  const sw = setup({ network: () => new Promise((resolve) => (answer = resolve)) });
  const page = sw.open('/explore');
  await sw.clock.tick(30000);
  assert.equal(page.shown, undefined);
  answer(reply('late'));
  await sw.clock.tick(0);
  assert.equal(page.shown.name, 'late');
});

test('pages the server checks are never swapped for a saved copy while slow', async () => {
  for (const path of ['/login', '/signup', '/add-spot', '/backroom/queue']) {
    const sw = setup({ network: hangs, saved: { [path]: reply('saved') } });
    const page = sw.open(path);
    await sw.clock.tick(60000);
    assert.equal(page.shown, undefined, path);
  }
});

test('with no signal: the saved copy, else the offline page', async () => {
  const saved = { '/explore': reply('saved'), '/offline': reply('offline page') };
  const sw = setup({ network: fails, saved });
  const known = sw.open('/explore');
  const unknown = sw.open('/heatmap');
  await sw.clock.tick(0);
  assert.equal(known.shown.name, 'saved');
  assert.equal(unknown.shown.name, 'offline page');
});

test('the offline page is saved with its own scripts and styles', async () => {
  const html = '<script src="/_next/static/chunks/a-1.js"></script>"static/css/b.css"';
  const sw = setup({ network: hangs, saved: { '/offline': { ...reply('offline'), text: async () => html } } });
  await sw.install();
  assert.ok(sw.store.has('/_next/static/chunks/a-1.js'));
  assert.ok(sw.store.has('/_next/static/css/b.css'));
});

const file = (name) => `/_next/static/chunks/${name}.js`;
const map = { type: 'save-page', page: '/explore', files: [file('webpack-1'), file('map')] };
const mapHtml = (...names) => async () => ({
  ...reply('map page'),
  clone: () => ({ text: async () => names.map((n) => `<script src="${file(n)}"></script>`).join('') }),
});

test('a map page is saved with every script it needs, and then opens with no signal', async () => {
  let online = true;
  const answer = mapHtml('webpack-1', 'page');
  const sw = setup({ network: () => (online ? answer() : fails()) });
  await sw.send(map);
  online = false;
  // From the open page (map) and from the HTML (page).
  for (const name of ['webpack-1', 'map', 'page']) assert.ok(sw.store.has(file(name)), name);
  const page = sw.open('/explore');
  await sw.clock.tick(0);
  assert.equal(page.shown.name, 'map page');
});

test('a map page is not saved when any script it needs could not be', async () => {
  for (const missing of [file('map'), file('page')]) {
    const sw = setup({ network: mapHtml('webpack-1', 'page'), missing: [missing] });
    await sw.send(map);
    assert.equal(sw.store.has('/explore'), false, missing);
  }
});

test('a map page from a newer version than the open one is not saved', async () => {
  const sw = setup({ network: mapHtml('webpack-2', 'page') });
  await sw.send(map);
  assert.equal(sw.store.size, 0);
});

test('a page already saved is not downloaded again', async () => {
  let downloads = 0;
  const sw = setup({
    network: async () => (downloads++, reply('new')),
    saved: { '/explore': reply('saved') },
  });
  await sw.send(map);
  assert.equal(downloads, 0);
  assert.equal(sw.store.get('/explore').name, 'saved');
});
