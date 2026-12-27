// Where things are: a city's own flat frame (metres, x east, z south, its
// centre at 0, 0) and the web map's tiles (Web Mercator, z/x/y).
const RAD = Math.PI / 180;
const M_PER_DEG = 111320;

export const lonToTile = (lon, z) => ((lon + 180) / 360) * 2 ** z;
export const latToTile = (lat, z) => ((1 - Math.log(Math.tan(lat * RAD) + 1 / Math.cos(lat * RAD)) / Math.PI) / 2) * 2 ** z;
export const tileToLon = (x, z) => (x / 2 ** z) * 360 - 180;
export const tileToLat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) / RAD;

// centre: [lat, lon]
export function frame([lat0, lon0]) {
  const perLon = M_PER_DEG * Math.cos(lat0 * RAD);
  return {
    toXZ: (lat, lon) => [(lon - lon0) * perLon, (lat0 - lat) * M_PER_DEG],
    toLatLon: (x, z) => [lat0 - z / M_PER_DEG, lon0 + x / perLon],
  };
}

// the tiles a square of ±half metres round the centre touches
export function tilesOver(city, z) {
  const { toLatLon } = frame(city.centre);
  const [north, west] = toLatLon(-city.half, -city.half);
  const [south, east] = toLatLon(city.half, city.half);
  const tiles = [];
  for (let y = Math.floor(latToTile(north, z)); y <= Math.floor(latToTile(south, z)); y++) {
    for (let x = Math.floor(lonToTile(west, z)); x <= Math.floor(lonToTile(east, z)); x++) tiles.push([z, x, y]);
  }
  return tiles;
}
