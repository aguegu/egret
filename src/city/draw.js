// A packed city drawn with Three.js: createCity() gives { object, update, dispose }.
import * as THREE from 'three';
import { AIR } from './air.js';
import { groundAt } from './format.js';
import { createMetro, lineColour } from './metro.js';
import { createNames } from './names.js';

const MIST = 2600; // m from the eye's focus: all is mist, the sky's own colour, no horizon
const FLAT_MIST = 3600; // over a flat map, with no houses to draw: farther
const THICK = 0.55; // by the ground, of all; none over a flat map, to read it by
const NEAR = MIST + 300; // buildings drawn within: a cell's middle may be this much farther than its nearest
const KEEP = NEAR + 300; // and dropped beyond
const CELLS_A_FRAME = 4;
const FAR_PICTURE = 2048; // the ground's far-off copy, averaged and mipmapped
const SKIRT = 6; // m the walls go on below the ground, on slopes
const SUN = new THREE.Vector2(0.62, 0.78); // where it shines from, x and z: south-east
const TREE_HEIGHT = 1.25; // how much taller than wide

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
  const shade = new THREE.DataTexture(city.shade, city.shadeSize, city.shadeSize, THREE.RedFormat);
  shade.generateMipmaps = true;
  shade.minFilter = THREE.LinearMipmapLinearFilter;
  shade.magFilter = THREE.LinearFilter;
  shade.anisotropy = 4;
  shade.needsUpdate = true;
  return { kinds, farther, shade };
}

function createGround(city, look, air) {
  const { half, reliefSize: n, relief } = city;
  const position = new Float32Array(n * n * 3), index = new Uint32Array((n - 1) * (n - 1) * 6);
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < n; i++) position.set([(i / (n - 1)) * 2 * half - half, relief[k * n + i] / 10, (k / (n - 1)) * 2 * half - half], (k * n + i) * 3);
  }
  let o = 0;
  for (let k = 0; k < n - 1; k++) {
    for (let i = 0; i < n - 1; i++) {
      const a = k * n + i;
      index.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], o);
      o += 6;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeVertexNormals();
  const { kinds, farther, shade } = groundTextures(city, look);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...air,
      kinds: { value: kinds },
      farther: { value: farther },
      shadows: { value: shade },
      colours: { value: list(look.ground) },
      deep: { value: one(look.deep) },
      foam: { value: one(look.foam) },
      dark: { value: one(look.shade) },
      half_: { value: half },
      picture: { value: city.picture },
      sun: { value: SUN },
    },
    vertexShader: /* glsl */`
      varying vec3 at;
      varying vec3 up;
      void main() {
        at = position;
        up = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      ${AIR}
      uniform sampler2D kinds, farther, shadows;
      uniform vec3 colours[14];
      uniform vec3 deep, foam, dark;
      uniform vec2 sun;
      uniform float half_, picture, clock;
      varying vec3 up;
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
        vec3 land = c.rgb * (0.80 + 0.26 * dot(normalize(up), normalize(vec3(sun.x, 1.1, sun.y))));
        vec3 colour = mix(land, water, step(0.5, c.a));
        float shadow = texture2D(shadows, uv).r;
        colour = mix(colour, colour * mix(dark, vec3(1.0), 0.45), shadow * 0.72);
        gl_FragColor = vec4(air(colour), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

function buildingMaterial(look, air) {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, walls: { value: list(look.walls) }, roofs: { value: list(look.roofs) }, dark: { value: one(look.shade) }, lamps: { value: look.lamps } },
    vertexShader: /* glsl */`
      attribute vec4 face; // along the wall, up it, how lit (0-1; 2: a roof), the building's height
      attribute float look;
      uniform vec3 walls[9];
      uniform vec3 roofs[9];
      varying vec3 at;
      varying vec4 side;
      varying vec3 paint;
      varying float own;
      void main() {
        at = position;
        side = face;
        int k = int(look + 0.01);
        own = fract(look * 16.0);
        paint = face.z > 1.5 ? roofs[k] : walls[k];
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      ${AIR}
      uniform vec3 dark;
      uniform float lamps;
      varying vec4 side;
      varying vec3 paint;
      varying float own;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec3 c = paint;
        if (side.z < 1.5) {
          c *= mix(mix(dark, vec3(1.0), 0.42), vec3(1.0), side.z);
          c *= 0.86 + 0.14 * smoothstep(0.0, 9.0, side.y);
          vec2 room = side.xy / vec2(3.4, 3.0);
          float sharp = 1.0 - smoothstep(0.25, 0.8, max(fwidth(room.x), fwidth(room.y)));
          vec2 in_ = abs(fract(room) - 0.5);
          float pane = step(in_.x, 0.30) * step(in_.y, 0.27) * step(3.0, side.w - side.y + 2.6) * step(9.0, side.w);
          c = mix(c, c * mix(dark, vec3(1.0), 0.30), mix(0.27 * step(9.0, side.w), pane * 0.62, sharp));
          float lit = step(0.62, hash(floor(room) + own * 91.0));
          c += lamps * vec3(1.0, 0.72, 0.36) * mix(0.10, pane * lit * 0.85, sharp) * step(0.0, side.y);
        }
        gl_FragColor = vec4(air(c), 1.0);
      }`,
  });
}

// one cell's buildings as one mesh: walls and flat roofs
function buildCell(city, cell, material) {
  const position = [], face = [], look = [], index = [];
  const put = (x, y, z, along, up, lit, height, kind) => {
    position.push(x, y, z);
    face.push(along, up, lit, height);
    look.push(kind);
    return look.length - 1;
  };
  for (const { height, look: kind, ring } of cell.buildings) {
    let low = Infinity;
    for (const [x, z] of ring) low = Math.min(low, groundAt(city, x, z));
    const top = low + height, own = kind + (Math.abs(Math.round(ring[0][0] * 2 + ring[0][1] * 6)) % 15) / 256;
    const outline = ring.map(([x, z]) => new THREE.Vector2(x, z));
    if (THREE.ShapeUtils.isClockWise(outline)) outline.reverse();
    const first = look.length;
    for (const { x, y: z } of outline) put(x, top, z, 0, height, 2, height, own);
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline, [])) index.push(first + a, first + c, first + b);
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i], b = outline[(i + 1) % outline.length], d = a.distanceTo(b);
      if (!d) continue;
      const lit = Math.max(0, 0.42 + 0.58 * (((b.y - a.y) * SUN.x - (b.x - a.x) * SUN.y) / d));
      const o = put(a.x, low - SKIRT, a.y, 0, -SKIRT, lit, height, own);
      put(b.x, low - SKIRT, b.y, d, -SKIRT, lit, height, own);
      put(b.x, top, b.y, d, height, lit, height, own);
      put(a.x, top, a.y, 0, height, lit, height, own);
      index.push(o, o + 2, o + 1, o, o + 3, o + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('face', new THREE.Float32BufferAttribute(face, 4));
  geometry.setAttribute('look', new THREE.Float32BufferAttribute(look, 1));
  geometry.setIndex(index);
  return new THREE.Mesh(geometry, material);
}

function createTrees(city, look, air) {
  const shape = new THREE.IcosahedronGeometry(0.5, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...air, sun: { value: SUN } },
    vertexShader: /* glsl */`
      uniform vec2 sun;
      varying vec3 at;
      varying vec3 leaf;
      void main() {
        vec4 p = instanceMatrix * vec4(position, 1.0);
        at = p.xyz;
        leaf = instanceColor * (0.80 + 0.26 * dot(normal, normalize(vec3(sun.x, 1.0, sun.y)))) * (0.94 + 0.16 * position.y);
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: `${AIR}\nvarying vec3 leaf;\nvoid main() { gl_FragColor = vec4(air(leaf), 1.0); }`,
  });
  const mesh = new THREE.InstancedMesh(shape, material, city.trees.length);
  const colours = look.trees.map(rgb), m = new THREE.Matrix4();
  city.trees.forEach(([x, z, h], i) => {
    m.makeScale(h, h * TREE_HEIGHT, h).setPosition(x, groundAt(city, x, z) + h * 0.55, z);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, colours[Math.abs(x * 7 + z * 3) % colours.length]);
  });
  mesh.frustumCulled = false;
  return mesh;
}

export function createCity(city, look) {
  const air = { haze: { value: one(look.haze) }, focus: { value: new THREE.Vector2() }, reach: { value: city.flat ? FLAT_MIST : MIST }, edge: { value: city.half }, thick: { value: city.flat ? 0 : THICK }, clock: { value: 0 } };
  const object = new THREE.Group();
  const material = buildingMaterial(look, air);
  object.add(createGround(city, look, air));
  const names = city.names && createNames(city.names, [...look.inks, ...(city.metro ?? []).map((l) => lineColour(l.colour, look))], look.halo, air);
  if (city.metro) object.add(createMetro(city.metro, look, air));
  if (names) object.add(names.mesh);
  if (city.trees.length) object.add(createTrees(city, look, air));
  const cells = city.cells.map((cell) => ({ ...cell, mesh: null }));

  // x, z: what's looked at; heading: which way, 0 along +x; all: every near cell now, not a few a frame
  function update(time, x, z, heading, all = false) {
    names?.turn(heading);
    air.clock.value = time;
    air.focus.value.set(x, z);
    const wanted = [];
    for (const cell of cells) {
      const d = Math.hypot(cell.x - x, cell.z - z);
      if (cell.mesh && d > KEEP) {
        object.remove(cell.mesh);
        cell.mesh.geometry.dispose();
        cell.mesh = null;
      } else if (!cell.mesh && d < NEAR) wanted.push([d, cell]);
    }
    wanted.sort((a, b) => a[0] - b[0]);
    for (const [, cell] of all ? wanted : wanted.slice(0, CELLS_A_FRAME)) {
      cell.mesh = buildCell(city, cell, material);
      object.add(cell.mesh);
    }
  }

  function dispose() {
    object.traverse((o) => {
      o.geometry?.dispose();
      for (const { value } of Object.values(o.material?.uniforms ?? {})) if (value?.isTexture) value.dispose();
      o.material?.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
  }
  return { object, update, dispose };
}
