import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fakeClock, loadTs } from './load-ts.mjs';

const acorn = createRequire(import.meta.url)('next/dist/compiled/acorn');
const { bootScript } = loadTs('src/lib/bootScript.ts');

/** Just enough of a browser to run the boot script in. */
function startPage({ storage = 'works', text = 'Spots near you', navType = 0, online = true, inline = '' } = {}) {
  const clock = fakeClock();
  const listeners = { window: {}, document: {} };
  const listen = (where) => (type, fn) => (listeners[where][type] ??= []).push(fn);
  const page = { reloads: 0, bar: null };
  const element = () => ({ style: {}, setAttribute() {}, appendChild() {} });
  const body = {
    innerText: text,
    appendChild(el) {
      page.bar = el;
      el.parentNode = { removeChild: () => (page.bar = null) };
    },
  };
  const window = {
    location: { reload: () => (page.reloads += 1) },
    addEventListener: listen('window'),
    queueMicrotask,
  };
  const saved = new Map();
  const realStorage = {
    getItem: (k) => saved.get(k) ?? null,
    setItem: (k, v) => saved.set(k, v),
  };
  for (const name of ['localStorage', 'sessionStorage']) {
    Object.defineProperty(window, name, {
      configurable: true,
      get() {
        if (storage === 'throws') throw new Error('SecurityError');
        return storage === 'null' ? null : realStorage;
      },
    });
  }
  const context = vm.createContext({
    window,
    document: {
      body,
      readyState: 'complete',
      addEventListener: listen('document'),
      createElement: element,
      createTextNode: (t) => t,
      getElementById: (id) => (id === 'sesh-stuck' ? page.bar : null),
      getElementsByTagName: () => [{ src: '', text: inline }],
    },
    navigator: { onLine: online },
    performance: { navigation: { type: navType } },
    setTimeout: clock.setTimeout,
    // The first reload can only be timed against a real-looking date.
    Date: { now: () => 1_700_000_000_000 + clock.now() },
  });
  Object.defineProperty(context, 'sessionStorage', { get: () => window.sessionStorage });
  vm.runInContext(bootScript, context);

  const script = (name, addedByApp) => ({
    tagName: 'SCRIPT',
    src: `https://sesh.test/_next/static/chunks/${name}`,
    hasAttribute: () => addedByApp,
  });
  // A browser sends a script's error through window, but never its load.
  const fire = (where, type, target) =>
    (listeners[where][type] ?? []).forEach((fn) => fn({ target }));
  return {
    ...clock,
    page,
    window,
    realStorage,
    fail: (name, addedByApp = false) => fire('window', 'error', script(name, addedByApp)),
    arrive: (name) => fire('document', 'load', script(name, false)),
    crash: () => fire('window', 'error', window),
  };
}

test('the boot script is plain ES5, so every phone can read it', () => {
  acorn.parse(bootScript, { ecmaVersion: 5 });
});

for (const storage of ['throws', 'null']) {
  test(`storage that ${storage === 'null' ? 'is null' : 'throws'} is replaced by one that works`, () => {
    const { window } = startPage({ storage });
    for (const name of ['localStorage', 'sessionStorage']) {
      window[name].setItem('a', 1);
      assert.equal(window[name].getItem('a'), '1');
      assert.equal(window[name].getItem('missing'), null);
      assert.equal(window[name].length, 1);
      window[name].removeItem('a');
      assert.equal(window[name].getItem('a'), null);
    }
  });
}

test('working storage is left alone', () => {
  const { window, realStorage } = startPage();
  assert.equal(window.localStorage, realStorage);
  assert.equal(window.sessionStorage, realStorage);
});

test('a file that fails before the app starts reloads the page once', () => {
  const p = startPage();
  p.fail('main.js');
  p.fail('other.js');
  assert.equal(p.page.reloads, 1);
});

test('no second automatic reload: a button is offered instead', async () => {
  const p = startPage({ navType: 1 });
  p.fail('main.js');
  await p.tick(4000);
  assert.equal(p.page.reloads, 0);
  assert.ok(p.page.bar);
});

test('never reloads while offline', () => {
  const p = startPage({ online: false });
  assert.equal(p.window.__seshReloadOnce(), false);
  assert.equal(p.page.reloads, 0);
});

test('the reload bar stays when the app starts late with a file still missing', async () => {
  const p = startPage({ navType: 1 });
  p.fail('page.js');
  await p.tick(4000);
  p.window.__seshStarted();
  assert.ok(p.page.bar);
});

test('the reload bar goes when the missing file arrives', async () => {
  const p = startPage({ navType: 1 });
  p.fail('page.js');
  await p.tick(4000);
  p.window.__seshStarted();
  p.arrive('page.js');
  assert.equal(p.page.bar, null);
});

test('no reload bar when a file arrives on its second try', async () => {
  const p = startPage({ navType: 1 });
  p.window.__seshStarted();
  p.fail('page.js');
  p.arrive('page.js');
  await p.tick(30000);
  assert.equal(p.page.bar, null);
});

test('a file fetched ahead for another page is ignored, one this page lists is not', async () => {
  const p = startPage({ inline: 'needed.js' });
  p.window.__seshStarted();
  p.fail('ahead.js', true);
  await p.tick(5000);
  assert.equal(p.page.bar, null);
  p.fail('needed.js', true);
  await p.tick(5000);
  assert.ok(p.page.bar);
});

test('an app that never starts gets the bar, one that did does not', async () => {
  const stuck = startPage();
  await stuck.tick(25000);
  assert.ok(stuck.page.bar);
  const fine = startPage();
  fine.window.__seshStarted();
  await fine.tick(25000);
  assert.equal(fine.page.bar, null);
});

test('a crash that empties the page reloads it, any other error does not', async () => {
  const empty = startPage({ text: '' });
  empty.crash();
  await empty.tick(1500);
  assert.equal(empty.page.reloads, 1);
  const fine = startPage();
  fine.window.__seshStarted();
  fine.crash();
  await fine.tick(5000);
  assert.equal(fine.page.reloads, 0);
  assert.equal(fine.page.bar, null);
});

function retrySetup() {
  const clock = fakeClock();
  let reloads = 0;
  const window = { setTimeout: clock.setTimeout, __seshReloadOnce: () => (reloads += 1) };
  return { clock, reloads: () => reloads, ...loadTs('src/lib/retryImport.ts', { globals: { window } }) };
}

test('a download that fails twice still loads', async () => {
  const { retryImport, clock, reloads } = retrySetup();
  let calls = 0;
  let result;
  retryImport(() => (++calls < 3 ? Promise.reject(new Error('x')) : Promise.resolve('map'))).then(
    (value) => (result = value)
  );
  await clock.tick(3000);
  assert.equal(result, 'map');
  assert.equal(reloads(), 0);
});

test('a download that never works reloads, except on a page with a form', async () => {
  for (const reload of [true, false]) {
    const { retryImport, clock, reloads } = retrySetup();
    let calls = 0;
    let failed = false;
    retryImport(() => (calls++, Promise.reject(new Error('x'))), { reload }).catch(() => (failed = true));
    await clock.tick(3000);
    assert.equal(calls, 3);
    assert.ok(failed);
    assert.equal(reloads(), reload ? 1 : 0);
  }
});

test('error screens reload only for a missing file', () => {
  const { reloadIfFileMissing, reloads } = retrySetup();
  reloadIfFileMissing(new Error('Cannot read properties of undefined'));
  reloadIfFileMissing(undefined);
  assert.equal(reloads(), 0);
  reloadIfFileMissing(new Error('Loading chunk 12 failed.'));
  reloadIfFileMissing(new Error('Loading CSS chunk 12 failed.'));
  assert.equal(reloads(), 2);
});
