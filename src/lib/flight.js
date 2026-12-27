// How the plane flies: plain numbers, no drawing. For kids, not a simulation:
// it can't crash, stall or turn over, however the sensor's thrown about. It
// leans as the sensor does, up to a gentle most; between two heights it
// levels off by itself. The hand's feel is Schematik Skyflight's (nothing
// under a small tilt, all of it at 30 degrees, eased), written anew; here a
// bank turns the plane, instead of sliding it along a course.
// x, z: metres, in the scene's axes; heading: rad, 0 along +x, turning right +
export const CRUISE = 45; // m/s
export const ALTITUDE = 300; // m, to begin with
export const LOWEST = 40, HIGHEST = 1000; // m
const STILL = 1.2, FULL = 30; // degrees of tilt
const TURN = 0.45; // rad/s, all of it
const CLIMB = 18; // m/s
const RESPONSE = 4.5; // 1/s
const LEVEL_OFF = 0.8; // 1/s: how it nears the lowest and the highest
const MOST_BANK = 40, MOST_NOSE = 25; // degrees it leans, whatever the sensor does
const QUICKEST = 150; // degrees/s it leans over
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

export const takeOff = () => ({ x: 0, z: 0, heading: 0, altitude: ALTITUDE, speed: CRUISE, climb: 0, turn: 0, roll: 0, pitch: 0 });

// up: the way up in the sensor's axes (x nose, y left, z top), a unit
// vector; dt s. Changes f. roll: rad, right side down +; pitch: nose up +
export function fly(f, up, dt) {
  dt = clamp(dt, 0, LONGEST_S);
  const [x, y] = up, near = 1 - Math.exp(-RESPONSE * dt);
  // by the wing's and the nose's own tilt: the sensor on its back, no jump
  const bank = tilt(y), nose = tilt(x);
  const down = (LOWEST - f.altitude) * LEVEL_OFF, high = (HIGHEST - f.altitude) * LEVEL_OFF;
  const asked = push(nose) * CLIMB, climb = clamp(asked, down, high), lean = QUICKEST / DEG * dt;
  f.roll += clamp(gently(bank, MOST_BANK) / DEG - f.roll, -lean, lean);
  f.pitch += clamp(gently(nose, MOST_NOSE) * (asked ? climb / asked : 1) / DEG - f.pitch, -lean, lean);
  f.turn += (push(bank) * TURN - f.turn) * near;
  f.climb = clamp(f.climb + (climb - f.climb) * near, down, high);
  f.altitude += f.climb * dt;
  f.heading = (f.heading + f.turn * dt) % (2 * Math.PI);
  f.x += Math.cos(f.heading) * f.speed * dt;
  f.z += Math.sin(f.heading) * f.speed * dt;
  return f;
}
