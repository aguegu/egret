// After vite build: the service worker (dist/sw.js), by Workbox, so Egret
// opens offline. Kept from the first visit: the page, its code, the plane, the
// chime: the islands and the hills are drawn from code. A city is kept once
// visited; the music once it's been played (src/lib/pwa.js). The page and the
// cities are asked of the network first, so online they're never old ones.
// A new release takes over at once, without a reload: a page already open has
// all its code, and flies on; the next one opened is the new.
import { generateSW } from 'workbox-build';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist', import.meta.url)); // no trailing slash: Workbox's glob finds nothing with one
const NETWORK_TIMEOUT_S = 5; // no answer in this long: the kept copy, if there is one

const { count, size, warnings } = await generateSW({
  globDirectory: DIST,
  globPatterns: ['index.html', '**/*.{js,css,svg,png,ico,webmanifest,glb}', 'sounds/coin.mp3'],
  globIgnores: ['sw.js', 'workbox-*.js'],
  swDest: `${DIST}/sw.js`,
  directoryIndex: null, // or / would be the precached page, never asked of the network
  runtimeCaching: [
    {
      urlPattern: ({ request }) => request.mode === 'navigate',
      handler: 'NetworkFirst',
      options: { cacheName: 'pages', networkTimeoutSeconds: NETWORK_TIMEOUT_S, precacheFallback: { fallbackURL: 'index.html' } },
    },
    {
      urlPattern: /\/cities\/[^/]+$/,
      handler: 'NetworkFirst',
      options: { cacheName: 'cities', networkTimeoutSeconds: NETWORK_TIMEOUT_S },
    },
    {
      // asked for in parts, as players do. Kept for good: other music, another name
      urlPattern: /\/sounds\/music\.mp3$/,
      handler: 'CacheFirst',
      options: { cacheName: 'music', rangeRequests: true, cacheableResponse: { statuses: [200] } },
    },
  ],
  skipWaiting: true,
  clientsClaim: true,
  cleanupOutdatedCaches: true,
  sourcemap: false,
  mode: 'production',
});
for (const w of warnings) console.warn(`sw: ${w}`);
if (warnings.length) process.exitCode = 1;
console.log(`sw: ${count} files precached, ${(size / 1024).toFixed(0)} KiB`);
