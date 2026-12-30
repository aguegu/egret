<script setup>
// The scene over the whole page: the plane in the air, moving with the
// sensor. Flying, it stays in the middle and the world goes by: a sea with
// islands, clouds, the sky. Calibrating, there's a white ghost in the position
// to match, over a still floor grid in space, to tell the camera's angle by
// (space itself is App.vue's). The plane sits in the middle of what the panel leaves free, a ring round it filling
// as a position is recorded.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as THREE from 'three';
import { createCity } from '../city/draw.js';
import { createLandmarks } from '../city/landmarks.js';
import { toCity } from '../city/load.js';
import { LOOKS } from '../city/looks.js';
import { develop } from '../lib/photo.js';
import { loadPlane, TIP } from '../lib/plane.js';
import { poseFlying, poseFrom, poseOf } from '../lib/pose.js';
import { createLand, groundTexture } from '../lib/ground.js';
import { createTrails } from '../lib/trails.js';
import { createTrees } from '../lib/trees.js';
import { seaTexture } from '../lib/sea.js';
import { TILE_M } from '../lib/terrain.js';

const emit = defineEmits(['drawn']); // the place now seen (or there's no 3D to see it in)
const props = defineProps({
  ghost: { type: String, default: null }, // the position to match, '+x' .. '-z'
  aim: { type: Function, required: true }, // (now ms) { up: the way up in the sensor's axes, flight: lib/flight.js's }; asked each frame
  hold: { type: Number, default: 0 }, // 0-1
  covered: { type: Object, required: true }, // { top, left, bottom }: px under the header and the panel
  dark: { type: Boolean, required: true },
  place: { type: Object, required: true }, // lib/place.js's
  city: { type: Object, default: null }, // its file, over a city
  blocks: { type: Object, default: null }, // and its buildings, if they stand
  space: { type: Boolean, required: true }, // the grid, not the clouds
});

THREE.ColorManagement.enabled = false; // the colours are the screen's, used as they are
const EYE = new THREE.Vector3(-4.9, 3.1, 4.2); // calibrating: behind it, to its right
const CHASE = new THREE.Vector3(-7, 1.7, 0); // flying: behind it, the horizon in view
const CHASE_REACH = 4.4; // flying: more of the world round it
const CHASE_TURN = 3; // 1/s: the camera coming round behind it
const FAR = 9000, HAZE_FROM = 1500, HAZE_TO = 5500; // m
const REACH = 2.5; // the plane's, whichever way it's turned, and some room
const FLY = 30, MATCH = 12, GHOST_TURN = 5; // 1/s: how fast it goes to its pose
const SPIN = 9, SPIN_FAST = 70; // the propeller, rad/s: calibrating, flying
const JUMP_M = 60;
const STILL = { roll: 0, pitch: 0, turn: 0 };
const GLIDE = 4; // 1/s: to its new place when the panel comes or goes
const MATCHED = 0.16; // rad: the ghost gone into the plane
const ROLL_S = 1.1, POP_S = 0.45, POP = 0.12;
const CLOUDS = 90, PUFFS = 6, CLOUDS_M = 11000, CLOUD_LOW = 140, OVER_HILLS = 330, CLOUD_HIGH = 950; // m: a square round the plane; heights
// m from the eye: a cloud comes out of the haze and never pops up; only its
// parts this near thin out, as mist does, for the plane to be seen inside it
const CLOUD_AHEAD = 0.5, CLOUD_ROOM = 400; // seen within 60 degrees of straight ahead, and this near (m) any way
const MIST_FROM = 20, MIST_TO = 170, HAZED_FROM = 4200, HAZED_TO = 5400;
const CITY_PIXELS = 4.2e6; // at most, over a city: a big sharp screen's 6.4 million were too many to keep 60 frames/s
const SKY_BLUE = 0.13; // how far up it's all blue, 1 straight up: the camera sees little higher
const CITY_MIST = 0.02; // how far up the sky a city's mist goes, 1 straight up
const AHEAD = 500; // m: the city's haze and drawn houses centre here
const FLOOR = -2.8, FLOOR_SIZE = 160, CELL = 1, CELLS_A_BLOCK = 5; // m: under the plane however it's turned
const FADE = 45; // m, past the plane: the grid's end
const CHANGE = 6; // 1/s: sky to space and back
const SPARKS = 36, SPARK_S = 0.9;
const LEVEL = '+z';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const canvas = ref(null);
const ring = computed(() => {
  const { top, left, bottom } = props.covered;
  return { left: `calc(${left}px + (100% - ${left}px) / 2)`, top: `calc(${top}px + (100% - ${top + bottom}px) / 2)`, size: `min(100% - ${left}px, 100vh - ${top + bottom}px)` };
});

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 1, FAR);
camera.position.copy(EYE);
camera.lookAt(0, 0, 0);
const sun = new THREE.DirectionalLight('#fff3dc', 1.6), sky = new THREE.AmbientLight('#dfeaf5', 1.3);
sun.position.set(-1, 3, 2);
const body = new THREE.Group(); // the plane, popped and rolled
const trails = createTrails(TIP);
let turned = 0, flownFrom = null;
scene.add(sun, sky, body, trails.mesh);

// the clouds, a few puffs each, all in one mesh; they stay where they are
const cloudColour = new THREE.MeshLambertMaterial({ flatShading: true, transparent: true });
cloudColour.onBeforeCompile = (shader) => {
  shader.vertexShader = `varying float away;\n${shader.vertexShader}`.replace('#include <fog_vertex>', '#include <fog_vertex>\naway = length(mvPosition.xyz);');
  shader.fragmentShader = `varying float away;\n${shader.fragmentShader}`.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    gl_FragColor.a *= smoothstep(${MIST_FROM.toFixed(1)}, ${MIST_TO.toFixed(1)}, away) * (1.0 - smoothstep(${HAZED_FROM.toFixed(1)}, ${HAZED_TO.toFixed(1)}, away));
    if (gl_FragColor.a < 0.01) discard;`);
};
const clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), cloudColour, CLOUDS * PUFFS);
clouds.frustumCulled = false;
const cloudsAt = Array.from({ length: CLOUDS }, () => {
  const size = 28 + Math.random() * 45, along = Math.random() * Math.PI, m = new THREE.Matrix4();
  const puffs = Array.from({ length: PUFFS }, (__, k) => {
    const middle = 1 - Math.abs(k - (PUFFS - 1) / 2) / PUFFS, s = size * middle * (0.8 + Math.random() * 0.5); // bigger in the middle
    const out = (k - (PUFFS - 1) / 2) * size * 0.75, side = (Math.random() - 0.5) * size;
    return m.clone().makeScale(s * 1.25, s * 0.6, s).setPosition(Math.cos(along) * out - Math.sin(along) * side, s * 0.3, Math.sin(along) * out + Math.cos(along) * side).elements;
  });
  return { x: Math.random() * CLOUDS_M, up: Math.random(), z: Math.random() * CLOUDS_M, puffs };
});
// their depth first: thinned out, only the outside shows, not the puffs within
const cloudDepth = cloudColour.clone();
cloudDepth.onBeforeCompile = cloudColour.onBeforeCompile;
cloudDepth.colorWrite = false;
const cloudShells = new THREE.InstancedMesh(clouds.geometry, cloudDepth, CLOUDS * PUFFS);
cloudShells.instanceMatrix = clouds.instanceMatrix;
cloudShells.frustumCulled = false;
clouds.renderOrder = 2;
cloudShells.renderOrder = 1;
scene.add(cloudShells, clouds);
// the sea, and the sky round it all: the haze at the horizon, blue above
const sea = new THREE.Mesh(new THREE.PlaneGeometry(2 * FAR, 2 * FAR).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial());
sea.renderOrder = -1;
const dome = new THREE.Mesh(new THREE.SphereGeometry(FAR * 0.9, 24, 16), new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.BackSide,
  uniforms: { haze: { value: new THREE.Color() }, top: { value: new THREE.Color() }, mist: { value: 0 }, opacity: { value: 1 } },
  vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 haze, top; uniform float mist, opacity; varying vec3 way; void main() { gl_FragColor = vec4(mix(haze, top, smoothstep(mist, ${SKY_BLUE.toFixed(2)} + mist, normalize(way).y)), opacity); }`,
}));
dome.renderOrder = -3;
scene.add(sea, dome);
scene.fog = new THREE.Fog('#ffffff', HAZE_FROM, HAZE_TO);
// the floor: a line every metre, a brighter one every five, gone far away.
// Drawn on one surface: WebGL's own lines are a pixel thin
const floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { opacity: { value: 0 }, near: { value: 0 } },
  vertexShader: `
    varying vec3 at;
    void main() {
      at = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    }`,
  fragmentShader: `
    uniform float opacity, near;
    varying vec3 at;
    float lines(float cell, float px) {
      vec2 p = at.xz / cell, a = fwidth(p); // a: cells to a pixel
      vec2 d = abs(fract(p - 0.5) - 0.5) / a; // px to the nearest line
      vec2 on = clamp(px / 2.0 + 0.5 - d, 0.0, 1.0) * (1.0 - smoothstep(0.15, 0.4, a));
      return max(on.x, on.y);
    }
    void main() {
      float small = lines(${CELL.toFixed(1)}, 1.5) * 0.4, big = lines(${(CELL * CELLS_A_BLOCK).toFixed(1)}, 2.5) * 0.85;
      float far = smoothstep(near, near + ${FADE.toFixed(1)}, distance(at, cameraPosition));
      gl_FragColor = vec4(0.37, 0.66, 0.86, max(small, big) * (1.0 - far) * opacity);
    }`,
}));
floor.position.y = FLOOR;
floor.renderOrder = -1; // before the see-through ghost
scene.add(floor);
const sparkColour = new THREE.MeshBasicMaterial({ color: '#ffd35c', transparent: true, side: THREE.DoubleSide });
const sparks = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.09), sparkColour, SPARKS);
const ways = Array.from({ length: SPARKS }, () => new THREE.Vector3().randomDirection());
sparks.frustumCulled = false;
sparks.visible = false;
scene.add(sparks);

let unseen = 0, broken = false; // frames until a new place is surely on the screen; no 3D here
let renderer = null, model = null, frame = 0, last = 0, gone = false;
let inSpace = props.space ? 1 : 0; // eased
let behind = 0; // rad: the heading the camera's behind, eased
const eye = new THREE.Vector3(), YAW = new THREE.Vector3(0, 1, 0);
let land = null, trees = null; // lib/ground.js's, lib/trees.js's
let town = null, signs = null; // city/draw.js's, city/landmarks.js's
let cover = null; // props.covered, eased
let popped = -Infinity, rolled = -Infinity;
const attitude = new THREE.Quaternion(), wanted = new THREE.Quaternion(), m = new THREE.Matrix4();

// a position recorded; or all of them: a barrel roll too
function celebrate(all) {
  popped = performance.now();
  if (all && !calm) rolled = popped;
}
// drawn again, as the browser doesn't keep a frame's picture: a PNG to come,
// or null with no 3D; pieces: lib/photo.js's, put over it; credit: the map data's
function photo(pieces, credit) {
  if (!renderer) return null;
  renderer.render(scene, camera);
  return develop(canvas.value, pieces, credit);
}
defineExpose({ celebrate, photo });

// within half the clouds' square either way
const around = (v) => v - CLOUDS_M * Math.round(v / CLOUDS_M);
const toward = (rate, dt) => 1 - Math.exp(-rate * dt);
function resize() {
  const { clientWidth: w, clientHeight: h } = canvas.value;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2, props.city ? Math.sqrt(CITY_PIXELS / (w * h)) : 2));
  renderer.setSize(w, h, false);
  cover = null; // no gliding: the page itself changed
}
function frameUp(dt) {
  const { clientWidth: w, clientHeight: h } = canvas.value;
  if (!w || !h) return;
  const near = calm ? 1 : toward(GLIDE, dt);
  cover = cover ? Object.fromEntries(Object.entries(cover).map(([k, v]) => [k, v + (props.covered[k] - v) * near])) : { ...props.covered };
  const { top, left, bottom } = cover;
  const free = Math.max(1, Math.min(w - left, h - top - bottom));
  camera.aspect = w / h;
  const reach = CHASE_REACH + (REACH - CHASE_REACH) * inSpace;
  eye.copy(CHASE).applyAxisAngle(YAW, -behind).lerp(EYE, inSpace);
  camera.position.copy(eye).setLength((reach * h) / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * free));
  floor.material.uniforms.near.value = camera.position.length() + REACH;
  camera.lookAt(0, 0, 0);
  camera.setViewOffset(w, h, -left / 2, (bottom - top) / 2, w, h);
}

function draw(now) {
  frame = requestAnimationFrame(draw);
  const dt = Math.min(0.1, (now - (last || now)) / 1000), t = now / 1000;
  last = now;
  wanted.copy(poseOf(props.ghost ?? LEVEL, EYE));
  model.ghost.quaternion.slerp(wanted, toward(GHOST_TURN, dt));

  const { up, flight } = props.aim(now);
  wanted.copy(props.space ? poseFrom(up, wanted) : poseFlying(flight)); // matching, the heading the ghost's
  attitude.slerp(wanted, toward(props.space ? MATCH : FLY, dt));
  const round = (props.space ? 0 : flight.heading) - behind;
  behind += Math.atan2(Math.sin(round), Math.cos(round)) * toward(CHASE_TURN, dt);
  const roll = Math.min(1, (now - rolled) / 1000 / ROLL_S), pop = Math.min(1, (now - popped) / 1000 / POP_S);
  body.quaternion.copy(attitude);
  if (roll < 1) body.rotateX(2 * Math.PI * (1 - Math.cos(Math.PI * roll)) / 2);
  body.scale.setScalar(1 + POP * Math.sin(Math.PI * pop));
  if (!calm) body.position.y = Math.sin(t * 1.3) * 0.05;
  model.ghost.visible = !!props.ghost && attitude.angleTo(model.ghost.quaternion) > MATCHED;

  inSpace += ((props.space ? 1 : 0) - inSpace) * (calm ? 1 : toward(CHANGE, dt));
  if (!calm) turned += (SPIN_FAST + (SPIN - SPIN_FAST) * inSpace) * dt;
  model.spin(turned, calm ? 0 : 1 - inSpace);
  model.move(props.space ? STILL : flight);
  floor.visible = inSpace > 0.01;
  floor.material.uniforms.opacity.value = inSpace;
  const outside = inSpace < 0.99, fading = inSpace > 0.01, hills = props.place.key === 'hills';
  dome.visible = outside;
  sea.visible = outside && !town;
  if (town) {
    town.object.visible = !fading;
    town.object.position.set(-flight.x, -flight.altitude, -flight.z);
    const [e, s] = toCity(flight.x + Math.cos(behind) * AHEAD, flight.z + Math.sin(behind) * AHEAD);
    if (outside) {
      town.update(calm ? 0 : t, e, s, behind - Math.PI / 2);
      signs.update(...toCity(flight.x, flight.z), flight.altitude, Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), canvas.value.clientHeight || 1);
    }
  }
  dome.material.uniforms.opacity.value = 1 - inSpace;
  sea.position.y = -flight.altitude;
  if (land) land.group.visible = outside && hills;
  // see-through only while changing: solid, the nearest is drawn first and hides the rest
  for (const m of [sea.material, ...(land ? [land.material] : [])]) {
    if (m.transparent !== fading) m.needsUpdate = true;
    m.transparent = fading;
    m.opacity = 1 - inSpace;
  }
  if (land) land.group.position.y = -flight.altitude;
  if (outside && hills) {
    land.moveTo(flight.x, flight.z);
    trees.moveTo(flight.x, flight.z);
    trees.mesh.visible = !fading;
  }
  // started over a city, the sea has no picture yet
  if (sea.visible) sea.material.map.offset.set((flight.x / TILE_M) % 1, (-flight.z / TILE_M) % 1);
  clouds.visible = cloudShells.visible = outside;
  cloudColour.opacity = cloudDepth.opacity = 1 - inSpace;
  if (outside) {
    const to = clouds.instanceMatrix.array;
    // only those that can be seen: not in the haze, nor beside or behind the eye
    const ax = Math.cos(behind), az = Math.sin(behind);
    const low = hills || town ? OVER_HILLS : CLOUD_LOW;
    let at = 0;
    for (const { x, up: part, z, puffs } of cloudsAt) {
      const cx = around(x - flight.x), cy = low + part * (CLOUD_HIGH - low) - flight.altitude, cz = around(z - flight.z);
      const far = Math.hypot(cx, cy, cz);
      if (far > HAZED_TO || (cx * ax + cz * az < far * CLOUD_AHEAD - CLOUD_ROOM && inSpace < 0.01)) continue;
      for (const puff of puffs) {
        to.set(puff, at);
        to[at + 12] += cx; // a matrix's x, y and z
        to[at + 13] += cy;
        to[at + 14] += cz;
        at += 16;
      }
    }
    clouds.count = cloudShells.count = at / 16;
    clouds.instanceMatrix.needsUpdate = true;
  }
  const spark = (now - popped) / 1000 / SPARK_S;
  sparks.visible = spark < 1 && !calm;
  if (sparks.visible) {
    ways.forEach((way, i) => {
      const out = 0.8 + 2.4 * (1 - (1 - spark) ** 2) * (0.6 + (i % 5) / 10);
      m.makeRotationAxis(way, spark * 6).setPosition(way.x * out, way.y * out - spark * spark, way.z * out);
      sparks.setMatrixAt(i, m);
    });
    sparks.instanceMatrix.needsUpdate = true;
    sparkColour.opacity = 1 - spark;
  }
  frameUp(dt);
  trails.mesh.visible = !calm && inSpace < 0.01;
  if (trails.mesh.visible) {
    const jumped = flownFrom && Math.hypot(flight.x - flownFrom.x, flight.z - flownFrom.z) > JUMP_M; // begun again elsewhere
    if (jumped) trails.clear();
    trails.update(body, flight, flownFrom?.x === flight.x && flownFrom?.z === flight.z ? 0 : dt, camera.position);
  } else trails.clear();
  flownFrom = { x: flight.x, z: flight.z };
  renderer.render(scene, camera);
  if (unseen && !--unseen) emit('drawn');
}

function light() {
  cloudColour.color.set(props.dark ? '#3d5573' : '#ffffff');
  cloudColour.emissive.set(props.dark ? '#16273d' : '#7c96a8');
  sky.intensity = props.dark ? 1 : 1.3;
  sea.material.color.set(props.dark ? '#2b3f63' : '#ffffff');
  land?.material.color.copy(sea.material.color);
  trees?.mesh.material.color.copy(sea.material.color);
  const { haze, top } = dome.material.uniforms;
  haze.value.set(props.dark ? '#22395a' : '#a6d8f8');
  top.value.set(props.dark ? '#030818' : '#1a8fe6');
  scene.fog.color.copy(haze.value);
}
watch(() => props.dark, light, { immediate: true });
watch(() => props.dark, () => { if (town) build(); });

// the city, its colours by day or night
function build() {
  if (town) {
    scene.remove(town.object);
    signs.dispose();
    signs = null;
    town.dispose();
  }
  dome.material.uniforms.mist.value = props.city ? CITY_MIST : 0;
  town = props.city && createCity(props.city, LOOKS[props.dark ? 'night' : 'day']);
  if (!town) return;
  town.object.rotation.y = -Math.PI / 2; // its x is east, the scene's is north
  scene.add(town.object);
  stand();
}
// its buildings, or not; the signs over them
function stand() {
  signs?.dispose();
  if (signs) town.object.remove(signs.object);
  town.stand(props.blocks);
  signs = createLandmarks(props.city, props.blocks?.top);
  town.object.add(signs.object);
}

// the flat islands or the hills, each made when first wanted; or a city
const grounds = {};
function lay() {
  unseen = 2;
  build();
  if (props.city) return;
  const hills = props.place.key === 'hills', kind = hills ? 'hills' : 'flat';
  if (hills && !land) {
    const ground = groundTexture();
    land = createLand(ground);
    trees = createTrees();
    land.group.add(trees.mesh);
    scene.add(land.group);
    light();
    grounds.hills = ground.clone();
  }
  grounds.flat ??= hills ? undefined : seaTexture();
  sea.material.map = grounds[kind];
  sea.material.map.repeat.setScalar((2 * FAR) / TILE_M);
  sea.material.needsUpdate = true;
}
watch(() => [props.place, props.blocks], ([to], [from]) => {
  if (broken) emit('drawn');
  if (!renderer) return;
  if (to === from) {
    unseen = 2;
    stand();
    return;
  }
  lay();
  resize();
});

onMounted(async () => {
  try {
    model = await loadPlane();
    if (gone) return;
    renderer = new THREE.WebGLRenderer({ canvas: canvas.value, antialias: true, alpha: true });
  } catch {
    broken = true;
    emit('drawn');
    return; // no 3D here: the words still say what to do
  }
  lay();
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  body.add(model.plane);
  scene.add(model.ghost);
  resize();
  addEventListener('resize', resize);
  frame = requestAnimationFrame(draw);
});
onBeforeUnmount(() => {
  gone = true;
  cancelAnimationFrame(frame);
  removeEventListener('resize', resize);
  scene.traverse((o) => {
    o.geometry?.dispose();
    o.material?.map?.dispose();
    o.material?.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
  for (const map of Object.values(grounds)) map?.dispose();
  signs?.dispose();
  town?.dispose();
  land?.dispose();
  trees?.dispose();
  renderer?.dispose();
});
</script>

<template>
  <div class="overflow-hidden">
    <canvas ref="canvas" class="block h-full w-full" role="img" aria-label="Your plane, and a white one in the pose to match" />
    <svg
      v-if="ghost" viewBox="0 0 100 100" aria-hidden="true"
      class="pointer-events-none absolute aspect-square max-h-full -translate-x-1/2 -translate-y-1/2 -rotate-90"
      :style="{ left: ring.left, top: ring.top, width: ring.size }"
    >
      <circle cx="50" cy="50" r="46" fill="none" stroke="white" stroke-opacity="0.35" stroke-width="1.2" />
      <circle cx="50" cy="50" r="46" fill="none" stroke="#ffd35c" stroke-width="2.4" stroke-linecap="round" pathLength="1" stroke-dasharray="1" :stroke-dashoffset="1 - hold" :opacity="hold ? 1 : 0" />
    </svg>
  </div>
</template>
