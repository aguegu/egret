// A city's buildings, to stand on its map: one gzipped file, <slug>.blocks.
//   4 bytes  the header's length (little-endian)
//   header   JSON: slug, count, tallest, cell, licence, credits
//   the rest varints: by square cells, `cell` metres wide, so only the near
//            ones need drawing; each building its height, whether it's in an
//            old quarter, and its outline
// Outlines are in half metres from the centre, x east and z south; heights in metres.
const HALF = 2; // steps a metre
const LOOKS = 8, OLD = 8; // looks.js's pairs of colours: shuffled; the old quarters' own

class Writer {
  bytes = [];

  uint(n) {
    while (n > 127) {
      this.bytes.push((n & 127) | 128);
      n >>>= 7;
    }
    this.bytes.push(n);
  }

  int(n) { this.uint(n < 0 ? -2 * n - 1 : 2 * n); }
}

class Reader {
  at = 0;
  constructor(bytes) { this.bytes = bytes; }

  uint() {
    let n = 0, shift = 0, b;
    do {
      b = this.bytes[this.at++];
      n |= (b & 127) << shift;
      shift += 7;
    } while (b & 128);
    return n;
  }

  int() {
    const n = this.uint();
    return n & 1 ? -(n + 1) / 2 : n / 2;
  }
}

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
  const head = new TextEncoder().encode(JSON.stringify(header)), out = new Uint8Array(4 + head.length + w.bytes.length);
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  out.set(w.bytes, 4 + head.length);
  return out;
}

// { …the header, cells: [{ x, z: its middle, buildings: [{ height, look, ring }] }] }
export function readBlocks(bytes) {
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length))), { cell } = header;
  const r = new Reader(bytes.subarray(4 + length));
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
