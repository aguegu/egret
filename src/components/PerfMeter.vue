<script setup>
// The timing meter, i2c.ninja's: frames a second and their times (median,
// 95th percentile, worst; over 33 ms is a dropped frame), readings a second
// and the longest gap between two, and a strip of the last frames, lines at
// 16.7 and 33 ms. It tells a slow frame (drawing) from an uneven reading
// (the link) when the plane doesn't move smoothly. On our own servers the
// numbers are posted back every two seconds (/__perf, vite.config.js), so a
// phone's run is read off the machine serving it; nothing is sent elsewhere.
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { ownHost } from '../lib/host.js';
import { DROP_FRAME_MS, DROPS_MS, readingsSince, setMeter, summary } from '../lib/perf.js';
import { version } from '../../package.json';

const SHOW_EVERY_MS = 500, POST_EVERY_MS = 2000;
const BARS = 120, WIDTH = 240, HEIGHT = 40, TOP_MS = 50;

const stats = ref(null), strip = ref(null);
const frames = []; // [t, ms]
let frame = 0, last = 0, shownAt = 0, postedAt = 0;
let slow = []; // since the last post
let watcher = null;

// where the browser tells (Chromium's Long Animation Frames): each frame over
// 50 ms, how its time went, and its longest script
function watchSlowFrames() {
  if (!ownHost || typeof PerformanceObserver === 'undefined' || !PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')) return;
  watcher = new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      const top = [...e.scripts].sort((a, b) => b.duration - a.duration)[0];
      slow.push({
        ms: Math.round(e.duration),
        script: Math.round(e.scripts.reduce((n, s) => n + s.duration, 0)),
        render: Math.round(e.renderStart ? e.startTime + e.duration - e.renderStart : 0),
        top: top ? `${top.invoker || top.invokerType} ${top.sourceFunctionName || ''}`.trim() : '',
        topMs: Math.round(top?.duration ?? 0),
      });
    }
  });
  watcher.observe({ type: 'long-animation-frame', buffered: false });
}

function post() {
  const numbers = Object.fromEntries(Object.entries(stats.value).map(([k, v]) => [k, Math.round(v * 10) / 10]));
  const body = JSON.stringify({ version, build: import.meta.env.DEV ? 'dev' : 'prod', page: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, ...numbers, ...(slow.length && { slow }) });
  slow = [];
  fetch('/__perf', { method: 'POST', body, keepalive: true }).catch(() => {}); // the server gone: nothing to report to
}

function draw() {
  const c = strip.value, g = c?.getContext('2d');
  if (!g) return;
  const dpr = devicePixelRatio || 1;
  c.width = WIDTH * dpr;
  c.height = HEIGHT * dpr;
  g.scale(dpr, dpr);
  const y = (ms) => HEIGHT * (1 - Math.min(ms, TOP_MS) / TOP_MS), bar = WIDTH / BARS;
  g.fillStyle = 'rgba(255,255,255,0.25)';
  for (const ms of [16.7, DROP_FRAME_MS]) g.fillRect(0, y(ms), WIDTH, 1);
  frames.slice(-BARS).forEach(([, ms], i) => {
    g.fillStyle = ms > DROP_FRAME_MS ? '#f87171' : ms > 20 ? '#fbbf24' : '#34d399';
    g.fillRect(i * bar, y(ms), bar - 0.5, HEIGHT - y(ms));
  });
}

function tick(t) {
  frame = requestAnimationFrame(tick);
  if (last) frames.push([t, t - last]);
  last = t;
  while (frames.length && frames[0][0] < t - DROPS_MS) frames.shift();
  if (t - shownAt < SHOW_EVERY_MS) return;
  shownAt = t;
  stats.value = summary(frames, readingsSince(t - DROPS_MS), t);
  draw();
  if (ownHost && t - postedAt >= POST_EVERY_MS) {
    postedAt = t;
    post();
  }
}
onMounted(() => {
  frame = requestAnimationFrame(tick);
  watchSlowFrames();
});
onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  watcher?.disconnect();
});
const f1 = (v) => v.toFixed(1);
</script>

<template>
  <aside class="meter pointer-events-none absolute rounded-xl bg-slate-900/85 p-2 font-mono text-[11px] leading-4 text-slate-100 shadow-lg tabular-nums" aria-label="Timing meter">
    <button type="button" class="pointer-events-auto absolute top-0 right-0 px-2.5 py-1.5" aria-label="Close the timing meter" @click="setMeter(false)">✕</button>
    <template v-if="stats">
      <div>{{ f1(stats.fps) }} fps</div>
      <div>frame {{ f1(stats.p50) }} / {{ f1(stats.p95) }} / {{ f1(stats.worst) }} ms</div>
      <div :class="{ 'text-red-300': stats.drops }">dropped in 10 s: {{ stats.drops }}</div>
      <div v-if="stats.readings">readings {{ f1(stats.readings) }}/s · gap {{ f1(stats.gap) }} ms</div>
      <div v-else class="text-slate-400">no readings</div>
    </template>
    <canvas ref="strip" class="mt-1 block" :style="{ width: `${WIDTH}px`, height: `${HEIGHT}px` }" />
  </aside>
</template>
