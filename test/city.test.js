import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { CITIES } from '../cities/index.js';
import { frame, latToTile, lonToTile, tileToLat, tileToLon } from '../src/city/geo.js';
import { groundAt, readBuildings, readCity, readTrees, writeBuildings, writeTrees } from '../src/city/format.js';
import { footprint, likelyHeight } from '../src/city/estimate.js';
import { Picture } from '../src/city/paint.js';

test('metres, degrees and tiles go there and back', () => {
  const { toXZ, toLatLon } = frame([26, 119]);
  const [lat, lon] = toLatLon(...toXZ(26.03, 119.05));
  assert.ok(Math.abs(lat - 26.03) < 1e-9 && Math.abs(lon - 119.05) < 1e-9);
  assert.ok(Math.abs(tileToLat(latToTile(26, 14), 14) - 26) < 1e-9);
  assert.ok(Math.abs(tileToLon(lonToTile(119, 14), 14) - 119) < 1e-9);
  assert.ok(toXZ(26.01, 119)[1] < 0, 'north is -z');
});

test('buildings and trees are read back as written', () => {
  const list = [
    { height: 12, look: 3, ring: [[-10.5, 4], [20, 4], [20, 30.5]] },
    { height: 141, look: 8, ring: [[-900, -401], [-880, -401], [-880, -380], [-900, -380]] },
  ];
  const back = readBuildings(writeBuildings(list, 400), 400).flatMap((c) => c.buildings);
  assert.deepEqual(back, list);
  const trees = [[-5, 7, 9], [300, -4000, 12]];
  assert.deepEqual(readTrees(writeTrees(trees)), trees);
});

test('a square with a hole fills as one', () => {
  const p = new Picture(20);
  p.fill([[[2, 2], [12, 2], [12, 12], [2, 12]], [[5, 5], [8, 5], [8, 8], [5, 8]]], 1);
  assert.equal(p.pixels.reduce((s, v) => s + v, 0), 100 - 9);
});

test('likely heights: small ones low, whole floors, taller where it is tall', () => {
  const small = footprint([[0, 0], [8, 0], [8, 8], [0, 8]]), block = footprint([[0, 0], [30, 0], [30, 20], [0, 20]]);
  assert.equal(block.area, 600);
  assert.ok(likelyHeight(small, 15, 0.5) < likelyHeight(block, 15, 0.5));
  assert.ok(likelyHeight(block, 15, 0.5) < likelyHeight(block, 40, 0.5));
  assert.equal(likelyHeight(block, 0, 0.3) % 3, 0);
});

for (const { slug, places } of CITIES) {
  test(`${slug}.city: whole, its places inside, credited`, () => {
    const city = readCity(gunzipSync(readFileSync(new URL(`../public/cities/${slug}.city`, import.meta.url))));
    assert.equal(city.ground.length, city.picture ** 2);
    assert.equal(city.shade.length, city.shadeSize ** 2);
    assert.equal(city.relief.length, city.reliefSize ** 2);
    assert.equal(city.cells.reduce((n, c) => n + c.buildings.length, 0), city.buildings);
    assert.ok(city.buildings > 10000);
    assert.equal(city.places.length, places.length);
    for (const p of city.places) {
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) < city.half - 450, `${p.name} is too near the edge to reach`);
      assert.ok(Number.isFinite(groundAt(city, p.x, p.z)));
    }
    assert.ok(city.credits.some((c) => c.includes('OpenStreetMap')));
  });
}
