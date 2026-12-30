// A city's raw map data into raw/<slug>/ (not committed), each file once:
//   osm/       OpenFreeMap's vector tiles (OpenStreetMap): water, roads, green
//   overture/  Overture's building tiles (OpenStreetMap and satellite outlines)
//   dem/       AWS Terrain Tiles, Terrarium PNGs: the ground's height
//   sources.json which release of each
// The metro is fetched by hand: scripts/metro.mjs.
//   node scripts/fetch.mjs fuzhou [Overture's release, or the latest]
import { mkdir, writeFile, access } from 'node:fs/promises';
import { PMTiles } from 'pmtiles';
import { tilesOver } from '../src/city/geo.js';

const MAP_Z = 14;
const DEM_Z = 13;
const AT_ONCE = 6;
const OSM = 'https://tiles.openfreemap.org/planet';
const OVERTURE = 'https://stac.overturemaps.org/catalog.json';
const DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';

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
]);
await writeFile(new URL('sources.json', dir), JSON.stringify({ osm, overture: release, dem: DEM, fetched: new Date().toISOString().slice(0, 10) }, null, 2));
