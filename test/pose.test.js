import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { poseFlying, poseFrom, poseOf, toModel } from '../src/lib/pose.js';

const EYE = new Vector3(-5, 3, 4);
const near = (v, w) => assert.ok(v.distanceTo(new Vector3(...w)) < 1e-6, `${v.toArray()} is not ${w}`);
const upOf = ([sign, axis]) => ['x', 'y', 'z'].map((a) => (a === axis ? (sign === '+' ? 1 : -1) : 0));

test('each position has the axis it names pointing up', () => {
  for (const key of ['+x', '-x', '+y', '-y', '+z', '-z']) near(toModel(upOf(key)).applyQuaternion(poseOf(key, EYE)), [0, 1, 0]);
});

test('a reading in the position asked for is the ghost\'s own pose', () => {
  for (const key of ['+x', '-x', '+y', '-y', '+z', '-z']) {
    const q = poseOf(key, EYE);
    assert.ok(poseFrom(upOf(key), q).angleTo(q) < 1e-6, key);
  }
});

test('level: the nose up (x up a little) lifts the nose, the left wing up lifts the left', () => {
  const level = poseOf('+z', EYE);
  assert.ok(new Vector3(1, 0, 0).applyQuaternion(poseFrom([0.3, 0, 0.95], level)).y > 0.2);
  assert.ok(new Vector3(0, 0, -1).applyQuaternion(poseFrom([0, 0.3, 0.95], level)).y > 0.2);
});

test('flying: the way up stays up, held any way; the nose goes by the heading', () => {
  for (const up of [[0, 0, 1], [0.5, 0, 0.866], [0, 0.7, 0.714], [-0.4, -0.5, -0.768]]) {
    const pose = poseFlying({ heading: 1, pitch: Math.asin(up[0]), roll: Math.atan2(up[1], up[2]) });
    assert.ok(toModel(up).applyQuaternion(pose).angleTo(new Vector3(0, 1, 0)) < 2e-3, `${up}`);
  }
  near(new Vector3(1, 0, 0).applyQuaternion(poseFlying({ heading: Math.PI / 2, pitch: 0, roll: 0 })), [0, 0, 1]);
});
