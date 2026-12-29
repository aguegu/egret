// The trees near the plane, standing in the hills' woods and the cherry groves (lib/terrain.js),
// all in one mesh; farther off the woods are only painted (lib/ground.js).
import { BufferAttribute, Color, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial } from 'three';
import { cellOf, groundAt, inGrove, TILE_M, treeAt } from './terrain.js';

const SLOTS = 300, SLOT_M = TILE_M / SLOTS; // along the square: a tree at most in each, somewhere in it
const SEEN_M = 1700, GROWN_M = 1200; // they grow out of the woods between the two
const REACH = Math.ceil(SEEN_M / SLOT_M);
const MOST = 8000;
const STEP_M = 12; // planted anew after each so many m flown

// lit from above, painted in: no lights to reckon
function shaded(shape) {
  const at = shape.attributes.position, colours = new Float32Array(at.count * 3);
  for (let k = 0; k < at.count; k += 3) { // a face at a time
    const y = (at.getY(k) + at.getY(k + 1) + at.getY(k + 2)) / 3, x = (at.getX(k) + at.getX(k + 1) + at.getX(k + 2)) / 3;
    colours.fill(0.85 + 0.35 * y - 0.18 * x, k * 3, k * 3 + 9);
  }
  shape.setAttribute('color', new BufferAttribute(colours, 3));
  return shape;
}

export function createTrees() {
  const shape = shaded(new IcosahedronGeometry(1, 0));
  const mesh = new InstancedMesh(shape, new MeshBasicMaterial({ vertexColors: true }), MOST);
  mesh.frustumCulled = false;
  mesh.count = 0;
  const colour = new Color(), one = new Matrix4();
  // each slot's tree, worked out when first come near
  const known = new Map();
  const slot = (i, j) => {
    const a = ((i % SLOTS) + SLOTS) % SLOTS, b = ((j % SLOTS) + SLOTS) % SLOTS, key = b * SLOTS + a;
    if (!known.has(key)) {
      const dice = cellOf(a, b, 7919), dx = cellOf(a, b, 7907) * SLOT_M, dz = cellOf(a, b, 7901) * SLOT_M;
      const x = a * SLOT_M + dx - TILE_M / 2, z = b * SLOT_M + dz - TILE_M / 2, cherry = inGrove(x, z), tall = treeAt(x, z, dice, cherry);
      known.set(key, tall ? { dx, dz, tall, y: groundAt(x, z), dice, cherry } : null);
    }
    return known.get(key);
  };
  let fromX = NaN, fromZ = NaN;
  const plant = (x, z) => {
    const ci = Math.floor((x + TILE_M / 2) / SLOT_M), cj = Math.floor((z + TILE_M / 2) / SLOT_M);
    let n = 0;
    for (let j = -REACH; j <= REACH; j++) {
      for (let i = -REACH; i <= REACH && n < MOST; i++) {
        if (i * i + j * j > REACH * REACH) continue;
        const tree = slot(ci + i, cj + j);
        if (!tree) continue;
        const tx = (ci + i) * SLOT_M + tree.dx - TILE_M / 2 - x, tz = (cj + j) * SLOT_M + tree.dz - TILE_M / 2 - z;
        const grown = Math.min(1, (SEEN_M - Math.hypot(tx, tz)) / (SEEN_M - GROWN_M));
        if (grown <= 0) continue;
        const tall = tree.tall * grown, wide = tall * (tree.cherry ? 0.62 : 0.55); // a cherry spreads
        one.makeScale(wide, tall * 0.55, wide).setPosition(tx, tree.y + tall * 0.35, tz);
        mesh.setMatrixAt(n, one);
        if (tree.cherry) colour.setRGB(1, 0.58 + tree.dice * 0.24, 0.76 + tree.dice * 0.14);
        else colour.setRGB(0.13 + tree.dice * 0.16, 0.42 + tree.dice * 0.2, 0.22 + (tree.dice * 7 % 1) * 0.08);
        mesh.setColorAt(n, colour);
        n++;
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  };
  return {
    mesh,
    // each frame; the mesh's parent stays under the plane, at the sea's level
    moveTo(x, z) {
      if (!(Math.hypot(x - fromX, z - fromZ) < STEP_M)) {
        plant(x, z);
        fromX = x;
        fromZ = z;
      }
      mesh.position.set(fromX - x, 0, fromZ - z);
    },
    dispose() {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}
