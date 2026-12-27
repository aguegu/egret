// The mini map's sums: the ground's picture (lib/ground.js), turned so the way
// the plane flies is up. In the scene's axes +x is north and +z east; in the
// picture x runs right and z down, the world's origin in its middle.

// for a 2D canvas whose origin is the plane: the picture's px to the
// canvas's. pxPerM: the map's scale; tile: the picture's side, m; side: px
export function turnMap({ x, z, heading }, pxPerM, tile, side) {
  const k = (pxPerM * tile) / side, s = Math.sin(heading) * k, c = Math.cos(heading) * k;
  const px = (0.5 + (x / tile) % 1) * side, pz = (0.5 + (z / tile) % 1) * side; // the plane, in the picture
  return [-s, -c, c, -s, s * px - c * pz, c * px + s * pz];
}
