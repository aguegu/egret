// the six-position accelerometer fit (i2c.ninja's test, as it is), against a
// made-up sensor with a known offset and scale per axis
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { faceUp, faceKey, fitAccel, correct, tiltError } from '../src/lib/calibration.js';

const OFFSET = [0.04, -0.02, 0.07]; // g
const SCALE = [1.02, 0.98, 1.01];
const read = (truth) => truth.map((v, k) => v * SCALE[k] + OFFSET[k]); // what the sensor says
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);

const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

describe('calibration', () => {
  it('tells the face up, and refuses a board not lying square', () => {
    assert.equal(faceKey(faceUp(read([0, 0, 1]))), '+z');
    assert.equal(faceKey(faceUp(read([-1, 0, 0]))), '-x');
    assert.equal(faceUp(read([0.7, 0, 0.7])), null); // on an edge
  });

  it('recovers the offset and scale from the six faces', () => {
    const faces = {};
    for (const f of FACES) { const m = read(f); faces[faceKey(faceUp(m))] = m; }
    const fit = fitAccel(faces);
    fit.offset.forEach((o, k) => near(o, OFFSET[k], 1e-12, `offset ${k}`));
    fit.scale.forEach((s, k) => near(s, SCALE[k], 1e-12, `scale ${k}`));
    for (const f of FACES) near(Math.hypot(...correct(read(f), fit)), 1, 1e-12, `|a| corrected ${f}`);
  });

  // an MPU-6500 read 1.34 g in all at rest, flat (2.5.14): 0.34 g of bias
  // on z, far beyond its datasheet; every face still told, the fit taking it off
  it('tells every face of a chip biased 0.34 g, and fits it', () => {
    const biased = (truth) => truth.map((v, k) => v * SCALE[k] + [0.04, -0.02, 0.34][k]);
    near(Math.hypot(...biased([0, 0, 1])), 1.34, 0.02, '|a| flat');
    const faces = {};
    for (const f of FACES) {
      const up = faceUp(biased(f));
      assert.ok(up, `face ${f} told`);
      faces[faceKey(up)] = biased(f);
    }
    const fit = fitAccel(faces);
    near(fit.offset[2], 0.34, 1e-12, 'offset z');
    for (const f of FACES) near(Math.hypot(...correct(biased(f), fit)), 1, 1e-12, `|a| corrected ${f}`);
  });

  it('waits for all six', () => {
    assert.equal(fitAccel({ '+x': read([1, 0, 0]) }), null);
  });

  it('an offset across gravity fakes a tilt: 0.017 g is about 1 degree', () => {
    near(tiltError(0.017), 0.974, 0.001, 'tilt');
  });
});
