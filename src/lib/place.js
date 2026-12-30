// Where it flies: the flat islands at first, the hills or a city once picked
// in the menu, a city's buildings standing if switched on; both kept in
// localStorage. A city is shown once it's come.
import { ref, shallowRef } from 'vue';
import { loadBlocks, loadCity } from '../city/load.js';
import { createSkyline } from '../city/skyline.js';
import { groundAt } from './terrain.js';

const KEY = 'egret/place', TALL_KEY = 'egret/buildings';
// start: where a flight begins, in the scene's axes (x north, z east);
// bytes: the sizes of its ground and roads, blocks: of its buildings, for how much has come: not every server tells it
export const PLACES = [
  { key: 'islands', name: 'Islands' },
  { key: 'hills', name: 'Hills', below: groundAt },
  { key: 'fuzhou', name: 'Fuzhou 福州', isCity: true, bytes: 1012868, blocks: 592962, start: { x: -2900, z: 600, heading: -0.44 } },
  { key: 'shanghai', name: 'Shanghai 上海', isCity: true, bytes: 1495667, blocks: 913006, start: { x: -900, z: 0, heading: 0.93 } },
  { key: 'guangzhou', name: 'Guangzhou 广州', isCity: true, bytes: 1342625, blocks: 931181, start: { x: -1900, z: -300, heading: 0.6 } },
];

export const place = shallowRef(PLACES[0]); // shown now
export const city = shallowRef(null); // its file, over a city
export const blocks = shallowRef(null); // its buildings, standing; null: the flat map
export const coming = ref(''); // the key of one on its way
export const part = ref(null); // how much of its files has come, 0-1; null: none to fetch
export const failed = ref(''); // of one that didn't come

// what's on the page now seen, before drawing a place holds it up; a hidden
// page paints nothing, and isn't waited for
const PAINT_MS = 100;
const painted = () => new Promise((done) => {
  requestAnimationFrame(() => requestAnimationFrame(done));
  setTimeout(done, PAINT_MS);
});

let tall = false; // buildings wanted
let asked = 0; // times: only the last one asked for is shown

function remember(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage blocked: it lasts this visit
  }
}

export async function go(key) {
  const to = PLACES.find((p) => p.key === key);
  if (!to) return;
  const mine = ++asked, here = to === place.value, stand = !!to.isCity && tall;
  failed.value = '';
  part.value = null;
  if (here && stand === !!blocks.value) { // there already: whatever else was coming isn't wanted
    coming.value = '';
    return;
  }
  coming.value = key;
  let file = here ? city.value : null, standing = null;
  const come = { city: 0, blocks: 0 }, all = (file ? 0 : to.bytes) + (stand ? to.blocks : 0);
  const tell = (which) => (bytes) => {
    come[which] = bytes;
    if (mine === asked) part.value = Math.min(1, (come.city + come.blocks) / all);
  };
  try {
    if (to.isCity) {
      [file, standing] = await Promise.all([file ?? loadCity(key, tell('city')), stand ? loadBlocks(key, tell('blocks')) : null]);
      if (standing) standing = { ...standing, ...createSkyline(standing, file.half) };
    }
    await painted();
  } catch {
    if (mine === asked) {
      coming.value = '';
      failed.value = key;
    }
    return;
  }
  if (mine !== asked) return; // something else picked since
  coming.value = '';
  city.value = file;
  blocks.value = standing;
  place.value = to;
  remember(KEY, key);
}

// a city's buildings, standing or not
export function setTall(on) {
  tall = on;
  remember(TALL_KEY, on ? 'on' : 'off');
  if (!on && !coming.value) blocks.value = null; // at once: nothing to fetch
  else go(coming.value || place.value.key);
}

try {
  tall = localStorage.getItem(TALL_KEY) === 'on';
  const kept = localStorage.getItem(KEY);
  if (kept && kept !== place.value.key) go(kept);
} catch {
  // storage blocked: the islands
}
