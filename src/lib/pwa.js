// The service worker (built by scripts/sw.mjs): Egret offline, and installed.
// On the live site only: our own servers always give the newest build, and one
// registered there before is taken out.
import { ownHost } from './host.js';

const worker = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker;

// its address has the version in it: Cloudflare, before the live site, may keep
// a file for hours, and would give the last release's
export function registerWorker(version) {
  if (!import.meta.env.PROD || !worker) return;
  if (ownHost) worker.getRegistrations().then((all) => all.forEach((r) => r.unregister())).catch(() => {});
  else worker.register(`${import.meta.env.BASE_URL}sw.js?v=${version}`).catch(() => {}); // not to be had: online only, then
}

// a file played in parts isn't kept by itself: asked for whole, once
export async function keepWhole(url) {
  if (!worker?.controller || await caches.match(url)) return;
  await fetch(url).then((r) => r.arrayBuffer());
}
