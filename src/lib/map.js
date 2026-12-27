// The mini map's sums: the ground's picture (lib/ground.js), turned so the way
// the plane flies is up. In the scene's axes +x is north and +z east; in the
// picture x runs right and z down, the world's origin in its middle.

// where a place is on the map, px from its middle; across: px to the rim.
// null: off it. f and the place in the same axes
export function onMap(f, { x, z }, pxPerM, across) {
  const dx = (x - f.x) * pxPerM, dz = (z - f.z) * pxPerM, s = Math.sin(f.heading), c = Math.cos(f.heading);
  return Math.hypot(dx, dz) > across ? null : [c * dz - s * dx, -c * dx - s * dz];
}

// for a 2D canvas whose origin is the plane: the picture's px to the
// canvas's. pxPerM: the map's scale; tile: the picture's side, m; side: px
export function turnMap({ x, z, heading }, pxPerM, tile, side) {
  const k = (pxPerM * tile) / side, s = Math.sin(heading) * k, c = Math.cos(heading) * k;
  const px = (0.5 + (x / tile) % 1) * side, pz = (0.5 + (z / tile) % 1) * side; // the plane, in the picture
  return [-s, -c, c, -s, s * px - c * pz, c * px + s * pz];
}
