// The roads and railways on the ground, from roads.js's lines. Each stretch is
// a flat piece a little larger than itself, and the graphics card works out,
// for each dot of the page, how much of it the road covers: sharp from near,
// and from afar as faint as it's thin.
import * as THREE from 'three';
import { AIR } from './air.js';

const DOT = 0.0009; // of how far off it is: a dot of the page, about
const SLANT = 10; // times more ground to a dot, looking along it, at most

export function createStreets(roads, look, air) {
  const ends = [], size = [], kinds = [];
  for (const { kind, width, points } of roads) {
    for (let i = 2; i < points.length; i += 2) {
      if (points[i] === points[i - 2] && points[i + 1] === points[i - 1]) continue;
      ends.push(points[i - 2], points[i - 1], points[i], points[i + 1]);
      size.push(width / 2, kind);
    }
  }
  for (const hex of look.ground) kinds.push(new THREE.Vector3(...new THREE.Color(hex)));
  const shape = new THREE.InstancedBufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); // along, across
  shape.setIndex([0, 2, 1, 0, 3, 2]);
  shape.setAttribute('ends', new THREE.InstancedBufferAttribute(new Float32Array(ends), 4));
  shape.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(size), 2));
  shape.instanceCount = size.length / 2;
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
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
    uniforms: { ...air, colours: { value: kinds } },
    vertexShader: /* glsl */`
      attribute vec4 ends;
      attribute vec2 size; // half its width; its kind
      uniform vec3 colours[${kinds.length}];
      uniform vec2 focus;
      uniform float reach;
      varying vec3 at;
      varying vec3 colour;
      varying float wide;
      flat varying vec4 line;
      void main() {
        vec2 a = ends.xy, b = ends.zw, way = normalize(b - a), end = position.x < 0.0 ? a : b;
        vec4 seen = modelViewMatrix * vec4(end.x, 0.0, end.y, 1.0);
        vec3 eye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float away = length(seen.xyz), high = max(1.0, eye.y);
        float room = size.x + 1.5 * away * ${DOT} * clamp(away / high, 1.0, ${SLANT.toFixed(1)});
        vec2 p = end + way * position.x * room + vec2(-way.y, way.x) * position.z * room;
        at = vec3(p.x, 0.0, p.y);
        wide = size.x;
        line = ends;
        colour = colours[int(size.y + 0.5)];
        bool gone = min(distance(a, focus), distance(b, focus)) > reach; // in the mist
        gl_Position = gone ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */`
      ${AIR}
      varying vec3 colour;
      varying float wide;
      flat varying vec4 line;
      void main() {
        vec2 p = at.xz - line.xy, l = line.zw - line.xy;
        vec2 off = p - l * clamp(dot(p, l) / dot(l, l), 0.0, 1.0); // from the road's middle
        float d = length(off);
        vec2 n = d > 0.01 ? off / d : normalize(vec2(-l.y, l.x));
        float dot_ = max(0.001, length(vec2(dot(dFdx(at.xz), n), dot(dFdy(at.xz), n)))); // m of ground to a dot, across the road
        float covered = clamp((wide - d) / dot_ + 0.5, 0.0, 1.0) - clamp((-wide - d) / dot_ + 0.5, 0.0, 1.0);
        if (covered < 0.004) discard;
        gl_FragColor = vec4(air(colour), covered);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}
