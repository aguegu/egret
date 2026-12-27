// The plane, a demo model ("Airplane" by Poly by Google, CC BY: CREDITS.md),
// its propeller turning, and its shadow. The file is as downloaded: one
// mesh, its nose towards +x; the pieces wholly forward of NOSE are the propeller
// (two blades and the spinner).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FILE = '/models/airplane.glb';
export const CREDIT = 'Plane: Airplane by Poly by Google, CC BY, via Poly Pizza, poly.pizza/m/8VysVKMXN2J';
const NOSE = 0.92; // x, in the model's own units
const SPIN = 26; // rad/s
const GLOW = 0.42; // how much of its own colour it keeps in the shade
// from above, the nose up: half of it, [across, along]
const OUTLINE = [[0, -1.2], [0.2, -1.05], [0.24, -0.6], [1.8, -0.6], [1.89, -0.3], [1.8, -0.04], [0.22, -0.04], [0.1, 0.88], [0.45, 0.9], [0.49, 1.03], [0, 1.2]];

// the index split in two: the propeller's pieces, and the rest
function splitPropeller(geometry) {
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
  const back = new Map(); // each piece's rearmost x
  at.forEach((id, i) => { const piece = find(id); back.set(piece, Math.min(back.get(piece) ?? Infinity, p[i * 3])); });
  const propeller = [], rest = [];
  for (let i = 0; i < index.length; i += 3) (back.get(find(at[index[i]])) > NOSE ? propeller : rest).push(index[i], index[i + 1], index[i + 2]);
  const part = (list) => {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a.clone());
    g.setIndex(list);
    return g;
  };
  let low = Infinity, high = -Infinity;
  for (const i of propeller) { low = Math.min(low, p[i * 3 + 1]); high = Math.max(high, p[i * 3 + 1]); }
  return { propeller: part(propeller), rest: part(rest), axle: (low + high) / 2 };
}

function createShadow() {
  const other = OUTLINE.slice(1, -1).reverse().map(([x, z]) => [-x, z]);
  const shape = new THREE.Shape([...OUTLINE, ...other].map(([x, z]) => new THREE.Vector2(x, -z)));
  const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#16283a', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthTest: false, depthWrite: false }),
  );
  mesh.renderOrder = 1; // seen through what stands there, but never over the plane
  return mesh;
}

// { object, shadow, update(time), dispose }: it flies towards -z
export async function loadPlane() {
  const { scene } = await new GLTFLoader().loadAsync(FILE);
  let source = null;
  scene.traverse((o) => { if (o.isMesh) source = o; });
  const { map } = source.material;
  map.colorSpace = THREE.NoColorSpace; // the colours are the screen's, as the city's
  const material = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: GLOW, transparent: true });
  const parts = splitPropeller(source.geometry);
  const body = new THREE.Mesh(parts.rest, material), propeller = new THREE.Mesh(parts.propeller.translate(0, -parts.axle, 0), material);
  propeller.position.y = parts.axle;
  const turned = new THREE.Group(), object = new THREE.Group();
  turned.rotation.y = Math.PI / 2;
  turned.add(body, propeller);
  object.add(turned);
  body.renderOrder = propeller.renderOrder = 2;
  const shadow = createShadow();
  return {
    object,
    shadow,
    update: (time) => { propeller.rotation.x = (time * SPIN) % (2 * Math.PI); },
    dispose() {
      for (const m of [body, propeller, shadow]) m.geometry.dispose();
      for (const x of [map, material, shadow.material]) x.dispose();
    },
  };
}
