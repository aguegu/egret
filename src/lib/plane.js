// The plane: "Airplane" by Poly by Google (CC BY: CREDITS.md), as downloaded:
// one mesh, nose +x, top +y, left wing -z; the pieces wholly forward of NOSE
// (two blades and the spinner) are made a propeller that can turn.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FILE = `${import.meta.env.BASE_URL}models/airplane.glb`;
const NOSE = 0.92; // x, in the model's own units
const GLOW = 0.42; // how much of its own colour it keeps in the shade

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

// { plane, ghost, propeller }: the ghost is the same shape, white and seen through
export async function loadPlane() {
  const { scene } = await new GLTFLoader().loadAsync(FILE);
  let source = null;
  scene.traverse((o) => { if (o.isMesh) source = o; });
  const { map } = source.material;
  map.colorSpace = THREE.NoColorSpace; // the colours are the screen's, used as they are
  const material = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: GLOW });
  const parts = splitPropeller(source.geometry);
  const propeller = new THREE.Mesh(parts.propeller.translate(0, -parts.axle, 0), material);
  propeller.position.y = parts.axle;
  const plane = new THREE.Group();
  plane.add(new THREE.Mesh(parts.rest, material), propeller);
  const ghost = new THREE.Mesh(source.geometry, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#9fc4d8', transparent: true, opacity: 0.45, depthWrite: false }));
  return { plane, ghost, propeller };
}
