// A city (format.js), fetched and unpacked, with its names and its metro.
// Its own axes are x east, z south; the scene's are x north, z east.
import { readBlocks } from './blocks.js';
import { readCity } from './format.js';
import { readRoads } from './roads.js';

export const toCity = (x, z) => [z, -x];

async function get(file) {
  const r = await fetch(`${import.meta.env.BASE_URL}cities/${file}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
}

// a file's stream, telling how many bytes have come as they do
function counted(r, tell) {
  let come = 0;
  return r.body.pipeThrough(new TransformStream({
    transform(chunk, to) {
      come += chunk.length;
      tell(come);
      to.enqueue(chunk);
    },
  }));
}

const unpacked = async (r, tell) => new Uint8Array(await new Response(counted(r, tell).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());

// tell(bytes): of the city's own file and its roads', nearly all there is to fetch
export async function loadCity(slug, tell) {
  const json = (what) => get(`${slug}.${what}.json`).then((f) => f.json());
  const come = [0, 0], file = async (what, i) => unpacked(await get(`${slug}.${what}`), (bytes) => {
    come[i] = bytes;
    tell(come[0] + come[1]);
  });
  const [city, roads, names, metro] = await Promise.all([file('city', 0), file('roads', 1), json('names'), json('metro')]);
  return { ...readCity(city), roads: readRoads(roads), names, metro };
}

// its buildings (blocks.js)
export const loadBlocks = async (slug, tell) => readBlocks(await unpacked(await get(`${slug}.blocks`), tell));
