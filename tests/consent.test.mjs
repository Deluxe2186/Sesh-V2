import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTs } from './load-ts.mjs';

// A fake browser: storage, cookies and window events. `store` can be shared
// between two loads to mimic a return visit.
function setup({ store = new Map(), cookies = new Map() } = {}) {
  const events = [];
  const writes = [];
  const localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
  const document = {
    get cookie() {
      return [...cookies].map(([name, value]) => `${name}=${value}`).join('; ');
    },
    set cookie(text) {
      const [pair, ...attributes] = text.split(';');
      const [name, ...value] = pair.split('=');
      writes.push(text);
      if (attributes.some((a) => a.includes('1970'))) cookies.delete(name.trim());
      else cookies.set(name.trim(), value.join('='));
    },
  };
  class Event {
    constructor(type) {
      this.type = type;
    }
  }
  const window = {
    dispatchEvent: (event) => events.push(event.type),
    location: { hostname: 'app.sesh.test' },
  };
  const mod = loadTs('src/lib/consent.ts', {
    globals: { localStorage, document, window, Event },
  });
  return { mod, store, cookies, events, writes };
}

function category(id, overrides = {}) {
  const calls = { load: 0, unload: 0 };
  return {
    calls,
    def: {
      id,
      label: id,
      description: `${id} description`,
      cookies: [`${id}_cookie`],
      storageKeys: [`${id}-key`],
      load: () => calls.load++,
      unload: () => calls.unload++,
      ...overrides,
    },
  };
}

test('nothing non-essential runs before a choice is made', () => {
  const { mod, cookies, store } = setup({
    cookies: new Map([['analytics_cookie', '1'], ['sb-access-token', 'keep']]),
  });
  const analytics = category('analytics');
  mod.registerNonEssential(analytics.def);
  mod.applyConsent(mod.readConsent());
  assert.equal(analytics.calls.load, 0);
  assert.equal(store.has(mod.CONSENT_KEY), false);
  // Essential login cookies are never touched.
  assert.equal(cookies.has('sb-access-token'), true);
});

test('rejecting leaves the category off and clears its cookies and storage', () => {
  const store = new Map([['analytics-key', 'x']]);
  const cookies = new Map([['analytics_cookie', '1'], ['sb-access-token', 'keep']]);
  const { mod } = setup({ store, cookies });
  const analytics = category('analytics');
  mod.registerNonEssential(analytics.def);
  mod.rejectNonEssential();
  assert.equal(analytics.calls.load, 0);
  assert.equal(cookies.has('analytics_cookie'), false);
  assert.equal(cookies.has('sb-access-token'), true);
  assert.equal(store.has('analytics-key'), false);
  assert.equal(mod.isAllowed('analytics'), false);
});

test('accepting loads each category once, not again on later page loads', () => {
  const { mod, store } = setup();
  const analytics = category('analytics');
  mod.registerNonEssential(analytics.def);
  mod.acceptAll();
  assert.equal(analytics.calls.load, 1);
  mod.applyConsent(mod.readConsent());
  assert.equal(analytics.calls.load, 1);
  assert.equal(mod.isAllowed('analytics'), true);
  assert.equal(store.has(mod.CONSENT_KEY), true);
});

test('the choice persists and applies on a return visit', () => {
  const store = new Map();
  const first = setup({ store });
  first.mod.registerNonEssential(category('analytics').def);
  first.mod.saveConsent({ analytics: true });

  const second = setup({ store });
  const analytics = category('analytics');
  second.mod.registerNonEssential(analytics.def);
  second.mod.applyConsent(second.mod.readConsent());
  assert.equal(analytics.calls.load, 1);
});

test('withdrawing consent runs unload and clears related cookies', () => {
  const store = new Map();
  const cookies = new Map([['analytics_cookie', '1']]);
  const { mod } = setup({ store, cookies });
  const analytics = category('analytics');
  mod.registerNonEssential(analytics.def);
  mod.acceptAll();
  assert.equal(cookies.has('analytics_cookie'), true);
  mod.rejectNonEssential();
  assert.equal(analytics.calls.unload, 1);
  assert.equal(cookies.has('analytics_cookie'), false);
});

test('each category is chosen separately', () => {
  const { mod } = setup();
  const analytics = category('analytics');
  const ads = category('ads');
  mod.registerNonEssential(analytics.def);
  mod.registerNonEssential(ads.def);
  mod.saveConsent({ analytics: true, ads: false });
  assert.equal(analytics.calls.load, 1);
  assert.equal(ads.calls.load, 0);
  assert.equal(mod.isAllowed('analytics'), true);
  assert.equal(mod.isAllowed('ads'), false);
});

test('unknown category ids are dropped and unregistered ones never load', () => {
  const { mod } = setup();
  mod.registerNonEssential(category('analytics').def);
  const record = mod.saveConsent({ analytics: true, injected: true });
  assert.deepEqual(Object.keys(record.categories), ['analytics']);
  assert.equal(mod.isAllowed('injected'), false);
});

test('unreadable or old records count as no choice', () => {
  for (const raw of ['{bad json', JSON.stringify({ v: 0, categories: {} }), 'null']) {
    const { mod } = setup({ store: new Map([[ 'sesh-consent', raw ]]) });
    assert.equal(mod.readConsent(), null, raw);
  }
});

test('a failing load does not stop other categories and is retried later', () => {
  const { mod } = setup();
  let attempts = 0;
  const broken = category('broken', {
    load: () => {
      attempts++;
      throw new Error('blocked');
    },
  });
  const good = category('good');
  mod.registerNonEssential(broken.def);
  mod.registerNonEssential(good.def);
  mod.acceptAll();
  assert.equal(good.calls.load, 1);
  assert.equal(attempts, 1);
  mod.applyConsent(mod.readConsent());
  assert.equal(attempts, 2);
});

test('openCookieSettings announces that the choices should open', () => {
  const { mod, events } = setup();
  mod.openCookieSettings();
  assert.deepEqual(events, [mod.OPEN_SETTINGS_EVENT]);
});

test('saving a choice announces the change', () => {
  const { mod, events } = setup();
  mod.rejectNonEssential();
  assert.deepEqual(events, [mod.CONSENT_EVENT]);
});

test('asks again when a category is added after the choice, and keeps it off', () => {
  const store = new Map();
  const first = setup({ store });
  assert.equal(first.mod.needsChoice(), true);
  first.mod.acceptAll();
  assert.equal(first.mod.needsChoice(), false);

  const second = setup({ store });
  const ads = category('ads');
  second.mod.registerNonEssential(ads.def);
  second.mod.applyConsent();
  assert.equal(second.mod.needsChoice(), true);
  assert.equal(ads.calls.load, 0);
});

test('clears prefixed cookies, on parent domains too', () => {
  const cookies = new Map([['_ga', '1'], ['_ga_X1', '1'], ['sb-token', 'keep']]);
  const { mod, writes } = setup({ cookies });
  mod.registerNonEssential(category('analytics', { cookies: ['_ga*'] }).def);
  mod.rejectNonEssential();
  assert.deepEqual([...cookies.keys()], ['sb-token']);
  assert.ok(writes.some((w) => w.startsWith('_ga=') && w.endsWith('domain=sesh.test')));
  assert.ok(!writes.some((w) => w.startsWith('sb-token')));
});
