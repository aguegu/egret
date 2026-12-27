// How the egret flies: plain numbers, no drawing. The tilt sets the bank it
// eases to, and the bank turns it; the other tilt sets how fast it climbs or
// dives. It goes faster the higher it is, stays above what's below it, and
// turns back by itself at the city's edge.
const FULL_TILT = 0.5; // g: the tilt that means full bank, full climb
const STILL = 0.03; // g: less is level hands
const TURN = 0.62; // rad/s at full bank
const BANK_RATE = 3; // 1/s: how fast it eases
const CLIMB = 48; // m/s
const CLIMB_RATE = 2.4;
const SLOW = 46, FAST = 95; // m/s, at the lowest and the highest
const HIGHEST = 620; // m
const CLEAR = 28; // m kept above what's below
const LIFT = 1.8; // 1/s: how fast it's lifted over something taller
const EDGE = 450; // m from the edge: it turns back
const STEP = 1 / 120;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const push = (g) => clamp((Math.sign(g) * Math.max(0, Math.abs(g) - STILL)) / (FULL_TILT - STILL), -1, 1);

// heading: radians, 0 north, clockwise; y: metres above the sea
export const startAt = (x, z, heading, y) => ({ x, z, heading, y, bank: 0, climb: 0, speed: SLOW, returning: false });

// tilt: { x, y } in g (lib/useControl.js); half: the city's; below(x, z):
// the height of the ground, or what stands on it. Changes bird.
export function fly(bird, tilt, seconds, half, below) {
  const count = Math.max(1, Math.ceil(seconds / STEP)), dt = seconds / count;
  for (let i = 0; i < count; i++) {
    const out = Math.max(Math.abs(bird.x), Math.abs(bird.z)) - (half - EDGE);
    if (out > 0) bird.returning = true;
    else if (out < -EDGE / 2) bird.returning = false;
    const home = clamp(1.8 * wrap(Math.atan2(-bird.x, bird.z) - bird.heading), -1, 1);
    bird.bank = ease(bird.bank, bird.returning ? home : push(tilt.x), BANK_RATE, dt);
    bird.heading = wrap(bird.heading + bird.bank * TURN * dt);
    bird.climb = ease(bird.climb, push(tilt.y) * CLIMB, CLIMB_RATE, dt);
    bird.speed = ease(bird.speed, SLOW + (FAST - SLOW) * clamp(bird.y / HIGHEST, 0, 1) - bird.climb * 0.15, 1, dt);
    bird.x += Math.sin(bird.heading) * bird.speed * dt;
    bird.z -= Math.cos(bird.heading) * bird.speed * dt;
    // what's below, and a second and two ahead
    let floor = -Infinity;
    for (const s of [0, 1, 2]) floor = Math.max(floor, below(bird.x + Math.sin(bird.heading) * bird.speed * s, bird.z - Math.cos(bird.heading) * bird.speed * s));
    bird.y = Math.min(HIGHEST, bird.y + bird.climb * dt);
    if (bird.y < floor + CLEAR) {
      bird.y = ease(bird.y, floor + CLEAR, LIFT, dt);
      bird.climb = Math.max(0, bird.climb);
    }
  }
  return bird;
}
