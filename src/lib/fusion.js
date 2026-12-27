// Mahony's filter, i2c.ninja's lib/fusion.js without its compass: the
// attitude as a quaternion q = [w, x, y, z] turning the sensor's axes (x the
// nose, y left, z up) into the room's (z up). Each step the gyro turns it;
// the error between where gravity says up is and where q says it is (their
// cross product) is added to the gyro: kp of it now, and ki of it summed over
// time, which settles where it cancels the gyro's offset, on the axes gravity
// sees. The sum is capped so a long shake can't wind it up.
// Mahony, Hamel, Pflimlin, 2008: https://doi.org/10.1109/TAC.2008.923738
const RAD = Math.PI / 180;
const INTEGRAL_MAX = 10 * RAD; // rad/s
const UPSIDE_DOWN = 1e-6;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => {
  const n = Math.hypot(...v);
  return v.map((c) => c / n);
};

// q turned at rate (rad/s, the sensor's axes) for dt s
export function turned([w, x, y, z], rate, dt) {
  const speed = Math.hypot(...rate), half = speed * dt / 2;
  if (!half) return [w, x, y, z];
  const c = Math.cos(half), [a, b, d] = rate.map((r) => (r / speed) * Math.sin(half));
  return unit([w * c - x * a - y * b - z * d, w * a + x * c + y * d - z * b, w * b - x * d + y * c + z * a, w * d + x * b - y * a + z * c]);
}

export class Mahony {
  constructor(kp = 1, ki = 0.1) {
    this.kp = kp;
    this.ki = ki;
    this.restart();
  }

  restart() {
    this.q = null;
    this.integral = [0, 0, 0]; // rad/s, added to the gyro
    this.rate = [0, 0, 0]; // rad/s, the last reading's, the learned offset off
  }

  // up (the room's z) as the sensor sees it
  up(q = this.q) {
    const [w, x, y, z] = q;
    return [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
  }

  // straight to gravity's tilt, the shortest way there from level
  level(accel) {
    const [x, y, z] = unit(accel);
    this.q = 1 + z < UPSIDE_DOWN ? [0, 1, 0, 0] : unit([1 + z, y, -x, 0]);
  }

  // accel [x y z] g, gyro [x y z] deg/s, dt s since the last
  update(accel, gyro, dt) {
    if (!(Math.hypot(...accel) > 0)) return; // falling: gravity says nothing
    if (!this.q) this.level(accel);
    const e = cross(unit(accel), this.up());
    this.integral = this.integral.map((s, k) => Math.max(-INTEGRAL_MAX, Math.min(INTEGRAL_MAX, s + this.ki * e[k] * dt)));
    const rate = gyro.map((g, k) => g * RAD + this.integral[k]);
    // over the step the rate went from the last reading's to this one's
    this.q = turned(this.q, rate.map((r, k) => (r + this.rate[k]) / 2 + this.kp * e[k]), dt);
    this.rate = rate;
  }
}
