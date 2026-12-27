<script setup>
// A mini GPS map: what's below, from above, the plane in the middle and the
// way it flies up; N on the rim. show(f) each frame (lib/flight.js's f).
import { onMounted, ref, watch } from 'vue';
import { turnMap } from '../lib/map.js';
import { pieceOf } from '../lib/photo.js';
import { groundPicture } from '../lib/ground.js';
import { seaPicture } from '../lib/sea.js';
import { TILE_M } from '../lib/terrain.js';

const props = defineProps({ hills: { type: Boolean, required: true } });

const ACROSS_M = 3200; // the map's width: some 35 s of flight ahead
const SIDE = 512; // px: the picture made this small once, not every frame

const PLANE = 'M0-10c1 0 1.6 1.4 1.6 3.4V-3L11 .5v2.7L1.6 1.6V6L4.4 8v2L0 9l-4.4 1V8l2.8-2V1.6L-11 3.2V.5L-1.6-3v-3.6C-1.6-8.6-1-10 0-10z'; // from above

const root = ref(null), canvas = ref(null), north = ref(null);
let heading = 0;
let ground = null, g = null;
function draw() {
  const small = document.createElement('canvas');
  small.width = small.height = SIDE;
  const s = small.getContext('2d');
  s.imageSmoothingQuality = 'high';
  s.drawImage(props.hills ? groundPicture() : seaPicture(), 0, 0, SIDE, SIDE);
  g = canvas.value.getContext('2d', { alpha: false });
  ground = g.createPattern(small, 'repeat');
}
onMounted(draw);
watch(() => props.hills, draw);

defineExpose({
  // for a photo, in the page's px
  piece() {
    const r = root.value.clientWidth / 2, face = canvas.value.clientWidth / 2, night = getComputedStyle(canvas.value).filter !== 'none';
    if (!r) return pieceOf(root.value, [0, 0, 1, 1], ''); // hidden
    return pieceOf(root.value, [-r, -r, 2 * r, 2 * r], `<clipPath id="face"><circle r="${face}"/></clipPath><circle r="${r}" fill="#0f172a" fill-opacity="0.7"/>
      <image href="${canvas.value.toDataURL()}" x="${-face}" y="${-face}" width="${2 * face}" height="${2 * face}" clip-path="url(#face)"/>${night ? `<circle r="${face}" opacity="0.25"/>` : ''}
      <g transform="rotate(${-heading * 180 / Math.PI}) translate(0 ${4 - face})"><circle r="10" fill="#0f172a"/><text y="4.3" text-anchor="middle" font-size="12" font-weight="900" fill="#fcd34d">N</text></g>
      <path transform="scale(1.17)" d="${PLANE}" fill="#ff5a0a" stroke="white" stroke-width="1.2" stroke-linejoin="round"/>`);
  },
  show(f) {
    const c = canvas.value, side = Math.round(c.clientWidth * Math.min(devicePixelRatio, 2));
    if (!side) return;
    if (c.width !== side) c.width = c.height = side;
    ground.setTransform(new DOMMatrix(turnMap(f, side / ACROSS_M, TILE_M, SIDE)));
    g.setTransform(1, 0, 0, 1, side / 2, side / 2);
    g.fillStyle = ground;
    g.fillRect(-side / 2, -side / 2, side, side);
    heading = f.heading;
    north.value.style.transform = `rotate(${-f.heading}rad)`;
  },
});
</script>

<template>
  <section ref="root" class="aspect-square rounded-full bg-slate-900/70 p-1.5 shadow-lg" role="img" aria-label="Map: your plane in the middle, the way it flies up">
    <div class="relative h-full w-full">
      <canvas ref="canvas" class="h-full w-full rounded-full dark:brightness-75" />
      <div ref="north" class="absolute inset-0">
        <span class="absolute -top-1.5 left-1/2 h-5 w-5 -translate-x-1/2 rounded-full bg-slate-900 text-center text-xs leading-5 font-black text-amber-300">N</span>
      </div>
      <!-- the plane, from above -->
      <svg viewBox="-12 -12 24 24" class="absolute top-1/2 left-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 drop-shadow" aria-hidden="true">
        <path :d="PLANE" fill="#ff5a0a" stroke="white" stroke-width="1.2" stroke-linejoin="round" />
      </svg>
    </div>
  </section>
</template>
