import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fly, takeOff } from '../src/lib/flight.js';
import { createKeys, letters, steers } from '../src/lib/keys.js';

const flown = (codes, s = 3) => {
  const keys = createKeys(), f = takeOff();
  codes.forEach(keys.press);
  for (let t = 0; t < s; t += 1 / 60) fly(f, keys.up(1 / 60), 1 / 60);
  return { f, keys };
};

test('as a stick: W and up push the nose down, S and down pull it up; A and left turn left, D and right turn right', () => {
  for (const code of ['KeyS', 'ArrowDown']) assert.ok(flown([code]).f.altitude > 320, code);
  for (const code of ['KeyW', 'ArrowUp']) assert.ok(flown([code]).f.altitude < 280, code);
  for (const code of ['KeyA', 'ArrowLeft']) assert.ok(flown([code]).f.heading < -0.5, code);
  for (const code of ['KeyD', 'ArrowRight']) assert.ok(flown([code]).f.heading > 0.5, code);
  assert.ok(!steers('Space') && !steers('KeyP') && !steers('toString'));
});

test('two keys of a way are no more than one, against each other nothing', () => {
  assert.equal(flown(['KeyD', 'ArrowRight']).f.heading, flown(['KeyD']).f.heading);
  assert.equal(flown(['KeyA', 'KeyD']).f.heading, 0);
});

test('it leans gently, and levels off once let go', () => {
  const keys = createKeys();
  keys.press('KeyD');
  assert.ok(keys.up(1 / 60)[1] < 0.05);
  const { f, keys: held } = flown(['KeyD', 'KeyW']);
  held.letGo();
  for (let t = 0; t < 3; t += 1 / 60) fly(f, held.up(1 / 60), 1 / 60);
  assert.ok(Math.abs(f.roll) < 0.01 && Math.abs(f.pitch) < 0.01 && Math.abs(f.turn) < 0.01);
});

test('the four keys by what they type here, W A S D when the browser can\'t say', async () => {
  const dvorak = new Map([['KeyW', ','], ['KeyA', 'a'], ['KeyS', 'o'], ['KeyD', 'e']]);
  assert.deepEqual(await letters({ getLayoutMap: async () => dvorak }), [',', 'A', 'O', 'E']);
  for (const none of [null, {}, { getLayoutMap: async () => { throw new Error('not here'); } }]) assert.deepEqual(await letters(none), ['W', 'A', 'S', 'D']);
});
