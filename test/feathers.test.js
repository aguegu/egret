import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visit, visitedIn } from '../src/lib/feathers.js';

test('a place counts once; other cities are apart; bad storage is empty', () => {
  const kept = new Map();
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  assert.equal(visit('a', 'Hill'), true);
  assert.equal(visit('a', 'Hill'), false);
  assert.deepEqual(visitedIn('a'), ['Hill']);
  assert.deepEqual(visitedIn('b'), []);
  kept.set('egret:c', '{nonsense');
  assert.deepEqual(visitedIn('c'), []);
});
