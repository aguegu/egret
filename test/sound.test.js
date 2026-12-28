import { test } from 'node:test';
import assert from 'node:assert/strict';
import { voices } from '../src/lib/flightSound.js';
import { createVisits } from '../src/lib/visits.js';

test('the engine rises in a climb and falls in a dive; the wind grows in a bank, either way', () => {
  const level = voices({ climb: 0, roll: 0 }), up = voices({ climb: 18, roll: 0 }), down = voices({ climb: -18, roll: 0 });
  assert.ok(up.engineHz > level.engineHz && down.engineHz < level.engineHz);
  const right = voices({ climb: 0, roll: 0.6 });
  assert.deepEqual(right, voices({ climb: 0, roll: -0.6 }));
  assert.ok(right.wind > level.wind && right.windHz > level.windHz);
  assert.deepEqual(voices({ climb: 900, roll: 9 }), voices({ climb: 18, roll: 1 }), 'never past the most');
});

test('a landmark chimes once when reached, and again only after it\'s been left', () => {
  const visit = createVisits(), tower = { x: 1000, z: 0 }, places = [tower, { x: -3000, z: 0 }];
  assert.equal(visit(places, 0, 0), null);
  assert.equal(visit(places, 900, 0), tower);
  assert.equal(visit(places, 1000, 0), null);
  assert.equal(visit(places, 1400, 0), null);
  assert.equal(visit(places, 1000, 0), null, 'only circled');
  assert.equal(visit(places, 2000, 0), null);
  assert.equal(visit(places, 1100, 0), tower);
});
