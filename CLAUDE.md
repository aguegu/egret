# Meshmass Egret

Fly over real cities by tilting an I2C sensor on a Dart. Built one small
version at a time: 0.1.0 is the calibration, for an MPU-6050 (or MPU-6500) on a
Dart over Bluetooth; 0.2.0 the plane flown by gyro and
accelerometer, the menu, the timing meter; 0.3.0 the
flight, its instruments, a sea with islands; 0.4.0 the
mini map and photos; 0.5.0 hills; 0.6.0 the map
of Fuzhou, the first real city, and online at https://egret.i2c.ninja;
0.7.0 the metro and many more names; 0.8.0 Shanghai and Guangzhou; 0.9.0 the sounds and
the music; 0.10.0 the plane's moving parts, the air at its wing tips;
0.11.0 the loading mask; 0.12.0 a PWA: installed, and offline; 0.13.0 cherry groves in the hills;
0.14.0 the keyboard, and pause. A static single-page app, no
server. Vue, Tailwind, Vite, Three.js; drivers from atiic.

The first draft of the whole game (3D Fuzhou, the flight) is on
the branch `dev`: take pieces from there as the owner asks for them, not
before.

## Where things are

- `src/App.vue`: the page. `src/components/PlaneScene.vue`: the
  scene over the whole page (the live plane; the white one to match
  over a grid in space, or clouds).
- `src/lib/flight.js`: how it flies (cruise speed, altitude, turning);
  `src/components/FlightInstruments.vue`.
  Schematik Skyflight has no licence: its ideas, never its code.
- What's below, one picture for the world and `src/components/MiniMap.vue`:
  picked in the menu (`src/lib/place.js`): `src/lib/sea.js`, flat islands, the
  default look; or `src/lib/terrain.js`: hills, plain numbers for the
  flight too, drawn by `src/lib/ground.js`, its trees by `src/lib/trees.js`, among them
  a few cherry groves in valleys, a surprise the map keeps to itself;
  or a city, `src/city/`: `public/cities/<slug>.city` (`format.js`), drawn by
  `draw.js`, its roads as lines (`<slug>.roads`, `roads.js`, drawn by `streets.js`), its landmarks by `landmarks.js`, its
  roads', water's, peaks', places' and parks' names by `names.js` (placed by `scripts/names.mjs`), the metro by `metro.js` (`scripts/metro.mjs`), `picture.js` for the map. Its axes are x east, z south; the
  scene's x north, z east (`toCity`). Cities are
  flat maps at first, the owner's choice. The menu's *3D buildings* stands
  `<slug>.blocks` on them, fetched only then: `blocks.js` (the file),
  `houses.js` (plain blocks, no windows; roofs lighter than walls, but the old quarters' dark),
  `skyline.js` (what the plane keeps above).
- To add or remake a city: `cities/<slug>.js` (centre, landmarks: at least
  1000 m inside the edge), then `scripts/fetch.mjs`, `pack.mjs`, `metro.mjs`,
  `names.mjs`, `blocks.mjs`, in that order (each says what it needs; `raw/` isn't
  committed; don't refetch without a reason), then `place.js` and
  `test/city.test.js`. Published maps are regulated in mainland China: the
  owner decides before a release.
- `src/lib/attitude.js`: how the sensor is held, by `src/lib/fusion.js`
  (Mahony's filter, i2c.ninja's).
- `src/lib/photo.js`: the photo: the scene, and the instruments and the map
  redrawn over it (their `piece()`): change how one looks, change both.
- `src/components/GapFrame.vue`: the amber frame when the sensor's gone.
- `src/components/SideMenu.vue`: the menu; what isn't flying goes there.
- `src/lib/plane.js`: the model and its moving parts (`cut.js`);
  `trails.js`: the air at the wing tips; `pose.js`: attitudes (the nose is the
  sensor's X arrow, the left wing Y); `sound.js`: the chimes, the
  music; `flightSound.js`: the engine and the wind; `visits.js`: a landmark reached.
- `src/lib/positions.js`: the six positions and a run through them;
  `calibration.js`: the fit (i2c.ninja's, as it is); `store.js`: the values
  kept in the browser, one set a sensor.
- `src/lib/keys.js`: the keyboard as a hand holding a sensor, for who has no Dart.
- `src/lib/dart.js`: a Dart over Bluetooth; `useMpu.js`: the sensor read;
  `fakeDart.js`: `?fake`, a Dart that turns through the positions by itself.
- `src/components/PerfMeter.vue`, `src/lib/perf.js`: the timing meter
  (`?perf`, i2c.ninja's); `vite.config.js` keeps what it reports
  (`/tmp/egret-perf.log`). `src/lib/host.js`: our own servers.
- `scripts/smoke.mjs`: the headless browser check.
- `skills/tilt-game/`: for others and their coding agents, to make a game of
  their own; MIT, so nothing of Egret's PolyForm code or others' goes in. It
  stands alone (atiic from npm); `test/skill.test.js` tries its starter.

- The PWA: `public/site.webmanifest`, `scripts/sw.mjs` (Workbox, after `vite
  build`: what's kept, and when), `src/lib/pwa.js` (on the live site only);
  `scripts/icons.py` makes its icons from `public/favicon.svg`.
- `.github/workflows/pages.yml`: a push to `main` publishes to GitHub Pages,
  after lint, tests, build and smoke. Paths are relative (`base: './'`).

## Rules

- **Kid-friendly, not a hard simulation.** The plane flies in a safe glass
  box: no crash, on terrain or anything else, no stall, no turning over, no
  wild manoeuvre, whatever the hand does. Limits are eased into, never a jolt.
- **The name is Meshmass Egret** in titles and on the page; "Egret" for short
  in the text, `egret` for the repo and the package.
- **JavaScript only, no TypeScript**: `.js`, `.mjs` and `.vue` with plain
  `<script setup>`.
- **The lint rules are games.i2c.ninja's**, but for one: Egret is on
  `@stylistic/eslint-plugin` 6, where `list-style` replaces
  `object-curly-spacing`. The same again once games.i2c.ninja moves to 6.
- **The Dart is the first-class citizen**, over Bluetooth, on phones and
  tablets too.
- Every change: `npm run lint`, `npm test`, `npm run build`,
  `npm run smoke` all pass, and the screenshots looked at.
- Only what the version needs.
- **It's a game**, every page of it: full page, the plane live, few words, an
  answer to each thing done. Numbers are there for who opens them.
- Nothing from others without a licence that allows it; credits in
  `CREDITS.md`.
- The licence: the code PolyForm Noncommercial 1.0.0; city files
  ODbL 1.0 (their map data's own); `skills/tilt-game/` MIT.
- Note each change in `CHANGELOG.md`; the version in `package.json`.
- Work on `next`; a release fast-forwards `main`. Releases only on the
  owner's go.
- Dependencies kept current: `npx npm-check-updates` (atiic, from GitHub, by
  its tags).
