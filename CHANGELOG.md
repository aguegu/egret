# Changelog

Newest first.

## 0.1.0 (not released)

- **The calibration page**, for an MPU-6050 (or MPU-6500) on a Dart over
  Bluetooth: the plane shows six positions, one at a time; each is recorded
  by itself after a second still. It gives the accelerometer's offset and
  scale and the gyro's offset per axis, by i2c.ninja's method.
- **The values are kept** in the browser, one set for each sensor on each
  Dart, and shown against the live reading: raw and corrected.
- A sensor that stops answering is waited for; a Dart that disconnects is
  said.
- `?fake`: a made-up Dart, for trying the page without hardware.
- Dependencies current as of 2026-12-27, `@stylistic/eslint-plugin` 6
  included (`list-style` in place of `object-curly-spacing`).
