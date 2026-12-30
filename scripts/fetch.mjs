// A city's raw map data into raw/<slug>/ (not committed), each file once:
//   osm/       OpenFreeMap's vector tiles (OpenStreetMap): water, roads, green
//   overture/  Overture's building tiles (OpenStreetMap and satellite outlines)
//   dem/       AWS Terrain Tiles, Terrarium PNGs: the ground's height
//   height.json  GHS-BUILT-H: the buildings' average height, each ~100 m square
//   sources.json which release of each, as first fetched
// The metro is fetched by hand: scripts/metro.mjs.
//   node scripts/fetch.mjs fuzhou [Overture's release, or the latest]
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { PMTiles } from 'pmtiles';
import { fromUrl } from 'geotiff';
import { frame, tilesOver } from '../src/city/geo.js';

const MAP_Z = 14;
const DEM_Z = 13;
const AT_ONCE = 6;
const OSM = 'https://tiles.openfreemap.org/planet';
const OVERTURE = 'https://stac.overturemaps.org/catalog.json';
const DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const HEIGHT = 'https://jrc-ghsl.s3.eu-central-1.amazonaws.com/ghs-built-h-anbh/r2023a/4326/3asec/2018/GHS_BUILT_H_ANBH_E2018_GLOBE_R2023A_4326_3ss_V1_0.tif';

const slug = process.argv[2];
if (!slug) throw new Error('which city? node scripts/fetch.mjs fuzhou');
const { default: city } = await import(`../cities/${slug}.js`);
const dir = new URL(`../raw/${slug}/`, import.meta.url);

const have = (url) => access(url).then(() => true, () => false);

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

// get(z, x, y): the tile's bytes, or null where there is none
async function tiles(name, z, ext, get) {
  await mkdir(new URL(`${name}/`, dir), { recursive: true });
  const todo = tilesOver(city, z);
  let fetched = 0, empty = 0;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let t = todo.pop(); t; t = todo.pop()) {
      const file = new URL(`${name}/${t.join('-')}.${ext}`, dir);
      if (await have(file)) continue;
      const bytes = await get(...t);
      if (!bytes) { empty++; continue; }
      await writeFile(file, bytes);
      fetched++;
    }
  }));
  console.log(`${name}: ${fetched} tiles fetched, ${empty} empty, of ${tilesOver(city, z).length}`);
}

async function bytes(url) {
  const r = await fetch(url);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

async function heights() {
  const file = new URL('height.json', dir);
  if (await have(file)) return;
  const image = await (await fromUrl(HEIGHT)).getImage();
  const [x0, y0] = image.getOrigin();
  const [sx, sy] = image.getResolution(); // sy < 0
  const { toLatLon } = frame(city.centre);
  const [north, west] = toLatLon(-city.half, -city.half);
  const [south, east] = toLatLon(city.half, city.half);
  const window = [Math.floor((west - x0) / sx) - 1, Math.floor((north - y0) / sy) - 1, Math.ceil((east - x0) / sx) + 1, Math.ceil((south - y0) / sy) + 1];
  const [data] = await image.readRasters({ window });
  await writeFile(file, JSON.stringify({
    west: x0 + window[0] * sx,
    north: y0 + window[1] * sy,
    sx,
    sy: -sy,
    width: window[2] - window[0],
    height: window[3] - window[1],
    metres: Array.from(data, (v) => (v > 0 && v < 1000 ? Math.round(v * 10) / 10 : 0)),
  }));
  console.log(`height: ${data.length} squares`);
}

await mkdir(dir, { recursive: true });
const osm = (await json(OSM)).tiles[0];
const release = process.argv[3] ?? (await json(OVERTURE)).latest;
const buildings = new PMTiles(`https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/${release}/buildings.pmtiles`);
await Promise.all([
  tiles('osm', MAP_Z, 'pbf', (z, x, y) => bytes(osm.replace('{z}', z).replace('{x}', x).replace('{y}', y))),
  tiles('overture', MAP_Z, 'pbf', async (z, x, y) => {
    const t = await buildings.getZxy(z, x, y);
    return t && Buffer.from(t.data);
  }),
  tiles('dem', DEM_Z, 'png', (z, x, y) => bytes(`${DEM}/${z}/${x}/${y}.png`)),
  heights(),
]);
const sources = new URL('sources.json', dir);
const before = await readFile(sources, 'utf8').then(JSON.parse, () => ({}));
await writeFile(sources, JSON.stringify({ osm, overture: release, dem: DEM, height: HEIGHT, fetched: new Date().toISOString().slice(0, 10), ...before }, null, 2));
