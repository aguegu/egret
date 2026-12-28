// A city (format.js), fetched and unpacked, with what the flight needs of it.
// Its own axes are x east, z south; the scene's are x north, z east.
import { readCity } from './format.js';
import { createSkyline } from './skyline.js';

export const toCity = (x, z) => [z, -x];

export async function loadCity(slug) {
  const r = await fetch(`${import.meta.env.BASE_URL}cities/${slug}.city`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const city = readCity(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
  const top = createSkyline(city);
  return { ...city, top, below: (x, z) => top(...toCity(x, z)) };
}
