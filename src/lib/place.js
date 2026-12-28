// Where it flies: the flat islands at first, the hills or a city once picked
// in the menu; kept in localStorage. A city is shown once it's come.
import { ref, shallowRef } from 'vue';
import { loadCity } from '../city/load.js';
import { groundAt } from './terrain.js';

const KEY = 'egret/place';
// start: where a flight begins, in the scene's axes (x north, z east)
export const PLACES = [
  { key: 'islands', name: 'Islands' },
  { key: 'hills', name: 'Hills', below: groundAt },
  { key: 'fuzhou', name: 'Fuzhou 福州', isCity: true, start: { x: -2900, z: 600, heading: -0.44 } },
  { key: 'shanghai', name: 'Shanghai 上海', isCity: true, start: { x: -900, z: 0, heading: 0.93 } },
  { key: 'guangzhou', name: 'Guangzhou 广州', isCity: true, start: { x: -1900, z: -300, heading: 0.6 } },
];

export const place = shallowRef(PLACES[0]); // shown now
export const city = shallowRef(null); // its file, over a city
export const coming = ref(''); // the key of one on its way
export const failed = ref(''); // of one that didn't come

export async function go(key) {
  const to = PLACES.find((p) => p.key === key);
  if (!to) return;
  failed.value = '';
  coming.value = key;
  let file = null;
  try {
    if (to.isCity) file = await loadCity(key);
  } catch {
    if (coming.value === key) {
      coming.value = '';
      failed.value = key;
    }
    return;
  }
  if (coming.value !== key) return; // another picked since
  coming.value = '';
  city.value = file;
  place.value = to;
  try {
    localStorage.setItem(KEY, key);
  } catch {
    // storage blocked: it lasts this visit
  }
}

try {
  const kept = localStorage.getItem(KEY);
  if (kept && kept !== place.value.key) go(kept);
} catch {
  // storage blocked: the islands
}
