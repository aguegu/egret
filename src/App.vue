<script setup>
// The page, and the offer to reload when a new release is ready (lib/pwa.js)
import { updateReady, applyUpdate } from './lib/pwa.js';
</script>

<template>
  <div class="min-h-screen bg-[#eef4ef] text-slate-800 dark:bg-[#122337] dark:text-slate-100">
    <RouterView />
    <div v-if="updateReady" class="fixed right-4 bottom-4 z-30 flex items-center gap-3 rounded-xl bg-slate-800 px-4 py-3 text-sm text-white shadow-lg" role="status">
      A new version of Egret is ready.
      <button type="button" class="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium hover:bg-emerald-700" @click="applyUpdate">Reload</button>
    </div>
  </div>
</template>
