import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, BoxGeometry, Group } from 'three';
import { cutBox } from '../src/lib/cut.js';
import { createTrails, strength } from '../src/lib/trails.js';

const area = (g) => {
  let sum = 0;
  const p = g.attributes.position, at = (i) => [p.getX(i), p.getY(i), p.getZ(i)];
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [at(i), at(i + 1), at(i + 2)], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    sum += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
  }
  return sum;
};

test('a box cut out of a wing: nothing lost, each part on its own side', () => {
  const wing = new BoxGeometry(2, 0.2, 4).toNonIndexed(), [flap, rest] = cutBox(wing, { x: [-Infinity, -0.5], z: [0.5, 1.5] });
  assert.ok(Math.abs(area(flap) + area(rest) - area(wing)) < 1e-6);
  assert.ok(Math.abs(area(flap) - (2 * 0.5 * 1 + 0.2 * 1)) < 1e-6);
  flap.computeBoundingBox();
  const { min, max } = flap.boundingBox;
  for (const [is, should] of [[min.x, -1], [max.x, -0.5], [min.z, 0.5], [max.z, 1.5]]) assert.ok(Math.abs(is - should) < 1e-6);
  assert.deepEqual(Object.keys(flap.attributes), Object.keys(wing.attributes));
});

test('the wing tips\' air: stronger in a turn or a climb, never more than its most', () => {
  const level = strength({ roll: 0, climb: 0 });
  assert.ok(level > 0 && strength({ roll: 0.4, climb: 0 }) > level && strength({ roll: 0, climb: -9 }) > level);
  assert.equal(strength({ roll: 9, climb: 99 }), strength({ roll: 0.6, climb: 0 }));
});

test('the ribbons start at the tips, fade out behind however fast the page is drawn, never broken numbers', () => {
  for (const fps of [15, 30, 60, 120]) {
    const trails = createTrails([0, 0, 2]), body = new Group(), eye = new PerspectiveCamera().position.set(-60, 3, 0);
    const flight = { roll: 0.5, climb: 0, heading: 0, speed: 45 };
    trails.update(body, flight, 0, eye); // waiting, before it ever flew
    for (let i = 0; i < 5 * fps; i++) trails.update(body, flight, 1 / fps, eye);
    const p = trails.mesh.geometry.attributes.position, a = trails.mesh.geometry.attributes.alpha;
    assert.ok([...p.array, ...a.array].every(Number.isFinite));
    assert.ok(Math.abs(p.getX(0)) < 0.1 && Math.abs(p.getZ(0) - 2) < 0.1);
    let far = 0, end = 1;
    for (let i = 0; i < p.count; i++) if (a.getX(i) > 0 && p.getX(i) < far) [far, end] = [p.getX(i), a.getX(i)];
    assert.ok(far < -15 && far > -18, `${fps} fps: ${far} m`);
    assert.ok(end < 0.02, `${fps} fps: ends at ${end}`);
  }
});
