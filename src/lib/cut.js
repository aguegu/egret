// A box cut out of a shape: every triangle across its sides is cut there, all
// it has at its corners (normals, the picture's places) in proportion.
import { BufferGeometry, Float32BufferAttribute } from 'three';

// a polygon's part where side(corner) >= 0
function clip(polygon, side) {
  const out = [];
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length], da = side(a), db = side(b);
    if (da >= 0) out.push(a);
    if ((da > 0 && db < 0) || (da < 0 && db > 0)) out.push(a.map((v, k) => v + (b[k] - v) * (da / (da - db))));
  });
  return out;
}

// geometry: not indexed; box: { x: [from, to], z: … }, axes left out uncut.
// [what's inside, the rest]
export function cutBox(geometry, box) {
  const attributes = Object.entries(geometry.attributes), position = attributes.findIndex(([name]) => name === 'position');
  const first = attributes.slice(0, position).reduce((n, [, a]) => n + a.itemSize, 0);
  const sides = Object.entries(box).flatMap(([axis, [from, to]]) => {
    const k = first + 'xyz'.indexOf(axis);
    return [[k, from, 1], [k, to, -1]];
  }).filter(([, at]) => Number.isFinite(at));
  const inside = [], rest = [];
  const add = (to, polygon) => { for (let i = 2; i < polygon.length; i++) to.push(polygon[0], polygon[i - 1], polygon[i]); };
  for (let i = 0; i < geometry.attributes.position.count; i += 3) {
    let polygon = [0, 1, 2].map((k) => attributes.flatMap(([, a]) => Array.from({ length: a.itemSize }, (_, d) => a.getComponent(i + k, d))));
    for (const [k, at, sign] of sides) {
      add(rest, clip(polygon, (v) => sign * (at - v[k])));
      polygon = clip(polygon, (v) => sign * (v[k] - at));
      if (polygon.length < 3) break;
    }
    add(inside, polygon);
  }
  return [inside, rest].map((corners) => {
    const g = new BufferGeometry();
    let from = 0;
    for (const [name, { itemSize }] of attributes) {
      const at = from;
      g.setAttribute(name, new Float32BufferAttribute(corners.flatMap((v) => v.slice(at, at + itemSize)), itemSize));
      from += itemSize;
    }
    return g;
  });
}
