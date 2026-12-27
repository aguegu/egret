import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nameAt } from '../src/lib/photo.js';

test('a photo is named by when it was taken', () => {
  assert.equal(nameAt(new Date(2027, 0, 5, 9, 3, 7)), 'egret-2027-01-05-090307.png');
});
