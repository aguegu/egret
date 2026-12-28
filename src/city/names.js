// The names of the roads, the water, the peaks, the places, the parks
// and the metro, printed on the ground, as on a paper map: all in one mesh, each character upright as seen from behind the plane,
// in a row on a road across the view, one under another on a road into it, the
// way Chinese is. From <slug>.names.json (scripts/names.mjs).
import * as THREE from 'three';
import { AIR } from './air.js';

const FONT = 44, ROW = 56, WIDE = 2048; // px, in the picture they're all written in
const HALO = 9; // px
const ABOVE = 2; // m
const SPOT = 5, STATION = 6; // kinds, as scripts/names.mjs's
const LIFT = 1.5; // of its size: a station's name, beyond its dot
const NEAR_FROM = 800, NEAR_TO = 1200; // m from the eye's focus: the spots' names fade between

// each character once: [u0, v0, u1, v1, how many times wider than FONT]
function write(names) {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), font = `700 ${FONT}px system-ui, sans-serif`;
  g.font = font;
  let x = 0, y = 0;
  const spots = new Map();
  for (const name of new Set(names)) {
    const w = Math.ceil(g.measureText(name).width) + HALO * 2;
    if (x + w > WIDE) {
      x = 0;
      y += ROW;
    }
    spots.set(name, { x, y, w });
    x += w;
  }
  canvas.width = WIDE;
  canvas.height = 2 ** Math.ceil(Math.log2(y + ROW));
  g.font = font;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = HALO;
  for (const [name, s] of spots) { // red: the letters; blue: round them
    g.strokeStyle = '#00f';
    g.strokeText(name, s.x + HALO, s.y + ROW / 2);
    g.fillStyle = '#f00';
    g.fillText(name, s.x + HALO, s.y + ROW / 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4; // they're seen at a slant
  map.minFilter = THREE.LinearMipmapLinearFilter;
  return { map, uvOf: (name) => {
    const s = spots.get(name);
    return [s.x / WIDE, 1 - (s.y + ROW) / canvas.height, (s.x + s.w) / WIDE, 1 - s.y / canvas.height, s.w / FONT];
  } };
}

export function createNames(list, inks, halo, air) {
  const { map, uvOf } = write(list.flatMap(([name]) => [...name]));
  const position = [], along = [], offset = [], place = [], kinds = [], uv = [], index = [];
  for (const [name, x, z, dx, dz, size, kind] of list) {
    [...name].forEach((c, k, { length }) => {
      const [u0, v0, u1, v1, wide] = uvOf(c), w = (wide * size) / 2, h = ((ROW / FONT) * size) / 2, o = position.length / 3;
      for (const [a, b, u, v] of [[-w, -h, u0, v0], [w, -h, u1, v0], [w, h, u1, v1], [-w, h, u0, v1]]) {
        position.push(x, ABOVE, z);
        along.push(dx, dz);
        offset.push(a, kind === STATION ? b + LIFT * size : b);
        place.push((k - (length - 1) / 2) * size);
        kinds.push(kind);
        uv.push(u, v);
      }
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('along', new THREE.Float32BufferAttribute(along, 2));
  shape.setAttribute('offset', new THREE.Float32BufferAttribute(offset, 2));
  shape.setAttribute('place', new THREE.Float32BufferAttribute(place, 1));
  shape.setAttribute('kind', new THREE.Float32BufferAttribute(kinds, 1));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  const right = { value: new THREE.Vector2(1, 0) };
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { ...air, map: { value: map }, right, inks: { value: inks.map((c) => new THREE.Color(c)) }, halo: { value: new THREE.Color(halo) } },
    vertexShader: /* glsl */`
      attribute vec2 along, offset; // the road's way, or 0, 0: across the view; within the character
      attribute float kind;
      uniform vec3 inks[${inks.length}];
      uniform vec2 focus;
      varying vec3 ink;
      attribute float place; // the character's, from the name's middle
      uniform vec2 right; // the camera's
      varying vec3 at;
      varying vec2 where;
      varying float turned;
      void main() {
        vec2 way = dot(along, along) > 0.0 ? along : right;
        float across = dot(way, right), into = dot(way, vec2(right.y, -right.x));
        bool row = abs(across) > abs(into);
        vec2 r = row ? way * sign(across) : vec2(-way.y, way.x) * sign(into); // the character's own right
        vec2 up = vec2(r.y, -r.x);
        turned = smoothstep(0.0, 0.1, abs(abs(across) - abs(into))); // gone as it changes from one to the other
        at = position;
        at.xz += (row ? r : -up) * place + r * offset.x + up * offset.y;
        if (int(kind + 0.5) == ${SPOT}) turned *= 1.0 - smoothstep(${NEAR_FROM.toFixed(1)}, ${NEAR_TO.toFixed(1)}, length(position.xz - focus)); // a spot's, near only
        ink = inks[int(kind + 0.5)];
        where = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */`
      ${AIR}
      uniform sampler2D map;
      uniform vec3 halo;
      varying vec3 ink;
      varying vec2 where;
      varying float turned;
      void main() {
        vec4 t = texture2D(map, where);
        float a = t.a * turned * (1.0 - misty());
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(halo, ink, t.r / max(t.r + t.b, 0.001)), a * mix(0.8, 1.0, t.r));
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  // heading: the way the camera looks, in the city's axes, 0 along +x
  return { mesh, turn: (heading) => { right.value.set(-Math.sin(heading), Math.cos(heading)); } };
}
