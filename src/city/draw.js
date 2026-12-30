// A packed city drawn with Three.js: createCity() gives { object, stand, update, dispose }.
import * as THREE from 'three';
import { AIR } from './air.js';
import { createHouses, TALL_MIST } from './houses.js';
import { createMetro, lineColour } from './metro.js';
import { createNames } from './names.js';
import { createStreets } from './streets.js';

const MIST = 4600; // m from the eye's focus: all is mist, the sky's own colour, no horizon
const FAR_PICTURE = 2048; // the ground's far-off copy, averaged and mipmapped

const rgb = (hex) => new THREE.Color(hex);
const list = (hexes) => hexes.map((h) => { const c = rgb(h); return new THREE.Vector3(c.r, c.g, c.b); });
const one = (hex) => list([hex])[0];

function groundTextures(city, look) {
  const { ground, picture: n } = city;
  const kinds = new THREE.DataTexture(ground, n, n, THREE.RedFormat);
  kinds.minFilter = kinds.magFilter = THREE.NearestFilter;
  kinds.needsUpdate = true;
  const colours = look.ground.map((h) => { const c = rgb(h); return [c.r * 255, c.g * 255, c.b * 255]; });
  const step = n / FAR_PICTURE, far = new Uint8Array(FAR_PICTURE * FAR_PICTURE * 4);
  for (let k = 0; k < FAR_PICTURE; k++) {
    for (let i = 0; i < FAR_PICTURE; i++) {
      let r = 0, g = 0, b = 0, wet = 0;
      for (let v = 0; v < step; v++) {
        for (let u = 0; u < step; u++) {
          const kind = ground[(k * step + v) * n + i * step + u], c = colours[kind];
          r += c[0]; g += c[1]; b += c[2];
          if (kind === 12) wet++;
        }
      }
      const o = (k * FAR_PICTURE + i) * 4, all = step * step;
      far[o] = r / all; far[o + 1] = g / all; far[o + 2] = b / all; far[o + 3] = (wet / all) * 255;
    }
  }
  const farther = new THREE.DataTexture(far, FAR_PICTURE, FAR_PICTURE, THREE.RGBAFormat);
  farther.generateMipmaps = true;
  farther.minFilter = THREE.LinearMipmapLinearFilter;
  farther.magFilter = THREE.LinearFilter;
  farther.anisotropy = 8;
  farther.needsUpdate = true;
  return { kinds, farther };
}

function createGround(city, look, air) {
  const geometry = new THREE.PlaneGeometry(2 * city.half, 2 * city.half).rotateX(-Math.PI / 2);
  const { kinds, farther } = groundTextures(city, look);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...air,
      kinds: { value: kinds },
      farther: { value: farther },
      colours: { value: list(look.ground) },
      deep: { value: one(look.deep) },
      foam: { value: one(look.foam) },
      half_: { value: city.half },
      picture: { value: city.picture },
    },
    vertexShader: /* glsl */`
      varying vec3 at;
      void main() {
        at = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      ${AIR}
      uniform sampler2D kinds, farther;
      uniform vec3 colours[14];
      uniform vec3 deep, foam;
      uniform float half_, picture, clock;
      int kind(ivec2 p) {
        return min(13, int(texelFetch(kinds, clamp(p, ivec2(0), ivec2(int(picture) - 1)), 0).r * 255.0 + 0.5));
      }
      vec4 colourOf(int k) { return vec4(colours[k], k == 12 ? 1.0 : 0.0); }
      vec4 spline(float t) { // a cubic B-spline's four weights
        float u = 1.0 - t;
        return vec4(u * u * u, 3.0 * t * t * t - 6.0 * t * t + 4.0, 3.0 * u * u * u - 6.0 * u * u + 4.0, t * t * t) / 6.0;
      }
      // the kind that weighs most round here, so the picture's square pixels
      // give smooth edges; the runner-up blended in just at the edge
      vec4 nearby(vec2 p, float grain) {
        ivec2 i = ivec2(floor(p));
        int k = kind(i);
        if (k == kind(i + ivec2(1, 0)) && k == kind(i + ivec2(0, 1)) && k == kind(i + ivec2(1, 1))) return colourOf(k);
        float weights[14];
        for (int n = 0; n < 14; n++) weights[n] = 0.0;
        vec4 across = spline(fract(p.x)), down = spline(fract(p.y));
        for (int v = 0; v < 4; v++) for (int u = 0; u < 4; u++) weights[kind(i + ivec2(u - 1, v - 1))] += across[u] * down[v];
        int first = 0, second = 0;
        float most = -1.0, next = -1.0;
        for (int n = 0; n < 14; n++) {
          if (weights[n] > most) { next = most; second = first; most = weights[n]; first = n; }
          else if (weights[n] > next) { next = weights[n]; second = n; }
        }
        return mix(colourOf(second), colourOf(first), 0.5 + 0.5 * smoothstep(0.0, clamp(grain, 0.08, 0.38), most - next));
      }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = smoothstep(0.0, 1.0, fract(p));
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      const float LIT = 0.994;
      void main() {
        vec2 uv = (at.xz + half_) / (2.0 * half_);
        vec2 p = uv * picture - 0.5;
        float grain = max(length(dFdx(p)), length(dFdy(p)));
        vec4 far = texture2D(farther, uv);
        vec4 c = grain > 1.8 ? far : mix(nearby(p, grain), far, smoothstep(0.7, 1.8, grain));
        float wide = textureLod(farther, uv, 3.0).a;
        vec3 water = mix(c.rgb, deep, smoothstep(0.55, 1.0, wide) * 0.65);
        water = mix(water, foam, (1.0 - smoothstep(0.35, 0.75, wide)) * 0.45);
        // glints: thin where two drifting patterns meet
        float a = noise(vec2(at.x * 0.030 + clock * 0.10, at.z * 0.085)), b = noise(vec2(at.x * 0.043 - clock * 0.08, at.z * 0.11 + 7.0));
        water += 0.07 * (1.0 - smoothstep(0.0, 0.07, abs(a - b))) * smoothstep(0.45, 0.8, a) * (1.0 - smoothstep(0.4, 1.8, grain));
        gl_FragColor = vec4(air(mix(c.rgb * LIT, water, step(0.5, c.a))), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -2; // the streets are laid on it next
  return mesh;
}

export function createCity(city, look) {
  const air = { haze: { value: one(look.haze) }, focus: { value: new THREE.Vector2() }, reach: { value: MIST }, edge: { value: city.half }, clock: { value: 0 } };
  const object = new THREE.Group();
  const names = createNames(city.names, [...look.inks, ...city.metro.map((l) => lineColour(l.colour, look))], look.halo, air);
  const own = [createGround(city, look, air), createMetro(city.metro, look, air), names.mesh]; // the signs are added by others
  const streets = createStreets(city.roads, look, air);
  object.add(...own, streets.object);
  let houses = null;

  // blocks.js's buildings on it, or null: the flat map
  function stand(blocks) {
    if (houses) {
      object.remove(houses.object);
      houses.dispose();
    }
    houses = blocks && createHouses(blocks, look, air);
    if (houses) object.add(houses.object);
    air.reach.value = houses ? TALL_MIST : MIST;
  }

  // x, z: what's looked at; heading: which way, 0 along +x
  function update(time, x, z, heading) {
    names.turn(heading);
    air.clock.value = time;
    air.focus.value.set(x, z);
    streets.update(x, z, air.reach.value);
    houses?.update(x, z);
  }

  function dispose() {
    houses?.dispose();
    streets.dispose();
    for (const o of own) {
      o.geometry.dispose();
      for (const { value } of Object.values(o.material.uniforms)) if (value?.isTexture) value.dispose();
      o.material.dispose();
    }
  }
  return { object, stand, update, dispose };
}
