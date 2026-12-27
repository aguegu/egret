# Meshmass Egret

One day: fly over real cities by tilting a sensor in your hand. For now, its
first piece: a page that **calibrates an MPU-6050 on a Dart**, over
Bluetooth, in the browser.

Connect the Dart: the plane moves with it. Match the white plane in six
poses, and the page works out how far off the sensor reads. It needs a browser with Web Bluetooth:
Chrome or Edge, or Bluefy on an iPhone or iPad.

## Run it

```
npm install
npm run dev        # then open the page; ?fake needs no hardware
npm run lint
npm test
npm run build      # dist/
npm run smoke      # dist/ in headless Chromium (CHROMIUM=/path/to/chrome)
```

What changed in each version: [CHANGELOG.md](CHANGELOG.md).
Credits: [CREDITS.md](CREDITS.md). The code's licence is not chosen yet.
