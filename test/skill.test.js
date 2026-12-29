import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeDart, motion } from '../src/lib/fakeDart.js';
import { createTilt, Upright } from '../skills/tilt-game/tilt.js';

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

test('the skill\'s starter follows a sensor through its turns', () => {
  const u = new Upright();
  let worst = 0;
  for (let t = 0; t < 13000; t += 16) {
    const { up, gyro } = motion(t);
    u.feed(up, gyro, 0.016);
    worst = Math.max(worst, Math.acos(Math.min(1, up.reduce((s, v, k) => s + v * u.up[k], 0))) * 180 / Math.PI);
  }
  assert.ok(worst < 6, `${worst} degrees off`);
});

test('with no Bluetooth it says so', async () => {
  const said = [];
  await createTilt({ onState: (s, e) => said.push(e?.message ?? s), page: new EventTarget() }).connect();
  assert.match(said.at(-1), /Web Bluetooth/);
});

test('and reads one on a Dart: nose up, right side down, level where it\'s told, then the keys', async () => {
  const fake = new FakeDart(), states = [], page = new EventTarget();
  const hold = (n) => { fake.t = fake.until = n * 2200; }; // its positions: level, over, nose up, down, left up, right up
  hold(2);
  const tilt = createTilt({ openBus: async () => fake, onState: (s, e) => states.push(e ? e.message : s), page });
  tilt.connect();
  await wait(300);
  assert.deepEqual(states, ['connecting', 'running']);
  assert.ok(tilt.read(0.016).nose === 1 && Math.abs(tilt.read(0.016).right) < 0.15);
  hold(4);
  await wait(2500);
  assert.ok(tilt.read(0.016).right === 1 && Math.abs(tilt.read(0.016).nose) < 0.15);
  tilt.setLevel();
  assert.ok(Math.abs(tilt.read(0.016).right) < 0.05);
  fake.device.dispatchEvent(new Event('gattserverdisconnected'));
  assert.equal(states.at(-1), 'The Dart disconnected');
  const key = (type, code) => page.dispatchEvent(Object.assign(new Event(type), { code }));
  key('keydown', 'ArrowDown');
  key('keydown', 'KeyA');
  for (let k = 0; k < 60; k++) tilt.read(1 / 60);
  const { nose, right, from } = tilt.read(1 / 60);
  assert.ok(from === 'keys' && nose > 0.9 && right < -0.9);
});
