import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { poseFrom, poseOf, toModel } from '../src/lib/pose.js';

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
