import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anyKept, calibrationFor, forgetCalibration, saveCalibration } from '../src/lib/store.js';

test('kept for one sensor on one Dart, and forgotten', () => {
  const kept = new Map();
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  const a = { dart: 'AAAA', chip: 'MPU-6050', address: 0x68 }, b = { ...a, dart: 'BBBB' };
  assert.equal(calibrationFor(a), null);
  assert.equal(anyKept(), false);
  assert.equal(saveCalibration(a, { accelScale: [1, 1, 1] }), true);
  assert.deepEqual(calibrationFor(a).accelScale, [1, 1, 1]);
  assert.equal(calibrationFor(b), null);
  assert.equal(anyKept(), true);
  forgetCalibration(a);
  assert.equal(calibrationFor(a), null);
  globalThis.localStorage = { getItem: () => null, setItem: () => { throw new Error('blocked'); } };
  assert.equal(saveCalibration(a, {}), false);
});
