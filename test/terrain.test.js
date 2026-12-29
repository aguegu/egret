import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groundAt, groves, inGrove, land, shape, SIDE, TILE_M, treeAt } from '../src/lib/terrain.js';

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

test('trees on much of the land, never in the sea nor on the beach', () => {
  let trees = 0, ground = 0;
  for (let x = -2990; x < 3000; x += 60) {
    for (let z = -2990; z < 3000; z += 60) {
      const high = groundAt(x, z), tall = treeAt(x, z, ((x * 7 + z * 13) % 100 + 100) % 100 / 100);
      if (high > 4) ground++;
      if (tall) {
        trees++;
        assert.ok(high >= 4 && tall < 30);
      }
    }
  }
  assert.ok(trees > ground * 0.4 && trees < ground, `${trees} of ${ground}`);
});

test('a few cherry groves, well apart, each low with hills round it', () => {
  const all = groves();
  assert.equal(all.length, 7);
  for (const { x, z } of all) {
    const y = groundAt(x, z), round = Array.from({ length: 16 }, (_, k) => groundAt(x + 400 * Math.cos(k * Math.PI / 8), z + 400 * Math.sin(k * Math.PI / 8)));
    assert.ok(y >= 8 && y <= 90 && Math.max(...round) > y + 80, `${x}, ${z}`);
    assert.ok(inGrove(x, z) && inGrove(x + TILE_M, z - TILE_M));
    assert.ok(all.every((g) => g.x === x && g.z === z || Math.hypot(g.x - x, g.z - z) > 1000));
  }
  let pink = 0, trees = 0;
  for (let x = -2990; x < 3000; x += 20) for (let z = -2990; z < 3000; z += 20) if (treeAt(x, z, 0.5, inGrove(x, z))) { trees++; if (inGrove(x, z)) pink++; }
  assert.ok(pink > 200 && pink < trees * 0.05, `${pink} of ${trees}`);
});
