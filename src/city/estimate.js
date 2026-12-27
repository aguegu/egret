// A building's likely height (m) where the map has none, from its footprint
// and the average height of the buildings around it (satellite, 100 m).
const FLOOR = 3;
const TYPICAL = 12; // where the satellites have no average either

export function footprint(ring) {
  let area = 0, cx = 0, cz = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i], cross = ax * bz - bx * az;
    area += cross / 2;
    cx += (ax + bx) * cross;
    cz += (az + bz) * cross;
  }
  if (Math.abs(area) < 1e-6) return { area: 0, x: ring[0][0], z: ring[0][1], slim: 1 };
  const x = cx / (6 * area), z = cz / (6 * area);
  // how long for its width: the spread along and across its longest edge
  let best = 0, ux = 1, uz = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const dx = ring[i][0] - ring[j][0], dz = ring[i][1] - ring[j][1], d = Math.hypot(dx, dz);
    if (d > best) { best = d; ux = dx / d; uz = dz / d; }
  }
  const along = ring.map(([px, pz]) => px * ux + pz * uz), across = ring.map(([px, pz]) => pz * ux - px * uz);
  const spread = (v) => Math.max(...v) - Math.min(...v);
  return { area: Math.abs(area), x, z, slim: spread(along) / Math.max(1, spread(across)) };
}

// around: the average near it, 0 where unknown; chance: 0-1, the building's own
export function likelyHeight({ area, slim }, around, chance) {
  const base = around || TYPICAL;
  let times = 1;
  if (area < 60) times = 0.45;
  else if (area < 130) times = 0.7;
  else if (area > 2500) times = 0.75; // halls, markets, factories
  else if (base > 20 && area > 280 && area < 1300 && slim < 2.2) times = 1.35 + 0.9 * chance ** 2; // towers
  const height = base * times * (0.88 + 0.24 * chance);
  return Math.max(1, Math.round(height / FLOOR)) * FLOOR;
}
