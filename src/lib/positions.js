// The six positions, and a run through them: one asked for at a time, each
// recorded by itself once the board has lain still in it for a second.
// i2c.ninja's method and limits (its ImuCalibration.vue); the gyro's offset
// is its mean over the same six rests.
import { faceUp, faceKey, fitAccel } from './calibration.js';

export const POSITIONS = [
  { key: '+z', name: 'Level', hint: 'flat on the table, chip facing up' },
  { key: '-z', name: 'Upside down', hint: 'flat on the table, chip facing down' },
  { key: '+x', name: 'Nose up', hint: 'the X arrow pointing straight up' },
  { key: '-x', name: 'Nose down', hint: 'the X arrow pointing straight down' },
  { key: '+y', name: 'Left wing up', hint: 'the Y arrow pointing straight up' },
  { key: '-y', name: 'Right wing up', hint: 'the Y arrow pointing straight down' },
];

export const RECORD_MS = 1000; // a position averaged over this long, still
const FEWEST = 10; // readings in it, however slow the link
const LONGEST_GAP_MS = 300; // between two readings: more, and it starts again
const STILL_DPS = 3; // the gyro varying more than this on any axis: moving
const STILL_G = 0.05; // |a| varying more than this: moving
const SANE_G = [0.5, 1.5]; // |a| outside: a wrong scale or a broken chip, not a bias

const plus = (a, b) => a.map((v, k) => v + b[k]);
const over = (a, n) => a.map((v) => v / n);

export function createRun() {
  const faces = {}, gyros = [];
  let acc = null; // the position's readings so far
  let state = null;

  const target = () => POSITIONS.find((p) => !faces[p.key]) ?? null;
  const say = (status, hold = 0) => { state = { status, hold, target: target(), done: gyros.length }; return state; };

  // a reading: t (ms), accel (g), gyro (deg/s), raw. Gives { status, hold,
  // target, done }: status 'done', 'askew' (on no face), 'other' (on another
  // face), 'broken', 'moving' or 'still'; hold 0-1, how much is recorded
  function feed(t, accel, gyro) {
    const want = target();
    if (!want) return say('done');
    const face = faceUp(accel), g = Math.hypot(...accel);
    if (g < SANE_G[0] || g > SANE_G[1]) { acc = null; return say('broken'); }
    if (!face) { acc = null; return say('askew'); }
    if (faceKey(face) !== want.key) { acc = null; return say('other'); }
    if (acc && t - acc.last > LONGEST_GAP_MS) acc = null;
    acc ??= { start: t, last: t, n: 0, accel: [0, 0, 0], gyro: [0, 0, 0], lo: gyro, hi: gyro, gLo: g, gHi: g };
    acc.lo = acc.lo.map((v, k) => Math.min(v, gyro[k]));
    acc.hi = acc.hi.map((v, k) => Math.max(v, gyro[k]));
    acc.gLo = Math.min(acc.gLo, g);
    acc.gHi = Math.max(acc.gHi, g);
    if (Math.max(...acc.hi.map((v, k) => v - acc.lo[k])) > STILL_DPS || acc.gHi - acc.gLo > STILL_G) { acc = null; return say('moving'); }
    acc.accel = plus(acc.accel, accel);
    acc.gyro = plus(acc.gyro, gyro);
    acc.n++;
    acc.last = t;
    const hold = Math.min(1, (t - acc.start) / RECORD_MS, acc.n / FEWEST);
    if (hold < 1) return say('still', hold);
    faces[want.key] = over(acc.accel, acc.n);
    gyros.push(over(acc.gyro, acc.n));
    acc = null;
    return say(target() ? 'still' : 'done');
  }

  // null until all six are in; the names and roundings i2c.ninja keeps them by
  function result() {
    const fit = fitAccel(faces);
    if (!fit) return null;
    return {
      accelOffsetG: fit.offset.map((v) => +v.toFixed(4)),
      accelScale: fit.scale.map((v) => +v.toFixed(4)),
      gyroOffsetDps: over(gyros.reduce(plus), gyros.length).map((v) => +v.toFixed(3)),
    };
  }

  return { feed, result, state: () => state ?? say('askew') };
}
