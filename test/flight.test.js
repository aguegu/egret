import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALTITUDE, CRUISE, fly, HIGHEST, LOWEST, takeOff } from '../src/lib/flight.js';

const RAD = Math.PI / 180;
const held = (up, seconds, f = takeOff()) => {
  for (let i = 0; i < seconds * 60; i++) fly(f, up, 1 / 60);
  return f;
};
const nose = (deg) => [Math.sin(deg * RAD), 0, Math.cos(deg * RAD)], right = (deg) => [0, Math.sin(deg * RAD), Math.cos(deg * RAD)];

test('level, or as good as: straight on at the cruise speed and the first altitude', () => {
  for (const up of [[0, 0, 1], nose(1), right(-1)]) {
    const f = held(up, 10);
    assert.ok(Math.abs(f.x - CRUISE * 10) < 1e-6 && Math.abs(f.z) < 1e-6);
    assert.equal(f.altitude, ALTITUDE);
  }
});

test('right side down turns right, left turns left, more tilt faster, no faster past 30 degrees', () => {
  const by = (deg) => held(right(deg), 3).heading;
  assert.ok(by(15) > 0.2 && by(30) > by(15) && held(right(20), 2).z > 0);
  assert.ok(Math.abs(by(-15) + by(15)) < 1e-9);
  assert.ok(Math.abs(by(60) - by(30)) < 1e-9);
});

test('nose up climbs, nose down dives, never out of its heights', () => {
  assert.ok(held(nose(20), 3).altitude > ALTITUDE + 15);
  assert.ok(held(nose(-20), 3).altitude < ALTITUDE - 15);
  const high = held(nose(60), 200), low = held(nose(-60), 200);
  assert.ok(high.altitude <= HIGHEST && high.altitude > HIGHEST - 1);
  assert.ok(low.altitude >= LOWEST && low.altitude < LOWEST + 1);
});

test('the attitude is the sensor\'s own; on its back it flies straight', () => {
  const f = held(right(75), 0.1);
  assert.ok(Math.abs(f.roll - 75 * RAD) < 1e-9);
  assert.ok(Math.abs(held([0, 0, -1], 5).heading) < 1e-9);
});

test('a long pause isn\'t flown through at once', () => {
  const f = fly(takeOff(), [0, 0, 1], 30);
  assert.ok(f.x <= CRUISE * 0.1 + 1e-9);
});
