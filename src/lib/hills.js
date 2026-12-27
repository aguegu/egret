// The hills (lib/terrain.js), instead of the flat islands: off until they're
// switched on in the menu, kept in localStorage.
import { ref } from 'vue';

const KEY = 'egret/hills';
const kept = () => {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false; // storage blocked
  }
};

export const hillsOn = ref(kept());
export function setHills(on) {
  hillsOn.value = on;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // storage blocked: it lasts this visit
  }
}
