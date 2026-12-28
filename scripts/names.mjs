// The names on a city's map, its roads', water's, peaks', places' and parks': where each goes,
// into public/cities/<slug>.names.json, [[name, x, z, dx, dz, size, kind], …]:
// the middle (m, x east, z south), the way it reads (0, 0: across the view), a
// character's size (m), 0 a road's, 1 water's, 2 a peak's, 3 a
// place's (an island, a village, an estate), 4 a park's.
//   node scripts/names.mjs fuzhou   (raw/<slug>/osm: branch dev's fetch.mjs)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { readCity } from '../src/city/format.js';
import { frame, tileToLat, tileToLon } from '../src/city/geo.js';

const SIZE = { motorway: 34, trunk: 34, primary: 32, secondary: 28, tertiary: 21, minor: 15 }; // m
const RIVER = { river: 24, canal: 20, stream: 17 }, LAKE = 24, PEAK = 30;
// no districts, nor their parts: nothing to see of them from the air
const PLACE = { island: 46, village: 28, hamlet: 24, neighbourhood: 17 }, PARK = 22;
const NUDGES = [0, 40, 80, 120, 170]; // m a crowded one may move
const WIDE_M = 150, WIDEST = 70; // a river this wide: its name this big
const APART = 850; // m between two of the same name
const STRAIGHT = 0.985; // the chord to the road under a name
const ROOM = 1.15; // of the name's own size, kept clear round it
const STEP = 12; // m

const slug = process.argv[2];
if (!slug) throw new Error('which city? node scripts/names.mjs fuzhou');
const raw = new URL(`../raw/${slug}/osm/`, import.meta.url), at = (ext) => new URL(`../public/cities/${slug}.${ext}`, import.meta.url);
const { centre, half, ground, picture, places: landmarks } = readCity(gunzipSync(readFileSync(at('city')))), { toXZ } = frame(centre);
const WATER = 12; // src/city/looks.js's
const isWater = (x, z) => ground[Math.floor(((z + half) / (2 * half)) * picture) * picture + Math.floor(((x + half) / (2 * half)) * picture)] === WATER;

// the Chinese of it alone: some have the English in the same field
const chinese = (p) => [p['name:zh'], p['name:nonlatin'], p.name].map((n) => n?.match(/[\p{Script=Han}\d]*\p{Script=Han}+[\p{Script=Han}\d]*/u)?.[0]).find(Boolean);

// a place's or a park's: all of it, brackets, blocks and numbers too
const whole = (p) => [p['name:zh'], p.name, p['name:nonlatin']].map((n) => n?.replace(/\s+/g, '')).find((n) => /\p{Script=Han}/u.test(n ?? '') && n !== '公园');

// each road's lines cut to even steps
const even = (line) => {
  const out = [line[0]];
  let left = STEP;
  for (let i = 1; i < line.length; i++) {
    let [x, z] = line[i - 1];
    const [bx, bz] = line[i];
    for (let d = Math.hypot(bx - x, bz - z); d >= left; d = Math.hypot(bx - x, bz - z)) {
      x += ((bx - x) / d) * left;
      z += ((bz - z) / d) * left;
      out.push([x, z]);
      left = STEP;
    }
    left -= Math.hypot(bx - x, bz - z);
  }
  return out;
};

const places = [];
// every place on a line the name fits, straight enough
function along(road, name, usual, kind) {
  for (let k = 0; k < road.length; k += 2) {
    const [ax, az] = road[k], next = road[k + 1];
    if (!next) break;
    // water this far to both sides?
    const step = Math.hypot(next[0] - ax, next[1] - az) || 1, sx = -((next[1] - az) / step) * WIDE_M / 2, sz = ((next[0] - ax) / step) * WIDE_M / 2;
    const size = kind === 1 && Math.max(Math.abs(ax), Math.abs(az)) < half - WIDE_M && isWater(ax + sx, az + sz) && isWater(ax - sx, az - sz) ? WIDEST : usual;
    const long = [...name].length * size, n = Math.ceil(long / STEP);
    if (k + n >= road.length) continue;
    const [bx, bz] = road[k + n], chord = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2;
    if (chord < n * STEP * STRAIGHT || Math.max(Math.abs(mx), Math.abs(mz)) > half - 300) continue;
    const bend = Math.max(...road.slice(k, k + n + 1).map(([px, pz]) => Math.abs((px - mx) * (bz - az) - (pz - mz) * (bx - ax)) / chord));
    places.push({ name, size, long, x: mx, z: mz, dx: (bx - ax) / chord, dz: (bz - az) / chord, bend: bend + Math.abs(k + n / 2 - road.length / 2) * 0.05, kind });
  }
}

for (const file of readdirSync(raw)) {
  const [z, x, y] = file.split(/[-.]/).map(Number);
  const { layers } = new VectorTile(new PbfReader(readFileSync(new URL(file, raw)))), layer = layers.transportation_name;
  const metres = (f) => (p) => toXZ(tileToLat(y + p.y / f.extent, z), tileToLon(x + p.x / f.extent, z));
  for (const [from, sized, kind] of [[layers.water_name, () => LAKE, 1], [layers.mountain_peak, () => PEAK, 2], [layers.place, (p) => PLACE[p.class], 3], [layers.poi, (p) => ['park', 'theme_park', 'garden'].includes(p.class) && PARK, 4]]) {
    for (let i = 0; i < (from?.length ?? 0); i++) {
      const f = from.feature(i), name = (kind > 2 ? whole : chinese)(f.properties), size = sized(f.properties);
      if (f.type !== 1 || !name || !size) continue;
      const [px, pz] = metres(f)(f.loadGeometry()[0][0]);
      if (Math.max(Math.abs(px), Math.abs(pz)) > half - 300 || landmarks.some((l) => l.local === name)) continue; // a landmark has its sign
      places.push({ name: kind === 2 ? `▲${name}` : name, size, long: ([...name].length + (kind === 2)) * size, x: px, z: pz, dx: 0, dz: 0, bend: 0, kind });
    }
  }
  for (let i = 0; i < (layers.waterway?.length ?? 0); i++) {
    const f = layers.waterway.feature(i), name = chinese(f.properties), usual = RIVER[f.properties.class];
    if (f.type !== 2 || !usual || !name || f.properties.brunnel === 'tunnel') continue;
    for (const line of f.loadGeometry()) along(even(line.map(metres(f))), name, usual, 1);
  }
  for (let i = 0; i < (layer?.length ?? 0); i++) {
    const f = layer.feature(i), size = SIZE[f.properties.class], name = chinese(f.properties);
    if (f.type !== 2 || !size || !name || /隧道|构造/.test(name)) continue; // tunnels aren't on the map
    for (const line of f.loadGeometry()) along(even(line.map(metres(f))), name, size, 0);
  }
}

// places and parks first, as they've one spot each; then the bigger roads, the straightest stretches; none over another
places.sort((a, b) => (b.kind > 2) - (a.kind > 2) || b.size - a.size || a.bend - b.bend);
const dots = ({ x, z, dx, dz, long, size }) => { // a name as a row of circles; one that turns with the view, as its whole reach
  if (!dx && !dz) return [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [x + Math.cos(k * Math.PI / 4) * long / 2.6, z + Math.sin(k * Math.PI / 4) * long / 2.6]).concat([[x, z]]);
  const n = Math.max(1, Math.round(long / size));
  return Array.from({ length: n }, (_, k) => [x + dx * size * (k - (n - 1) / 2), z + dz * size * (k - (n - 1) / 2)]);
};
const kept = [];
const free = (p, mine) => !kept.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < (q.long + p.long) && q.dots.some(([ax, az]) => mine.some(([bx, bz]) => Math.hypot(ax - bx, az - bz) < (q.size + p.size) / 2 * ROOM)));
const wanted = new Set(places.map((p) => `${p.kind} ${p.name}`));
for (const p of places) {
  if (kept.some((q) => q.name === p.name && Math.hypot(q.x - p.x, q.z - p.z) < APART)) continue;
  const spots = p.kind > 2 ? NUDGES.flatMap((r) => Array.from({ length: r ? 12 : 1 }, (_, k) => ({ ...p, x: p.x + r * Math.cos(k * Math.PI / 6), z: p.z + r * Math.sin(k * Math.PI / 6) }))) : [p];
  const spot = spots.find((s) => free(s, dots(s)));
  if (spot) kept.push({ ...spot, dots: dots(spot) });
}
const list = kept.map(({ name, x, z, dx, dz, size, kind }) => [name, Math.round(x), Math.round(z), Number(dx.toFixed(3)), Number(dz.toFixed(3)), size, kind]);
writeFileSync(at('names.json'), `[\n${list.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`);
for (const [kind, what] of ['roads', 'waters', 'peaks', 'places', 'parks'].entries()) {
  const names = new Set(list.filter((l) => l[6] === kind).map((l) => l[0]));
  console.log(`${names.size} ${what}; no room for: ${[...wanted].filter((w) => w.startsWith(`${kind} `) && !names.has(w.slice(2))).map((w) => w.slice(2)).join(' ') || 'none'}`);
}
