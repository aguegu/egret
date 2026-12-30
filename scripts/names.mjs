// The names on a city's map, its roads', water's, peaks', places' and parks': where each goes,
// into public/cities/<slug>.names.json, [[name, x, z, dx, dz, size, kind], …]:
// the middle (m, x east, z south), the way it reads (0, 0: across the view), a
// character's size (m), 0 a road's, 1 water's, 2 a peak's, 3 a
// place's (an island, a village, an estate), 4 a park's, 5 a spot's (a school,
// a temple, a stop), seen from near only, 6 a metro station's, 7 and on the
// metro's lines', in <slug>.metro.json's order (scripts/metro.mjs, run first).
//   node scripts/names.mjs fuzhou   (raw/<slug>/osm: branch dev's fetch.mjs)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { readCity } from '../src/city/format.js';
import { Picture } from '../src/city/paint.js';
import { paintRoads, readRoads } from '../src/city/roads.js';
import { frame, tileToLat, tileToLon } from '../src/city/geo.js';

const SIZE = { motorway: 34, trunk: 34, primary: 32, secondary: 28, tertiary: 21, minor: 15 }; // m
const RIVER = { river: 24, canal: 20, stream: 17 }, LAKE = 24, PEAK = 30;
// no districts, nor their parts: nothing to see of them from the air
const PLACE = { island: 46, village: 28, hamlet: 24, neighbourhood: 17 }, PARK = 22;
// the spots worth finding from the air, by the map's subclass, or class: no offices, police, banks, hotels
const SPOT = {
  station: 20,
  bus_station: 13,
  bus_stop: 11,
  school: 15,
  kindergarten: 12,
  college: 16,
  university: 16,
  hospital: 14,
  place_of_worship: 12,
  museum: 14,
  library: 12,
  theatre: 14,
  music: 12,
  arts_centre: 12,
  gallery: 11,
  artwork: 9,
  sports_centre: 12,
  stadium: 16,
  attraction: 13,
  castle: 11,
  monument: 11,
  mall: 13,
  marketplace: 11,
  supermarket: 10,
};
const PART = /^(.{1,2}|.*(\d+号?|[东南西北]+\d*)(门|楼|厅|馆)|.*(楼|急诊|入口|出口))$/; // of a hospital, a mall: its gates and buildings
const OFFICIAL = /公安|警|监狱|解放军|部队|海军|政府|档案|委会/; // nor by another name
const STATION = 20, LINE = 26, LINE_APART = 1600, AT_STOP = 300; // m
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
const seen = Object.assign(new Picture(picture), { pixels: Uint8Array.from(ground) }); // its bridges on the water
paintRoads(seen, readRoads(gunzipSync(readFileSync(at('roads')))), half);
const WATER = 12; // src/city/looks.js's
const isWater = (x, z) => seen.pixels[Math.floor(((z + half) / (2 * half)) * picture) * picture + Math.floor(((x + half) / (2 * half)) * picture)] === WATER;

// the Chinese of it alone: some have the English in the same field
const chinese = (p) => [p['name:zh'], p['name:nonlatin'], p.name].map((n) => n?.match(/[\p{Script=Han}\d]*\p{Script=Han}+[\p{Script=Han}\d]*/u)?.[0]).find(Boolean);

// a place's or a park's: all of it, brackets, blocks and numbers too
const whole = (p) => [p['name:zh'], p.name, p['name:nonlatin']].map((n) => n?.replace(/\s+/g, '')).find((n) => /\p{Script=Han}/u.test(n ?? '') && n !== '公园');

// a spot's: without what's in brackets; a railway's with what it is
function spotted(p) {
  const name = whole(p)?.replace(/[（(].*$/, '').replace(/(站|寺)\1$/, '$1'), what = p.subclass;
  if (!/\p{Script=Han}/u.test(name ?? '') || OFFICIAL.test(name)) return undefined;
  const add = { station: '站', bus_stop: '公交站' }[what];
  if (add) return /站$/.test(name) ? name : name + add;
  if (PART.test(name)) return undefined;
  return ['school', 'kindergarten'].includes(what) ? name.replace(/^福州市(?=.{4})/, '') : name;
}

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

const metro = JSON.parse(readFileSync(at('metro.json'))), stops = metro.flatMap((l) => l.stops);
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
  for (const [from, sized, kind] of [[layers.water_name, () => LAKE, 1], [layers.mountain_peak, () => PEAK, 2], [layers.place, (p) => PLACE[p.class], 3], [layers.poi, (p) => ['park', 'theme_park', 'garden'].includes(p.class) && PARK, 4], [layers.poi, (p) => SPOT[p.subclass] ?? (p.subclass === p.class || p.class === 'place_of_worship' || p.class === 'castle' ? SPOT[p.class] : undefined), 5]]) {
    for (let i = 0; i < (from?.length ?? 0); i++) {
      const f = from.feature(i), name = (kind === 5 ? spotted : kind > 2 ? whole : chinese)(f.properties), size = sized(f.properties);
      if (f.type !== 1 || !name || !size) continue;
      const [px, pz] = metres(f)(f.loadGeometry()[0][0]);
      if (Math.max(Math.abs(px), Math.abs(pz)) > half - 300 || landmarks.some((l) => l.local === name)) continue; // a landmark has its sign
      places.push({ name: kind === 2 ? `▲${name}` : name, size, long: ([...name].length + (kind === 2)) * size, x: px, z: pz, dx: 0, dz: 0, bend: 0, kind });
    }
  }
  for (let i = 0; i < (layers.poi?.length ?? 0); i++) { // the stations, each at its nearest stop
    const f = layers.poi.feature(i), name = f.properties.subclass === 'subway' && whole(f.properties)?.replace(/(.)站+$/, '$1');
    if (!name || /在建/.test(name)) continue;
    const [px, pz] = metres(f)(f.loadGeometry()[0][0]), far = ([sx, sz]) => Math.hypot(sx - px, sz - pz), stop = stops.toSorted((a, b) => far(a) - far(b))[0];
    if (far(stop) < AT_STOP) places.push({ name: `${name}站`, size: STATION, long: ([...name].length + 3) * STATION, x: stop[0], z: stop[1], dx: 0, dz: 0, bend: 0, kind: 6 });
  }
  for (let i = 0; i < (layers.waterway?.length ?? 0); i++) {
    const f = layers.waterway.feature(i), name = chinese(f.properties)?.replace(/^(.*江).*航道.*$/, '$1'), usual = RIVER[f.properties.class];
    if (f.type !== 2 || !usual || !name || f.properties.brunnel === 'tunnel') continue;
    for (const line of f.loadGeometry()) along(even(line.map(metres(f))), name, usual, 1);
  }
  for (let i = 0; i < (layer?.length ?? 0); i++) {
    const f = layer.feature(i), size = SIZE[f.properties.class], name = chinese(f.properties);
    if (f.type !== 2 || !size || !name || /隧道|构造|[入出]口$|辅路$/.test(name)) continue; // tunnels aren't on the map; ramps and side lanes are their road's
    for (const line of f.loadGeometry()) along(even(line.map(metres(f))), name, size, 0);
  }
}

metro.forEach(({ name, tracks }, k) => {
  for (const t of tracks) along(even(Array.from({ length: t.length / 2 }, (_, i) => [t[i * 2], t[i * 2 + 1]])), name, LINE, 7 + k);
});

// the stations, then places and parks first, as they've one spot each; the near-only last; between them the metro's lines, then the bigger roads, the straightest stretches; none over another
const rank = (kind) => [3, 3, 3, 1, 1, 4, 0][kind] ?? 2;
places.sort((a, b) => rank(a.kind) - rank(b.kind) || b.size - a.size || a.bend - b.bend);
const dots = ({ x, z, dx, dz, long, size }) => { // a name as a row of circles; one that turns with the view, as its whole reach
  if (!dx && !dz) {
    const rings = Math.ceil(long / 2 / size);
    return Array.from({ length: rings }, (_, r) => Array.from({ length: Math.max(1, Math.ceil(2 * Math.PI * r)) }, (__, k) => {
      const a = k / Math.max(1, r);
      return [x + Math.cos(a) * r * size, z + Math.sin(a) * r * size];
    })).flat();
  }
  const n = Math.max(1, Math.round(long / size));
  return Array.from({ length: n }, (_, k) => [x + dx * size * (k - (n - 1) / 2), z + dz * size * (k - (n - 1) / 2)]);
};
const kept = [];
const free = (p, mine) => !kept.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < (q.long + p.long) && q.dots.some(([ax, az]) => mine.some(([bx, bz]) => Math.hypot(ax - bx, az - bz) < (q.size + p.size) / 2 * ROOM)));
const wanted = new Set(places.map((p) => `${p.kind} ${p.name}`));
for (const p of places) {
  if (kept.some((q) => q.name === p.name && Math.hypot(q.x - p.x, q.z - p.z) < (p.kind > 6 ? LINE_APART : APART))) continue;
  const spots = [3, 4, 5].includes(p.kind) ? NUDGES.flatMap((r) => Array.from({ length: r ? 12 : 1 }, (_, k) => ({ ...p, x: p.x + r * Math.cos(k * Math.PI / 6), z: p.z + r * Math.sin(k * Math.PI / 6) }))) : [p];
  const spot = spots.find((s) => free(s, dots(s)));
  if (spot) kept.push({ ...spot, dots: dots(spot) });
}
const list = kept.map(({ name, x, z, dx, dz, size, kind }) => [name, Math.round(x), Math.round(z), Number(dx.toFixed(3)), Number(dz.toFixed(3)), size, kind]);
writeFileSync(at('names.json'), `[\n${list.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`);
for (const [kind, what] of ['roads', 'waters', 'peaks', 'places', 'parks', 'spots', 'stations', ...metro.map((l) => l.name)].entries()) {
  const names = new Set(list.filter((l) => l[6] === kind).map((l) => l[0]));
  console.log(`${names.size} ${what}; no room for: ${[...wanted].filter((w) => w.startsWith(`${kind} `) && !names.has(w.slice(`${kind} `.length))).map((w) => w.slice(`${kind} `.length)).join(' ') || 'none'}`);
}
