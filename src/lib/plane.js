// The plane: "Airplane" by Poly by Google (CC BY: CREDITS.md), as downloaded:
// one mesh, nose +x, top +y, left wing -z. Its pieces are told apart by where
// they are, for those that move on a real one to move: the propeller, the
// elevators, the rudder; the ailerons are cut out of the upper wing, and made
// white, as the elevators are.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { cutBox } from './cut.js';

const FILE = `${import.meta.env.BASE_URL}models/airplane.glb`;
const GLOW = 0.42; // how much of its own colour it keeps in the shade
// all in the model's own units
const NOSE = 0.92; // x: the propeller's pieces are wholly forward of it
const TAIL = -0.8; // the elevators and the rudder wholly behind it
const WINGTIP = 1.8; // z: the wings reach it
const AILERON = { x: [-Infinity, 0.18], z: [0.95, 1.643] };
const HINGE = { elevator: [-0.928, -0.2, 0], rudder: [-0.9, 0, 0], aileron: [0.18, 0.44, 0] };
export const TIP = [0.15, 0.47, 1.87]; // the upper wing's, right
const DISC = 0.72, HUB = 0.09; // the blurred propeller's radius; its middle's
const BLADES_FAST = 0.22; // the blades' opacity, at full speed
const MOST = { elevator: 0.45, rudder: 0.4, aileron: 0.42 }; // rad
const FULL = { pitch: 0.4, turn: 0.45, roll: 0.6 }; // the flight's (flight.js), for all of it

const clamp = (v) => Math.min(1, Math.max(-1, v));

// rad each is turned: the elevators' back edge up to climb, the rudder's to
// the right to turn right, the aileron up on the side that goes down
export const surfaces = ({ pitch, turn, roll }) => ({
  elevator: -MOST.elevator * clamp(pitch / FULL.pitch),
  rudder: MOST.rudder * clamp(turn / FULL.turn),
  right: -MOST.aileron * clamp(roll / FULL.roll),
  left: MOST.aileron * clamp(roll / FULL.roll),
});

// the index split by piece, pieces joined at a point being one: pick(box) names its part
function split(geometry, pick) {
  const { array: p } = geometry.attributes.position, index = geometry.index.array;
  const ids = new Map(), parent = [];
  const find = (a) => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  // vertices at one point are one, whatever their normals
  const at = Array.from({ length: p.length / 3 }, (_, i) => {
    const key = [0, 1, 2].map((d) => Math.round(p[i * 3 + d] * 1e4)).join();
    if (!ids.has(key)) { ids.set(key, parent.length); parent.push(parent.length); }
    return ids.get(key);
  });
  for (let i = 0; i < index.length; i += 3) {
    parent[find(at[index[i]])] = find(at[index[i + 1]]);
    parent[find(at[index[i + 1]])] = find(at[index[i + 2]]);
  }
  const boxes = new Map(), v = new THREE.Vector3();
  at.forEach((id, i) => {
    const piece = find(id);
    if (!boxes.has(piece)) boxes.set(piece, new THREE.Box3());
    boxes.get(piece).expandByPoint(v.fromArray(p, i * 3));
  });
  const parts = {};
  for (let i = 0; i < index.length; i += 3) (parts[pick(boxes.get(find(at[index[i]])))] ??= []).push(index[i], index[i + 1], index[i + 2]);
  return Object.fromEntries(Object.entries(parts).map(([name, list]) => {
    const g = new THREE.BufferGeometry();
    for (const [key, a] of Object.entries(geometry.attributes)) g.setAttribute(key, a);
    g.setIndex(list);
    return [name, g.toNonIndexed()]; // only its own vertices
  }));
}

function partOf({ min, max }) {
  if (min.x > NOSE) return Math.max(max.z, -min.z) > 0.3 ? 'blades' : 'spinner';
  if (max.x < TAIL) return max.y > 0 ? 'rudder' : 'elevator';
  if (Math.max(max.z, -min.z) > WINGTIP && max.y > 0.5) return 'wing';
  return 'rest';
}

// what a fast propeller looks like: a faint disc, two soft sweeps going round it
function blur() {
  const disc = new THREE.Mesh(new THREE.RingGeometry(HUB, DISC, 48).rotateY(Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { rush: { value: 0 }, turned: { value: 0 } },
    vertexShader: 'varying vec2 at; void main() { at = position.zy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float rush, turned;
      varying vec2 at;
      void main() {
        float r = length(at) / ${DISC.toFixed(2)}, sweep = 0.5 + 0.5 * cos(2.0 * (atan(at.y, at.x) - turned));
        float rim = smoothstep(0.80, 0.90, r) * (1.0 - smoothstep(0.93, 1.0, r)); // the blades' painted tips, a ring
        float a = (0.13 + 0.20 * sweep * sweep) * (1.0 - smoothstep(0.96, 1.0, r)) + 0.22 * rim;
        gl_FragColor = vec4(mix(vec3(0.20, 0.22, 0.25), vec3(1.0, 0.86, 0.45), rim), a * rush);
      }`,
  }));
  disc.renderOrder = 5;
  return disc;
}

// { plane, ghost, spin, move }: the ghost is the same shape, white and seen
// through; spin(angle, rush): the propeller, rush 0 (its blades seen) to 1 (a
// blur); move(flight): the surfaces, as surfaces() has them
export async function loadPlane() {
  const { scene } = await new GLTFLoader().loadAsync(FILE);
  let source = null;
  scene.traverse((o) => { if (o.isMesh) source = o; });
  const { map } = source.material;
  map.colorSpace = THREE.NoColorSpace; // the colours are the screen's, used as they are
  const paint = (more) => new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: GLOW, ...more });
  const material = paint({ side: THREE.DoubleSide }), blades = paint({ transparent: true }); // the wing's inside shows by a turned aileron
  const parts = split(source.geometry, partOf);

  const plane = new THREE.Group();
  const hinged = (geometry, [x, y, z]) => { // turned about a point
    const mesh = new THREE.Mesh(geometry.translate(-x, -y, -z), material);
    mesh.position.set(x, y, z);
    plane.add(mesh);
    return mesh;
  };
  const white = parts.elevator.attributes.uv, [right, wing] = cutBox(parts.wing, AILERON);
  const [left, fixed] = cutBox(wing, { x: AILERON.x, z: AILERON.z.map((v) => -v).reverse() });
  for (const g of [right, left]) for (let i = 0; i < g.attributes.uv.count; i++) g.attributes.uv.setXY(i, white.getX(0), white.getY(0));
  const elevator = hinged(parts.elevator, HINGE.elevator), rudder = hinged(parts.rudder, HINGE.rudder);
  const ailerons = [right, left].map((g) => hinged(g, HINGE.aileron));
  plane.add(new THREE.Mesh(parts.rest, material), new THREE.Mesh(fixed, material));

  parts.blades.computeBoundingBox();
  const { min, max } = parts.blades.boundingBox, axle = (min.y + max.y) / 2;
  const propeller = new THREE.Group(), disc = blur();
  const blade = new THREE.Mesh(parts.blades.translate(0, -axle, 0), blades);
  propeller.position.y = axle;
  propeller.add(blade, new THREE.Mesh(parts.spinner.translate(0, -axle, 0), material));
  disc.position.set((min.x + max.x) / 2, axle, 0);
  plane.add(propeller, disc);

  const ghost = new THREE.Mesh(source.geometry, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#9fc4d8', transparent: true, opacity: 0.45, depthWrite: false }));
  return {
    plane,
    ghost,
    spin(angle, rush) {
      propeller.rotation.x = angle;
      blades.opacity = 1 - (1 - BLADES_FAST) * rush;
      blades.depthWrite = rush < 0.5;
      disc.visible = rush > 0.01;
      disc.material.uniforms.rush.value = rush;
      disc.material.uniforms.turned.value = -angle * 0.13 % (2 * Math.PI); // slower than it is, as the eye has it
    },
    move(flight) {
      const to = surfaces(flight);
      elevator.rotation.z = to.elevator;
      rudder.rotation.y = to.rudder;
      ailerons[0].rotation.z = to.right;
      ailerons[1].rotation.z = to.left;
    },
  };
}
