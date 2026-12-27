<script setup>
// The calibration, played: connect a Dart, match the white plane in six
// positions, keep the values for that sensor. The scene is the whole page;
// the words are in a panel at the bottom (at the left of a low, wide screen).
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import PerfMeter from './components/PerfMeter.vue';
import PlaneScene from './components/PlaneScene.vue';
import ThemeButton from './components/ThemeButton.vue';
import { AXES, correct } from './lib/calibration.js';
import { canConnect } from './lib/dart.js';
import { meterOn, setMeter } from './lib/perf.js';
import { createRun, POSITIONS } from './lib/positions.js';
import { play, readySound, soundOn, toggleSound } from './lib/sound.js';
import { calibrationFor, forgetCalibration, saveCalibration } from './lib/store.js';
import { useTheme } from './lib/theme.js';
import { useMpu } from './lib/useMpu.js';
import { version } from '../package.json';

const SAY = {
  askew: 'Match the white plane',
  other: 'Match the white plane',
  moving: 'Steady…',
  still: 'Hold it…',
  broken: 'It reads far from 1 g: a wrong range or a broken chip',
};
const SHOW_EVERY_MS = 100; // the live numbers
const LOW_PX = 500; // a page this low has the panel at its left (style.css, .panel)

const { dark, toggle } = useTheme();
let run = createRun(), shownAt = 0;
const step = ref(run.state());
const measured = ref(null); // this run's values, once all six are in
const saved = ref(null); // what's kept for this sensor
const notKept = ref(false);
const again = ref(false); // calibrating over kept values
const live = ref(null);
const scene = ref(null);
let up = null; // the latest reading, for the scene
const latestUp = () => up;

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
    }
  }
  up = values.value ? level(accel, values.value) : accel;
  if (t - shownAt < SHOW_EVERY_MS) return;
  shownAt = t;
  live.value = { accel, gyro };
});
const running = computed(() => state.value === 'running');
watch(running, (on) => { if (!on) up = null; });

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
  saved.value = calibrationFor(s);
});
function redo() {
  start();
  again.value = true;
}
function forget() {
  forgetCalibration(sensor.value);
  saved.value = null;
  start();
}

// how much of the page the header and the panel cover, for the plane to keep clear
const header = ref(null), panel = ref(null);
const covered = ref({ top: 0, left: 0, bottom: 0 });
function measure() {
  const p = panel.value.getBoundingClientRect(), side = innerWidth > innerHeight && innerHeight <= LOW_PX;
  covered.value = { top: header.value.offsetHeight, left: side ? p.right : 0, bottom: side ? 0 : innerHeight - p.top };
}
const watcher = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
onMounted(() => {
  measure();
  watcher?.observe(panel.value);
  addEventListener('resize', measure);
});
onBeforeUnmount(() => {
  watcher?.disconnect();
  removeEventListener('resize', measure);
});

const total = (v) => Math.hypot(...v).toFixed(3);
const corrected = computed(() => (live.value && values.value ? level(live.value.accel, values.value) : null));
const signed = (v, digits) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(digits)}`;
const when = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const button = 'rounded-full border border-white/40 px-4 py-1.5 text-sm font-semibold hover:bg-white/15';
const round = 'rounded-full bg-slate-900/70 p-1 text-white';
</script>

<template>
  <div class="fixed inset-0 overflow-hidden bg-linear-to-b from-sky-500 to-sky-200 text-white dark:from-slate-950 dark:to-sky-950">
    <PlaneScene
      ref="scene" class="absolute inset-0" :up="latestUp" :covered="covered" :dark="dark"
      :ghost="running && !values ? step.target?.key : null" :hold="step.hold"
    />

    <header ref="header" class="absolute inset-x-0 top-0 flex items-center gap-2 p-3">
      <img src="/favicon.svg" alt="" class="h-8 w-8">
      <span class="flex flex-col leading-none text-slate-950 dark:text-white"><span class="text-[0.65rem] font-bold tracking-widest uppercase">Meshmass</span> <span class="text-xl leading-none font-black tracking-wide">Egret</span></span>
      <span class="flex-1" />
      <button v-if="running" type="button" class="rounded-full bg-slate-900/70 px-3 py-1.5 text-xs tabular-nums hover:bg-slate-900" title="Disconnect" aria-label="Disconnect the Dart" @click="disconnect">
        Dart-{{ sensor.dart.slice(-4) }}<template v-if="rate"> · {{ rate }}/s</template> ✕
      </button>
      <button type="button" :class="round" :title="soundOn ? 'Sound on' : 'Sound off'" :aria-label="soundOn ? 'Turn the sound off' : 'Turn the sound on'" @click="toggleSound">
        <svg viewBox="0 0 20 20" class="m-1.5 h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 8v4h3l4 3.5v-11L6 8z" /><path v-if="soundOn" d="M13 7.5a4 4 0 0 1 0 5M15.5 5a8 8 0 0 1 0 10" /><path v-else d="M13.5 8l4 4M17.5 8l-4 4" />
        </svg>
      </button>
      <span :class="round"><ThemeButton :dark="dark" @toggle="toggle" /></span>
    </header>

    <PerfMeter v-if="meterOn" />

    <main ref="panel" class="panel absolute flex flex-col items-center gap-3 overflow-y-auto rounded-3xl bg-slate-900/80 p-5 text-center shadow-xl">
      <p v-if="failure" class="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-950" role="alert"><b>{{ failure.title }}.</b> {{ failure.detail }}</p>
      <p v-if="lost" class="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-950" role="alert"><b>The sensor stopped answering.</b> Check its connector.</p>

      <template v-if="!running">
        <h1 class="text-3xl font-black tracking-tight">Pre-flight check</h1>
        <p>Match six poses with the sensor in your hand, and your plane will fly level.</p>
        <button v-if="canConnect" type="button" class="rounded-full bg-amber-300 px-6 py-3 text-lg font-bold text-slate-950 hover:bg-amber-200 disabled:opacity-70" :disabled="state === 'connecting'" @click="begin">
          {{ state === 'connecting' ? 'Connecting…' : 'Connect your Dart' }}
        </button>
        <p v-else class="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-950">
          This browser has no Web Bluetooth. Use Chrome or Edge, or Bluefy on an iPhone or iPad.
        </p>
        <footer class="text-xs text-slate-300">
          {{ version }} · <a href="https://poly.pizza/m/8VysVKMXN2J" class="underline">Airplane</a> by Poly by Google, CC BY, via Poly Pizza
          · drivers: <a href="https://github.com/aguegu/atiic" class="underline">atiic</a>
          · <button type="button" class="underline" :aria-pressed="meterOn" @click="setMeter(!meterOn)">timing meter</button>
        </footer>
      </template>

      <template v-else-if="values">
        <h1 class="text-3xl font-black tracking-tight">All set!</h1>
        <p>Tilt the sensor: the plane is yours.</p>
        <details class="w-full text-sm">
          <summary class="cursor-pointer text-slate-300">The numbers</summary>
          <table class="mt-2 w-full text-right tabular-nums">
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
          <p v-if="corrected" class="mt-2 tabular-nums">At rest it should read 1 g. Now: {{ total(live.accel) }} g raw, <b>{{ total(corrected) }} g</b> corrected.</p>
          <p v-if="values.savedAt" class="mt-1 text-slate-300">{{ sensor.chip }}, kept in this browser {{ when(values.savedAt) }}.</p>
        </details>
        <p v-if="notKept" class="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-950">This browser didn't let the page keep these values.</p>
        <div class="flex gap-2">
          <button type="button" :class="button" @click="redo">Play again</button>
          <button type="button" :class="button" @click="forget">Forget it</button>
        </div>
      </template>

      <template v-else>
        <div class="flex gap-2" role="img" :aria-label="`${step.done} of 6 recorded`">
          <span v-for="(p, i) in POSITIONS" :key="p.key" class="h-3 w-3 rounded-full transition" :class="i < step.done ? 'bg-amber-300' : i === step.done ? 'scale-125 ring-2 ring-amber-300' : 'bg-white/30'" />
        </div>
        <h1 class="text-4xl font-black tracking-tight">{{ step.target?.name }}</h1>
        <p class="text-sm text-slate-200">{{ step.target?.hint }}</p>
        <p class="text-lg font-semibold" :class="{ 'text-amber-300': step.status === 'still' }" aria-live="polite">{{ SAY[step.status] }}</p>
        <div v-if="step.done || again" class="flex gap-2">
          <button v-if="step.done" type="button" :class="button" @click="start">Start over</button>
          <button v-if="again" type="button" :class="button" @click="again = false">Keep the old one</button>
        </div>
      </template>
    </main>
  </div>
</template>
