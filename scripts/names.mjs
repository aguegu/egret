// The roads' names on a city's map: where each goes, along its road, into
// public/cities/<slug>.names.json, [[name, x, z, dx, dz, size], …]: the middle
// (m, x east, z south), the way it reads, a character's size (m).
//   node scripts/names.mjs fuzhou   (raw/<slug>/osm: branch dev's fetch.mjs)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { readCity } from '../src/city/format.js';
import { frame, tileToLat, tileToLon } from '../src/city/geo.js';

const SIZE = { motorway: 34, trunk: 34, primary: 32, secondary: 28, tertiary: 21, minor: 15 }; // m
const APART = 850; // m between two of the same name
const STRAIGHT = 0.985; // the chord to the road under a name
const ROOM = 1.15; // of the name's own size, kept clear round it
const STEP = 12; // m

const slug = process.argv[2];
if (!slug) throw new Error('which city? node scripts/names.mjs fuzhou');
const raw = new URL(`../raw/${slug}/osm/`, import.meta.url), at = (ext) => new URL(`../public/cities/${slug}.${ext}`, import.meta.url);
const { centre, half } = readCity(gunzipSync(readFileSync(at('city')))), { toXZ } = frame(centre);

// the Chinese of it alone: some have the English in the same field
const chinese = (p) => [p['name:zh'], p['name:nonlatin'], p.name].map((n) => n?.match(/[\p{Script=Han}\d]*\p{Script=Han}+[\p{Script=Han}\d]*/u)?.[0]).find(Boolean);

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
for (const file of readdirSync(raw)) {
  const [z, x, y] = file.split(/[-.]/).map(Number);
  const layer = new VectorTile(new PbfReader(readFileSync(new URL(file, raw)))).layers.transportation_name;
  for (let i = 0; i < (layer?.length ?? 0); i++) {
    const f = layer.feature(i), size = SIZE[f.properties.class], name = chinese(f.properties);
    if (f.type !== 2 || !size || !name || /隧道|构造/.test(name)) continue; // tunnels aren't on the map
    const long = [...name].length * size, n = Math.ceil(long / STEP);
    for (const line of f.loadGeometry()) {
      const road = even(line.map((p) => toXZ(tileToLat(y + p.y / f.extent, z), tileToLon(x + p.x / f.extent, z))));
      for (let k = 0; k + n < road.length; k += 2) {
        const [ax, az] = road[k], [bx, bz] = road[k + n], chord = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2;
        if (chord < n * STEP * STRAIGHT || Math.max(Math.abs(mx), Math.abs(mz)) > half - 300) continue;
        const bend = Math.max(...road.slice(k, k + n + 1).map(([px, pz]) => Math.abs((px - mx) * (bz - az) - (pz - mz) * (bx - ax)) / chord));
        places.push({ name, size, long, x: mx, z: mz, dx: (bx - ax) / chord, dz: (bz - az) / chord, bend: bend + Math.abs(k + n / 2 - road.length / 2) * 0.05 });
      }
    }
  }
}

// the bigger roads first, the straightest stretches; none over another
places.sort((a, b) => b.size - a.size || a.bend - b.bend);
const dots = ({ x, z, dx, dz, long, size }) => { // a name as a row of circles
  const n = Math.max(1, Math.round(long / size));
  return Array.from({ length: n }, (_, k) => [x + dx * size * (k - (n - 1) / 2), z + dz * size * (k - (n - 1) / 2)]);
};
const kept = [];
for (const p of places) {
  if (kept.some((q) => q.name === p.name && Math.hypot(q.x - p.x, q.z - p.z) < APART)) continue;
  const mine = dots(p);
  if (kept.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < (q.long + p.long) && q.dots.some(([ax, az]) => mine.some(([bx, bz]) => Math.hypot(ax - bx, az - bz) < (q.size + p.size) / 2 * ROOM)))) continue;
  kept.push({ ...p, dots: mine });
}
const list = kept.map(({ name, x, z, dx, dz, size }) => [name, Math.round(x), Math.round(z), Number(dx.toFixed(3)), Number(dz.toFixed(3)), size]);
writeFileSync(at('names.json'), `[\n${list.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`);
console.log(`${list.length} names placed, ${new Set(list.map((l) => l[0])).size} roads`);
