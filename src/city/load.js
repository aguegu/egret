// A city (format.js), fetched and unpacked, with what the flight needs of it.
// Its own axes are x east, z south; the scene's are x north, z east.
import { readCity } from './format.js';
import { Picture } from './paint.js';
import { createSkyline } from './skyline.js';

export const toCity = (x, z) => [z, -x];

const PLOT = 13, FIRST_WAY = 8; // looks.js's kinds: a house's outline; from here on paths, streets, rails, water

// as a map laid on the ground: no hills nor trees, the houses' outlines printed
export function flatten(city) {
  const { picture: n, half } = city, houses = new Picture(n), px = (m) => ((m + half) / (2 * half)) * n;
  for (const { buildings } of city.cells) for (const { ring } of buildings) houses.fill([ring.map(([x, z]) => [px(x), px(z)])], 1);
  return {
    ...city,
    flat: true,
    ground: city.ground.map((kind, k) => (houses.pixels[k] && kind < FIRST_WAY ? PLOT : kind)),
    relief: new Int16Array(city.relief.length),
    shade: new Uint8Array(city.shade.length),
    cells: [],
    trees: [],
  };
}

async function get(file) {
  const r = await fetch(`${import.meta.env.BASE_URL}cities/${file}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
}

export async function loadCity(slug, flat) {
  const json = (what) => get(`${slug}.${what}.json`).then((f) => f.json());
  const [r, names, metro] = await Promise.all([get(`${slug}.city`), json('names'), json('metro')]);
  const whole = readCity(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
  const city = flat ? flatten(whole) : whole;
  const top = createSkyline(city);
  return { ...city, names, metro, top, below: (x, z) => top(...toCity(x, z)) };
}
