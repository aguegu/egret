// What's below, unless the hills are on (lib/ground.js): a sea with flat
// islands, made up here and painted once, a tile that repeats without a seam.
// The world and the mini map share it.
import { CanvasTexture, LinearMipmapLinearFilter, RepeatWrapping } from 'three';

const PX = 1024, CELLS = 7, OCTAVES = 5;
const SHORE = 0.57; // the height where land begins
// up to a height above the shore: its colour
const COLOURS = [[-0.1, [30, 111, 168]], [-0.035, [40, 131, 184]], [0, [92, 184, 200]], [0.012, [236, 221, 172]], [0.08, [132, 180, 104]], [1, [88, 145, 82]]];

function lattice(n) {
  const v = Float32Array.from({ length: n * n }, Math.random);
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), w = smooth(y - j);
    const a = v[(j % n) * n + (i % n)], b = v[(j % n) * n + ((i + 1) % n)], c = v[((j + 1) % n) * n + (i % n)], d = v[((j + 1) % n) * n + ((i + 1) % n)];
    return (a + (b - a) * u) * (1 - w) + (c + (d - c) * u) * w;
  };
}

let picture = null;
export const seaPicture = () => (picture ??= paint()); // a canvas: +x right, +z down, the world's origin in the middle

function paint() {
  const layers = Array.from({ length: OCTAVES }, (_, o) => ({ n: CELLS * 2 ** o, at: lattice(CELLS * 2 ** o), part: 0.5 ** (o + 1) }));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PX;
  const g = canvas.getContext('2d'), image = g.createImageData(PX, PX);
  for (let y = 0, k = 0; y < PX; y++) {
    for (let x = 0; x < PX; x++, k += 4) {
      let h = 0;
      for (const { n, at, part } of layers) h += at((x / PX) * n, (y / PX) * n) * part;
      const [, colour] = COLOURS.find(([to]) => h - SHORE <= to) ?? COLOURS.at(-1);
      image.data.set(colour, k);
      image.data[k + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  return canvas;
}

export function seaTexture() {
  const map = new CanvasTexture(seaPicture());
  map.wrapS = map.wrapT = RepeatWrapping;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = 4;
  return map;
}
