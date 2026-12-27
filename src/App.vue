<script setup>
// The calibration page: connect a Dart, copy the plane through six
// positions, keep the values for that sensor.
import { computed, ref, watch } from 'vue';
import PlanePose from './components/PlanePose.vue';
import ThemeButton from './components/ThemeButton.vue';
import { AXES, correct } from './lib/calibration.js';
import { canConnect } from './lib/dart.js';
import { createRun, POSITIONS } from './lib/positions.js';
import { calibrationFor, forgetCalibration, saveCalibration } from './lib/store.js';
import { useTheme } from './lib/theme.js';
import { useMpu } from './lib/useMpu.js';
import { version } from '../package.json';

const SAY = {
  askew: 'One side should point straight up.',
  other: 'Not this position yet. Copy the plane.',
  moving: 'Still moving. Rest it against something.',
  still: 'Hold still…',
  broken: 'It reads far from 1 g: a wrong range or a broken chip.',
};
const SHOW_EVERY_MS = 100; // the live numbers

const { dark, toggle } = useTheme();
let run = createRun(), shownAt = 0;
const step = ref(run.state());
const measured = ref(null); // this run's values, once all six are in
const saved = ref(null); // what's kept for this sensor
const notKept = ref(false);
const live = ref(null);

const { state, failure, sensor, rate, lost, connect, disconnect } = useMpu((t, accel, gyro) => {
  const redo = !saved.value || again.value;
  if (redo && !measured.value) {
    step.value = run.feed(t, accel, gyro);
    if (step.value.status === 'done') {
      measured.value = run.result();
      notKept.value = !saveCalibration(sensor.value, measured.value);
      saved.value = calibrationFor(sensor.value) ?? measured.value;
      again.value = false;
    }
  }
  if (t - shownAt < SHOW_EVERY_MS) return;
  shownAt = t;
  live.value = { accel, gyro };
});
const again = ref(false);
const running = computed(() => state.value === 'running');
const values = computed(() => (again.value ? null : saved.value));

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

const total = (v) => Math.hypot(...v).toFixed(3);
const corrected = computed(() => (live.value && values.value
  ? correct(live.value.accel, { offset: values.value.accelOffsetG, scale: values.value.accelScale }) : null));
const signed = (v, digits) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(digits)}`;
const when = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const button = 'rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-700';
</script>

<template>
  <div class="flex min-h-screen flex-col bg-slate-50 text-slate-800 dark:bg-slate-900 dark:text-slate-100">
    <header class="mx-auto flex w-full max-w-xl items-center gap-2 px-4 pt-4">
      <img src="/favicon.svg" alt="" class="h-7 w-7">
      <span class="text-lg font-bold">Egret</span>
      <span class="flex-1" />
      <ThemeButton :dark="dark" @toggle="toggle" />
    </header>

    <main class="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 p-4">
      <h1 class="text-2xl font-bold">Calibrate your sensor</h1>

      <div v-if="!running" class="flex flex-col items-start gap-3">
        <p class="leading-relaxed">
          Every MPU-6050 reads slightly off. Hold yours still in six positions
          and this page works out by how much.
        </p>
        <button v-if="canConnect" type="button" class="rounded-lg bg-emerald-700 px-4 py-2 text-white hover:bg-emerald-800 disabled:opacity-60" :disabled="state === 'connecting'" @click="connect">
          {{ state === 'connecting' ? 'Connecting…' : 'Connect a Dart' }}
        </button>
        <p v-else class="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">
          This browser has no Web Bluetooth. Use Chrome or Edge, or Bluefy on an iPhone or iPad.
        </p>
      </div>
      <p v-else class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
        <span>{{ sensor.chip }} on Dart-{{ sensor.dart.slice(-4) }}<template v-if="rate">, {{ rate }} readings/s</template></span>
        <button type="button" class="underline" @click="disconnect">Disconnect</button>
      </p>
      <p v-if="failure" class="rounded-lg bg-amber-50 px-3 py-2 text-amber-900" role="alert"><b>{{ failure.title }}.</b> {{ failure.detail }}</p>
      <p v-if="lost" class="rounded-lg bg-amber-50 px-3 py-2 text-amber-900" role="alert"><b>The sensor stopped answering.</b> Check its connector. It carries on by itself.</p>

      <section v-if="running && values" class="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm dark:bg-slate-800">
        <h2 class="text-lg font-semibold">Calibrated</h2>
        <table class="w-full text-right tabular-nums">
          <thead class="text-sm text-slate-500 dark:text-slate-400">
            <tr><th class="text-left font-normal">Axis</th><th class="font-normal">Offset, g</th><th class="font-normal">Scale</th><th class="font-normal">Gyro offset, °/s</th></tr>
          </thead>
          <tbody>
            <tr v-for="(a, k) in AXES" :key="a" class="border-t border-slate-200 dark:border-slate-700">
              <th class="py-1 text-left font-semibold">{{ a.toUpperCase() }}</th>
              <td>{{ signed(values.accelOffsetG[k], 3) }}</td>
              <td>{{ values.accelScale[k].toFixed(3) }}</td>
              <td>{{ signed(values.gyroOffsetDps[k], 2) }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="corrected" class="tabular-nums">
          At rest it should read 1 g. Now: {{ total(live.accel) }} g raw, <b>{{ total(corrected) }} g</b> corrected.
        </p>
        <p v-if="notKept" class="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">This browser didn't let the page keep these values.</p>
        <p v-else-if="values.savedAt" class="text-sm text-slate-500 dark:text-slate-400">Kept in this browser for this sensor, {{ when(values.savedAt) }}.</p>
        <div class="flex gap-2">
          <button type="button" :class="button" @click="redo">Calibrate again</button>
          <button type="button" :class="button" @click="forget">Forget</button>
        </div>
      </section>

      <section v-else-if="running" class="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm dark:bg-slate-800">
        <PlanePose :position="step.target?.key ?? '+z'" />
        <div class="flex gap-1.5" role="img" :aria-label="`${step.done} of 6 recorded`">
          <span v-for="(p, i) in POSITIONS" :key="p.key" class="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <span class="block h-full bg-emerald-600" :style="{ width: `${i < step.done ? 100 : i === step.done ? step.hold * 100 : 0}%` }" />
          </span>
        </div>
        <h2 class="text-xl font-semibold">{{ step.done + 1 }} of 6: {{ step.target?.name }}</h2>
        <p>Your sensor: {{ step.target?.hint }}.</p>
        <p class="min-h-6" :class="step.status === 'still' ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'" aria-live="polite">{{ SAY[step.status] }}</p>
        <div class="flex gap-2">
          <button v-if="step.done" type="button" :class="button" @click="start">Start over</button>
          <button v-if="again" type="button" :class="button" @click="again = false">Keep the old values</button>
        </div>
      </section>
    </main>

    <footer class="mx-auto w-full max-w-xl px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
      Egret {{ version }} · drivers by <a href="https://github.com/aguegu/atiic" class="underline">atiic</a>
      · <a href="https://poly.pizza/m/8VysVKMXN2J" class="underline">Airplane</a> by Poly by Google, CC BY, via Poly Pizza
    </footer>
  </div>
</template>
