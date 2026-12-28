// A packed city: one gzipped file, <slug>.city.
//   4 bytes  the header's length (little-endian)
//   header   JSON: name, centre, half, picture (its dots a side), places, credits
//   ground   the map: a square picture, one byte a dot, ground.js's kinds
// Positions are metres from the centre, x east and z south.

// not yet gzipped
export function writeCity(header, ground) {
  const head = new TextEncoder().encode(JSON.stringify(header));
  const out = new Uint8Array(4 + head.length + ground.length);
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  out.set(ground, 4 + head.length);
  return out;
}

export function readCity(bytes) {
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length)));
  return { ...header, ground: bytes.subarray(4 + length) };
}
