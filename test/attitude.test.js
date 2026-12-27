import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { Attitude } from '../src/lib/attitude.js';
import { motion } from '../src/lib/fakeDart.js';
import { turned } from '../src/lib/fusion.js';
import { toModel } from '../src/lib/pose.js';

const RAD = Math.PI / 180, STEP = 30; // ms, a Dart's
// the sensor turned at rate(t s) deg/s from level, read every STEP; seen(t, attitude, true up) each ms
function fly(seconds, rate, { offset = [0, 0, 0], push = () => [0, 0, 0], stall = () => false, seen = () => {} } = {}) {
  const a = new Attitude();
  let q = [1, 0, 0, 0];
  for (let ms = 0; ms <= seconds * 1000; ms++) {
    const w = rate(ms / 1000), up = a.filter.up(q), p = push(ms / 1000);
    if (ms % STEP === 0 && !stall(ms)) a.feed(ms, up.map((u, k) => u + p[k]), w.map((r, k) => r + offset[k]));
    seen(ms, a, up);
    q = turned(q, w.map((r) => r * RAD), 0.001);
  }
  return a;
}
const between = (v, w) => new Vector3(...v).angleTo(new Vector3(...w)) / RAD;
const nose = (a, ms) => new Vector3(1, 0, 0).applyQuaternion(a.pose(ms));

test('the pose has the sensor\'s up pointing up, whichever way it\'s held', () => {
  for (const up of [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0.5, -0.3, 0.8]]) {
    const a = new Attitude();
    a.feed(0, up, [0, 0, 0]);
    assert.ok(toModel(up).normalize().applyQuaternion(a.pose(0)).angleTo(new Vector3(0, 1, 0)) < 1e-6, `${up}`);
  }
});

test('it keeps up with the hand, between readings and through a stall of 0.12 s', () => {
  let worst = 0;
  const seen = (ms, a, up) => { worst = Math.max(worst, between(a.up(ms), up)); };
  const sway = (t) => [120 * Math.sin(4 * t), 60 * Math.cos(3 * t), 0];
  fly(6, sway, { seen });
  assert.ok(worst < 2, `${worst} degrees behind`);
  worst = 0;
  fly(6, sway, { seen, stall: (ms) => ms % 1500 > 0 && ms % 1500 < 120 });
  assert.ok(worst < 6, `${worst} degrees behind in a stall`);
});

test('a push of half a g for a fifth of a second barely tilts it', () => {
  let worst = 0;
  fly(3, () => [0, 0, 0], { push: (t) => [0, t > 1 && t < 1.2 ? 0.5 : 0, 0], seen: (ms, a, up) => { worst = Math.max(worst, between(a.up(ms), up)); } });
  assert.ok(worst > 1 && worst < 8, `${worst} degrees`);
});

test('a gyro a little off doesn\'t tilt it', () => {
  const a = fly(60, () => [0, 0, 0], { offset: [1.2, -0.7, 0] });
  assert.ok(between(a.up(60000), [0, 0, 1]) < 0.3);
});

test('turned flat to the left, the nose goes left; forward brings it back', () => {
  const a = fly(1, () => [0, 0, 90], { seen: (ms, at) => { if (ms === 0) at.pose(0); } });
  assert.ok(nose(a, 1000).angleTo(new Vector3(0, 0, -1)) / RAD < 3);
  a.forward();
  assert.ok(nose(a, 1000).angleTo(new Vector3(1, 0, 0)) < 1e-6);
  assert.ok(a.pose(1000) instanceof Quaternion);
});

test('silent for long, it starts again from gravity', () => {
  const a = new Attitude();
  a.feed(0, [0, 0, 1], [100, 0, 0]);
  a.feed(5000, [0, 1, 0], [0, 0, 0]);
  assert.ok(between(a.up(5000), [0, 1, 0]) < 1e-6);
});

test('the fake sensor\'s gyro and accelerometer agree', () => {
  const a = new Attitude();
  let worst = 0;
  for (let ms = 0; ms < 13200; ms += 16) {
    const { up, gyro } = motion(ms);
    a.feed(ms, up, gyro);
    worst = Math.max(worst, between(a.up(ms), up));
  }
  assert.ok(worst < 6, `${worst} degrees apart`);
});
