// The city from above, for the map: a canvas, east right and south down.
import { LOOKS } from './looks.js';

const PX = 1024;
const SHADOW = 0.45; // how dark the buildings' shadows, for the blocks to stand out

export const OUTSIDE = LOOKS.day.haze;

export function cityPicture({ ground, picture: n, shade, shadeSize }) {
  const colours = LOOKS.day.ground.map((hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PX;
  const g = canvas.getContext('2d'), image = g.createImageData(PX, PX), step = n / PX, dim = shadeSize / PX;
  for (let y = 0, k = 0; y < PX; y++) {
    for (let x = 0; x < PX; x++, k += 4) {
      const lit = 1 - (shade[Math.floor(y * dim) * shadeSize + Math.floor(x * dim)] / 255) * SHADOW;
      const sum = [0, 0, 0];
      for (let v = 0; v < step; v++) {
        for (let u = 0; u < step; u++) {
          const c = colours[ground[(y * step + v) * n + x * step + u]];
          for (let i = 0; i < 3; i++) sum[i] += c[i];
        }
      }
      for (let i = 0; i < 3; i++) image.data[k + i] = (sum[i] / (step * step)) * lit;
      image.data[k + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  return canvas;
}
