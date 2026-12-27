# Egret

Glide over a real city as a white egret, by tilting a sensor in your hand:
an MPU-6050 or MPU-6500 on a Dart over Bluetooth (the first-class way) or
on a USB-to-I²C bridge. The arrow keys fly it too. The first city is
Fuzhou 福州.

It's a static single-page app that works offline once visited.

## Run it

```
npm install
npm run dev        # then open the page; ?fake flies with a fake sensor
npm run lint
npm test
npm run build      # dist/
npm run smoke      # dist/ in headless Chromium, then offline
```

## birdseye: making a city

```
npm run fetch fuzhou   # open map data into raw/
npm run pack fuzhou    # public/cities/fuzhou.city
```

A city is a few lines in `cities/`; the steps are in
[add-a-city](.claude/skills/add-a-city/SKILL.md). Few buildings have a
recorded height, so most are estimated from their size and neighbourhood.
[CLAUDE.md](CLAUDE.md) maps the code.

## Changelog

What changed in each version, from the first: [CHANGELOG.md](CHANGELOG.md).

## Credits and licence

Map data © OpenStreetMap contributors and others: [CREDITS.md](CREDITS.md).
The city files are under the
[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The code is under
[PolyForm Noncommercial 1.0.0](LICENSE), as i2c.ninja.
