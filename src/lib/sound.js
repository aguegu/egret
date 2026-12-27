// Short sounds, made as they're played: you watch the sensor, not the screen.
import { ref } from 'vue';

const KEY = 'egret/sound';
const TUNES = { photo: [[1760, 0], [1320, 0.06]], recorded: [[660, 0], [990, 0.09]], done: [[523, 0], [659, 0.11], [784, 0.22], [1047, 0.33]] }; // [Hz, s]
const LOUD = 0.12, LASTS = 0.22;

const stored = () => {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
};
export const soundOn = ref(stored());
let context = null;

export function toggleSound() {
  soundOn.value = !soundOn.value;
  try {
    localStorage.setItem(KEY, soundOn.value ? 'on' : 'off');
  } catch {
    // storage blocked: it lasts this visit
  }
}

// call it from a click first: browsers allow no sound before one
export function readySound() {
  if (typeof AudioContext === 'undefined') return;
  context ??= new AudioContext();
  context.resume().catch(() => {});
}

export function play(name) {
  if (!soundOn.value || !context) return;
  for (const [hz, after] of TUNES[name]) {
    const t = context.currentTime + after, tone = context.createOscillator(), gain = context.createGain();
    tone.type = 'triangle';
    tone.frequency.value = hz;
    gain.gain.setValueAtTime(LOUD, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + LASTS);
    tone.connect(gain).connect(context.destination);
    tone.start(t);
    tone.stop(t + LASTS);
  }
}
