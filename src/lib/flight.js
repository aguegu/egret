// How the plane flies: plain numbers, no drawing. For kids, not a simulation:
// it can't crash, stall or turn over, however the sensor's thrown about. It
// leans as the sensor does, up to a gentle most; it levels off by itself at
// the top, is lifted over hills and houses in good time, and turns back by
// itself where a city ends. The hand's feel is Schematik Skyflight's (nothing
// under a small tilt, all of it at 30 degrees, eased), written anew; here a
// bank turns the plane, instead of sliding it along a course.
// x, z: metres, in the scene's axes; heading: rad, 0 along +x, turning right +
export const CRUISE = 45; // m/s
export const ALTITUDE = 300; // m, to begin with
export const CLEAR = 45, HIGHEST = 1000; // m: above what's below, and above the sea
const STILL = 1.2, FULL = 30; // degrees of tilt
const TURN = 0.45; // rad/s, all of it
const CLIMB = 18; // m/s
const RESPONSE = 4.5; // 1/s
const LEVEL_OFF = 0.8; // 1/s: how it nears the lowest and the highest
const MOST_BANK = 40, MOST_NOSE = 25; // degrees it leans, whatever the sensor does
const QUICKEST = 150; // degrees/s it leans over
const AHEAD_S = 11, LOOKS = 14; // how far ahead it looks for hills, and in how many places
const LIFT = 25; // m/s: no steeper, even for a hill turned into; then it passes closer
const LEAST = 15; // m above the ground, whatever happens
const EITHER_WAY = 0.3; // rad/s: and as if it turned this much more, or less
const EDGE = 1000, BACK_IN = 300; // m from a city's edge: it turns back; and until it's this much further in
const HOMING = 1.8; // of all the turn, a radian off the way back
const LONGEST_S = 0.1; // a frame held up longer than this isn't made up for

const DEG = 180 / Math.PI;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const tilt = (g) => Math.asin(clamp(g, -1, 1)) * DEG;
const push = (deg) => Math.sign(deg) * clamp((Math.abs(deg) - STILL) / (FULL - STILL), 0, 1);

// as it is up to half the most, then ever less, never past it
const gently = (deg, most) => {
  const half = most / 2, over = Math.abs(deg) - half;
  return over <= 0 ? deg : Math.sign(deg) * (half + half * Math.tanh(over / half));
};

export const takeOff = (start = {}) => ({ x: 0, z: 0, heading: 0, altitude: ALTITUDE, speed: CRUISE, climb: 0, turn: 0, roll: 0, pitch: 0, returning: false, ...start });

// m/s: how fast it must climb (or may sink, below 0) to clear what's on its
// way, the way it's turning now
function lift(f, below) {
  let most = -Infinity;
  for (let i = 0; i <= LOOKS; i++) {
    const s = (AHEAD_S * i) / LOOKS, far = f.speed * s;
    let ground = 0;
    for (const turn of [f.turn - EITHER_WAY, f.turn, f.turn + EITHER_WAY]) {
      const way = f.heading + turn * s / 2;
      ground = Math.max(ground, below(f.x + Math.cos(way) * far, f.z + Math.sin(way) * far));
    }
    most = Math.max(most, (ground + CLEAR - f.altitude) / Math.max(s, 1 / LEVEL_OFF));
  }
  return most;
}

// up: the way up in the sensor's axes (x nose, y left, z top), a unit
// vector; dt s; below(x, z): m, the height of the ground, or what stands on
// it; half: m from the origin to a city's edges. Changes f. roll: rad, right
// side down +; pitch: nose up +
export function fly(f, up, dt, below = () => 0, half = Infinity) {
  dt = clamp(dt, 0, LONGEST_S);
  const [x, y] = up, near = 1 - Math.exp(-RESPONSE * dt);
  // by the wing's and the nose's own tilt: the sensor on its back, no jump
  const nose = tilt(x), out = Math.max(Math.abs(f.x), Math.abs(f.z)) - (half - EDGE);
  f.returning = out > 0 || (f.returning && out > -BACK_IN);
  const off = Math.atan2(-f.z, -f.x) - f.heading, home = clamp(HOMING * Math.atan2(Math.sin(off), Math.cos(off)), -1, 1);
  const bank = f.returning ? home * FULL : tilt(y);
  const high = (HIGHEST - f.altitude) * LEVEL_OFF, down = Math.min(high, LIFT, lift(f, below));
  const asked = push(nose) * CLIMB, climb = clamp(asked, down, high), lean = QUICKEST / DEG * dt;
  f.roll += clamp(gently(bank, MOST_BANK) / DEG - f.roll, -lean, lean);
  // climbing or sinking otherwise than asked, the nose shows that
  f.pitch += clamp(gently(climb === asked ? nose : (climb / CLIMB) * FULL, MOST_NOSE) / DEG - f.pitch, -lean, lean);
  f.turn += (push(bank) * TURN - f.turn) * near;
  f.climb = clamp(f.climb + (climb - f.climb) * near, down, high);
  f.altitude += f.climb * dt;
  f.heading = (f.heading + f.turn * dt) % (2 * Math.PI);
  f.x += Math.cos(f.heading) * f.speed * dt;
  f.z += Math.sin(f.heading) * f.speed * dt;
  f.altitude = Math.max(f.altitude, below(f.x, f.z) + LEAST);
  return f;
}
