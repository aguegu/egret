import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groundAt, land, shape, SIDE, TILE_M } from '../src/lib/terrain.js';

test('the same land each time, sea and hills, repeating without a seam', () => {
  const h = land(), share = h.filter((v) => v > 0).length / h.length;
  assert.deepEqual(shape(), h);
  assert.ok(share > 0.3 && share < 0.5, `${share}`);
  assert.ok(Math.max(...h.subarray(0, 100000)) < 300);
  for (const [x, z] of [[0, 0], [1234, -987], [-2999, 2999]]) assert.ok(Math.abs(groundAt(x, z) - groundAt(x + TILE_M, z - 2 * TILE_M)) < 1e-6);
  let step = 0; // over the seam, no more than anywhere
  for (let k = 0; k < SIDE; k++) step = Math.max(step, Math.abs(h[k * SIDE] - h[k * SIDE + SIDE - 1]));
  assert.ok(step < 70, `${step} m`);
});

test('it starts over the sea, with a hill ahead', () => {
  for (let x = 0; x < 700; x += 50) assert.equal(groundAt(x, 0), 0);
  let hill = 0;
  for (let x = 900; x < 2600; x += 50) hill = Math.max(hill, groundAt(x, 0), groundAt(x, 300), groundAt(x, -300));
  assert.ok(hill > 150);
});
