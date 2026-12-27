// How the sensor is held, for the plane: its readings through Mahony's
// filter (lib/fusion.js), and between two of them carried on at the last
// rate, so a frame needn't wait for the link.
import { Quaternion, Vector3 } from 'three';
import { Mahony, turned } from './fusion.js';

const MAX_STEP_S = 0.25; // a Dart's link stalls some 0.1 s; longer: start again
const CARRY_S = 0.12; // no further than this without a reading
const UP = new Vector3(0, 1, 0);

export class Attitude {
  constructor() {
    this.filter = new Mahony();
    this.restart();
  }

  // level by gravity, the nose forward
  restart() {
    this.filter.restart();
    this.last = null; // ms
    this.heading = null;
  }

  // the nose's way now is forward (gravity can't tell the heading: it creeps)
  forward() { this.heading = null; }

  // t ms, accel [x y z] g, gyro [x y z] deg/s, both corrected
  feed(t, accel, gyro) {
    if (this.last !== null && t - this.last > MAX_STEP_S * 1000) this.restart();
    this.filter.update(accel, gyro, this.last === null ? 0 : (t - this.last) / 1000);
    this.last = t;
  }

  held(now) {
    const s = Math.min(CARRY_S, Math.max(0, (now - this.last) / 1000));
    return turned(this.filter.q, this.filter.rate, s);
  }

  get ready() { return !!this.filter.q; }

  // the way up in the sensor's axes, its shakes gone
  up(now) { return this.filter.up(this.held(now)); }

  // the plane's pose, in the scene's axes (lib/pose.js's toModel)
  pose(now) {
    const [w, x, y, z] = this.held(now), q = new Quaternion(x, z, -y, w);
    this.heading ??= new Quaternion().setFromAxisAngle(UP, -2 * Math.atan2(q.y, q.w));
    return q.premultiply(this.heading);
  }
}
