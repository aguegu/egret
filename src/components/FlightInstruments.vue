<script setup>
// The instruments, flying: speed, the attitude indicator, altitude. show(f)
// each frame (lib/flight.js's f): only this redraws, not the page.
import { ref, shallowRef } from 'vue';
import { pieceOf } from '../lib/photo.js';
import AttitudeIndicator from './AttitudeIndicator.vue';

const DEG = 180 / Math.PI, KMH = 3.6;
const held = shallowRef({ roll: 0, pitch: 0, heading: 0 });
const speed = ref(0), altitude = ref(0), climb = ref(0); // whole numbers: the words change only when these do
const speedDial = ref(null), altitudeDial = ref(null), attitude = ref(null);
// a dial for a photo: 80 by 72, as on the page
const words = (el, name, value, unit) => pieceOf(el, [0, 0, 80, 72], `<rect width="80" height="72" rx="12" fill="#0f172a" fill-opacity="0.7"/>
  <g fill="white" text-anchor="middle"><text x="40" y="20" font-size="12" opacity="0.8">${name}</text><text x="40" y="43" font-size="20" font-weight="700">${value}</text><text x="40" y="61" font-size="12" opacity="0.8">${unit}</text></g>`);
defineExpose({
  pieces: () => [words(speedDial.value, 'Speed', speed.value, 'km/h'), attitude.value.piece(), words(altitudeDial.value, 'Altitude', altitude.value, 'm')],
  show(f) {
    held.value = { roll: f.roll * DEG, pitch: f.pitch * DEG, heading: f.heading * DEG };
    speed.value = Math.round(f.speed * KMH);
    altitude.value = Math.round(f.altitude);
    climb.value = Math.round(f.climb);
  },
});
const dial = 'flex w-20 flex-col rounded-xl bg-slate-900/70 px-2 py-1.5 text-center leading-tight tabular-nums';
</script>

<template>
  <section class="flex items-center justify-center gap-2" aria-label="Instruments">
    <p ref="speedDial" :class="dial"><span class="text-xs text-slate-300">Speed</span> <b class="text-xl">{{ speed }}</b> <span class="text-xs text-slate-300">km/h</span></p>
    <AttitudeIndicator ref="attitude" class="dial rounded-full bg-slate-900/70" v-bind="held" />
    <p ref="altitudeDial" :class="dial">
      <span class="text-xs text-slate-300">Altitude</span> <b class="text-xl">{{ altitude }}</b>
      <span class="text-xs text-slate-300">m {{ climb > 0 ? '▲' : climb < 0 ? '▼' : '' }}</span>
    </p>
  </section>
</template>
