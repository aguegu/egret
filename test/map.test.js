import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onMap, turnMap } from '../src/lib/map.js';

const TILE = 6000, SIDE = 512, SCALE = 0.05;
// where a place dx, dz metres from the plane is on the map, px from its middle
const seen = (f, dx, dz) => {
  const [a, b, c, d, e, g] = turnMap(f, SCALE, TILE, SIDE);
  const u = (0.5 + (f.x + dx) / TILE) * SIDE, v = (0.5 + (f.z + dz) / TILE) * SIDE;
  return [a * u + c * v + e, b * u + d * v + g];
};
const near = (p, q) => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6, `${p} is not ${q}`);

test('the plane is in the middle, what\'s ahead is up, what\'s to the right is right', () => {
  for (const heading of [0, 1, Math.PI / 2, -2.5]) {
    const f = { x: 700, z: -1200, heading }, c = Math.cos(heading), s = Math.sin(heading);
    near(seen(f, 0, 0), [0, 0]);
    near(seen(f, 1000 * c, 1000 * s), [0, -50]);
    near(seen(f, -1000 * s, 1000 * c), [50, 0]);
  }
});

test('far away the picture repeats: the same place, the same map', () => {
  const [a, b] = [0, 7].map((n) => turnMap({ x: 700 + n * TILE, z: 200 - n * TILE, heading: 1 }, SCALE, TILE, SIDE));
  // a whole number of pictures apart
  const k = (SCALE * TILE) / SIDE, dx = (b[4] - a[4]) / k, dy = (b[5] - a[5]) / k, s = Math.sin(1), c = Math.cos(1);
  for (const v of [-s * dx - c * dy, c * dx - s * dy]) assert.ok(Math.abs(v / SIDE - Math.round(v / SIDE)) < 1e-6);
});

test('a landmark\'s dot is where its picture is, and none past the rim', () => {
  const f = { x: 700, z: -1200, heading: 2.2 };
  near(onMap(f, { x: 1000, z: -800 }, SCALE, 80), seen(f, 300, 400));
  assert.equal(onMap(f, { x: 700, z: 1200 }, SCALE, 80), null);
});
