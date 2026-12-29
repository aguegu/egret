// The land drawn (lib/terrain.js): one picture of it from above, its slopes
// shaded, for the world and the map; and its shape in blocks, fine near the
// plane and simple far off.
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, RepeatWrapping } from 'three';
import { groundAt, groves, inGrove, isCliff, land, patches, rockiness, SIDE, smooth, TILE_M, woods } from './terrain.js';

const PX = 1024;
// m above the sea: its colour, blended from one to the next
const COLOURS = [[-20, [18, 98, 150]], [-9, [26, 126, 172]], [-3, [64, 178, 190]], [-0.3, [130, 210, 204]], [0.2, [238, 226, 184]], [0.9, [226, 214, 160]], [1.8, [104, 176, 84]], [60, [78, 156, 74]], [150, [70, 142, 78]], [260, [104, 164, 96]]];
const FOREST = [30, 98, 56], ROCK = [128, 130, 122];
const SUN = [-0.267, 0.802, 0.534]; // towards it: PlaneScene's sun
const STEEPER = 1.5; // the shading's slopes, for the hills to stand out
const DARK = 0.5, LIGHT = 1.3; // the shading's least and most

let picture = null;
export const groundPicture = () => (picture ??= paint()); // a canvas: +x right, +z down, the world's origin in the middle

function paint() {
  const h = land(), canvas = document.createElement('canvas');
  canvas.width = canvas.height = PX;
  const g = canvas.getContext('2d'), image = g.createImageData(PX, PX), out = image.data;
  const at = (i, j) => h[((j + SIDE) % SIDE) * SIDE + ((i + SIDE) % SIDE)];
  const between = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j;
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w;
  };
  const cell = TILE_M / SIDE;
  for (let y = 0, k = 0; y < PX; y++) {
    for (let x = 0; x < PX; x++, k += 4) {
      const fx = (x / PX) * SIDE, fy = (y / PX) * SIDE, high = between(fx, fy);
      let c = 1;
      while (c < COLOURS.length - 1 && COLOURS[c][0] < high) c++;
      const [low, from] = COLOURS[c - 1], [up, to] = COLOURS[c], t = Math.min(1, Math.max(0, (high - low) / (up - low)));
      let lit = 1, wood = 0, rock = 0;
      if (high > 0) {
        const dx = (between(fx + 1, fy) - between(fx - 1, fy)) / (2 * cell) * STEEPER, dz = (between(fx, fy + 1) - between(fx, fy - 1)) / (2 * cell) * STEEPER;
        lit = Math.min(LIGHT, Math.max(DARK, (SUN[1] - dx * SUN[0] - dz * SUN[2]) / Math.hypot(1, dx, dz) / SUN[1]));
        rock = rockiness(Math.hypot(dx, dz) / STEEPER);
        wood = woods(x / PX, y / PX) * smooth(2, 5, high) * (1 - rock);
        lit *= 1 + wood * (patches(x / PX, y / PX, Math.floor(PX / 2)) - 0.5) * 0.6;
      }
      for (let n = 0; n < 3; n++) {
        const bare = from[n] + (to[n] - from[n]) * t, grown = bare + (FOREST[n] - bare) * wood * 0.85;
        out[k + n] = (grown + (ROCK[n] - grown) * rock * 0.8) * lit;
      }
      out[k + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  return canvas;
}

// fallen petals under the cherries, on the world's own copy: the map doesn't
// tell where they are
const PETALS = [246, 176, 204], THICK = 0.6;
function strewn(from) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PX;
  const g = canvas.getContext('2d');
  g.drawImage(from, 0, 0);
  const image = g.getImageData(0, 0, PX, PX), out = image.data, m = TILE_M / PX;
  for (const { x, z, across } of groves()) {
    const ci = Math.round((x / TILE_M + 0.5) * PX), cj = Math.round((z / TILE_M + 0.5) * PX), r = Math.ceil(across * 1.3 / m);
    for (let j = cj - r; j <= cj + r; j++) {
      for (let i = ci - r; i <= ci + r; i++) {
        const px = (i + 0.5) * m - TILE_M / 2, pz = (j + 0.5) * m - TILE_M / 2;
        if (!inGrove(px, pz) || groundAt(px, pz) < 4 || isCliff(px, pz)) continue;
        const o = (((j + PX) % PX) * PX + ((i + PX) % PX)) * 4;
        for (let n = 0; n < 3; n++) out[o + n] += (PETALS[n] - out[o + n]) * THICK;
      }
    }
  }
  g.putImageData(image, 0, 0);
  return canvas;
}

// uv for a place: (0.5 + x / TILE_M, 0.5 - z / TILE_M), a canvas's top being v = 1
export function groundTexture() {
  const map = new CanvasTexture(strewn(groundPicture()));
  map.wrapS = map.wrapT = RepeatWrapping;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = 2; // more costs a slow phone a third of its frames
  return map;
}

const BLOCKS = 8, BLOCK_M = TILE_M / BLOCKS, FINEST = SIDE / BLOCKS / 2; // blocks along the square; cells along the finest
const FINE_TO = 1900, MIDDLE_TO = 3600, SEEN_TO = 5600; // m
const SKIRT = 45; // m: hides the seams between fine and simple blocks

// one block's shape, its corner at 0, 0; null if it's all sea
function blockShape(bi, bj, cells) {
  const h = land(), step = SIDE / BLOCKS / cells, n = cells + 1, position = [], uv = [], index = [];
  const vertex = (i, j, down) => {
    const x = i * step, z = j * step; // in heights
    position.push((i / cells) * BLOCK_M, h[((bj * SIDE / BLOCKS + z) % SIDE) * SIDE + ((bi * SIDE / BLOCKS + x) % SIDE)] - down, (j / cells) * BLOCK_M);
    uv.push((bi + i / cells) / BLOCKS, 1 - (bj + j / cells) / BLOCKS);
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) vertex(i, j, 0);
  if (!position.some((v, k) => k % 3 === 1 && v > 0)) return null;
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const a = j * n + i;
      index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  }
  const edges = [(k) => [k, 0], (k) => [cells - k, cells], (k) => [0, cells - k], (k) => [cells, k]];
  for (const edge of edges) {
    const first = position.length / 3;
    for (let k = 0; k <= cells; k++) vertex(...edge(k), SKIRT);
    for (let k = 0; k < cells; k++) {
      const [i, j] = edge(k), [i2, j2] = edge(k + 1), a = j * n + i, b = j2 * n + i2;
      index.push(a, b, first + k, b, first + k + 1, first + k);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  shape.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  shape.setIndex(index);
  shape.computeBoundingSphere();
  return shape;
}

// the blocks round the plane: moveTo(x, z) each frame, the group's origin
// staying under it at the sea's level
export function createLand(map) {
  const shapes = Array.from({ length: BLOCKS * BLOCKS }, (_, k) => [FINEST, FINEST / 2, FINEST / 4].map((cells) => blockShape(k % BLOCKS, Math.floor(k / BLOCKS), cells)));
  const material = new MeshBasicMaterial({ map, side: DoubleSide }), group = new Group();
  const reach = Math.ceil(SEEN_TO / BLOCK_M), blocks = [];
  for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) blocks.push({ i, j, mesh: new Mesh(shapes[0][0] ?? new BufferGeometry(), material) });
  for (const { mesh } of blocks) {
    mesh.renderOrder = -2; // before the sea: what's hidden isn't painted
    group.add(mesh);
  }
  const wrap = (v) => ((v % BLOCKS) + BLOCKS) % BLOCKS;
  return {
    group,
    material,
    moveTo(x, z) {
      const u = (x + TILE_M / 2) / BLOCK_M, w = (z + TILE_M / 2) / BLOCK_M, ci = Math.floor(u), cj = Math.floor(w);
      for (const { i, j, mesh } of blocks) {
        mesh.position.set((ci + i - u) * BLOCK_M, 0, (cj + j - w) * BLOCK_M);
        const far = Math.hypot(mesh.position.x + BLOCK_M / 2, mesh.position.z + BLOCK_M / 2);
        const [fine, middle, simple] = shapes[wrap(cj + j) * BLOCKS + wrap(ci + i)];
        const shape = far < FINE_TO ? fine : far < MIDDLE_TO ? middle : simple;
        mesh.visible = !!shape && far < SEEN_TO;
        if (shape) mesh.geometry = shape;
      }
    },
    dispose() {
      for (const shape of shapes.flat()) shape?.dispose();
      material.dispose();
    },
  };
}
