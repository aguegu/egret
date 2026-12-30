// Where it flies: the flat islands at first, the hills or a city once picked
// in the menu; kept in localStorage. A city is shown once it's come.
import { ref, shallowRef } from 'vue';
import { loadCity } from '../city/load.js';
import { groundAt } from './terrain.js';

const KEY = 'egret/place';
// start: where a flight begins, in the scene's axes (x north, z east);
// bytes: its files' sizes, ground and roads, for how much has come: not every server tells it
export const PLACES = [
  { key: 'islands', name: 'Islands' },
  { key: 'hills', name: 'Hills', below: groundAt },
  { key: 'fuzhou', name: 'Fuzhou 福州', isCity: true, bytes: 1012868, start: { x: -2900, z: 600, heading: -0.44 } },
  { key: 'shanghai', name: 'Shanghai 上海', isCity: true, bytes: 1495667, start: { x: -900, z: 0, heading: 0.93 } },
  { key: 'guangzhou', name: 'Guangzhou 广州', isCity: true, bytes: 1342625, start: { x: -1900, z: -300, heading: 0.6 } },
];

export const place = shallowRef(PLACES[0]); // shown now
export const city = shallowRef(null); // its file, over a city
export const coming = ref(''); // the key of one on its way
export const part = ref(null); // how much of its file has come, 0-1; null: none to fetch
export const failed = ref(''); // of one that didn't come

// what's on the page now seen, before drawing a place holds it up; a hidden
// page paints nothing, and isn't waited for
const PAINT_MS = 100;
const painted = () => new Promise((done) => {
  requestAnimationFrame(() => requestAnimationFrame(done));
  setTimeout(done, PAINT_MS);
});

export async function go(key) {
  const to = PLACES.find((p) => p.key === key);
  if (!to) return;
  failed.value = '';
  part.value = null;
  if (to === place.value) { // there already: whatever else was coming isn't wanted
    coming.value = '';
    return;
  }
  coming.value = key;
  let file = null;
  try {
    if (to.isCity) file = await loadCity(key, (come) => { if (coming.value === key) part.value = Math.min(1, come / to.bytes); });
    await painted();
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
