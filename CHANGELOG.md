# Changelog

Newest first.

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
