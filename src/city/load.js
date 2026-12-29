// A city (format.js), fetched and unpacked, with its names and its metro.
// Its own axes are x east, z south; the scene's are x north, z east.
import { readCity } from './format.js';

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

// tell(bytes): of the city's own file only, nearly all there is to fetch
export async function loadCity(slug, tell) {
  const json = (what) => get(`${slug}.${what}.json`).then((f) => f.json());
  const [r, names, metro] = await Promise.all([get(`${slug}.city`), json('names'), json('metro')]);
  const city = readCity(new Uint8Array(await new Response(counted(r, tell).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
  return { ...city, names, metro };
}
