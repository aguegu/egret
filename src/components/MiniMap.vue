<script setup>
// A mini GPS map: what's below, from above, the plane in the middle and the
// way it flies up; N on the rim. show(f) each frame (lib/flight.js's f).
import { onMounted, ref, watch } from 'vue';
import { onMap, turnMap } from '../lib/map.js';
import { pieceOf } from '../lib/photo.js';
import { toCity } from '../city/load.js';
import { cityPicture, drawRoads, OUTSIDE } from '../city/picture.js';
import { groundPicture } from '../lib/ground.js';
import { seaPicture } from '../lib/sea.js';
import { TILE_M } from '../lib/terrain.js';

const props = defineProps({ place: { type: Object, required: true }, city: { type: Object, default: null } }); // lib/place.js's

const ACROSS_M = 3200; // the map's width: some 35 s of flight ahead
const METRO_M = 34; // a metro line's width on it
const SMALL = 512, CITY = 1024; // px: the picture made this small once, not every frame

const PLANE = 'M0-10c1 0 1.6 1.4 1.6 3.4V-3L11 .5v2.7L1.6 1.6V6L4.4 8v2L0 9l-4.4 1V8l2.8-2V1.6L-11 3.2V.5L-1.6-3v-3.6C-1.6-8.6-1-10 0-10z'; // from above

const root = ref(null), canvas = ref(null), north = ref(null);
let heading = 0;
let ground = null, g = null, tile = TILE_M, across = SMALL;
function draw() {
  const small = document.createElement('canvas');
  across = props.city ? CITY : SMALL;
  tile = props.city ? 2 * props.city.half : TILE_M;
  small.width = small.height = across;
  const s = small.getContext('2d');
  s.imageSmoothingQuality = 'high';
  s.drawImage(props.city ? cityPicture(props.city) : props.place.key === 'hills' ? groundPicture() : seaPicture(), 0, 0, across, across);
  s.setTransform(across / tile, 0, 0, across / tile, across / 2, across / 2); // m
  s.lineJoin = s.lineCap = 'round';
  if (props.city) drawRoads(s, props.city.roads, tile / across);
  s.lineWidth = METRO_M;
  for (const { colour, tracks } of props.city?.metro ?? []) {
    s.strokeStyle = colour;
    for (const t of tracks) {
      s.beginPath();
      for (let i = 0; i < t.length; i += 2) s.lineTo(t[i], t[i + 1]);
      s.stroke();
    }
  }
  g = canvas.value.getContext('2d', { alpha: false });
  ground = g.createPattern(small, props.city ? 'no-repeat' : 'repeat');
}
onMounted(draw);
watch(() => props.place, draw);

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
    const [x, z] = props.city ? toCity(f.x, f.z) : [f.x, f.z];
    const at = { x, z, heading: f.heading - (props.city ? Math.PI / 2 : 0) }; // in the picture's axes
    ground.setTransform(new DOMMatrix(turnMap(at, side / ACROSS_M, tile, across)));
    g.setTransform(1, 0, 0, 1, side / 2, side / 2);
    if (props.city) {
      g.fillStyle = OUTSIDE;
      g.fillRect(-side / 2, -side / 2, side, side);
    }
    g.fillStyle = ground;
    g.fillRect(-side / 2, -side / 2, side, side);
    // the landmarks
    const dot = side / 38;
    g.lineWidth = dot / 2;
    g.strokeStyle = '#0f172a';
    g.fillStyle = '#fcd34d';
    for (const p of props.city?.places ?? []) {
      const spot = onMap(at, p, side / ACROSS_M, side / 2 - dot);
      if (!spot) continue;
      g.beginPath();
      g.arc(...spot, dot, 0, 2 * Math.PI);
      g.stroke();
      g.fill();
    }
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
