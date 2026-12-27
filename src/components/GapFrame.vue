<script setup>
// The sensor not answering: i2c.ninja's GapFrame, an amber glow round the
// whole display, fading towards its centre, and a word at the bottom. It
// takes no clicks, and goes when the sensor answers again. Stronger than
// i2c.ninja's by day, as amber let through to a blue sky is green; and behind
// the header and the panel, which stay readable.
defineProps({ chip: { type: String, required: true } });
</script>

<template>
  <div class="gap-frame pointer-events-none absolute inset-0 shadow-[inset_0_0_80px_24px_rgb(251_191_36/0.95)] dark:shadow-[inset_0_0_80px_24px_rgb(245_158_11/0.6)]" aria-hidden="true" />
  <p class="pointer-events-none absolute bottom-0 left-1/2 z-20 -translate-x-1/2 rounded-t-md bg-amber-400 px-3 py-0.5 text-sm font-medium whitespace-nowrap text-amber-950 dark:bg-amber-500" role="alert">{{ chip }} not answering: check its connector</p>
</template>
