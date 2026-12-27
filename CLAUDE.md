# Egret

A white egret gliding over real cities, flown by tilting an I2C sensor (an
MPU-6050 or MPU-6500 on a Dart over Bluetooth, or on a USB-to-I2C bridge),
or with the arrow keys. A static SPA and PWA: no server, offline once
visited. **birdseye** is the city maker in the same repo: it packs open map
data into one file a city. A sister of games.i2c.ninja, on the same drivers
(atiic). Vue, Vue Router, Tailwind, Vite, Three.js.

## Where things are

- `cities/<slug>.js`: a city's centre, size, old quarters and places;
  `cities/index.js`: the list.
- `scripts/fetch.mjs` (map data into `raw/`, not committed), then
  `scripts/pack.mjs` (`public/cities/<slug>.city`, committed: the site and
  its CI use it as it is).
- `src/city/`: `format.js` (the .city file, written and read), `geo.js`,
  `ground.js`, `paint.js`, `estimate.js` (likely heights), `draw.js`
  (Three.js), `looks.js` (day and night colours), `skyline.js`.
- `src/flight/`: `flight.js` (how it flies, no drawing), `plane.js` (the
  plane, a demo model, `public/models/`), `scene.js` (the camera and the frame).
- `src/views/`: `HomeView.vue`, `FlyView.vue` (`?at=x,z,heading,height`
  holds it still there).
- `src/lib/`: games.i2c.ninja's `useControl.js`, `useTilt.js`, `dongle.js`,
  `fakeImu.js` (`?fake`), `theme.js`, `fullscreen.js`, `pwa.js`, kept the
  same; `feathers.js`: the places visited.
- `assets/icon/egret.svg` → `scripts/icons.sh` → the icons in `public/`.

## Skills

- `add-a-city`: a new city, from its centre to its file.
- `check-egret`: every check, before calling a change done.

## Rules

- **JavaScript only, no TypeScript**: `.js`, `.mjs` and `.vue` with plain
  `<script setup>`.
- **The lint rules are games.i2c.ninja's**: `eslint.config.js` is kept the
  same as there; a rule changes in both or in neither.
- **The Dart is the first-class citizen**: designed for a Dart over
  Bluetooth first, phones and tablets included; bridges and keys work too.
- The flight reads the tilt through `control.read()` only.
- Every change: `npm run lint`, `npm test`, `npm run build`,
  `npm run smoke` all pass, and the screenshots looked at.
- Nothing from other people's games without a licence that allows it.
- Map data only from open sources, each credited in the city's file (shown
  on its page) and in `CREDITS.md`. Building heights are mostly estimates:
  say so.
- Note each change in `CHANGELOG.md`; the version in `package.json`.
- Commits, pushes and releases only on the owner's go.
