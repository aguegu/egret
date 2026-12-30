// A city's roads and railways, as lines: one gzipped file, <slug>.roads.
//   header   JSON (bytes.js): slug, count, licence
//   the rest each line its kind (ground.js's), its width and its points, the
//            narrow ones first: so they're drawn, the wide over the narrow
// In half metres from the centre, x east and z south.
import { HALF, join, Reader, split, Writer } from './bytes.js';

// lines: [{ kind, width, points: [x, z, x, z, …] }], metres
export function writeRoads(header, lines) {
  const w = new Writer();
  let x = 0, z = 0;
  w.uint(lines.length);
  for (const { kind, width, points } of lines) {
    w.uint(kind);
    w.uint(Math.round(width * HALF));
    w.uint(points.length / 2);
    for (let i = 0; i < points.length; i += 2) {
      const nx = Math.round(points[i] * HALF), nz = Math.round(points[i + 1] * HALF);
      w.int(nx - x);
      w.int(nz - z);
      x = nx;
      z = nz;
    }
  }
  return join(header, w.bytes);
}

export function readRoads(bytes) {
  const r = new Reader(split(bytes)[1]);
  let x = 0, z = 0;
  return Array.from({ length: r.uint() }, () => ({
    kind: r.uint(),
    width: r.uint() / HALF,
    points: Array.from({ length: r.uint() }, () => {
      x += r.int();
      z += r.int();
      return [x / HALF, z / HALF];
    }).flat(),
  }));
}

// into a picture of the ground (paint.js), for the scripts and the tests
export function paintRoads(picture, roads, half) {
  const px = picture.size / (2 * half);
  for (const { kind, width, points } of roads) {
    const line = Array.from({ length: points.length / 2 }, (_, i) => [(points[2 * i] + half) * px, (points[2 * i + 1] + half) * px]);
    picture.stroke(line, width * px, kind);
  }
}
