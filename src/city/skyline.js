// How high the buildings are, for the plane to stay above, and for the signs.
const SQUARE = 40; // m
const SLOPE = 0.5; // m up a metre on: round a tower the plane can climb in time, however tall

// { top(x, z): the tallest building in its square, m;
//   over(x, z): that, and the slopes round it }
export function createSkyline({ cells }, half) {
  const n = Math.ceil((2 * half) / SQUARE), tops = new Float32Array(n * n);
  const at = (v) => Math.min(n - 1, Math.max(0, Math.floor((v + half) / SQUARE)));
  for (const { buildings } of cells) {
    for (const { height, ring } of buildings) {
      const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
      for (let k = at(Math.min(...zs)); k <= at(Math.max(...zs)); k++) {
        for (let i = at(Math.min(...xs)); i <= at(Math.max(...xs)); i++) tops[k * n + i] = Math.max(tops[k * n + i], height);
      }
    }
  }
  // the slopes: from each square's neighbours, there and back again
  const slopes = tops.slice(), side = SLOPE * SQUARE, corner = side * Math.SQRT2;
  const from = (i, k, di, dk, fall) => (i + di < 0 || i + di >= n || k + dk < 0 || k + dk >= n ? 0 : slopes[(k + dk) * n + i + di] - fall);
  const pass = (i, k, s) => {
    slopes[k * n + i] = Math.max(slopes[k * n + i], from(i, k, -s, 0, side), from(i, k, 0, -s, side), from(i, k, -s, -s, corner), from(i, k, s, -s, corner));
  };
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) pass(i, k, 1);
  for (let k = n - 1; k >= 0; k--) for (let i = n - 1; i >= 0; i--) pass(i, k, -1);
  const look = (grid) => (x, z) => grid[at(z) * n + at(x)];
  return { top: look(tops), over: look(slopes) };
}
