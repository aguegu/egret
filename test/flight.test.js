import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALTITUDE, CLEAR, CRUISE, fly, HIGHEST, takeOff } from '../src/lib/flight.js';
import { groundAt } from '../src/lib/terrain.js';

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
  assert.ok(low.altitude >= CLEAR && low.altitude < CLEAR + 1);
});

test('it leans as the sensor does, but never far, and never turns over', () => {
  assert.ok(Math.abs(held(right(15), 1).roll - 15 * RAD) < 1e-6 && Math.abs(held(nose(10), 1).pitch - 10 * RAD) < 1e-6);
  let was = 0;
  for (let deg = 5; deg <= 90; deg += 5) {
    const { roll } = held(right(deg), 2);
    assert.ok(roll > was && roll < 40 * RAD, `${deg}`);
    was = roll;
  }
  assert.ok(Math.abs(held([0, 0, -1], 5).roll) < 1e-9);
});

test('thrown about for minutes, it stays in its box and moves gently', () => {
  const f = takeOff();
  let was = { ...f };
  for (let i = 0; i < 20000; i++) {
    if (i % 7 === 0) f.up = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5];
    const n = Math.hypot(...f.up);
    fly(f, f.up.map((v) => v / n), 1 / 60);
    assert.ok(Math.abs(f.roll) < 40 * RAD && Math.abs(f.pitch) < 25 * RAD);
    assert.ok(f.altitude >= CLEAR && f.altitude <= HIGHEST);
    assert.ok(Math.abs(f.roll - was.roll) <= 150 * RAD / 60 + 1e-9);
    was = { ...f };
  }
});

test('at the lowest and the highest the nose comes level by itself', () => {
  assert.ok(Math.abs(held(nose(-60), 200).pitch) < 1 * RAD);
  assert.ok(Math.abs(held(nose(60), 200).pitch) < 1 * RAD);
});

test('a long pause isn\'t flown through at once', () => {
  const f = fly(takeOff(), [0, 0, 1], 30);
  assert.ok(f.x <= CRUISE * 0.1 + 1e-9);
});

test('no crash: over the hills, dived at and thrown about, it always clears them, gently', () => {
  let a = 7;
  const chance = () => (a = (a * 48271) % 2147483647) / 2147483647; // the same each time
  let nearest = Infinity, steepest = 0, highest = 0;
  for (let run = 0; run < 40; run++) {
    const f = takeOff();
    f.heading = run;
    let up = nose(-40);
    for (let i = 0; i < 60 * 45; i++) {
      if (run % 2 && i % 90 === 0) up = [Math.sin(-chance()), chance() - 0.5, 0.6];
      const n = Math.hypot(...up);
      fly(f, up.map((v) => v / n), 1 / 60, groundAt);
      const ground = groundAt(f.x, f.z);
      nearest = Math.min(nearest, f.altitude - ground);
      highest = Math.max(highest, ground);
      steepest = Math.max(steepest, f.climb);
    }
  }
  assert.ok(highest > 120);
  assert.ok(nearest > 20, `${nearest} m`);
  assert.ok(steepest <= 25, `${steepest} m/s`);
});
