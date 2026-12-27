<script setup>
// Day or night: the page's, and the city's
defineProps({ dark: { type: Boolean, required: true } });
defineEmits(['toggle']);
</script>

<template>
  <button type="button" class="rounded-lg p-1.5 hover:bg-black/10 dark:hover:bg-white/10" :title="dark ? 'Day' : 'Night'" :aria-label="dark ? 'Switch to day' : 'Switch to night'" @click="$emit('toggle')">
    <svg viewBox="0 0 20 20" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
      <g v-if="dark"><circle cx="10" cy="10" r="3.5" /><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4" /></g>
      <path v-else d="M16.5 12.5A7 7 0 0 1 7.5 3.5a7 7 0 1 0 9 9z" />
    </svg>
  </button>
</template>
