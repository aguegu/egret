// The roads and railways on the ground, from roads.js's lines: flat ribbons,
// their edges smoothed by the browser as any shape's are. None is drawn
// thinner than a dot of the page: from afar it's fainter instead. They're in
// squares, so those out of sight take no work.
import * as THREE from 'three';
import { AIR } from './air.js';
import { GROUND } from './ground.js';

const SQUARE = 1400; // m
const DOT = 0.0009; // of how far off it is: a dot of the page, about
const SHARPEST = 0.5; // a bend's outer corner reaches out to 1 / this of half the width, at most

function ribbons(roads) {
  const position = [], off = [], paint = [], index = [];
  for (const { kind, width, points: p } of roads) {
    const half = width / 2, ways = []; // each stretch's, a unit vector
    const line = [];
    for (let i = 0; i < p.length; i += 2) {
      if (i && p[i] === line.at(-2) && p[i + 1] === line.at(-1)) continue;
      line.push(p[i], p[i + 1]);
    }
    const n = line.length / 2;
    if (n < 2) continue;
    for (let i = 0; i < n - 1; i++) {
      const dx = line[2 * i + 2] - line[2 * i], dz = line[2 * i + 3] - line[2 * i + 1], d = Math.hypot(dx, dz);
      ways.push([dx / d, dz / d]);
    }
    const first = off.length / 3;
    for (let i = 0; i < n; i++) {
      const [ax, az] = ways[Math.max(0, i - 1)], [bx, bz] = ways[Math.min(n - 2, i)];
      const on = i === 0 ? -half : i === n - 1 ? half : 0; // its ends a little further, into the road it meets
      let sx = -(az + bz), sz = ax + bx;
      const s = Math.hypot(sx, sz) || 1;
      sx /= s;
      sz /= s;
      const out = 1 / Math.max(SHARPEST, sz * ax - sx * az);
      for (const side of [1, -1]) {
        position.push(line[2 * i] + ax * on, 0, line[2 * i + 1] + az * on);
        off.push(sx * out * side, sz * out * side, half);
        paint.push(kind);
      }
      if (i) index.push(first + 2 * i - 2, first + 2 * i - 1, first + 2 * i, first + 2 * i, first + 2 * i - 1, first + 2 * i + 1);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('off', new THREE.Float32BufferAttribute(off, 3));
  shape.setAttribute('kind', new THREE.Uint8BufferAttribute(paint, 1));
  shape.setIndex(index);
  shape.computeBoundingSphere();
  return shape;
}

// { object, update, dispose }
export function createStreets(roads, look, air) {
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    // laid on the ground whatever the depth says, before anything stands on
    // it: so blended, but not among the see-through, which come last
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    uniforms: { ...air, colours: { value: look.ground.map((hex) => new THREE.Vector3(...new THREE.Color(hex))) } },
    vertexShader: /* glsl */`
      attribute vec3 off; // to its side, for a width of 2; half its width, m
      attribute float kind;
      uniform vec3 colours[${look.ground.length}];
      varying vec3 at;
      varying vec3 colour;
      varying float strong;
      void main() {
        vec3 eye = -transpose(mat3(modelViewMatrix)) * modelViewMatrix[3].xyz, to = position - eye;
        // how much ground a dot covers, across the road: much, seen at a slant
        vec2 ahead = normalize(to.xz + 0.001), n = normalize(off.xy);
        float away = length(to), slant = away / max(1.0, eye.y);
        float least = 0.5 * away * ${DOT} * length(vec2(dot(n, vec2(-ahead.y, ahead.x)), dot(n, ahead) * slant));
        float half_ = max(off.z, least);
        strong = off.z / half_;
        at = position + vec3(off.x, 0.0, off.y) * half_;
        colour = colours[int(kind + 0.5)];
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */`
      ${AIR}
      varying vec3 colour;
      varying float strong;
      void main() { gl_FragColor = vec4(air(colour), strong); }`,
  });
  // each square's: the avenues over the rest, whichever square they're in
  const squares = new Map();
  for (const road of roads) {
    const { points: p, kind } = road, middle = 2 * Math.floor(p.length / 4), over = kind === GROUND.avenue;
    const key = `${Math.floor(p[middle] / SQUARE)},${Math.floor(p[middle + 1] / SQUARE)},${over}`;
    if (!squares.has(key)) squares.set(key, { over, roads: [] });
    squares.get(key).roads.push(road);
  }
  const object = new THREE.Group();
  for (const { over, roads: here } of squares.values()) {
    const mesh = new THREE.Mesh(ribbons(here), material);
    mesh.renderOrder = over ? -1 : -1.5;
    object.add(mesh);
  }
  return {
    object,
    // x, z: what's looked at; far: m, all's mist from there
    update(x, z, far) {
      for (const mesh of object.children) {
        const { center, radius } = mesh.geometry.boundingSphere;
        mesh.visible = Math.hypot(center.x - x, center.z - z) - radius < far;
      }
    },
    dispose() {
      for (const mesh of object.children) mesh.geometry.dispose();
      material.dispose();
    },
  };
}
