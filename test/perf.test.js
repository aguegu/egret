import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isOwnHost } from '../src/lib/host.js';
import { noteReading, readingsSince, setMeter, summary } from '../src/lib/perf.js';

test('the numbers: the last second\'s rates, ten seconds\' dropped frames, the longest gap', () => {
  const frames = [];
  for (let t = 20; t <= 10000; t += 20) frames.push([t, 20]);
  frames[100][1] = 60; // dropped, seconds ago
  frames.at(-1)[1] = 40; // and now
  const s = summary(frames, [9100, 9120, 9200, 9210], 10000);
  assert.equal(s.fps, 50);
  assert.deepEqual([s.p50, s.worst, s.drops, s.readings, s.gap], [20, 40, 2, 4, 80]);
  assert.deepEqual(summary([], [], 0), { fps: 0, p50: 0, p95: 0, worst: 0, drops: 0, readings: 0, gap: 0 });
});

test('readings are kept only while the meter is on', () => {
  noteReading(1);
  assert.deepEqual(readingsSince(0), []);
  setMeter(true);
  noteReading(2);
  assert.deepEqual(readingsSince(0), [2]);
});

test('our own servers, and no public site', () => {
  for (const h of ['localhost', '127.0.0.1', '10.10.0.45', '192.168.1.7', '172.16.0.2', 'r8845.local']) assert.ok(isOwnHost(h), h);
  for (const h of ['egret.i2c.ninja', '10.example.com', '172.32.0.1', 'localhost.evil.com']) assert.ok(!isOwnHost(h), h);
});
