# Changelog

Newest first.

## 0.16.0 (not released yet)

- **3D buildings**, a switch in the menu over a city, off at first: Fuzhou's,
  Shanghai's and Guangzhou's stand up as plain blocks, their roofs lighter than
  their walls (Fuzhou's old quarters: white walls, dark tiles), on the same map with its names and metro. Most heights are
  estimated. Fetched only when switched on, 0.6 to 0.9 MB a city.
- The plane keeps above them, and starts climbing early for the tall ones:
  Shanghai Tower is 630 m. The landmarks' signs stand over the roofs.
- **Sharp roads**: drawn as lines, not in the ground's picture, so no more
  steps along them, from near or far; on the mini map too. A city is a little less
  to fetch.

## 0.15.0 (2026-12-29)

- **Make your own**: `skills/tilt-game/`, for a coding agent to make a game of
  your own with, a submarine or a dragon: what making Egret taught, and a small
  starter for the sensor and the keyboard, and where to find models, sounds and
  music. MIT, unlike the game. In the menu too.

## 0.14.0 (2026-12-29)

- **Flown by the keyboard too**, without a Dart, from the menu: W A S D or the arrow keys,
  as a plane's stick: back (S, down) to climb, forward (W, up) to dive. On another layout, the keys in the same places: the menu
  shows their own letters (Dvorak: , A O E). The Dart takes over once it's connected.
- **Pause**: Space, or in the menu, with a Dart too. By the keyboard, it's also
  the way back to the start.

## 0.13.0 (2026-12-29)

- **Cherry trees in flower** among the hills: seven groves, each in a valley
  with hills round it, to be come upon. The map doesn't tell where.
- **What's a Dart?** A link to its page on i2c.ninja, on the first card and in
  the menu.
- **A link to Egret on GitHub** in the menu; the menu's links open in a new tab,
  so a flight isn't left.

## 0.12.1 (2026-12-29)

- **A bluer sky** by day, and a clearer view: the mist begins further off.
- Offline, each release's own files from the start, never the last one's.

## 0.12.0 (2026-12-29)

- **Egret as an app**: it can be installed, with its own icon and no address
  bar.
- **It opens offline**, once visited: the islands and the hills at once, a city
  once it's been flown over, the music once it's been played.
- A new version comes by itself the next time it's opened, never in a flight.

## 0.11.0 (2026-12-29)

- **Loading…**: a mask over the page while a place comes, with how much of a
  city has been fetched, gone once it's drawn. If it doesn't come: try again,
  or stay where you are.
- Picking a place closes the menu.
- **The card at the bottom left**, clear of the map data's credit.

## 0.10.0 (2026-12-28)

- **The plane moves as a real one**: its propeller a blur, and its ailerons (new,
  white), elevators and rudder turn with the hand.
- **The air at the wing tips**: a ribbon from each, stronger in a turn or a climb.

## 0.9.0 (2026-12-28)

- **The sound of flying**: the engine, its note rising in a climb and falling in
  a dive, and the wind, stronger in a turn.
- **Music**, soft: “Taking a Bath And Jumping Into Bed” by Purrple Cat, CC BY
  4.0. A switch of its own in the menu.
- **A chime** on reaching a city's landmark.
- All quiet while the page is hidden; the engine too while the sensor's gone.

## 0.8.0 (2026-12-28)

- **Shanghai and Guangzhou**, in the menu beside Fuzhou: 11 km across each, with
  their metro, landmarks and names, down to the schools and the bus stops.
- City files hold only what the flat map needs: Fuzhou's a third smaller. The
  city maker is here now (`cities/`, `scripts/fetch.mjs`, `scripts/pack.mjs`).

## 0.7.0 (2026-12-28)

- **The places and the parks named** on Fuzhou's map: the islands, villages
  and estates in purple, the parks in green. The roads' names in red.
- **More names from near**: schools, hospitals, temples, museums,
  bus stops, markets: small, and only round the plane.
- **The metro**: lines 1, 2, 4, 5 and the 滨海快线 in their own colours, on
  the mini map too, with their stations.
- The map is sharper far off: houses and small streets show sooner, and the
  mist starts farther away.

## 0.6.0 (2026-12-28)

- **The first real city: Fuzhou**, 11 km across, as a map laid on the ground:
  the Min River, streets, parks, the outlines of 52,379 buildings. Picked in
  the menu, under where to fly: Islands (still the first), Hills or Fuzhou.
- **Names on the map**: the roads', along them, the rivers' and lakes' in blue,
  the peaks'; always the right way up from the plane.
- **Fuzhou's landmarks**, 11 of them: a sign over each, in Chinese and English,
  in photos too, and a dot on the map.
- Far off, the city melts into mist, the sky's own colour: no horizon; the
  plane turns back by itself where the city ends.
- On GitHub Pages: each release is published there, after every check.
- The map data's credits: on the page, in the menu, on photos.

## 0.5.0 (2026-12-27)

- **Hills**, a switch in the menu, off at first: plateaus with steep sides and
  valleys to fly through, up to 260 m; slopes shaded, in the world and on the
  map; woods, trees near the plane. The same islands each time. Off, the flat islands as before.
- **Still no crash**: the plane sees a hill coming, the way it's turning, and
  rises over it in good time, 45 m clear, whatever the hand does.

## 0.4.0 (2026-12-27)

- **A mini GPS map**: the islands from above, the plane in the middle, the way
  it flies up, north on the rim; 1.6 km each way.
- **A photo button** beside the name: the scene with the instruments
  and the map, the name in a corner; shared from a phone, saved elsewhere.
- The Dart and its readings a second moved into the menu.

## 0.3.0 (2026-12-27)

- **It flies**: bank to turn, nose up to climb, nose down to dive; all of it
  at 30 degrees, nothing under 1.2, as in Schematik Skyflight. At a cruise of
  162 km/h, from 300 m up. The heading is the flight's, so turning the sensor
  flat no longer turns the plane, and *Nose forward* is gone.
- **Safe for kids**: no crash, no stall, no turning over. The plane leans with
  the sensor, never past 40 degrees of bank or 25 of nose, and levels off by
  itself at 40 m and at 1000 m.
- **Instruments**: an attitude indicator with the heading (i2c.ninja's),
  speed and altitude.
- **A world to fly over**: a sea with islands, a horizon, and clouds that stay
  where they are: they come out of the haze far off, and thin out like mist
  only where the plane flies through. The camera follows behind.

## 0.2.0 (2026-12-27)

- **The timing meter**, from i2c.ninja: frames a second and their times,
  dropped frames, readings a second and the longest gap between two, a strip
  of the last frames. On with `?perf` (`?perf=0` off) or *timing meter* in the
  menu, for the tab.
- **Its numbers tracked**: served by our own dev or preview server, the page
  posts them back every two seconds, with what made each slow frame slow; a
  JSON line each in `/tmp/egret-perf.log` (`PERF_LOG` for elsewhere). Nothing
  is sent from a public site.
- **The panel at the left** of every wide screen, beside the plane; at the
  bottom of an upright phone.
- **The card goes once the calibration is done** (at once for a sensor
  calibrated before), the plane gliding to the middle of the page.
- **Calibrating in space**: a still floor grid instead of the sky and the
  clouds, to tell the camera's angle by; the sky comes back when it's done.
- **Calibrated once**: a known sensor is flown straight away, and the start
  says so; a new one can *Skip for now*, and isn't asked again (*Calibrate* in
  the menu). The dev server and the preview keep to one port, 5180: on
  another, the browser wouldn't find what it kept.
- **The gyro flies the plane**, with the accelerometer: Mahony's filter, from
  i2c.ninja. The plane keeps up with the hand, shrugs off shakes, carries on
  between readings and through the link's short stalls, and turns when the
  sensor's turned flat. That heading creeps, as nothing measures north: *Nose
  forward* in the menu sets it straight. (A sensor not calibrated flies
  without the heading.)
- **A sensor not answering**: an amber frame round the whole display, as
  i2c.ninja's, instead of the card; it goes when the sensor's back.
- **A menu at the left** (☰): the sensor's numbers, *Calibrate again*,
  *Disconnect*, the switches for sound, night and the timing meter, and the
  credits. The header keeps only the name and the Dart.
- **The licence**: PolyForm Noncommercial 1.0.0, as i2c.ninja; the plane
  model stays CC BY.

## 0.1.0 (2026-12-27)

- **Meshmass Egret** is its name.
- **The calibration, as a game**, for an MPU-6050 (or MPU-6500) on a Dart
  over Bluetooth: your plane moves with the sensor; match the white one in six
  poses, each recorded by itself after a second still. It gives the
  accelerometer's offset and scale and the gyro's offset per axis, by
  i2c.ninja's method.
- **The whole page is the scene**: clouds going by, a ring filling as a pose
  is held, a burst and a chime for each, a barrel roll for all six. The sound
  can be turned off; a device set to less motion gets less.
- **The values are kept** in the browser, one set for each sensor on each
  Dart, and shown against the live reading: raw and corrected.
- A sensor that stops answering is waited for; a Dart that disconnects is
  said.
- `?fake`: a made-up Dart, for trying the page without hardware.
- Dependencies current as of 2026-12-27, `@stylistic/eslint-plugin` 6
  included (`list-style` in place of `object-curly-spacing`).
