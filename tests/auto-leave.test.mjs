import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTs } from './load-ts.mjs';

const none = new Proxy({}, { get: () => () => {} });
const location = loadTs('src/lib/location.ts', {
  imports: {
    react: none,
    sonner: none,
    '@/lib/settings': none,
    '@/lib/sessions': none,
    '@/components/AuthProvider': none,
  },
});
const proximity = loadTs('src/lib/proximity.ts', { imports: { '@/lib/location': location } });
const { createLeaveTracker } = loadTs('src/lib/autoLeave.ts', {
  imports: { '@/lib/location': location, '@/lib/proximity': proximity },
});

const SPOT = { lat: 6.5, lng: 3.4 };
const SEC = 1000;
const MIN = 60 * SEC;
/** A reading this many metres north of the spot. */
const at = (metres, accuracy = 10) => ({
  latitude: SPOT.lat + metres / 111195,
  longitude: SPOT.lng,
  accuracy,
});

test('standing at the spot never ends the session', () => {
  const read = createLeaveTracker(SPOT);
  for (let t = 0; t < 60 * MIN; t += 30 * SEC) assert.equal(read(at(40), t), 'here');
});

test('leaving with Sesh open ends the session after two minutes', () => {
  const read = createLeaveTracker(SPOT);
  assert.equal(read(at(20), 0), 'here');
  assert.equal(read(at(400), 30 * SEC), 'away');
  assert.equal(read(at(500), 90 * SEC), 'away');
  assert.equal(read(at(600), 150 * SEC), 'left');
});

test('coming back within two minutes starts the count again', () => {
  const read = createLeaveTracker(SPOT);
  read(at(20), 0);
  assert.equal(read(at(300), 30 * SEC), 'away');
  assert.equal(read(at(50), 60 * SEC), 'here');
  assert.equal(read(at(300), 90 * SEC), 'away');
  assert.equal(read(at(300), 160 * SEC), 'away');
});

test('drifting just past the starting distance does not count as leaving', () => {
  const read = createLeaveTracker(SPOT);
  for (let t = 0; t < 10 * MIN; t += 30 * SEC) assert.equal(read(at(180), t), 'unsure');
});

test('a vague reading never ends the session, however far off it looks', () => {
  const read = createLeaveTracker(SPOT);
  for (let t = 0; t < 10 * MIN; t += 30 * SEC) assert.notEqual(read(at(2500, 3000), t), 'left');
});

test('reopening Sesh far away ends the session at once', () => {
  const read = createLeaveTracker(SPOT);
  assert.equal(read(at(5000, 20), 0), 'left');
});

test('reopening after a gap forgets you were just at the spot', () => {
  const read = createLeaveTracker(SPOT);
  assert.equal(read(at(20), 0), 'here');
  assert.equal(read(at(5000, 20), 60 * MIN), 'left');
});

test('reopening a little way off needs a second reading', () => {
  const read = createLeaveTracker(SPOT);
  assert.equal(read(at(500), 0), 'away');
  assert.equal(read(at(500), 12 * SEC), 'left');
});

test('one wild reading while at the spot does not end the session', () => {
  const read = createLeaveTracker(SPOT);
  read(at(20), 0);
  assert.equal(read(at(5000, 20), 30 * SEC), 'away');
  assert.equal(read(at(20), 42 * SEC), 'here');
});

function device(storage) {
  return loadTs('src/lib/deviceSession.ts', { globals: { window: { localStorage: storage } } });
}

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  };
}

test('the device remembers its session after a reload, others know nothing', () => {
  const phone = memoryStorage();
  device(phone).setDeviceSpot('waf');
  assert.equal(device(phone).getDeviceSpot(), 'waf');
  assert.equal(device(memoryStorage()).getDeviceSpot(), null);
});

test('leaving the old spot does not forget the new one', () => {
  const phone = device(memoryStorage());
  phone.setDeviceSpot('waf');
  phone.setDeviceSpot('stadium');
  phone.clearDeviceSpot('waf');
  assert.equal(phone.getDeviceSpot(), 'stadium');
  phone.clearDeviceSpot('stadium');
  assert.equal(phone.getDeviceSpot(), null);
});

test('it still works when the browser blocks storage', () => {
  const blocked = () => {
    throw new Error('blocked');
  };
  const phone = device({ getItem: blocked, setItem: blocked, removeItem: blocked });
  assert.equal(phone.getDeviceSpot(), null);
  phone.setDeviceSpot('waf');
  assert.equal(phone.getDeviceSpot(), 'waf');
});
