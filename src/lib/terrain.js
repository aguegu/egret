// The hills, when they're switched on: islands made up here, the same each time:
// hills, plateaus with steep sides, valleys. One square of it repeats without
// a seam. Plain numbers, no drawing: the world, the map and the flight share it.
export const TILE_M = 6000;
export const SIDE = 512; // heights along the square, 11.7 m apart
const SEED = 89; // of 90 looked at: sea at the start, hills ahead, none too steep to clear gently
const SHORE = 0.55; // of the first noise: more is land
const DEEPEST = -20; // m
const STEP_M = 55; // from one plateau to the next

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const smooth = (from, to, v) => {
  const t = clamp((v - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

// mulberry32
function dice(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// noise over the square, 0-1 and mostly near 0.5: cells along it, each octave twice as fine
function noise(roll, cells, octaves) {
  const out = new Float32Array(SIDE * SIDE);
  for (let o = 0, part = 0.5; o < octaves; o++, part /= 2) {
    const n = cells * 2 ** o, v = Float32Array.from({ length: n * n }, roll), last = o === octaves - 1 ? part * 2 : part;
    for (let y = 0, k = 0; y < SIDE; y++) {
      const fy = (y / SIDE) * n, j = Math.floor(fy), w = smooth(0, 1, fy - j), r0 = j * n, r1 = ((j + 1) % n) * n;
      for (let x = 0; x < SIDE; x++, k++) {
        const fx = (x / SIDE) * n, i = Math.floor(fx), u = smooth(0, 1, fx - i), i1 = (i + 1) % n;
        out[k] += last * mix(mix(v[r0 + i], v[r0 + i1], u), mix(v[r1 + i], v[r1 + i1], u), w);
      }
    }
  }
  return out;
}

export function shape(seed = SEED) {
  const roll = dice(seed), land = noise(roll, 5, 5), hills = noise(roll, 7, 4), valleys = noise(roll, 5, 3), flats = noise(roll, 4, 2);
  return land.map((l, k) => {
    const inland = l - SHORE;
    if (inland < 0) return Math.max(DEEPEST, inland * 400);
    const ridge = (1 - Math.abs(2 * hills[k] - 1)) ** 3;
    const valley = mix(0.12, 1, smooth(0.005, 0.07, Math.abs(valleys[k] - 0.5)));
    const high = smooth(0.01, 0.17, inland) * (25 + 215 * ridge) * valley;
    // stepped, where it's a plateau: flat, then steep up to the next
    const steps = high / STEP_M, flat = STEP_M * (Math.floor(steps) + smooth(0.45, 1, steps % 1));
    return inland * 60 + mix(high, flat, smooth(0.5, 0.56, flats[k]));
  });
}

let heights = null;
export const land = () => (heights ??= shape());

// m above the sea at a place in the world; the origin is the square's middle
export function groundAt(x, z, h = land()) {
  const fx = (((0.5 + x / TILE_M) % 1) + 1) % 1 * SIDE, fz = (((0.5 + z / TILE_M) % 1) + 1) % 1 * SIDE;
  const i = Math.floor(fx) % SIDE, j = Math.floor(fz) % SIDE, u = fx % 1, w = fz % 1, i1 = (i + 1) % SIDE, j1 = (j + 1) % SIDE;
  return Math.max(0, mix(mix(h[j * SIDE + i], h[j * SIDE + i1], u), mix(h[j1 * SIDE + i], h[j1 * SIDE + i1], u), w));
}

// a number for a cell, 0-1, the same each time; n cells along the square
export function cellOf(i, j, n) {
  let a = Math.imul(((i % n) + n) % n, 374761393) + Math.imul(((j % n) + n) % n, 668265263) + n;
  a = Math.imul(a ^ (a >>> 13), 1274126177);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}
// and smoothly between them, u and w 0-1 along the square
export function patches(u, w, n) {
  const i = Math.floor(u * n), j = Math.floor(w * n), fx = smooth(0, 1, u * n - i), fz = smooth(0, 1, w * n - j);
  return mix(mix(cellOf(i, j, n), cellOf(i + 1, j, n), fx), mix(cellOf(i, j + 1, n), cellOf(i + 1, j + 1, n), fx), fz);
}

// the woods, 0-1: over most of the land, clearings between, their edges ragged
export const woods = (u, w) => smooth(0.31, 0.38, patches(u, w, 14) * 0.7 + patches(u, w, 100) * 0.3);
// bare rock, 0-1, by the slope: cliffs only
export const rockiness = (slope) => smooth(1.9, 3.2, slope);

// The cherry groves, in flower: a few, each in a valley with hills round it, to
// be come upon round a corner. The most sheltered places, well apart.
const GROVES = 7, APART_M = 1100, LOOK_M = 100; // the places looked at, this far from one to the next
const GROVE_M = [75, 125]; // from its middle to its edge
const LOW = 8, HIGH = 90; // m above the sea
const AROUND = Array.from({ length: 8 }, (_, k) => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]);
const apart = (a, b) => Math.abs(a - b - TILE_M * Math.round((a - b) / TILE_M)); // along the square, over its seam too
let planted = null;
export function groves() {
  if (planted) return planted;
  const places = [];
  for (let x = -TILE_M / 2; x < TILE_M / 2; x += LOOK_M) {
    for (let z = -TILE_M / 2; z < TILE_M / 2; z += LOOK_M) {
      const y = groundAt(x, z);
      if (y < LOW || y > HIGH) continue;
      const beside = AROUND.map(([c, s]) => Math.abs(groundAt(x + c * 60, z + s * 60) - y));
      if (Math.max(...beside) > 35) continue; // too steep
      const shelter = AROUND.reduce((sum, [c, s]) => sum + Math.max(...[200, 320, 440].map((r) => groundAt(x + c * r, z + s * r))) - y, 0) / AROUND.length;
      places.push({ x, z, shelter });
    }
  }
  places.sort((a, b) => b.shelter - a.shelter);
  planted = [];
  for (const { x, z } of places) {
    if (planted.length === GROVES) break;
    if (planted.every((g) => Math.hypot(apart(x, g.x), apart(z, g.z)) > APART_M)) planted.push({ x, z, across: mix(...GROVE_M, cellOf(x, z, TILE_M)) });
  }
  return planted;
}
// in one? its edge ragged
export function inGrove(x, z) {
  const u = (((0.5 + x / TILE_M) % 1) + 1) % 1, w = (((0.5 + z / TILE_M) % 1) + 1) % 1;
  return groves().some((g) => Math.hypot(apart(x, g.x), apart(z, g.z)) < g.across * (0.55 + 0.75 * patches(u, w, 90)));
}

export function isCliff(x, z) {
  const y = groundAt(x, z);
  return rockiness(Math.hypot(groundAt(x + 8, z) - y, groundAt(x, z + 8) - y) / 8) > 0.2;
}

// is there a tree at this place, and how tall: m, or 0
export function treeAt(x, z, dice, cherry = false) {
  if (groundAt(x, z) < 4) return 0;
  const u = (((0.5 + x / TILE_M) % 1) + 1) % 1, w = (((0.5 + z / TILE_M) % 1) + 1) % 1;
  if (!cherry && woods(u, w) < 0.3 + dice * 0.6 && dice < 0.88) return 0; // in a clearing, one here and there
  if (isCliff(x, z)) return 0;
  return 15 + dice * 12;
}
