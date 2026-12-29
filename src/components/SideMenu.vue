<script setup>
// The menu, from the left: what can be done, the switches, the credits. A
// <dialog>, so Esc, the focus and what's behind it are the browser's to mind.
//   sensor: which, and its readings, connected;
//   actions: [{ name, run, keys, note }], the last two if there's more to say; switches: [{ name, on, flip }];
//   places: [{ name, on, run }]: where to fly, one of them;
//   credits: the map data's, over a city
import { ref } from 'vue';
import { version } from '../../package.json';

defineProps({ sensor: { type: String, default: '' }, actions: { type: Array, required: true }, switches: { type: Array, required: true }, places: { type: Array, required: true }, credits: { type: Array, default: () => [] } });
const icon = `${import.meta.env.BASE_URL}favicon.svg`;
const dialog = ref(null);
const close = () => dialog.value.close();
function pick(action) {
  close();
  action.run();
}
const row = 'flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left font-semibold hover:bg-white/10';
</script>

<template>
  <button type="button" class="rounded-full bg-slate-900/70 p-2.5 text-white hover:bg-slate-900" aria-label="Menu" aria-haspopup="dialog" @click="dialog.showModal()">
    <svg viewBox="0 0 20 20" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 5.5h14M3 10h14M3 14.5h14" /></svg>
  </button>
  <!-- a click on the dialog itself is one beside its content -->
  <dialog ref="dialog" class="menu bg-slate-900/95 text-white" aria-label="Menu" @click.self="close">
    <div class="flex min-h-full flex-col gap-1 p-3">
      <div class="mb-2 flex items-center gap-2">
        <img :src="icon" alt="" class="h-8 w-8">
        <span class="flex-1 text-lg font-black">Meshmass Egret</span>
        <button type="button" class="rounded-full p-2 leading-none hover:bg-white/10" aria-label="Close the menu" @click="close">✕</button>
      </div>
      <p v-if="sensor" class="mb-1 rounded-xl bg-white/10 px-3 py-2 text-sm tabular-nums">{{ sensor }}</p>
      <button v-for="a in actions" :key="a.name" type="button" :class="row" :aria-label="a.name" :aria-description="a.note && `${a.keys.join(' ')} ${a.note}`" @click="pick(a)">
        <span>{{ a.name }}<span v-if="a.note" class="mt-1 block text-sm font-normal text-slate-300"><kbd v-for="k in a.keys" :key="k" class="mr-1 inline-block min-w-6 rounded border border-white/40 px-1 text-center font-sans font-semibold">{{ k }}</kbd> {{ a.note }}</span></span>
      </button>
      <hr v-if="actions.length" class="my-2 border-white/15">
      <div role="radiogroup" aria-label="Where to fly">
        <button v-for="p in places" :key="p.name" type="button" role="radio" :aria-checked="p.on" :class="row" @click="pick(p)">
          <span class="flex-1">{{ p.name }}</span>
          <span class="h-5 w-5 rounded-full border-2" :class="p.on ? 'border-amber-300 bg-amber-300 ring-2 ring-slate-900 ring-inset' : 'border-white/40'" aria-hidden="true" />
        </button>
      </div>
      <hr class="my-2 border-white/15">
      <button v-for="s in switches" :key="s.name" type="button" role="switch" :aria-checked="s.on" :class="row" @click="s.flip">
        <span class="flex-1">{{ s.name }}</span>
        <span class="h-6 w-10 rounded-full p-0.5 transition-colors" :class="s.on ? 'bg-amber-300' : 'bg-white/25'" aria-hidden="true">
          <span class="block h-5 w-5 rounded-full bg-white shadow transition-transform" :class="{ 'translate-x-4': s.on }" />
        </span>
      </button>
      <a href="https://github.com/aguegu/egret/blob/main/skills/tilt-game/SKILL.md" target="_blank" rel="noopener" :class="row" class="mt-auto"><span>Make your own game<span class="mt-1 block text-sm font-normal text-slate-300">a submarine, a dragon… with your coding agent</span></span></a>
      <p class="px-3 pt-3 text-xs leading-relaxed text-slate-300">
        Version {{ version }} · <a href="https://github.com/aguegu/egret" target="_blank" rel="noopener" class="underline">Egret on GitHub</a> · <a href="https://i2c.ninja/dart" target="_blank" rel="noopener" class="underline">The Dart</a><br>
        Plane: <a href="https://poly.pizza/m/8VysVKMXN2J" target="_blank" rel="noopener" class="underline">Airplane</a> by Poly by Google, CC BY, via Poly Pizza<br>
        Music: <a href="https://opengameart.org/content/taking-a-bath-and-jumping-into-bed" target="_blank" rel="noopener" class="underline">Taking a Bath And Jumping Into Bed</a> by Purrple Cat, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener" class="underline">CC BY 4.0</a>, converted to MP3<br>
        Drivers: <a href="https://github.com/aguegu/atiic" target="_blank" rel="noopener" class="underline">atiic</a>
        <template v-for="c in credits" :key="c"><br>{{ c }}</template>
      </p>
    </div>
  </dialog>
</template>
