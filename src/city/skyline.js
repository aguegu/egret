// The top of what stands at a point (m above the sea): the ground, or the
// tallest building in its square; for the egret to stay above.
import { groundAt } from './format.js';

const SQUARE = 40; // m

export function createSkyline(city) {
  const n = Math.ceil((2 * city.half) / SQUARE), tops = new Float32Array(n * n);
  const at = (v) => Math.min(n - 1, Math.max(0, Math.floor((v + city.half) / SQUARE)));
  for (const { buildings } of city.cells) {
    for (const { height, ring } of buildings) {
      const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
      const top = groundAt(city, ring[0][0], ring[0][1]) + height;
      for (let k = at(Math.min(...zs)); k <= at(Math.max(...zs)); k++) {
        for (let i = at(Math.min(...xs)); i <= at(Math.max(...xs)); i++) tops[k * n + i] = Math.max(tops[k * n + i], top);
      }
    }
  }
  return (x, z) => Math.max(groundAt(city, x, z), tops[at(z) * n + at(x)]);
}
