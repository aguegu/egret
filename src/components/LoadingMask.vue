<script setup>
// Over the whole page until the place can be seen: its name and how much of
// it has come; or that it didn't, and what then. index.html has the same,
// still without a name, for while the page's own code comes.
//   name: the place's; part: 0-1 of its file, null when there's none to tell;
//   failed: it didn't come; stay: the place shown now
import { computed } from 'vue';

const props = defineProps({ name: { type: String, required: true }, part: { type: Number, default: null }, failed: { type: Boolean, required: true }, stay: { type: String, required: true } });
defineEmits(['again', 'stay']);
const icon = `${import.meta.env.BASE_URL}favicon.svg`;
const percent = computed(() => (props.part === null ? null : Math.round(props.part * 100)));
</script>

<template>
  <div class="mask">
    <img :src="icon" alt="" class="mask-bird">
    <template v-if="failed">
      <p role="alert">{{ name }} didn't come</p>
      <div class="flex flex-wrap justify-center gap-2 text-base">
        <button type="button" class="rounded-full bg-amber-300 px-5 py-2 text-slate-950 hover:bg-amber-200" @click="$emit('again')">Try again</button>
        <button type="button" class="rounded-full bg-slate-900/70 px-5 py-2 text-white hover:bg-slate-900" @click="$emit('stay')">Stay over {{ stay }}</button>
      </div>
    </template>
    <template v-else>
      <p role="status">Loading {{ name }}…</p>
      <div class="mask-bar" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="percent">
        <div :class="{ 'mask-unknown': percent === null }" :style="percent === null ? null : { width: `${percent}%` }" />
      </div>
      <p class="h-5 text-sm tabular-nums">{{ percent === null ? '' : `${percent}%` }}</p>
    </template>
  </div>
</template>
