import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeClock, loadTs, readSource } from './load-ts.mjs';

const tiles = loadTs('src/lib/mapTiles.ts');

function setup() {
  const clock = fakeClock();
  const layers = [];
  const online = new Set();
  const tileLayer = (url) => {
    const handlers = [];
    const layer = {
      url,
      onMap: false,
      on: (type, fn) => (handlers.push({ type, fn }), layer),
      once: (type, fn) => (handlers.push({ type, fn, once: true }), layer),
      addTo: () => ((layer.onMap = true), layer),
      remove: () => (layer.onMap = false),
      fire(type, event = { tile: { isConnected: true, src: 'x' } }) {
        for (const h of [...handlers]) {
          if (h.type !== type) continue;
          if (h.once) handlers.splice(handlers.indexOf(h), 1);
          h.fn(event);
        }
      },
      fail: (times) => {
        for (let i = 0; i < times; i++) layer.fire('tileerror');
      },
    };
    layers.push(layer);
    return layer;
  };
  const window = {
    ...clock,
    addEventListener: (_type, fn) => online.add(fn),
    removeEventListener: (_type, fn) => online.delete(fn),
  };
  const { addBaseTiles, whenSized } = loadTs('src/lib/mapBase.ts', {
    imports: { leaflet: { __esModule: true, default: { tileLayer } }, '@/lib/mapTiles': tiles },
    globals: { window },
  });
  const notices = [];
  return {
    clock,
    layers,
    online,
    whenSized,
    showing: () => notices.at(-1) ?? false,
    everShown: () => notices.includes(true),
    start: () => addBaseTiles({}, (failed) => notices.push(failed)),
    main: () => layers.filter((l) => l.url === tiles.MAP_TILE_URL).at(-1),
    backup: () => layers.filter((l) => l.url === tiles.MAP_TILE_BACKUP_URL).at(-1),
  };
}

test('a working main server is the only one used', async () => {
  const m = setup();
  m.start();
  m.main().fire('tileloadstart');
  m.main().fire('tileload');
  await m.clock.tick(60000);
  assert.equal(m.layers.length, 1);
  assert.equal(m.everShown(), false);
});

test('the backup takes over when the main server fails', () => {
  const m = setup();
  m.start();
  m.main().fail(3);
  assert.equal(m.backup(), undefined);
  m.main().fail(1);
  m.backup().fire('tileload');
  m.backup().fire('load');
  assert.equal(m.main().onMap, false);
  assert.equal(m.backup().onMap, true);
  assert.equal(m.everShown(), false);
});

test('the backup takes over when the main server never answers', async () => {
  const m = setup();
  m.start();
  m.main().fire('tileloadstart');
  await m.clock.tick(11999);
  assert.equal(m.backup(), undefined);
  await m.clock.tick(1);
  assert.ok(m.backup());
});

test('says so when both servers are down, and Try again starts over', () => {
  const m = setup();
  const { retry } = m.start();
  m.main().fail(4);
  m.backup().fail(4);
  assert.equal(m.showing(), true);
  retry();
  assert.equal(m.showing(), false);
  assert.equal(m.layers.filter((l) => l.onMap).length, 1);
  assert.equal(m.main().onMap, true);
});

test('no notice when a slow main server is working and only the backup fails', async () => {
  const m = setup();
  m.start();
  m.main().fire('tileloadstart');
  await m.clock.tick(12000);
  m.main().fire('tileload');
  m.backup().fail(4);
  assert.equal(m.everShown(), false);
});

test('shows the notice when the main server drops after the backup already failed', async () => {
  const m = setup();
  m.start();
  m.main().fire('tileloadstart');
  await m.clock.tick(12000);
  m.main().fire('tileload');
  m.backup().fail(4);
  m.main().fail(4);
  assert.equal(m.showing(), true);
});

test('a single failed picture is asked for again, twice at most', async () => {
  const m = setup();
  m.start();
  let requests = 0;
  const tile = {
    isConnected: true,
    get src() {
      return 'tile.png';
    },
    set src(_url) {
      requests += 1;
    },
  };
  for (let i = 0; i < 3; i++) {
    m.main().fire('tileerror', { tile });
    await m.clock.tick(5000);
  }
  assert.equal(requests, 2);
});

test('coming back online reloads the pictures only if some had failed', () => {
  const m = setup();
  m.start();
  m.online.forEach((fn) => fn());
  assert.equal(m.layers.length, 1);
  m.main().fail(1);
  m.online.forEach((fn) => fn());
  assert.equal(m.layers.length, 2);
});

test('leaving the page stops everything', async () => {
  const m = setup();
  const { stop } = m.start();
  m.main().fire('tileloadstart');
  stop();
  await m.clock.tick(60000);
  assert.equal(m.layers.length, 1);
  assert.equal(m.main().onMap, false);
  assert.equal(m.online.size, 0);
  assert.equal(m.clock.pending(), 0);
});

test('the map starts at once in a box with a size, and waits for one without', async () => {
  const m = setup();
  let starts = 0;
  m.whenSized({ offsetWidth: 360, offsetHeight: 600 }, () => starts++);
  assert.equal(starts, 1);

  const el = { offsetWidth: 360, offsetHeight: 0 };
  m.whenSized(el, () => starts++);
  await m.clock.tick(5000);
  assert.equal(starts, 1);
  el.offsetHeight = 600;
  await m.clock.tick(200);
  assert.equal(starts, 2);
  assert.equal(m.clock.pending(), 0);
});

test('a map that is gone before it gets a size never starts', async () => {
  const m = setup();
  const el = { offsetWidth: 0, offsetHeight: 0 };
  const cancel = m.whenSized(el, () => assert.fail('started'));
  cancel();
  el.offsetWidth = el.offsetHeight = 100;
  await m.clock.tick(1000);
});

test('a pin keeps its tap when its dot is redrawn mid-tap', () => {
  // Firefox sends no click if the element pressed is replaced before release.
  const dot = readSource('src/components/SpotMap.tsx').match(/<span class="\$\{classes\}" style="([^"]*)"/);
  assert.match(dot[1], /pointer-events:none/);
});
