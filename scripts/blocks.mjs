// A city's buildings, from its raw data (scripts/fetch.mjs) into
// public/cities/<slug>.blocks: their outlines, and their heights where the
// map has them; else likely ones (src/city/estimate.js)
//   node scripts/blocks.mjs fuzhou
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { VectorTile, classifyRings } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { chanceAt, writeBlocks } from '../src/city/blocks.js';
import { footprint, likelyHeight } from '../src/city/estimate.js';
import { frame, tileToLat, tileToLon } from '../src/city/geo.js';

const CELL = 400; // m
const FLOOR = 3; // m
const LOWEST = 2; // m, whatever the map says
const SMALLEST = 14; // m²: smaller footprints are left out
const OLD_MOST = 1500; // m²: larger ones in an old quarter are new

const slug = process.argv[2];
if (!slug) throw new Error('which city? node scripts/blocks.mjs fuzhou');
const { default: city } = await import(`../cities/${slug}.js`);
const raw = new URL(`../raw/${slug}/`, import.meta.url);
const { toXZ, toLatLon } = frame(city.centre);

// the average height near a place, between its four squares' middles; 0: unknown
const around = JSON.parse(await readFile(new URL('height.json', raw)));
function averageAt(x, z) {
  const [lat, lon] = toLatLon(x, z);
  const gx = (lon - around.west) / around.sx - 0.5, gy = (around.north - lat) / around.sy - 0.5, u = gx - Math.floor(gx), v = gy - Math.floor(gy);
  let sum = 0, weight = 0;
  for (const [i, k] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const c = Math.floor(gx) + i, r = Math.floor(gy) + k;
    const h = c >= 0 && r >= 0 && c < around.width && r < around.height ? around.metres[r * around.width + c] : 0;
    const w = (i ? u : 1 - u) * (k ? v : 1 - v);
    if (h > 0) {
      sum += h * w;
      weight += w;
    }
  }
  return weight > 1e-6 ? sum / weight : 0;
}

const quarters = (city.old ?? []).map(([lat, lon, r]) => [...toXZ(lat, lon), r]);
const buildings = [], seen = new Set();
let known = 0;
for (const file of (await readdir(new URL('overture/', raw))).sort()) {
  const [z, x, y] = file.split(/[-.]/).map(Number);
  const { layers } = new VectorTile(new PbfReader(await readFile(new URL(`overture/${file}`, raw))));
  for (const layer of [layers.building, layers.building_part]) {
    for (let n = 0; n < (layer?.length ?? 0); n++) {
      const f = layer.feature(n), p = f.properties;
      if (f.type !== 3 || p.is_underground || (p.has_parts && p.building_id === undefined)) continue;
      const [x0, y0, x1, y1] = f.bbox(), mx = (x0 + x1) / 2, my = (y0 + y1) / 2; // a tile's edge repeats its neighbour's: kept where its middle is
      if (mx < 0 || my < 0 || mx >= f.extent || my >= f.extent || seen.has(p.id)) continue;
      seen.add(p.id);
      for (const [outline] of classifyRings(f.loadGeometry())) {
        let ring = outline.slice(0, -1).map((q) => toXZ(tileToLat(y + q.y / f.extent, z), tileToLon(x + q.x / f.extent, z)).map((m) => Math.round(m * 2) / 2));
        ring = ring.filter(([a, b], i) => { // no doubled points, none along a straight wall
          const [ax, az] = ring.at(i - 1), [bx, bz] = ring[(i + 1) % ring.length];
          return (a !== ax || b !== az) && Math.abs((a - ax) * (bz - az) - (b - az) * (bx - ax)) > 0.3 * Math.hypot(bx - ax, bz - az);
        });
        if (ring.length < 3) continue;
        const shape = footprint(ring);
        if (shape.area < SMALLEST || Math.max(Math.abs(shape.x), Math.abs(shape.z)) > city.half - 30) continue;
        const chance = chanceAt(shape.x, shape.z);
        const old = quarters.some(([a, b, r]) => Math.hypot(shape.x - a, shape.z - b) < r) && shape.area < OLD_MOST;
        const mapped = Number(p.height) || Number(p.num_floors) * FLOOR || 0;
        if (mapped) known++;
        buildings.push({ height: Math.max(LOWEST, mapped || (old ? 5 + Math.round(chance * 3) : likelyHeight(shape, averageAt(shape.x, shape.z), chance))), old, ring });
      }
    }
  }
}

const heights = buildings.map((b) => Math.round(b.height)).sort((a, b) => a - b);
const { overture } = JSON.parse(await readFile(new URL('sources.json', raw)));
const packed = gzipSync(writeBlocks({
  slug,
  count: buildings.length,
  known,
  tallest: heights.at(-1),
  cell: CELL,
  overture,
  licence: 'ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/',
  credits: ['Buildings\' heights, most of them estimated: GHS-BUILT-H R2023A, European Commission JRC, CC BY 4.0'],
}, buildings), { level: 9 });
await writeFile(new URL(`../public/cities/${slug}.blocks`, import.meta.url), packed);
console.log(`${slug}.blocks: ${packed.length} bytes; ${buildings.length} buildings, ${known} of known height; heights ${[0.05, 0.25, 0.5, 0.75, 0.95, 0.99].map((q) => heights[Math.floor(q * heights.length)]).join(', ')}, tallest ${heights.slice(-6).join(', ')} m`);
