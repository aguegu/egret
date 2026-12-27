---
name: check-egret
description: "Check Egret before calling a change done: lint, unit tests, build, then the headless browser smoke test that flies over every city. Use after any change to the site, the flight or a city."
---

# Check Egret

All four must pass; lint, tests and build can run side by side.

```
npm run lint
npm test
npm run build
npm run smoke      # after the build; -- pages or -- offline runs one half
```

`npm run smoke` flies over every city by the arrow keys and by the fake
sensor (`?fake`), by day and by night, fails on any page error, then checks
the site opens and flies offline. It leaves `egret-*.png` in `$SHOTS`
(default `/tmp`). **Look at them.**

It needs a full Chromium: `CHROMIUM=/path/to/chrome` (default
`/usr/bin/chromium`). The cut-down `chrome-headless-shell` can't do the
offline half: it never takes the test address as secure.

Before a release, fly it with a real sensor: a Dart over Bluetooth first,
on a phone too, then a USB bridge. Chip face up, x arrow away from you.
