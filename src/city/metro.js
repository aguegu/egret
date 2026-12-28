// The metro, printed on the map: each line in its own colour, a white dot at
// each stop; never thinner than can be seen from afar. From <slug>.metro.json
// (scripts/metro.mjs).
import * as THREE from 'three';
import { AIR } from './air.js';

const ABOVE = 1; // m: over the ground, under the names
const LINE = 3.5, DOT = 15; // m, half across
const LINE_FAR = 0.0018, DOT_FAR = 0.005; // of how far off it is, at least

// a line's colour, lighter by night
export const lineColour = (hex, look) => new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), look.lines);

export function createMetro(lines, look, air) {
  const position = [], off = [], size = [], paint = [], index = [];
  const put = (x, z, a, b, dot, { r, g, b: blue }) => {
    position.push(x, ABOVE, z);
    off.push(a, b);
    size.push(dot);
    paint.push(r, g, blue);
  };
  for (const { colour, tracks } of lines) {
    const c = lineColour(colour, look);
    for (const t of tracks) {
      const n = t.length / 2;
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2, dx = t[b] - t[a], dz = t[b + 1] - t[a + 1], d = Math.hypot(dx, dz) || 1;
        const o = position.length / 3;
        put(t[i * 2], t[i * 2 + 1], -dz / d, dx / d, 0, c);
        put(t[i * 2], t[i * 2 + 1], dz / d, -dx / d, 0, c);
        if (i < n - 1) index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
    }
  }
  for (const { colour, stops } of lines) { // over all the lines
    const c = lineColour(colour, look);
    for (const [x, z] of stops) {
      const o = position.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(x, z, a, b, 1, c);
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('off', new THREE.Float32BufferAttribute(off, 2));
  shape.setAttribute('dot_', new THREE.Float32BufferAttribute(size, 1));
  shape.setAttribute('paint', new THREE.Float32BufferAttribute(paint, 3));
  shape.setIndex(index);
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: { ...air },
    vertexShader: /* glsl */`
      attribute vec2 off; // to its side; or a dot's corner
      attribute float dot_;
      attribute vec3 paint;
      varying vec3 at;
      varying vec3 colour;
      varying vec2 corner;
      varying float round_;
      void main() {
        float away = -(modelViewMatrix * vec4(position, 1.0)).z;
        at = position;
        at.xz += off * (dot_ > 0.5 ? max(${DOT.toFixed(1)}, away * ${DOT_FAR}) : max(${LINE.toFixed(1)}, away * ${LINE_FAR}));
        colour = paint;
        corner = off;
        round_ = dot_;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */`
      ${AIR}
      varying vec3 colour;
      varying vec2 corner;
      varying float round_;
      void main() {
        float a = 0.85;
        vec3 c = colour;
        if (round_ > 0.5) {
          float r = length(corner), soft = max(fwidth(r), 0.02);
          a = 1.0 - smoothstep(1.0 - soft, 1.0, r);
          c = mix(vec3(1.0), colour, smoothstep(0.62 - soft, 0.62, r));
        }
        a *= 1.0 - misty();
        if (a < 0.01) discard;
        gl_FragColor = vec4(c, a);
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
