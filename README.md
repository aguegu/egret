# Meshmass Egret

A plane over a sea with islands, over hills, or over the map of a real city
(Fuzhou, Shanghai or Guangzhou), **flown by an MPU-6050 on a Dart**, over
Bluetooth, in the browser: lean it to turn, nose up to climb, nose down to dive. Made for kids: it can't crash or turn over.

**Fly it: <https://egret.i2c.ninja>**

No Dart? Pick *Fly with the keyboard* in the menu, and fly with W A S D or the arrow keys, as a plane's stick: back (S or down) to climb. Space pauses.

Connect the Dart. The first time, match the white plane in six poses, and the
page works out how far off the sensor reads; it's kept for the next time. It
needs a browser with Web Bluetooth: Chrome or Edge, or Bluefy on an iPhone or
iPad.

It can be installed (the browser's own menu: *Install* or *Add to home screen*)
and works offline once visited; each city once it's been flown over,
its 3D buildings (a switch in the menu) once they've been shown.

## Run it

```
npm install
npm run dev        # http://localhost:5180/; ?fake needs no hardware
npm run lint
npm test
npm run build      # dist/
npm run smoke      # dist/ in headless Chromium (CHROMIUM=/path/to/chrome)
```

`?perf` shows the timing meter: frames, readings and the gaps between them.
While it's on, the page also reports to the server it came from; read it there
with `tail -f /tmp/egret-perf.log`.

What changed in each version: [CHANGELOG.md](CHANGELOG.md).
Credits: [CREDITS.md](CREDITS.md).

## Make your own

A game like this one, with your own player and world: a submarine, a dragon, a
bee. [`skills/tilt-game`](skills/tilt-game/SKILL.md) tells a coding agent how,
with a small starter for the sensor and the keyboard. Copy the folder to where
your agent looks for skills (`.claude/skills/` for Claude Code), or give it the
link, and say what you'd like to be.

## Licence

The code: [PolyForm Noncommercial 1.0.0](LICENSE), as i2c.ninja. Free for any
noncommercial use; for commercial use, write to <support@meshmass.com>. The
plane model is Poly by Google's, CC BY. The city files:
[ODbL 1.0](public/cities/LICENSE.md). The skill, `skills/tilt-game/`:
[MIT](skills/tilt-game/LICENSE).
