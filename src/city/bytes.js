// A city's files, before they're gzipped: 4 bytes, the header's length
// (little-endian); the header, JSON; then the rest. The numbers in the rest:
// small ones in one byte, larger in more (varints).
export const HALF = 2; // steps a metre: how finely places are kept

export function join(header, body) {
  const head = new TextEncoder().encode(JSON.stringify(header)), out = new Uint8Array(4 + head.length + body.length);
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  out.set(body, 4 + head.length);
  return out;
}

// [header, the rest]
export function split(bytes) {
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  return [JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length))), bytes.subarray(4 + length)];
}

export class Writer {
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

export class Reader {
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
