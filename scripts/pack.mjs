// A city's raw data (scripts/fetch.mjs) into one file, public/cities/<slug>.city
//   node scripts/pack.mjs fuzhou
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { VectorTile, classifyRings } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { PNG } from 'pngjs';
import { frame, lonToTile, latToTile, tileToLat, tileToLon } from '../src/city/geo.js';
import { GROUND as G } from '../src/city/ground.js';
import { Picture } from '../src/city/paint.js';
import { footprint, likelyHeight } from '../src/city/estimate.js';
import { groundAt, writeBuildings, writeCity, writeTrees } from '../src/city/format.js';

const PICTURE = 4096;
const SHADE = 2048;
const RELIEF = 281; // points a side
const DEM_Z = 13;
const CELL = 400; // metres
const FLOOR = 3;
const SUN = [-0.55, -0.6]; // a shadow's reach a metre of height, x and z: the sun south-east
const LAND = 2; // m: the lowest dry ground, above the water at 0
const SMALLEST = 14; // m²: smaller footprints are left out
const WOOD_SLOPE = 0.22;
const MOST_TREES = 26000;
const WIDTH = { motorway: 24, trunk: 22, primary: 18, secondary: 14, tertiary: 11, minor: 7, service: 5, track: 4, path: 3, raceway: 8, pier: 6 };
const AVENUES = ['motorway', 'trunk', 'primary'];

const slug = process.argv[2];
if (!slug) throw new Error('which city? node scripts/pack.mjs fuzhou');
const { default: city } = await import(`../cities/${slug}.js`);
const raw = new URL(`../raw/${slug}/`, import.meta.url);
const { half } = city;
const { toXZ, toLatLon } = frame(city.centre);
const started = performance.now();
const say = (text) => console.log(`${((performance.now() - started) / 1000).toFixed(1)} s  ${text}`);

const hash = (x, z) => {
  let h = Math.imul(Math.round(x * 2), 73856093) ^ Math.imul(Math.round(z * 2), 19349663);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
};

// each tile of raw/<slug>/<name>/, and its points in the city's metres
async function* tiles(name) {
  for (const file of (await readdir(new URL(`${name}/`, raw))).sort()) {
    const [z, x, y] = file.split(/[-.]/).map(Number);
    const { layers } = new VectorTile(new PbfReader(await readFile(new URL(`${name}/${file}`, raw))));
    const features = (layer) => Array.from({ length: layers[layer]?.length ?? 0 }, (_, i) => layers[layer].feature(i));
    const place = (extent) => (p) => toXZ(tileToLat(y + p.y / extent, z), tileToLon(x + p.x / extent, z));
    yield { features, place };
  }
}

// --- the ground's height: hills kept, the buildings' bumps in it opened away
async function relief(isWater) {
  const pngs = new Map();
  for (const file of await readdir(new URL('dem/', raw))) pngs.set(file.replace(/^\d+-|\.png$/g, ''), PNG.sync.read(await readFile(new URL(`dem/${file}`, raw))));
  const pixel = (px, py) => {
    const png = pngs.get(`${Math.floor(px / 256)}-${Math.floor(py / 256)}`);
    if (!png) return 0;
    const i = ((py % 256) * 256 + (px % 256)) * 4;
    return png.data[i] * 256 + png.data[i + 1] + png.data[i + 2] / 256 - 32768;
  };
  const n = (RELIEF - 1) * 2 + 1; // worked out at half the step
  let h = new Float32Array(n * n);
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < n; i++) {
      const [lat, lon] = toLatLon(-half + (i / (n - 1)) * 2 * half, -half + (k / (n - 1)) * 2 * half);
      h[k * n + i] = pixel(Math.floor(lonToTile(lon, DEM_Z) * 256), Math.floor(latToTile(lat, DEM_Z) * 256));
    }
  }
  const pass = (from, reach, pick) => {
    const across = new Float32Array(n * n), out = new Float32Array(n * n);
    for (const [src, dst, step, line] of [[from, across, 1, n], [across, out, n, 1]]) {
      for (let a = 0; a < n; a++) {
        for (let b = 0; b < n; b++) {
          const near = [];
          for (let d = Math.max(0, b - reach); d <= Math.min(n - 1, b + reach); d++) near.push(src[a * line + d * step]);
          dst[a * line + b * step] = pick(near);
        }
      }
    }
    return out;
  };
  const mean = (v) => v.reduce((s, x) => s + x, 0) / v.length;
  h = pass(pass(h, 3, (v) => Math.min(...v)), 3, (v) => Math.max(...v));
  h = pass(pass(h, 2, mean), 2, mean);
  const out = new Int16Array(RELIEF * RELIEF);
  for (let k = 0; k < RELIEF; k++) {
    for (let i = 0; i < RELIEF; i++) {
      const x = -half + (i / (RELIEF - 1)) * 2 * half, z = -half + (k / (RELIEF - 1)) * 2 * half;
      out[k * RELIEF + i] = isWater(x, z) ? 0 : Math.round(Math.max(LAND, h[2 * k * n + 2 * i]) * 10);
    }
  }
  return out;
}

// --- the ground's picture
const px = (v) => ((v + half) / (2 * half)) * PICTURE;
const scale = PICTURE / (2 * half); // pixels a metre
const toPicture = ([x, z]) => [px(x), px(z)];
const picture = new Picture(PICTURE);
const LANDUSE = { residential: G.built, commercial: G.built, retail: G.built, industrial: G.built, school: G.built, university: G.built, college: G.built, hospital: G.built, railway: G.built, cemetery: G.grass, pitch: G.pitch, track: G.pitch, playground: G.pitch, stadium: G.pitch, quarry: G.rock };
const LANDCOVER = { grass: G.grass, wood: G.wood, sand: G.sand, rock: G.rock, farmland: G.grass, wetland: G.grass };
const painted = [[], [], [], [], []]; // in the order they're laid down
const avenues = [];
for await (const { features, place } of tiles('osm')) {
  const lay = (order, layer, kind) => {
    for (const f of features(layer)) {
      const value = kind(f.properties);
      if (f.type !== 3 || value === undefined) continue;
      for (const polygon of classifyRings(f.loadGeometry())) painted[order].push(() => picture.fill(polygon.map((ring) => ring.map(place(f.extent)).map(toPicture)), value));
    }
  };
  lay(0, 'landuse', (p) => LANDUSE[p.class]);
  lay(1, 'landcover', (p) => (p.subclass === 'park' || p.subclass === 'garden' ? G.park : LANDCOVER[p.class]));
  lay(2, 'landuse', (p) => (LANDUSE[p.class] === G.pitch ? G.pitch : undefined));
  lay(3, 'water', (p) => (p.brunnel === 'tunnel' || p.intermittent ? undefined : G.water));
  for (const f of features('transportation')) {
    const { class: kind, brunnel, ramp } = f.properties;
    if (f.type !== 2 || brunnel === 'tunnel') continue;
    const rail = kind === 'rail', width = rail ? 6 : WIDTH[kind];
    if (!width) continue;
    const value = rail ? G.rail : AVENUES.includes(kind) ? G.avenue : kind === 'path' || kind === 'pier' ? G.path : G.street;
    for (const line of f.loadGeometry()) {
      const metres = line.map(place(f.extent));
      painted[4].push([width, () => picture.stroke(metres.map(toPicture), width * (ramp ? 0.5 : 1) * scale, value)]);
      if (['primary', 'secondary'].includes(kind) && !brunnel) avenues.push([metres, width]);
    }
  }
}
for (const order of painted.slice(0, 4)) for (const paint of order) paint();
const kindAt = (x, z) => picture.pixels[Math.min(PICTURE - 1, Math.max(0, Math.floor(px(z)))) * PICTURE + Math.min(PICTURE - 1, Math.max(0, Math.floor(px(x))))];
say('water and green painted');

const heights = await relief((x, z) => kindAt(x, z) === G.water);
const land = { relief: heights, reliefSize: RELIEF, half };
const slope = (x, z) => Math.hypot(groundAt(land, x + 40, z) - groundAt(land, x - 40, z), groundAt(land, x, z + 40) - groundAt(land, x, z - 40)) / 80;
for (let k = 0; k < PICTURE; k += 4) { // steep and unmapped: wooded
  for (let i = 0; i < PICTURE; i += 4) {
    if (slope((i + 2) / scale - half, (k + 2) / scale - half) < WOOD_SLOPE) continue;
    for (let b = k; b < k + 4; b++) for (let a = i; a < i + 4; a++) if (picture.pixels[b * PICTURE + a] === G.land) picture.pixels[b * PICTURE + a] = G.wood;
  }
}
painted[4].sort((a, b) => a[0] - b[0]);
for (const [, paint] of painted[4]) paint();
say('relief and roads');

// --- the buildings
const around = JSON.parse(await readFile(new URL('height.json', raw)));
const averageAt = (x, z) => {
  const [lat, lon] = toLatLon(x, z);
  const gx = (lon - around.west) / around.sx - 0.5, gy = (around.north - lat) / around.sy - 0.5;
  let sum = 0, weight = 0;
  for (const [i, k] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const c = Math.floor(gx) + i, r = Math.floor(gy) + k;
    const h = c >= 0 && r >= 0 && c < around.width && r < around.height ? around.metres[r * around.width + c] : 0;
    const w = (i ? gx - Math.floor(gx) : 1 - gx + Math.floor(gx)) * (k ? gy - Math.floor(gy) : 1 - gy + Math.floor(gy));
    if (h > 0) { sum += h * w; weight += w; }
  }
  return weight > 1e-6 ? sum / weight : 0;
};
const old = city.old.map(([lat, lon, r]) => [...toXZ(lat, lon), r]);
const buildings = [];
const seen = new Set();
let known = 0;
for await (const { features, place } of tiles('overture')) {
  for (const f of [...features('building'), ...features('building_part')]) {
    const p = f.properties;
    if (f.type !== 3 || p.is_underground || (p.has_parts && p.building_id === undefined)) continue;
    const [x0, y0, x1, y1] = f.bbox();
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; // a tile's edge repeats its neighbour's: kept where its middle is
    if (mx < 0 || my < 0 || mx >= f.extent || my >= f.extent || seen.has(p.id)) continue;
    seen.add(p.id);
    for (const [outline] of classifyRings(f.loadGeometry())) {
      let ring = outline.slice(0, -1).map(place(f.extent)).map(([x, z]) => [Math.round(x * 2) / 2, Math.round(z * 2) / 2]);
      ring = ring.filter(([x, z], i) => { // no doubled points, none along a straight wall
        const [ax, az] = ring.at(i - 1), [bx, bz] = ring[(i + 1) % ring.length];
        return (x !== ax || z !== az) && Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) > 0.3 * Math.hypot(bx - ax, bz - az);
      });
      if (ring.length < 3) continue;
      const shape = footprint(ring);
      if (shape.area < SMALLEST || Math.max(Math.abs(shape.x), Math.abs(shape.z)) > half - 30) continue;
      const chance = hash(shape.x, shape.z);
      const isOld = old.some(([x, z, r]) => Math.hypot(shape.x - x, shape.z - z) < r) && shape.area < 1500;
      const mapped = Number(p.height) || Number(p.num_floors) * FLOOR || 0;
      if (mapped) known++;
      const height = mapped || (isOld ? 5 + Math.round(chance * 3) : likelyHeight(shape, averageAt(shape.x, shape.z), chance));
      buildings.push({ height, look: isOld ? 8 : Math.floor(hash(shape.z, shape.x) * 8), ring, shape });
    }
  }
}
say(`${buildings.length} buildings, ${known} of known height`);

const shadows = new Picture(PICTURE);
for (const { height, ring } of buildings) {
  const near = ring.map(toPicture), far = near.map(([x, y]) => [x + SUN[0] * height * scale, y + SUN[1] * height * scale]);
  shadows.fill([far], 1);
  shadows.fill([near], 1);
  for (let i = 0, j = near.length - 1; i < near.length; j = i++) shadows.fill([[near[j], near[i], far[i], far[j]]], 1);
}
const shade = new Uint8Array(SHADE * SHADE);
for (let k = 0; k < SHADE; k++) {
  for (let i = 0; i < SHADE; i++) {
    const a = 2 * k * PICTURE + 2 * i, s = shadows.pixels;
    shade[k * SHADE + i] = (s[a] + s[a + 1] + s[a + PICTURE] + s[a + PICTURE + 1]) * 63;
  }
}
const covered = new Picture(PICTURE);
for (const { ring } of buildings) covered.fill([ring.map(toPicture)], 1);
say('shadows');

// --- trees: scattered in woods and parks, in rows along the avenues
const trees = [];
const free = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < half - 20 && !covered.pixels[Math.floor(px(z)) * PICTURE + Math.floor(px(x))];
for (const [kinds, apart, share] of [[[G.wood], 24, 1], [[G.park], 20, 0.55], [[G.grass], 26, 0.25]]) {
  for (let z = -half; z < half; z += apart) {
    for (let x = -half; x < half; x += apart) {
      const c = hash(x, z + apart), tx = x + apart * 0.9 * hash(z, x), tz = z + apart * 0.9 * hash(x + 7, z);
      if (c < share && free(tx, tz) && kinds.includes(kindAt(tx, tz))) trees.push([tx, tz, 7 + 7 * hash(tx, tz)]);
    }
  }
}
const scattered = trees.length;
for (const [line, width] of avenues) {
  let left = 14;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], d = Math.hypot(bx - ax, bz - az);
    for (; left < d; left += 28) {
      for (const side of [-1, 1]) {
        const off = side * (width / 2 + 3), x = ax + ((bx - ax) * left - (bz - az) * off) / d, z = az + ((bz - az) * left + (bx - ax) * off) / d;
        if (free(x, z) && ![G.street, G.avenue, G.water, G.rail].includes(kindAt(x, z))) trees.push([x, z, 7 + 4 * hash(x, z)]);
      }
    }
    left -= d;
  }
}
const keep = Math.min(1, MOST_TREES / trees.length);
const kept = trees.filter(([x, z]) => hash(z + 3, x) < keep).sort((a, b) => Math.floor(a[1] / 200) - Math.floor(b[1] / 200) || a[0] - b[0]);
say(`${trees.length} trees (${scattered} in woods and parks), ${kept.length} kept`);

const sources = JSON.parse(await readFile(new URL('sources.json', raw)));
const bytes = writeCity({
  format: 1,
  slug: city.slug, name: city.name, local: city.local, centre: city.centre, half,
  picture: PICTURE, shadeSize: SHADE, reliefSize: RELIEF, cell: CELL,
  buildings: buildings.length,
  places: city.places.map(({ at, ...p }) => { const [x, z] = toXZ(...at); return { ...p, x: Math.round(x), z: Math.round(z) }; }),
  sources,
  licence: 'ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/',
  credits: [
    '© OpenStreetMap contributors, ODbL, openstreetmap.org/copyright',
    'Tiles: OpenFreeMap, © OpenMapTiles',
    'Buildings: Overture Maps Foundation, ODbL; outlines by Qian Shi et al., doi:10.5281/zenodo.8174931, CC BY 4.0',
    'Heights (estimated): GHS-BUILT-H R2023A, European Commission JRC, CC BY 4.0',
    'Ground: Terrain Tiles on AWS (Mapzen), github.com/tilezen/joerd/blob/master/docs/attribution.md',
  ],
}, {
  ground: picture.pixels,
  shade,
  relief: new Uint8Array(heights.buffer),
  buildings: writeBuildings(buildings, CELL),
  trees: writeTrees(kept),
});
const packed = gzipSync(bytes, { level: 9 });
await mkdir(new URL('../public/cities/', import.meta.url), { recursive: true });
await writeFile(new URL(`../public/cities/${slug}.city`, import.meta.url), packed);
const sorted = buildings.map((b) => b.height).sort((a, b) => a - b);
say(`heights: ${[0.05, 0.25, 0.5, 0.75, 0.95, 0.99].map((q) => sorted[Math.floor(q * sorted.length)]).join(', ')}, tallest ${sorted.at(-1)} m`);
say(`${slug}.city: ${(packed.length / 1e6).toFixed(2)} MB (${(bytes.length / 1e6).toFixed(1)} unpacked)`);
