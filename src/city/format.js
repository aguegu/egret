// A packed city: one gzipped file, <slug>.city (bytes.js).
//   header   JSON: name, centre, half, picture (its dots a side), places, credits
//   ground   the map: a square picture, one byte a dot, ground.js's kinds; its
//            roads are apart, in <slug>.roads (roads.js)
// Positions are metres from the centre, x east and z south.
import { join, split } from './bytes.js';

export const writeCity = (header, ground) => join(header, ground);

export function readCity(bytes) {
  const [header, ground] = split(bytes);
  return { ...header, ground };
}
