import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun, POSITIONS } from '../src/lib/positions.js';

const OFFSET = [0.04, -0.02, 0.34], SCALE = [1.02, 0.98, 1.01], GYRO = [3, -1.5, 0.4];
const upOf = ([sign, axis]) => ['x', 'y', 'z'].map((a) => (a === axis ? (sign === '+' ? 1 : -1) : 0));
const read = (up) => up.map((v, k) => v * SCALE[k] + OFFSET[k]);
const DT = 16;

// held still so long in a position; the last state
function rest(run, clock, key, ms, gyro = GYRO) {
  let s;
  for (let t = 0; t <= ms; t += DT) s = run.feed(clock.t += DT, read(upOf(key)), gyro);
  return s;
}

test('six rests give the offsets and scales, a large bias included', () => {
  const run = createRun(), clock = { t: 0 };
  POSITIONS.forEach((p, i) => {
    assert.equal(run.result(), null);
    assert.equal(run.state().target.key, p.key);
    assert.equal(rest(run, clock, p.key, 1100).done, i + 1);
  });
  assert.equal(run.state().status, 'done');
  assert.deepEqual(run.result(), { accelOffsetG: OFFSET, accelScale: SCALE, gyroOffsetDps: GYRO });
});

test('another position than the one asked for isn\'t recorded', () => {
  const s = rest(createRun(), { t: 0 }, '+x', 3000);
  assert.equal(s.status, 'other');
  assert.equal(s.done, 0);
});

test('a move starts the second again; so does a gap in the readings', () => {
  const run = createRun(), clock = { t: 0 };
  assert.ok(rest(run, clock, '+z', 800).hold > 0.7);
  assert.equal(run.feed(clock.t += DT, read([0, 0, 1]), [40, 0, 0]).status, 'moving');
  assert.equal(rest(run, clock, '+z', 800).done, 0);
  clock.t += 5000;
  assert.equal(rest(run, clock, '+z', 800).done, 0);
  assert.equal(rest(run, clock, '+z', 400).done, 1);
});

test('on an edge, and far from 1 g, are told', () => {
  const run = createRun();
  assert.equal(run.feed(0, [0.7, 0, 0.7], [0, 0, 0]).status, 'askew');
  assert.equal(run.feed(16, [0, 0, 2], [0, 0, 0]).status, 'broken');
});
