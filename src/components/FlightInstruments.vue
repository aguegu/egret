<script setup>
// The instruments, flying: speed, the attitude indicator, altitude. show(f)
// each frame (lib/flight.js's f): only this redraws, not the page.
import { ref, shallowRef } from 'vue';
import AttitudeIndicator from './AttitudeIndicator.vue';

const DEG = 180 / Math.PI, KMH = 3.6;
const held = shallowRef({ roll: 0, pitch: 0, heading: 0 });
const speed = ref(0), altitude = ref(0), climb = ref(0); // whole numbers: the words change only when these do
defineExpose({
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
    <p :class="dial"><span class="text-xs text-slate-300">Speed</span> <b class="text-xl">{{ speed }}</b> <span class="text-xs text-slate-300">km/h</span></p>
    <AttitudeIndicator class="dial rounded-full bg-slate-900/70" v-bind="held" />
    <p :class="dial">
      <span class="text-xs text-slate-300">Altitude</span> <b class="text-xl">{{ altitude }}</b>
      <span class="text-xs text-slate-300">m {{ climb > 0 ? '▲' : climb < 0 ? '▼' : '' }}</span>
    </p>
  </section>
</template>
