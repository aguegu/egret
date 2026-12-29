// The sounds: short ones made as they're played (you watch the sensor, not the
// screen), a chime at a landmark, and the flight's own (flightSound.js), each
// kind switched in the menu. All quiet while the page is hidden.
import { ref } from 'vue';
import { createFlightSound } from './flightSound.js';
import { keepWhole } from './pwa.js';

const KEY = 'egret/sound', MUSIC_KEY = 'egret/music';
const TUNES = { photo: [[1760, 0], [1320, 0.06]], recorded: [[660, 0], [990, 0.09]], done: [[523, 0], [659, 0.11], [784, 0.22], [1047, 0.33]] }; // [Hz, s]
const LOUD = 0.12, LASTS = 0.22;
const CHIME = 0.5;
const file = (name) => `${import.meta.env.BASE_URL}sounds/${name}.mp3`;

function stored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function store(key, on) {
  try {
    localStorage.setItem(key, on ? 'on' : 'off');
  } catch {
    // storage blocked: it lasts this visit
  }
}
export const soundOn = ref(stored(KEY) !== 'off');
export const musicOn = ref((stored(MUSIC_KEY) ?? stored(KEY)) !== 'off'); // sound off before there was music: none
let context = null, flightSound = null, chime = null;

export function toggleSound() {
  soundOn.value = !soundOn.value;
  store(KEY, soundOn.value);
}
export function toggleMusic() {
  musicOn.value = !musicOn.value;
  store(MUSIC_KEY, musicOn.value);
  flightSound?.playMusic(musicOn.value);
}

function hush() {
  if (document.hidden) {
    flightSound.playMusic(false);
    context.suspend().catch(() => {});
  } else {
    context.resume().catch(() => {});
    flightSound.playMusic(musicOn.value);
  }
}

// call it from a click first: browsers allow no sound before one
export function readySound() {
  if (typeof AudioContext === 'undefined') return;
  if (!context) {
    context = new AudioContext();
    const tune = new Audio(file('music'));
    tune.loop = true;
    tune.addEventListener('playing', () => { keepWhole(tune.src).catch(() => {}); }, { once: true }); // for offline
    flightSound = createFlightSound(context, tune);
    fetch(file('coin')).then((r) => r.arrayBuffer()).then((b) => context.decodeAudioData(b)).then((b) => { chime = b; }).catch(() => {}); // none, then
    document.addEventListener('visibilitychange', hush);
  }
  context.resume().catch(() => {});
  if (musicOn.value) flightSound.playMusic(true);
}

// each frame: lib/flight.js's f; flying: it moves
export function soundFlight(f, flying) {
  flightSound?.update(f, { flying, sound: soundOn.value, music: musicOn.value });
}

export function playChime() {
  if (!soundOn.value || !chime) return;
  const source = context.createBufferSource(), gain = context.createGain();
  source.buffer = chime;
  gain.gain.value = CHIME;
  source.connect(gain).connect(context.destination);
  source.start();
  flightSound.dip();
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
