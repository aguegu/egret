import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fly, startAt } from '../src/flight/flight.js';

const HALF = 5600;
const flat = () => 0;
const run = (bird, tilt, seconds, below = flat, dt = 1 / 60) => {
  for (let t = 0; t < seconds - 1e-9; t += dt) fly(bird, tilt, dt, HALF, below);
  return bird;
};

test('level hands: straight on, north', () => {
  const b = run(startAt(0, 0, 0, 200), { x: 0, y: 0 }, 5);
  assert.ok(Math.abs(b.x) < 1e-6 && b.z < -200);
  assert.ok(Math.abs(b.y - 200) < 1e-6);
});

test('tilted right it turns right; tilted away it dives, towards you it climbs', () => {
  assert.ok(run(startAt(0, 0, 0, 200), { x: 0.3, y: 0 }, 2).heading > 0.3);
  assert.ok(run(startAt(0, 0, 0, 300), { x: 0, y: -0.3 }, 2).y < 280);
  assert.ok(run(startAt(0, 0, 0, 200), { x: 0, y: 0.3 }, 2).y > 220);
});

test('it stays over the city, whichever way it is flown', () => {
  for (const x of [-0.6, -0.1, 0, 0.1, 0.6]) {
    const b = startAt(0, 0, 1, 600);
    for (let i = 0; i < 60 * 400; i++) {
      fly(b, { x, y: 0 }, 1 / 60, HALF, flat);
      assert.ok(Math.max(Math.abs(b.x), Math.abs(b.z)) < HALF, `out at ${b.x}, ${b.z}`);
    }
  }
});

test('it is lifted over a tower, even diving', () => {
  const tower = (x, z) => (z < -400 && z > -460 ? 140 : 0);
  const b = startAt(0, 0, 0, 60);
  for (let i = 0; i < 60 * 14; i++) {
    fly(b, { x: 0, y: -0.6 }, 1 / 60, HALF, tower);
    assert.ok(b.y > tower(b.x, b.z), `into it at ${b.z}: ${b.y}`);
  }
});

test('slow frames fly the same way as fast ones', () => {
  const a = run(startAt(0, 0, 0, 200), { x: 0.3, y: 0.1 }, 4, flat, 1 / 120);
  const b = run(startAt(0, 0, 0, 200), { x: 0.3, y: 0.1 }, 4, flat, 1 / 24);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 3);
});
