<script setup>
// A flight over a city, filling the screen: the controls over it, the tilt
// from lib/useControl.js (a sensor, or the arrow keys).
//   ?at=x,z,heading,height  (metres, degrees): held still there, for looking
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ConnectButton from '../components/ConnectButton.vue';
import ThemeButton from '../components/ThemeButton.vue';
import { loadCity } from '../city/draw.js';
import { createSkyline } from '../city/skyline.js';
import { fly, startAt } from '../flight/flight.js';
import { CREDIT, loadPlane } from '../flight/plane.js';
import { createScene } from '../flight/scene.js';
import { canConnect } from '../lib/dongle.js';
import { visit, visitedIn } from '../lib/feathers.js';
import { canFullscreen, useFullscreen } from '../lib/fullscreen.js';
import { useTheme } from '../lib/theme.js';
import { useControl } from '../lib/useControl.js';
import { useTilt } from '../lib/useTilt.js';

const props = defineProps({ slug: { type: String, required: true } });
const START = [600, 2900, -25, 230]; // x, z (m), heading (degrees), height (m)
const FOUND_WITHIN = 170; // m
const NEWS_MS = 3500;

const still = new URLSearchParams(location.search).get('at')?.split(',').map(Number);
const tilt = useTilt();
const control = useControl(tilt);
const { dark, toggle } = useTheme();
const stage = ref(null);
const { full, toggle: toggleFull } = useFullscreen(stage);
const canvas = ref(null);
const city = ref(null); // its name, places and credits; the rest is too big to watch
const failed = ref('');
const labels = ref([]);
const found = ref(visitedIn(props.slug));
const news = ref('');
const paused = ref(false);
const running = computed(() => tilt.state.value === 'running');
let scene = null, frame = 0, last = 0, newsTimer = 0, gone = false;

function meet(bird) {
  for (const p of city.value.places) {
    if (Math.hypot(p.x - bird.x, p.z - bird.z) > FOUND_WITHIN || !visit(props.slug, p.name) || found.value.includes(p.name)) continue;
    found.value = [...found.value, p.name];
    news.value = `A feather from ${p.name} ${p.local}`;
    clearTimeout(newsTimer);
    newsTimer = setTimeout(() => { news.value = ''; }, NEWS_MS);
  }
}

function resize() {
  const { clientWidth, clientHeight } = stage.value;
  if (clientWidth && clientHeight) scene?.resize(clientWidth, clientHeight);
}

onMounted(async () => {
  let data, plane;
  try {
    [data, plane] = await Promise.all([loadCity(`/cities/${props.slug}.city`), loadPlane()]);
    if (gone) return;
    scene = createScene(canvas.value, data, plane);
  } catch (e) {
    failed.value = e.message;
    return;
  }
  city.value = { name: data.name, local: data.local, places: data.places, credits: [...data.credits, CREDIT], licence: data.licence };
  scene.dress(dark.value);
  resize();
  addEventListener('resize', resize);
  const [x, z, heading, height] = still ?? START;
  const bird = startAt(x, z, (heading * Math.PI) / 180, height);
  const below = createSkyline(data);
  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!still && !paused.value) {
      fly(bird, control.read(), dt, data.half, below);
      meet(bird);
    }
    scene.draw(bird, now / 1000, dt, Boolean(still));
    labels.value = data.places.map((p) => ({ ...p, at: scene.labelAt(p, bird) })).filter((p) => p.at);
    canvas.value.dataset.flown = `${Math.round(bird.x)},${Math.round(bird.z)},${Math.round(bird.y)}`; // for the smoke test
  };
  frame = requestAnimationFrame(tick);
});
watch(dark, (night) => scene?.dress(night));
watch(full, () => requestAnimationFrame(resize));
// the sensor lost mid-flight: wait, rather than fly on by itself
watch(tilt.failure, (f) => { if (f && scene) paused.value = true; });
watch(running, (on) => { if (on) paused.value = false; });
onBeforeUnmount(() => {
  gone = true;
  cancelAnimationFrame(frame);
  clearTimeout(newsTimer);
  removeEventListener('resize', resize);
  scene?.dispose();
});
</script>

<template>
  <main ref="stage" class="fixed inset-0 overflow-hidden bg-[#dceae6] dark:bg-[#24405a]">
    <canvas ref="canvas" class="block h-full w-full" />
    <span
      v-for="p in labels" :key="p.name"
      class="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-full px-2.5 py-0.5 text-xs whitespace-nowrap shadow-sm"
      :class="found.includes(p.name) ? 'bg-emerald-700 text-white' : 'bg-white/90 text-slate-700 dark:bg-slate-900/85 dark:text-slate-100'"
      :style="{ left: `${p.at.x * 100}%`, top: `${p.at.y * 100}%` }"
    >{{ p.name }} <span lang="zh">{{ p.local }}</span></span>

    <div class="absolute inset-x-0 top-0 flex flex-wrap items-center gap-2 p-3">
      <RouterLink to="/" class="rounded-lg bg-white/85 px-3 py-1.5 text-sm shadow-sm dark:bg-slate-900/80" aria-label="Back to the cities">←</RouterLink>
      <h1 v-if="city" class="rounded-lg bg-white/85 px-3 py-1 text-lg font-bold shadow-sm dark:bg-slate-900/80">
        {{ city.name }} <span lang="zh">{{ city.local }}</span>
        <span class="ml-2 text-sm font-normal">{{ found.length }}/{{ city.places.length }} feathers</span>
      </h1>
      <span class="flex-1" />
      <template v-if="canConnect">
        <ConnectButton v-if="tilt.state.value === 'idle'" @connect="tilt.connect">Connect a sensor</ConnectButton>
        <span v-else class="rounded-lg bg-white/85 px-3 py-1.5 text-sm shadow-sm dark:bg-slate-900/80">
          <template v-if="running">{{ tilt.chipName.value }}, {{ Math.round(tilt.rate.value) }} readings/s <button type="button" class="ml-1 underline" @click="tilt.disconnect">Disconnect</button></template>
          <template v-else>Connecting…</template>
        </span>
      </template>
      <span class="flex items-center rounded-lg bg-white/85 shadow-sm dark:bg-slate-900/80">
        <ThemeButton :dark="dark" @toggle="toggle" />
        <button v-if="canFullscreen" type="button" class="rounded-lg px-3 py-1.5 text-sm hover:bg-black/10 dark:hover:bg-white/10" @click="toggleFull">{{ full ? 'Exit full screen' : 'Full screen' }}</button>
      </span>
    </div>

    <div class="pointer-events-none absolute inset-x-0 top-16 flex flex-col items-center gap-2 px-3 text-center">
      <p v-if="failed" class="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">The city didn't load. {{ failed }}</p>
      <p v-else-if="!city" class="mt-40">Loading the city…</p>
      <p v-if="tilt.failure.value" class="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900"><b>{{ tilt.failure.value.title }}</b> {{ tilt.failure.value.detail }}</p>
      <button v-if="paused" type="button" class="pointer-events-auto rounded-lg bg-emerald-600 px-4 py-2 text-white" @click="paused = false">Fly on with the arrow keys</button>
      <p v-if="news" class="rounded-full bg-emerald-700 px-4 py-2 text-white shadow" role="status">{{ news }}</p>
    </div>

    <div v-if="city" class="absolute inset-x-0 bottom-0 flex flex-col items-start gap-1 p-3 text-xs">
      <p class="rounded bg-white/75 px-2 py-0.5 dark:bg-slate-900/70">
        {{ running ? 'Tilt to steer: chip face up, its x arrow away from you.' : '← → turn, ↓ climbs, ↑ dives, as if tilting your hand.' }}
      </p>
      <details class="rounded bg-white/75 px-2 py-0.5 dark:bg-slate-900/70">
        <summary class="cursor-pointer">© OpenStreetMap contributors, Overture Maps · more</summary>
        <p v-for="c in city.credits" :key="c">{{ c }}</p>
        <p>The city file: {{ city.licence }}</p>
      </details>
    </div>
  </main>
</template>
