// How the plane flies: plain numbers, no drawing. The hand's feel is
// Schematik Skyflight's (the plane held just as the sensor is; nothing under
// a small tilt, all of it at 30 degrees, eased), written anew; here a bank
// turns the plane, instead of sliding it along a course.
// x, z: metres, in the scene's axes; heading: rad, 0 along +x, turning right +
export const CRUISE = 45; // m/s
export const ALTITUDE = 300; // m, to begin with
export const LOWEST = 40, HIGHEST = 1000; // m
const STILL = 1.2, FULL = 30; // degrees of tilt
const TURN = 0.45; // rad/s, all of it
const CLIMB = 18; // m/s
const RESPONSE = 4.5; // 1/s
const LEVEL_OFF = 0.8; // 1/s: how it nears the lowest and the highest
const LONGEST_S = 0.1; // a frame held up longer than this isn't made up for

const DEG = 180 / Math.PI;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const tilt = (g) => Math.asin(clamp(g, -1, 1)) * DEG;
const push = (deg) => Math.sign(deg) * clamp((Math.abs(deg) - STILL) / (FULL - STILL), 0, 1);

export const takeOff = () => ({ x: 0, z: 0, heading: 0, altitude: ALTITUDE, speed: CRUISE, climb: 0, turn: 0, roll: 0, pitch: 0 });

// up: the way up in the sensor's axes (x nose, y left, z top), a unit
// vector; dt s. Changes f. roll: rad, right side down +; pitch: nose up +
export function fly(f, up, dt) {
  dt = clamp(dt, 0, LONGEST_S);
  const [x, y, z] = up, near = 1 - Math.exp(-RESPONSE * dt);
  f.roll = Math.atan2(y, z);
  f.pitch = Math.asin(clamp(x, -1, 1));
  // by the wing's and the nose's own tilt: on its back or its tail, no jump
  f.turn += (push(tilt(y)) * TURN - f.turn) * near;
  f.climb += (push(tilt(x)) * CLIMB - f.climb) * near;
  f.climb = clamp(f.climb, (LOWEST - f.altitude) * LEVEL_OFF, (HIGHEST - f.altitude) * LEVEL_OFF);
  f.altitude += f.climb * dt;
  f.heading = (f.heading + f.turn * dt) % (2 * Math.PI);
  f.x += Math.cos(f.heading) * f.speed * dt;
  f.z += Math.sin(f.heading) * f.speed * dt;
  return f;
}
