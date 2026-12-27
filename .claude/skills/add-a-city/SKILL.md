---
name: add-a-city
description: "Add a city to Egret with birdseye (cities/<slug>.js, npm run fetch, npm run pack), or remake one. Use when asked to add, change, resize or refresh a city."
---

# Add a city

1. Copy `cities/fuzhou.js` to `cities/<slug>.js`: the centre `[lat, lon]`,
   `half` (metres from the centre to an edge), the `old` quarters (low,
   dark-roofed) and about ten `places`, at OpenStreetMap's positions and at
   least 450 m inside the edge (the egret turns back there). Add it to
   `cities/index.js`.
2. `npm run fetch <slug>`: the map data into `raw/<slug>/`, kept, so a
   second run asks for nothing. The services are free and shared: don't
   refetch without a reason.
3. `npm run pack <slug>`: read what it prints. How many buildings have a
   known height, whether the tallest is plausible, and the file's size
   (5 MB at most, or the service worker won't keep it).
4. Fly over it, day and night: `npm run dev`, then `/<slug>`, or
   `/<slug>?at=x,z,heading,height` for a still view.
5. The credits in its header are the sources used; a new source goes in
   `CREDITS.md` too.
6. Run the skill `check-egret`; note it in `CHANGELOG.md`.

Published maps are regulated in some countries, mainland China among them:
the owner checks that before a release.
