// The timing meter's switch and its record of the readings (i2c.ninja's
// lib/perf.js, shortened): the frames come from requestAnimationFrame in
// components/PerfMeter.vue, the readings from lib/useMpu.js. Off, a reading
// costs one check.
import { ref } from 'vue';

const KEEP = 1200; // readings kept: over ten seconds of them
const KEY = 'egret/perf'; // remembered for the tab

function first() {
  try {
    const asked = new URLSearchParams(location.search).get('perf'); // ?perf on, ?perf=0 off
    if (asked !== null) sessionStorage.setItem(KEY, asked === '0' ? '' : '1');
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false; // storage blocked, or no page
  }
}
export const meterOn = ref(first());
export function setMeter(on) {
  meterOn.value = on;
  try {
    sessionStorage.setItem(KEY, on ? '1' : '');
  } catch {
    // not remembered: fine
  }
}

const readings = []; // when each reached the page, ms
export function noteReading(t) {
  if (!meterOn.value) return;
  readings.push(t);
  if (readings.length > KEEP) readings.splice(0, readings.length - KEEP);
}
export const readingsSince = (t) => readings.filter((r) => r >= t);

// frames: [[t, ms], ...], readings: [t, ...], to `now`: the meter's numbers
const WINDOW_MS = 1000; // the rates and times: over the last second
export const DROPS_MS = 10000; // the dropped frames: over the last ten
export const DROP_FRAME_MS = 33.4; // two frames at 60 Hz
const at = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0;
export function summary(frames, reads, now) {
  const times = frames.filter(([t]) => t > now - WINDOW_MS).map(([, ms]) => ms).sort((a, b) => a - b);
  const rs = reads.filter((r) => r > now - WINDOW_MS);
  let gap = 0;
  for (let i = 1; i < rs.length; i++) gap = Math.max(gap, rs[i] - rs[i - 1]);
  return {
    fps: (times.length * 1000) / WINDOW_MS,
    p50: at(times, 0.5),
    p95: at(times, 0.95),
    worst: times.at(-1) ?? 0,
    drops: frames.filter(([t, ms]) => t > now - DROPS_MS && ms > DROP_FRAME_MS).length,
    readings: (rs.length * 1000) / WINDOW_MS,
    gap,
  };
}
