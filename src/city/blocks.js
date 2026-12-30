// A city's buildings, to stand on its map: one gzipped file, <slug>.blocks.
//   header   JSON (bytes.js): slug, count, tallest, cell, licence, credits
//   the rest varints: by square cells, `cell` metres wide, so only the near
//            ones need drawing; each building its height, whether it's in an
//            old quarter, and its outline
// Outlines are in half metres from the centre, x east and z south; heights in metres.
import { HALF, join, Reader, split, Writer } from './bytes.js';

const LOOKS = 8, OLD = 8; // looks.js's pairs of colours: shuffled; the old quarters' own

// 0-1, by where it is: the same each time
export function chanceAt(x, z) {
  let h = Math.imul(Math.round(x * HALF), 73856093) ^ Math.imul(Math.round(z * HALF), 19349663);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}

// buildings: [{ height, old, ring: [[x, z], …] }]; not yet gzipped
export function writeBlocks(header, buildings) {
  const cells = new Map(), { cell } = header;
  for (const b of buildings) {
    const key = `${Math.floor(b.ring[0][0] / cell)},${Math.floor(b.ring[0][1] / cell)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(b);
  }
  const w = new Writer();
  w.uint(cells.size);
  for (const [key, list] of cells) {
    const [cx, cz] = key.split(',').map(Number);
    w.int(cx);
    w.int(cz);
    w.uint(list.length);
    let x = cx * cell * HALF, z = cz * cell * HALF;
    for (const { height, old, ring } of list) {
      w.uint(Math.round(height) * 2 + (old ? 1 : 0));
      w.uint(ring.length);
      for (const [px, pz] of ring) {
        const nx = Math.round(px * HALF), nz = Math.round(pz * HALF);
        w.int(nx - x);
        w.int(nz - z);
        x = nx;
        z = nz;
      }
    }
  }
  return join(header, w.bytes);
}

// { …the header, cells: [{ x, z: its middle, buildings: [{ height, look, ring }] }] }
export function readBlocks(bytes) {
  const [header, body] = split(bytes), { cell } = header, r = new Reader(body);
  const cells = Array.from({ length: r.uint() }, () => {
    const cx = r.int(), cz = r.int(), count = r.uint();
    let x = cx * cell * HALF, z = cz * cell * HALF;
    const buildings = Array.from({ length: count }, () => {
      const tall = r.uint(), ring = Array.from({ length: r.uint() }, () => {
        x += r.int();
        z += r.int();
        return [x / HALF, z / HALF];
      });
      return { height: tall >> 1, look: tall & 1 ? OLD : Math.floor(chanceAt(...ring[0]) * LOOKS), ring };
    });
    return { x: (cx + 0.5) * cell, z: (cz + 0.5) * cell, buildings };
  });
  return { ...header, cells };
}
