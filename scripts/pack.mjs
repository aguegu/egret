// A city's raw data (scripts/fetch.mjs) into two files, public/cities/<slug>.city
// (its ground) and <slug>.roads
//   node scripts/pack.mjs fuzhou
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { VectorTile, classifyRings } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { PNG } from 'pngjs';
import { frame, lonToTile, latToTile, tileToLat, tileToLon } from '../src/city/geo.js';
import { GROUND as G } from '../src/city/ground.js';
import { Picture } from '../src/city/paint.js';
import { writeCity } from '../src/city/format.js';
import { writeRoads } from '../src/city/roads.js';

const PICTURE = 4096;
const RELIEF = 281; // points a side: the ground's height, to tell wooded slopes
const DEM_Z = 13;
const OFF = 0.4; // m: a road's points nearer than this to the line without them aren't kept
const SMALLEST = 14; // m²: smaller footprints are left out
const WOOD_SLOPE = 0.22;
const WIDTH = { motorway: 24, trunk: 22, primary: 18, secondary: 14, tertiary: 11, minor: 7, service: 5, track: 4, path: 3, raceway: 8, pier: 6 };
const AVENUES = ['motorway', 'trunk', 'primary'];

const slug = process.argv[2];
if (!slug) throw new Error('which city? node scripts/pack.mjs fuzhou');
const { default: city } = await import(`../cities/${slug}.js`);
const raw = new URL(`../raw/${slug}/`, import.meta.url);
const { half } = city;
const { toXZ, toLatLon } = frame(city.centre);
const area = (ring) => Math.abs(ring.reduce((sum, [x, z], i) => sum + ring.at(i - 1)[0] * z - x * ring.at(i - 1)[1], 0)) / 2;
const started = performance.now();
const say = (text) => console.log(`${((performance.now() - started) / 1000).toFixed(1)} s  ${text}`);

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
async function relief() {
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
  const out = new Float32Array(RELIEF * RELIEF);
  for (let k = 0; k < RELIEF; k++) for (let i = 0; i < RELIEF; i++) out[k * RELIEF + i] = h[2 * k * n + 2 * i];
  return out;
}

// a line without the points it does as well without
function straightened(points) {
  const [a, b] = [points[0], points.at(-1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let most = 0, at = 0;
  points.forEach(([x, z], i) => {
    const off = d ? Math.abs((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / d : Math.hypot(x - a[0], z - a[1]);
    if (off > most) [most, at] = [off, i];
  });
  return most > OFF ? [...straightened(points.slice(0, at + 1)).slice(0, -1), ...straightened(points.slice(at))] : [a, b];
}

// --- the ground's picture
const px = (v) => ((v + half) / (2 * half)) * PICTURE;
const scale = PICTURE / (2 * half); // pixels a metre
const toPicture = ([x, z]) => [px(x), px(z)];
const picture = new Picture(PICTURE);
const LANDUSE = { residential: G.built, commercial: G.built, retail: G.built, industrial: G.built, school: G.built, university: G.built, college: G.built, hospital: G.built, railway: G.built, cemetery: G.grass, pitch: G.pitch, track: G.pitch, playground: G.pitch, stadium: G.pitch, quarry: G.rock };
const LANDCOVER = { grass: G.grass, wood: G.wood, sand: G.sand, rock: G.rock, farmland: G.grass, wetland: G.grass };
const painted = [[], [], [], []]; // in the order they're laid down
const roads = [];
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
      const points = straightened(line.map(place(f.extent)));
      if (points.some((p) => Math.max(...p.map(Math.abs)) < half)) roads.push({ kind: value, width: width * (ramp ? 0.5 : 1), points: points.flat() });
    }
  }
}
for (const order of painted) for (const paint of order) paint();
say('water and green painted');

const heights = await relief();
function heightAt(x, z) {
  const at = (v) => Math.min(RELIEF - 1.001, Math.max(0, ((v + half) / (2 * half)) * (RELIEF - 1)));
  const i = Math.floor(at(x)), k = Math.floor(at(z)), u = at(x) - i, v = at(z) - k, h = (a, b) => heights[(k + b) * RELIEF + i + a];
  return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v;
}
const slope = (x, z) => Math.hypot(heightAt(x + 40, z) - heightAt(x - 40, z), heightAt(x, z + 40) - heightAt(x, z - 40)) / 80;
for (let k = 0; k < PICTURE; k += 4) { // steep and unmapped: wooded
  for (let i = 0; i < PICTURE; i += 4) {
    if (slope((i + 2) / scale - half, (k + 2) / scale - half) < WOOD_SLOPE) continue;
    for (let b = k; b < k + 4; b++) for (let a = i; a < i + 4; a++) if (picture.pixels[b * PICTURE + a] === G.land) picture.pixels[b * PICTURE + a] = G.wood;
  }
}
roads.sort((a, b) => a.width - b.width || a.kind - b.kind);
say(`relief, and ${roads.length} roads`);

// --- the houses' outlines, on what isn't water
const houses = new Picture(PICTURE), seen = new Set();
let count = 0;
for await (const { features, place } of tiles('overture')) {
  for (const f of [...features('building'), ...features('building_part')]) {
    const p = f.properties;
    if (f.type !== 3 || p.is_underground || (p.has_parts && p.building_id === undefined)) continue;
    const [x0, y0, x1, y1] = f.bbox();
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; // a tile's edge repeats its neighbour's: kept where its middle is
    if (mx < 0 || my < 0 || mx >= f.extent || my >= f.extent || seen.has(p.id)) continue;
    seen.add(p.id);
    for (const [outline] of classifyRings(f.loadGeometry())) {
      const ring = outline.map(place(f.extent));
      if (area(ring) < SMALLEST) continue;
      houses.fill([ring.map(toPicture)], 1);
      if (ring.every(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) < half)) count++;
    }
  }
}
for (let k = 0; k < houses.pixels.length; k++) if (houses.pixels[k] && picture.pixels[k] < G.path) picture.pixels[k] = G.plot;
say(`${count} houses`);

const sources = JSON.parse(await readFile(new URL('sources.json', raw)));
const LICENCE = 'ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/';
const bytes = writeCity({
  format: 3,
  slug: city.slug,
  name: city.name,
  local: city.local,
  centre: city.centre,
  half,
  picture: PICTURE,
  houses: count,
  places: city.places.map(({ at, ...p }) => { const [x, z] = toXZ(...at); return { ...p, x: Math.round(x), z: Math.round(z) }; }),
  sources,
  licence: LICENCE,
  credits: [
    '© OpenStreetMap contributors, ODbL, openstreetmap.org/copyright',
    'Tiles: OpenFreeMap, © OpenMapTiles',
    'Buildings: Overture Maps Foundation, ODbL; outlines by Qian Shi et al., doi:10.5281/zenodo.8174931, CC BY 4.0',
    'Slopes: Terrain Tiles on AWS (Mapzen), github.com/tilezen/joerd/blob/master/docs/attribution.md',
  ],
}, picture.pixels);
const packed = gzipSync(bytes, { level: 9 });
await writeFile(new URL(`../public/cities/${slug}.city`, import.meta.url), packed);
say(`${slug}.city: ${(packed.length / 1e6).toFixed(2)} MB (${(bytes.length / 1e6).toFixed(1)} unpacked)`);
const lines = gzipSync(writeRoads({ slug, count: roads.length, licence: LICENCE }, roads), { level: 9 });
await writeFile(new URL(`../public/cities/${slug}.roads`, import.meta.url), lines);
say(`${slug}.roads: ${lines.length} bytes, ${roads.reduce((n, r) => n + r.points.length / 2 - 1, 0)} stretches`);
