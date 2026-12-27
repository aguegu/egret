// A packed city: one gzipped file, <slug>.city.
//   4 bytes  the header's length (little-endian)
//   header   JSON: name, centre, half, sizes, places, credits, and where each
//            section below starts and how long it is
//   ground   a square picture, one byte a pixel: src/ground.js's kinds
//   shade    a square picture, one byte a pixel: the buildings' shadows, 0-255
//   relief   a square grid of the ground's height, 2 bytes each, decimetres
//   buildings, trees: varints, below
// Positions are half metres from the centre, x east and z south.
const HALF = 2; // steps a metre

class Writer {
  bytes = [];

  uint(n) {
    while (n > 127) { this.bytes.push((n & 127) | 128); n >>>= 7; }
    this.bytes.push(n);
  }

  int(n) { this.uint(n < 0 ? -2 * n - 1 : 2 * n); }
}

class Reader {
  at = 0;
  constructor(bytes) { this.bytes = bytes; }

  uint() {
    let n = 0, shift = 0, b;
    do { b = this.bytes[this.at++]; n |= (b & 127) << shift; shift += 7; } while (b & 128);
    return n;
  }

  int() { const n = this.uint(); return n & 1 ? -(n + 1) / 2 : n / 2; }
}

// buildings: [{ height, look, ring: [[x, z], …] }], metres; by square cells
// (cell metres wide), so a viewer can draw only the near ones
export function writeBuildings(buildings, cell) {
  const cells = new Map();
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
    for (const { height, look, ring } of list) {
      w.uint(Math.round(height));
      w.uint(look);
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
  return Uint8Array.from(w.bytes);
}

export function readBuildings(bytes, cell) {
  const r = new Reader(bytes);
  return Array.from({ length: r.uint() }, () => {
    const cx = r.int(), cz = r.int();
    let x = cx * cell * HALF, z = cz * cell * HALF;
    const buildings = Array.from({ length: r.uint() }, () => {
      const height = r.uint(), look = r.uint();
      const ring = Array.from({ length: r.uint() }, () => {
        x += r.int();
        z += r.int();
        return [x / HALF, z / HALF];
      });
      return { height, look, ring };
    });
    return { x: (cx + 0.5) * cell, z: (cz + 0.5) * cell, buildings };
  });
}

// trees: [[x, z, height], …], metres
export function writeTrees(trees) {
  const w = new Writer();
  w.uint(trees.length);
  let x = 0, z = 0;
  for (const [px, pz, height] of trees) {
    w.int(Math.round(px) - x);
    w.int(Math.round(pz) - z);
    w.uint(Math.round(height));
    x = Math.round(px);
    z = Math.round(pz);
  }
  return Uint8Array.from(w.bytes);
}

export function readTrees(bytes) {
  const r = new Reader(bytes);
  let x = 0, z = 0;
  return Array.from({ length: r.uint() }, () => {
    x += r.int();
    z += r.int();
    return [x, z, r.uint()];
  });
}

// header: plain values; sections: { name: Uint8Array }; not yet gzipped
export function writeCity(header, sections) {
  let at = 0;
  const where = {};
  for (const [name, b] of Object.entries(sections)) {
    where[name] = [at, b.length];
    at += b.length;
  }
  const head = new TextEncoder().encode(JSON.stringify({ ...header, sections: where }));
  const out = new Uint8Array(4 + head.length + at);
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  for (const [name, b] of Object.entries(sections)) out.set(b, 4 + head.length + where[name][0]);
  return out;
}

export function readCity(bytes) {
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length)));
  const section = (name) => {
    const [at, n] = header.sections[name];
    return Uint8Array.prototype.slice.call(bytes, 4 + length + at, 4 + length + at + n); // a copy, even of Node's Buffer
  };
  return {
    ...header,
    ground: section('ground'),
    shade: section('shade'),
    relief: new Int16Array(section('relief').buffer),
    cells: readBuildings(section('buildings'), header.cell),
    trees: readTrees(section('trees')),
  };
}

// the ground's height (m) at x, z: the relief's grid, as its triangles lie
export function groundAt({ relief, reliefSize: n, half }, x, z) {
  const gx = Math.min(n - 1.001, Math.max(0, ((x + half) / (2 * half)) * (n - 1)));
  const gz = Math.min(n - 1.001, Math.max(0, ((z + half) / (2 * half)) * (n - 1)));
  const i = Math.floor(gx), k = Math.floor(gz), u = gx - i, v = gz - k;
  const h = (a, b) => relief[(k + b) * n + i + a] / 10;
  const near = u + v <= 1;
  return near
    ? h(0, 0) + u * (h(1, 0) - h(0, 0)) + v * (h(0, 1) - h(0, 0))
    : h(1, 1) + (1 - u) * (h(0, 1) - h(1, 1)) + (1 - v) * (h(1, 0) - h(1, 1));
}
