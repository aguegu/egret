import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { groundAt, readBuildings, readCity, readTrees, writeBuildings, writeTrees } from '../src/city/format.js';
import { flatten, toCity } from '../src/city/load.js';
import { createSkyline } from '../src/city/skyline.js';
import { fly, takeOff } from '../src/lib/flight.js';

const city = readCity(gunzipSync(readFileSync(new URL('../public/cities/fuzhou.city', import.meta.url))));

test('buildings and trees are read back as written', () => {
  const list = [
    { height: 12, look: 3, ring: [[-10.5, 4], [20, 4], [20, 30.5]] },
    { height: 141, look: 8, ring: [[-900, -401], [-880, -401], [-880, -380], [-900, -380]] },
  ];
  assert.deepEqual(readBuildings(writeBuildings(list, 400), 400).flatMap((c) => c.buildings), list);
  const trees = [[-5, 7, 9], [300, -4000, 12]];
  assert.deepEqual(readTrees(writeTrees(trees)), trees);
});

test('Fuzhou\'s file: whole, credited', () => {
  assert.equal(city.ground.length, city.picture ** 2);
  assert.equal(city.shade.length, city.shadeSize ** 2);
  assert.equal(city.relief.length, city.reliefSize ** 2);
  assert.equal(city.cells.reduce((n, c) => n + c.buildings.length, 0), city.buildings);
  assert.ok(city.buildings > 10000);
  assert.ok(city.credits.some((c) => c.includes('OpenStreetMap')));
});

test('every landmark named in both languages, and where the plane can go', () => {
  assert.ok(city.places.length > 5);
  for (const { name, local, x, z } of city.places) {
    assert.ok(name && local);
    assert.ok(Math.max(Math.abs(x), Math.abs(z)) < city.half - 1000, `${name} is past where it turns back`);
  }
});

test('the names: Chinese, the main ones among them; the roads\' on a road, the rivers\' on water', () => {
  const metro = JSON.parse(readFileSync(new URL('../public/cities/fuzhou.metro.json', import.meta.url)));
  assert.deepEqual(metro.map((l) => l.name), ['1号线', '2号线', '4号线', '5号线', '滨海快线']);
  for (const { colour, tracks, stops } of metro) assert.ok(/^#[0-9a-f]{6}$/.test(colour) && tracks.length && stops.length && [...tracks.flat(), ...stops.flat()].every((m) => Math.abs(m) <= city.half));
  const names = JSON.parse(readFileSync(new URL('../public/cities/fuzhou.names.json', import.meta.url))), px = (m) => Math.floor(((m + city.half) / (2 * city.half)) * city.picture);
  assert.ok(names.length > 500);
  for (const main of ['八一七南路', '五一中路', '解放大桥', '白龙江', '晋安河', '▲金牛山', '南台岛', '西湖公园', '福州东站', '东街口站', '1号线', '福建大剧院', '洪山桥公交站']) assert.ok(names.some(([n]) => n === main), main);
  assert.ok(!names.some(([n]) => /(区|街道|镇)$/.test(n) && /^(鼓楼|台江|仓山|晋安|洋中)/.test(n)), 'no districts');
  assert.ok(!names.some(([n]) => /公安|派出所|警|监狱|解放军|政府/.test(n)), 'no police, no offices');
  let on = 0, all = 0;
  for (const [name, x, z, dx, dz, size, kind] of names) {
    assert.match(name, kind > 2 ? /\p{Script=Han}/u : /^▲?[\p{Script=Han}\d]+$/u);
    if (dx || dz) assert.ok(Math.abs(Math.hypot(dx, dz) - 1) < 0.01);
    assert.ok(kind >= 0 && kind <= 6 + metro.length && size > 0 && Math.max(Math.abs(x), Math.abs(z)) < city.half);
    if (kind >= 2) continue;
    all++;
    let road = false; // within a few metres
    for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) road ||= (kind ? [12] : [8, 9, 10]).includes(city.ground[(px(z) + v) * city.picture + px(x) + u]);
    on += road;
  }
  assert.ok(on > all * 0.93, `${on} of ${all}`);
});

test('laid flat as a map: nothing stands, the houses are printed, the river and the streets untouched', () => {
  const flat = flatten(city), top = createSkyline(flat), plots = flat.ground.reduce((n, k) => n + (k === 13), 0) / flat.ground.length;
  assert.ok(plots > 0.05 && plots < 0.4, `${plots}`);
  assert.ok(city.ground.every((k, i) => k < 8 || k === 13 || flat.ground[i] === k));
  for (const p of flat.places) assert.equal(top(p.x, p.z), 0);
});

test('the scene\'s north and east are the city\'s', () => {
  assert.deepEqual(toCity(100, 0).map((v) => v + 0), [0, -100]); // north is -z in the city's
  assert.deepEqual(toCity(0, 100).map((v) => v + 0), [100, 0]);
});

test('over the city: never into a house or a hill, never out of it, gently', () => {
  const top = createSkyline(city), below = (x, z) => top(...toCity(x, z));
  let a = 7, nearest = Infinity, farthest = 0, jump = 0, sharpest = 0;
  const chance = () => (a = (a * 48271) % 2147483647) / 2147483647; // the same each time
  for (let run = 0; run < 24; run++) {
    const f = takeOff({ x: -2900, z: 600, heading: run });
    let up = [Math.sin(-0.7), 0, Math.cos(0.7)]; // a dive, all the way
    for (let i = 0; i < 60 * 120; i++) {
      if (run % 2 && i % 90 === 0) up = [Math.sin(-chance()), chance() - 0.5, 0.6];
      const n = Math.hypot(...up), was = f.altitude;
      fly(f, up.map((v) => v / n), 1 / 60, below, city.half);
      nearest = Math.min(nearest, f.altitude - groundAt(city, ...toCity(f.x, f.z)), f.altitude - below(f.x, f.z));
      farthest = Math.max(farthest, Math.abs(f.x), Math.abs(f.z));
      jump = Math.max(jump, f.altitude - was);
      sharpest = Math.max(sharpest, Math.abs(f.turn));
    }
  }
  assert.ok(nearest > 15, `${nearest} m`);
  assert.ok(farthest < city.half - 500 && farthest > city.half - 1000, `${farthest} m`);
  assert.ok(jump < 0.5, `${jump} m in a frame`);
  assert.ok(sharpest <= 0.45, `${sharpest} rad/s`);
});
