<script setup>
// The calibration, played: connect a Dart, match the white plane in six
// positions, keep the values for that sensor. The scene is the whole page;
// the words are in a panel at its bottom left, gone
// once it's done. Everything else is in the menu.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import FlightInstruments from './components/FlightInstruments.vue';
import GapFrame from './components/GapFrame.vue';
import LoadingMask from './components/LoadingMask.vue';
import MiniMap from './components/MiniMap.vue';
import PerfMeter from './components/PerfMeter.vue';
import PlaneScene from './components/PlaneScene.vue';
import SideMenu from './components/SideMenu.vue';
import { toCity } from './city/load.js';
import { Attitude } from './lib/attitude.js';
import { AXES, correct } from './lib/calibration.js';
import { canConnect } from './lib/dart.js';
import { fly, takeOff } from './lib/flight.js';
import { createKeys, letters, steers } from './lib/keys.js';
import { meterOn, setMeter } from './lib/perf.js';
import { keep } from './lib/photo.js';
import { createRun, POSITIONS } from './lib/positions.js';
import { blocks, city, coming, failed, go, part, place, PLACES, setTall } from './lib/place.js';
import { musicOn, play, playChime, readySound, soundFlight, soundOn, toggleMusic, toggleSound } from './lib/sound.js';
import { anyKept, AS_IT_IS, calibrationFor, forgetCalibration, saveCalibration } from './lib/store.js';
import { useTheme } from './lib/theme.js';
import { useMpu } from './lib/useMpu.js';
import { createVisits } from './lib/visits.js';

const SAY = {
  askew: 'Match the white plane',
  other: 'Match the white plane',
  moving: 'Steady…',
  still: 'Hold it…',
  broken: 'It reads far from 1 g: a wrong range or a broken chip',
};
const SHOW_EVERY_MS = 100; // the live numbers
const CHEER_MS = 2800; // "All set!"

const { dark, toggle } = useTheme();
let run = createRun(), shownAt = 0;
const step = ref(run.state());
const measured = ref(null); // this run's values, once all six are in
const saved = ref(null); // what's kept for this sensor
const notKept = ref(false);
const again = ref(false); // calibrating over kept values
const opened = ref(false); // the values, asked for
const cheering = ref(false);
let cheerTimer = 0;
const live = ref(null);
const scene = ref(null);
const attitude = new Attitude();
let fedWith = null; // the values its readings are corrected by
const instruments = ref(null), map = ref(null);
const LEVEL = [0, 0, 1], calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let flight = takeOff(), flownAt = 0, visit = createVisits();
// what the plane keeps above: the hills, or a city's buildings
const below = computed(() => place.value.below ?? (blocks.value ? (x, z) => blocks.value.over(...toCity(x, z)) : undefined));
// nobody at the stick: a gentle sway
const sway = (t) => (calm ? LEVEL : [Math.sin(t * 0.7) * 0.05, Math.sin(t * 0.45) * 0.14, 1]);
// for the scene, each frame: which way is up in the sensor's axes, and the
// flight; the sensor gone, it waits where it is
function aim(now) {
  const waits = lost.value || calibrating.value || paused.value;
  const up = running.value ? (attitude.ready ? attitude.up(now) : LEVEL) : byKeys.value ? keys.up(waits ? 0 : Math.min(0.1, (now - flownAt) / 1000)) : sway(now / 1000);
  if (!waits) fly(flight, up, (now - flownAt) / 1000, below.value, city.value?.half);
  flownAt = now;
  if (flying.value) {
    instruments.value.show(flight);
    map.value.show(flight);
    if (city.value && visit(city.value.places, ...toCity(flight.x, flight.z))) playChime();
  }
  soundFlight(flight, flying.value && !waits);
  return { up, flight };
}

const level = (accel, v) => correct(accel, { offset: v.accelOffsetG, scale: v.accelScale });
const values = computed(() => (again.value ? null : saved.value));

const { state, failure, sensor, rate, lost, connect, disconnect } = useMpu((t, accel, gyro) => {
  const redo = !saved.value || again.value;
  if (redo && !measured.value) {
    const before = step.value.done;
    step.value = run.feed(t, accel, gyro);
    const finished = step.value.status === 'done';
    if (step.value.done > before) {
      play(finished ? 'done' : 'recorded');
      scene.value?.celebrate(finished);
    }
    if (finished) {
      measured.value = run.result();
      notKept.value = !saveCalibration(sensor.value, measured.value);
      saved.value = calibrationFor(sensor.value) ?? measured.value;
      again.value = false;
      opened.value = notKept.value; // said, not hidden
      cheer();
    }
  }
  const v = values.value;
  if (v !== fedWith) attitude.restart();
  fedWith = v;
  attitude.feed(t, v ? level(accel, v) : accel, v ? gyro.map((g, k) => g - v.gyroOffsetDps[k]) : gyro);
  if (t - shownAt < SHOW_EVERY_MS) return;
  shownAt = t;
  live.value = { accel, gyro };
});
const running = computed(() => state.value === 'running');
const known = computed(() => !running.value && anyKept()); // calibrated, or skipped, before
const calibrating = computed(() => running.value && !values.value);
const byKeys = ref(false); // flown by the keyboard: no Dart
watch(running, (on) => {
  attitude.restart();
  if (on) byKeys.value = false;
});
const flying = computed(() => (running.value ? !!values.value : byKeys.value));
const paused = ref(false);
watch(flying, (on) => {
  paused.value = false;
  if (on) flight = takeOff(place.value.start);
});
watch(place, (p) => { // elsewhere: from its start
  paused.value = false;
  flight = takeOff(p.start);
  visit = createVisits();
});

// a mask over the page until the place is there to see
const drawn = ref(false);
watch([place, blocks], ([to, standing], [from]) => { if (to !== from || standing) drawn.value = false; });
const masked = computed(() => !drawn.value || !!coming.value || !!failed.value);
const awaited = computed(() => PLACES.find((p) => p.key === (coming.value || failed.value)) ?? place.value);

function cheer() {
  cheering.value = true;
  clearTimeout(cheerTimer);
  cheerTimer = setTimeout(() => { cheering.value = false; }, CHEER_MS);
}
const panelShown = computed(() => !flying.value || opened.value);

const flash = ref(0); // photos taken: each new one flashes
async function takePhoto() {
  const taking = scene.value.photo([...instruments.value.pieces(), map.value.piece()], city.value ? MAP_CREDIT : '');
  if (!taking) return;
  readySound();
  play('photo');
  flash.value++;
  const picture = await taking;
  if (picture) await keep(picture);
}

// the keys: flying without a Dart, and Space to pause with one too. The menu
// open, or a shortcut of the browser's: not ours
const keys = createKeys();
const four = ref([]); // the keys' own letters
letters().then((l) => { four.value = l; });
const hasKeys = matchMedia('(any-hover: hover)').matches; // a mouse, so a keyboard: a phone isn't told of it
function takeKeys() {
  readySound();
  keys.letGo();
  byKeys.value = true;
}
function keyDown(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || masked.value || document.querySelector('dialog[open]')) return;
  if (e.code === 'Space' && flying.value && !opened.value) {
    e.preventDefault(); // nor press the button last clicked
    if (!e.repeat) paused.value = !paused.value;
  } else if (steers(e.code) && byKeys.value) {
    e.preventDefault();
    keys.press(e.code);
  }
}
function keyUp(e) {
  keys.release(e.code);
  if (e.code === 'Space' && flying.value && !document.querySelector('dialog[open]')) e.preventDefault(); // Firefox presses it on this
}

function begin() {
  readySound();
  connect();
}
function start() {
  run = createRun();
  step.value = run.state();
  measured.value = null;
  notKept.value = false;
}
watch(sensor, (s) => {
  start();
  again.value = false;
  opened.value = false;
  saved.value = calibrationFor(s);
});
function redo() {
  start();
  again.value = true;
  opened.value = false;
}
function skip() {
  notKept.value = !saveCalibration(sensor.value, AS_IT_IS);
  saved.value = calibrationFor(sensor.value) ?? AS_IT_IS;
}
function forget() {
  forgetCalibration(sensor.value);
  saved.value = null;
  opened.value = false;
  start();
}

const actions = computed(() => [
  ...(flying.value && !paused.value ? [{ name: 'Pause', run: () => { paused.value = true; } }] : []),
  ...(hasKeys && !byKeys.value && state.value === 'idle' ? [{ name: 'Fly with the keyboard', keys: four.value, note: 'or the arrow keys, as a plane\'s stick: pull back to climb. Space to pause.', run: takeKeys }] : []),
  ...(byKeys.value ? [{ name: 'Back to the start', run: () => { byKeys.value = false; } }] : []),
  ...(running.value && values.value && !values.value.skipped ? [{ name: 'Your sensor\'s numbers', run: () => { opened.value = true; } }] : []),
  ...(running.value && values.value ? [{ name: values.value.skipped ? 'Calibrate' : 'Calibrate again', run: redo }] : []),
  ...(running.value ? [{ name: 'Disconnect', run: disconnect }] : []),
]);
const sensorLine = computed(() => (running.value ? `Dart-${sensor.value.dart.slice(-4)} · ${sensor.value.chip}${rate.value ? ` · ${rate.value} readings/s` : ''}` : ''));
const switches = computed(() => [
  ...(city.value ? [{ name: '3D buildings', on: !!blocks.value, flip: () => setTall(!blocks.value) }] : []),
  { name: 'Sound', on: soundOn.value, flip: toggleSound },
  { name: 'Music', on: musicOn.value, flip: toggleMusic },
  { name: 'Night', on: dark.value, flip: toggle },
  { name: 'Timing meter', on: meterOn.value, flip: () => setMeter(!meterOn.value) },
]);
const places = computed(() => PLACES.map(({ key, name }) => ({
  name,
  on: place.value.key === key,
  run: () => go(key),
})));
const MAP_CREDIT = '© OpenStreetMap contributors, Overture Maps';

// how much of the page the header and the panel cover, for the plane to keep clear
const header = ref(null), panel = ref(null);
const covered = ref({ top: 0, left: 0, bottom: 0 });
function measure() {
  const p = panel.value.getBoundingClientRect(), side = innerWidth > innerHeight, shown = p.height > 0, dials = instruments.value.$el.getBoundingClientRect();
  covered.value = { top: header.value.offsetHeight, left: shown && side ? p.right : 0, bottom: dials.height ? innerHeight - dials.top : shown && !side ? innerHeight - p.top : 0 };
}
const watcher = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
onMounted(() => {
  measure();
  watcher?.observe(panel.value);
  watcher?.observe(instruments.value.$el);
  addEventListener('resize', measure);
  addEventListener('keydown', keyDown);
  addEventListener('keyup', keyUp);
  addEventListener('blur', keys.letGo);
});
onBeforeUnmount(() => {
  watcher?.disconnect();
  clearTimeout(cheerTimer);
  removeEventListener('resize', measure);
  removeEventListener('keydown', keyDown);
  removeEventListener('keyup', keyUp);
  removeEventListener('blur', keys.letGo);
});

const total = (v) => Math.hypot(...v).toFixed(3);
const corrected = computed(() => (live.value && values.value ? level(live.value.accel, values.value) : null));
const signed = (v, digits) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(digits)}`;
const when = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const button = 'rounded-full border border-white/40 px-4 py-1.5 text-sm font-semibold hover:bg-white/15';
</script>

<template>
  <div class="fixed inset-0 overflow-hidden bg-linear-to-b from-sky-500 to-sky-200 text-white dark:from-slate-950 dark:to-sky-950">
    <div class="space absolute inset-0 bg-slate-950 transition-opacity duration-500 motion-reduce:transition-none" :class="{ 'opacity-0': !calibrating }" />
    <PlaneScene
      ref="scene" class="absolute inset-0" :aim="aim" :covered="covered" :dark="dark" :place="place" :city="city" :blocks="blocks"
      :space="calibrating" :ghost="calibrating ? step.target?.key : null" :hold="step.hold" @drawn="drawn = true"
    />

    <GapFrame v-if="lost" :chip="sensor.chip" />

    <header ref="header" class="absolute inset-x-0 top-0 z-10 flex items-center gap-2 p-3">
      <SideMenu :sensor="sensorLine" :actions="actions" :switches="switches" :places="places" :credits="[...(city?.credits ?? []), ...(blocks?.credits ?? [])]" />
      <div class="flex items-center gap-3 transition-colors duration-500 dark:text-white" :class="calibrating ? 'text-white' : 'text-slate-950'">
        <span class="flex flex-col leading-none"><span class="text-[0.65rem] font-bold tracking-widest uppercase">Meshmass</span> <span class="text-xl leading-none font-black tracking-wide">Egret</span></span>
        <button type="button" class="rounded-full border-2 border-current p-2 hover:bg-white/25 disabled:opacity-40" :disabled="masked" aria-label="Take a photo" title="Take a photo" @click="takePhoto">
          <svg viewBox="0 0 20 20" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.5h3l1.5-2h6l1.5 2h3v9.5h-15z" /><circle cx="10" cy="11" r="3" /></svg>
        </button>
      </div>
    </header>

    <PerfMeter v-if="meterOn" />

    <FlightInstruments v-show="flying && !panelShown" ref="instruments" class="instruments absolute" />

    <MiniMap v-show="flying" ref="map" :place="place" :city="city" class="map absolute" />

    <p v-if="city && !calibrating" class="absolute bottom-0.5 left-2 text-[0.65rem] text-white drop-shadow-[0_1px_1px_rgb(2_6_23/0.9)]"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">{{ MAP_CREDIT }}</a></p>

    <div v-if="paused" class="cheer-place absolute flex flex-col items-center gap-3">
      <p class="text-5xl font-black tracking-tight text-white drop-shadow-lg" role="status">Paused</p>
      <button type="button" class="rounded-full bg-amber-300 px-6 py-3 text-lg font-bold text-slate-950 hover:bg-amber-200" @click="paused = false">Fly on</button>
      <button v-if="byKeys" type="button" class="rounded-full bg-slate-900/70 px-5 py-2 font-semibold hover:bg-slate-900" @click="byKeys = false">Back to the start</button>
    </div>

    <div v-if="flash" :key="flash" class="flash pointer-events-none absolute inset-0 bg-white" aria-hidden="true" />

    <p v-if="cheering" class="cheer pointer-events-none absolute text-center text-5xl font-black tracking-tight text-white drop-shadow-lg" role="status">All set!</p>

    <Transition name="fade">
      <main v-show="panelShown" ref="panel" class="panel absolute flex flex-col items-center gap-3 overflow-y-auto rounded-3xl bg-slate-900/80 p-5 text-center shadow-xl">
        <p v-if="failure" class="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-950" role="alert"><b>{{ failure.title }}.</b> {{ failure.detail }}</p>

        <template v-if="!running">
          <h1 class="text-3xl font-black tracking-tight">{{ known ? 'Ready to fly' : 'Pre-flight check' }}</h1>
          <p>{{ known ? 'Connect your Dart, and tilt it. No calibration this time.' : 'Match six poses with the sensor in your hand, and your plane will fly level.' }}</p>
          <button v-if="canConnect" type="button" class="rounded-full bg-amber-300 px-6 py-3 text-lg font-bold text-slate-950 hover:bg-amber-200 disabled:opacity-70" :disabled="state === 'connecting'" @click="begin">
            {{ state === 'connecting' ? 'Connecting…' : 'Connect your Dart' }}
          </button>
          <p v-else class="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-950">
            This browser has no Web Bluetooth. For a Dart, use Chrome or Edge, or Bluefy on an iPhone or iPad.
          </p>
          <a href="https://i2c.ninja/dart" target="_blank" rel="noopener" class="text-sm text-slate-200 underline hover:text-white">What's a Dart?</a>
        </template>

        <template v-else-if="values">
          <template v-if="opened">
            <h1 class="text-2xl font-black tracking-tight">{{ sensor.chip }}</h1>
            <table class="w-full text-right text-sm tabular-nums">
              <thead class="text-xs text-slate-300">
                <tr><th class="text-left font-normal">Axis</th><th class="font-normal">Offset, g</th><th class="font-normal">Scale</th><th class="font-normal">Gyro offset, °/s</th></tr>
              </thead>
              <tbody>
                <tr v-for="(a, k) in AXES" :key="a" class="border-t border-white/15">
                  <th class="py-1 text-left font-semibold">{{ a.toUpperCase() }}</th>
                  <td>{{ signed(values.accelOffsetG[k], 3) }}</td>
                  <td>{{ values.accelScale[k].toFixed(3) }}</td>
                  <td>{{ signed(values.gyroOffsetDps[k], 2) }}</td>
                </tr>
              </tbody>
            </table>
            <p v-if="corrected" class="text-sm tabular-nums">At rest it should read 1 g. Now: {{ total(live.accel) }} g raw, <b>{{ total(corrected) }} g</b> corrected.</p>
            <p v-if="notKept" class="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-950">This browser didn't let the page keep these values.</p>
            <p v-else-if="values.savedAt" class="text-xs text-slate-300">Kept in this browser {{ when(values.savedAt) }}</p>
            <div class="flex flex-wrap justify-center gap-2">
              <button type="button" :class="button" @click="opened = false">Close</button>
              <button type="button" :class="button" @click="forget">Forget them</button>
            </div>
          </template>
        </template>

        <template v-else>
          <div class="flex gap-2" role="img" :aria-label="`${step.done} of 6 recorded`">
            <span v-for="(p, i) in POSITIONS" :key="p.key" class="h-3 w-3 rounded-full transition" :class="i < step.done ? 'bg-amber-300' : i === step.done ? 'scale-125 ring-2 ring-amber-300' : 'bg-white/30'" />
          </div>
          <h1 class="text-4xl font-black tracking-tight">{{ step.target?.name }}</h1>
          <p class="text-sm text-slate-200">{{ step.target?.hint }}</p>
          <p class="text-lg font-semibold" :class="{ 'text-amber-300': step.status === 'still' }" aria-live="polite">{{ SAY[step.status] }}</p>
          <div class="flex flex-wrap justify-center gap-2">
            <button v-if="step.done" type="button" :class="button" @click="start">Start over</button>
            <button v-if="again" type="button" :class="button" @click="again = false">Keep the old one</button>
            <button v-else type="button" :class="button" @click="skip">Skip for now</button>
          </div>
        </template>
      </main>
    </Transition>

    <!-- under the header: the menu can still pick another place -->
    <Transition name="fade">
      <LoadingMask v-if="masked" :name="awaited.name" :part="part" :failed="!!failed" :stay="place.name" @again="go(failed)" @stay="failed = ''" />
    </Transition>
  </div>
</template>
