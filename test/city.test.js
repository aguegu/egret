import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readBlocks, writeBlocks } from '../src/city/blocks.js';
import { readCity, writeCity } from '../src/city/format.js';
import { Picture } from '../src/city/paint.js';
import { paintRoads, readRoads, writeRoads } from '../src/city/roads.js';
import { toCity } from '../src/city/load.js';
import { LOOKS } from '../src/city/looks.js';
import { createSkyline } from '../src/city/skyline.js';
import { GROUND } from '../src/city/ground.js';
import { CLEAR, fly, takeOff } from '../src/lib/flight.js';
import { PLACES } from '../src/lib/place.js';

const read = (file) => readFileSync(new URL(`../public/cities/${file}`, import.meta.url));
// what must be named, and the metro's lines
const CITIES = {
  fuzhou: [['八一七南路', '五一中路', '解放大桥', '白龙江', '晋安河', '▲金牛山', '南台岛', '西湖公园', '福州东站', '东街口站', '1号线', '福建大剧院', '洪山桥公交站'], ['1号线', '2号线', '4号线', '5号线', '滨海快线']],
  shanghai: [['黄浦江', '南京西路', '延安高架路', '世纪大道', '陆家嘴站', '静安公园', '10号线'], ['1号线', '2号线', '3号线', '4号线', '6号线', '7号线', '8号线', '9号线', '10号线', '11号线', '12号线', '13号线', '14号线', '18号线']],
  guangzhou: [['珠江', '中山五路', '环市东路', '公园前站', '越秀公园', '广佛线'], ['1号线', '2号线', '3号线', '5号线', '6号线', '8号线', '10号线', '11号线', '12号线', '18号线', '22号线', '广佛线', '海珠有轨1号线', 'APM线']],
};
const cities = Object.entries(CITIES).map(([slug, [named, lines]]) => ({ slug, named, lines, city: readCity(gunzipSync(read(`${slug}.city`))), roads: readRoads(gunzipSync(read(`${slug}.roads`))), blocks: readBlocks(gunzipSync(read(`${slug}.blocks`))) }));
// the ground with its roads on it
for (const c of cities) {
  const seen = Object.assign(new Picture(c.city.picture), { pixels: Uint8Array.from(c.city.ground) });
  paintRoads(seen, c.roads, c.city.half);
  c.seen = seen.pixels;
}

test('the sizes told of each city are its files\'', () => {
  for (const { key, bytes, blocks } of PLACES.filter((p) => p.isCity)) assert.deepEqual([bytes, blocks], [read(`${key}.city`).length + read(`${key}.roads`).length, read(`${key}.blocks`).length], key);
});

test('a city is read back as written', () => {
  const { ground, ...header } = readCity(writeCity({ name: '福州', picture: 2 }, Uint8Array.from([0, 9, 12, 13])));
  assert.deepEqual([header, [...ground]], [{ name: '福州', picture: 2 }, [0, 9, 12, 13]]);
});

test('roads are read back as written', () => {
  const lines = [{ kind: 9, width: 3.5, points: [-10.5, 4, 20, 4, 20, 30.5] }, { kind: 10, width: 24, points: [-5600, 900, 5600, -901] }];
  assert.deepEqual(readRoads(writeRoads({ slug: '福州' }, lines)), lines);
});

test('buildings are read back as written', () => {
  const list = [
    { height: 12, old: false, ring: [[-10.5, 4], [20, 4], [20, 30.5]] },
    { height: 632, old: true, ring: [[-900, -401], [-880, -401], [-880, -380], [-900, -380]] },
  ];
  const { cells, ...header } = readBlocks(writeBlocks({ slug: '福州', cell: 400 }, list)), back = cells.flatMap((c) => c.buildings);
  assert.deepEqual(header, { slug: '福州', cell: 400 });
  assert.deepEqual(back.map(({ height, ring }) => ({ height, ring })), list.map(({ height, ring }) => ({ height, ring })));
  assert.ok(back[0].look < 8);
  assert.equal(back[1].look, 8);
});

test('every building has a wall and a roof to its colours, the roof the lighter; in the old quarters the wall', () => {
  const bright = (hex) => [1, 3, 5].reduce((sum, k, i) => sum + parseInt(hex.slice(k, k + 2), 16) * [0.21, 0.72, 0.07][i], 0);
  for (const { walls, roofs } of Object.values(LOOKS)) {
    assert.deepEqual([walls.length, roofs.length], [9, 9]);
    walls.forEach((w, i) => assert.ok((bright(roofs[i]) > bright(w)) === (i < 8), `${roofs[i]} on ${w}`));
  }
});

test('the skyline: as high as the building; round it, slopes', () => {
  const { top, over } = createSkyline({ cells: [{ buildings: [{ height: 600, ring: [[0, 0], [30, 0], [30, 30], [0, 30]] }] }] }, 2000);
  assert.deepEqual([top(10, 10), top(100, 10), over(10, 10), over(1900, 10)], [600, 0, 600, 0]);
  for (let x = 40; x < 1200; x += 40) assert.equal(over(x, 10), 600 - x / 2);
});

test('every city in the menu has its file, and a start inside it', () => {
  const listed = PLACES.filter((p) => p.isCity);
  assert.deepEqual(listed.map((p) => p.key).sort(), Object.keys(CITIES).sort());
  for (const { start } of listed) assert.ok(Math.max(Math.abs(start.x), Math.abs(start.z)) < 4000);
});

for (const { slug, named, lines, city, blocks, roads, seen } of cities) {
  test(`${slug}: its buildings, the same houses, credited`, () => {
    const all = blocks.cells.flatMap((c) => c.buildings);
    assert.deepEqual([blocks.slug, all.length], [slug, blocks.count]);
    assert.ok(Math.abs(all.length / city.houses - 1) < 0.05, `${all.length} for ${city.houses}`);
    assert.ok(all.every((b) => b.height > 0 && b.height <= blocks.tallest && b.ring.length > 2));
    assert.ok(blocks.credits.some((c) => c.includes('GHS-BUILT-H')));
  });

  test(`${slug}: over its buildings: never into one, gently, however tall`, () => {
    const sky = createSkyline(blocks, city.half), below = (x, z) => sky.over(...toCity(x, z)), top = (x, z) => sky.top(...toCity(x, z));
    const { start } = PLACES.find((p) => p.key === slug), towers = blocks.cells.flatMap((c) => c.buildings).sort((a, b) => b.height - a.height);
    let nearest = Infinity, jump = 0, highest = 0;
    for (let run = 0; run < 12; run++) {
      const f = takeOff(start);
      if (run) { // from 2 km off, straight at a tall one, this way and that
        const [east, south] = towers[(run - 1) * 3].ring[0], way = run * 2.4, x = -south, z = east;
        Object.assign(f, { x: x - Math.cos(way) * 2000, z: z - Math.sin(way) * 2000, heading: way });
        if (Math.max(Math.abs(f.x), Math.abs(f.z)) > city.half - 1000) continue;
        f.altitude = Math.max(f.altitude, below(f.x, f.z) + CLEAR);
      }
      assert.ok(f.altitude > below(f.x, f.z) + 15, `begins in one: ${f.altitude} m`);
      const n = Math.hypot(0.64, 0.77), up = [-0.64 / n, 0, 0.77 / n]; // a dive, all the way
      for (let i = 0; i < 60 * 80; i++) {
        const was = f.altitude;
        fly(f, up, 1 / 60, below, city.half);
        nearest = Math.min(nearest, f.altitude - top(f.x, f.z));
        jump = Math.max(jump, f.altitude - was);
        highest = Math.max(highest, f.altitude);
      }
    }
    assert.ok(nearest > 15, `${nearest} m`);
    assert.ok(jump < 0.5, `${jump} m in a frame`);
    assert.ok(highest > blocks.tallest, `went over the tallest: ${highest} m`);
  });

  test(`${slug}: whole, credited, its houses, roads and water drawn`, () => {
    assert.equal(city.slug, slug);
    assert.equal(city.ground.length, city.picture ** 2);
    assert.ok(city.credits.some((c) => c.includes('OpenStreetMap')));
    assert.ok(city.houses > 10000);
    const share = new Array(14).fill(0);
    for (const k of seen) share[k] += 1 / seen.length;
    assert.ok(!city.ground.some((k) => k >= GROUND.path && k <= GROUND.rail), 'roads as lines only');
    assert.ok(roads.length > 5000 && roads.every((r, i) => r.kind >= GROUND.path && r.kind <= GROUND.rail && r.points.length >= 4 && r.width >= (roads[i - 1]?.width ?? 1)), 'the narrow first');
    assert.ok(share[GROUND.plot] > 0.05 && share[GROUND.plot] < 0.4 && share[GROUND.street] > 0.02 && share[GROUND.water] > 0.02, `${share}`);
  });

  test(`${slug}: every landmark named in both languages, and where the plane can go`, () => {
    assert.ok(city.places.length > 5);
    for (const { name, local, x, z } of city.places) {
      assert.ok(name && local);
      assert.ok(Math.max(Math.abs(x), Math.abs(z)) < city.half - 1000, `${name} is past where it turns back`);
    }
  });

  test(`${slug}: the names, the main ones among them; the roads' on a road, the rivers' on water`, () => {
    const metro = JSON.parse(read(`${slug}.metro.json`));
    assert.deepEqual(metro.map((l) => l.name), lines);
    for (const { colour, tracks, stops } of metro) assert.ok(/^#[0-9a-f]{6}$/.test(colour) && tracks.length && [...tracks.flat(), ...stops.flat()].every((m) => Math.abs(m) <= city.half));
    const names = JSON.parse(read(`${slug}.names.json`)), px = (m) => Math.floor(((m + city.half) / (2 * city.half)) * city.picture);
    assert.ok(names.length > 500);
    for (const main of named) assert.ok(names.some(([n]) => n === main), main);
    assert.ok(!names.some(([n, , , , , , kind]) => kind === 3 && /(街道|镇)$/.test(n)), 'no districts');
    assert.ok(!names.some(([n, , , , , , kind]) => kind === 5 && /公安|派出所|警|监狱|解放军|政府/.test(n)), 'no police, no offices');
    let on = 0, all = 0;
    for (const [name, x, z, dx, dz, size, kind] of names) {
      assert.match(name, kind > 2 ? /\p{Script=Han}/u : /^▲?[\p{Script=Han}\d]+$/u);
      if (dx || dz) assert.ok(Math.abs(Math.hypot(dx, dz) - 1) < 0.01);
      assert.ok(kind >= 0 && kind <= 6 + metro.length && size > 0 && Math.max(Math.abs(x), Math.abs(z)) < city.half);
      if (kind >= 2) continue;
      all++;
      let road = false; // within a few metres
      for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) road ||= (kind ? [GROUND.water] : [GROUND.path, GROUND.street, GROUND.avenue]).includes(seen[(px(z) + v) * city.picture + px(x) + u]);
      on += road;
    }
    assert.ok(on > all * 0.93, `${on} of ${all}`);
  });
}

test('the scene\'s north and east are the city\'s', () => {
  assert.deepEqual(toCity(100, 0).map((v) => v + 0), [0, -100]); // north is -z in the city's
  assert.deepEqual(toCity(0, 100).map((v) => v + 0), [100, 0]);
});

test('over a city: never down to the map, never out of it, gently', () => {
  let a = 7, nearest = Infinity, farthest = 0, jump = 0, sharpest = 0;
  const { half } = cities[0].city, chance = () => (a = (a * 48271) % 2147483647) / 2147483647; // the same each time
  for (let run = 0; run < 24; run++) {
    const f = takeOff({ x: -2900, z: 600, heading: run });
    let up = [Math.sin(-0.7), 0, Math.cos(0.7)]; // a dive, all the way
    for (let i = 0; i < 60 * 120; i++) {
      if (run % 2 && i % 90 === 0) up = [Math.sin(-chance()), chance() - 0.5, 0.6];
      const n = Math.hypot(...up), was = f.altitude;
      fly(f, up.map((v) => v / n), 1 / 60, undefined, half);
      nearest = Math.min(nearest, f.altitude);
      farthest = Math.max(farthest, Math.abs(f.x), Math.abs(f.z));
      jump = Math.max(jump, f.altitude - was);
      sharpest = Math.max(sharpest, Math.abs(f.turn));
    }
  }
  assert.ok(nearest > 15, `${nearest} m`);
  assert.ok(farthest < half - 500 && farthest > half - 1000, `${farthest} m`);
  assert.ok(jump < 0.5, `${jump} m in a frame`);
  assert.ok(sharpest <= 0.45, `${sharpest} rad/s`);
});
