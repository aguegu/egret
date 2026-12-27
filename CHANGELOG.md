# Changelog

Newest first.

## 0.1.0 (not released)

- **birdseye, the city maker**: `npm run fetch` and `npm run pack` turn
  open map data (OpenStreetMap, Overture Maps, GHS-BUILT-H, Terrain Tiles)
  into one small file a city.
- **Fuzhou 福州**, the first city: 11.2 km across, 52,379 buildings, 1.9 MB.
  219 buildings have a known height; the rest are estimated.
- **The look**: a painted ground, flat-roofed blocks with windows, soft
  shadows, low trees, haze; day and night.
- **The flight**: tilt to bank, climb and dive. It goes faster higher up,
  is lifted over buildings, and turns back at the city's edge.
- **The plane**: [Airplane](https://poly.pizza/m/8VysVKMXN2J) by Poly by
  Google (CC BY), a demo model in place of the rough egret, its propeller
  turning.
- **Feathers**: one at each of Fuzhou's 11 places, kept in the browser.
- **The site**, built as games.i2c.ninja is: Vue, Vue Router, Tailwind,
  Vite; a Dart over Bluetooth first, USB bridges, the arrow keys; `?fake`;
  full screen; a PWA with its cities offline.
- **Checks**: lint, unit tests, and a headless browser smoke test; skills
  `add-a-city` and `check-egret`.
- **Rules** (`CLAUDE.md`): JavaScript only, no TypeScript; the lint rules
  kept the same as games.i2c.ninja's.
