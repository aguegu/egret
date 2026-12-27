<script setup>
// The cities, each a card
import { CITIES } from '../../cities/index.js';
import ThemeButton from '../components/ThemeButton.vue';
import { visitedIn } from '../lib/feathers.js';
import { useTheme } from '../lib/theme.js';
import { version } from '../../package.json';

const { dark, toggle } = useTheme();
const cards = CITIES.map((city) => ({ ...city, found: visitedIn(city.slug).length }));
</script>

<template>
  <main class="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-5 p-5">
    <div class="flex items-center gap-3">
      <img src="/favicon.svg" alt="" class="h-10 w-10">
      <h1 class="text-3xl font-bold">Egret</h1>
      <span class="flex-1" />
      <ThemeButton :dark="dark" @toggle="toggle" />
    </div>
    <p class="leading-relaxed">
      Glide over a real city. Tilt a sensor in your hand and the egret banks
      with it; pass over a place to find its feather.
    </p>
    <div class="grid gap-4 sm:grid-cols-2">
      <RouterLink v-for="c in cards" :key="c.slug" :to="`/${c.slug}`" class="rounded-xl bg-white p-4 shadow-sm hover:ring-2 hover:ring-emerald-500 dark:bg-slate-800">
        <h2 class="text-lg font-semibold">{{ c.name }} <span lang="zh">{{ c.local }}</span></h2>
        <p class="text-sm text-slate-500 dark:text-slate-400">{{ c.note }}</p>
        <p class="mt-2 text-sm">{{ c.found }} of {{ c.places.length }} feathers</p>
      </RouterLink>
    </div>
    <p class="text-sm leading-relaxed text-slate-500 dark:text-slate-400">
      Made for an MPU-6050 or MPU-6500 on a
      <a href="https://i2c.ninja/dart" class="underline">Dart over Bluetooth</a>;
      a USB-to-I²C bridge or the arrow keys fly it too.
    </p>
    <span class="flex-1" />
    <footer class="text-xs text-slate-500 dark:text-slate-400">
      Egret {{ version }} · drivers by <a href="https://github.com/aguegu/atiic" class="underline">atiic</a>
      · map data © <a href="https://www.openstreetmap.org/copyright" class="underline">OpenStreetMap contributors</a>
    </footer>
  </main>
</template>
