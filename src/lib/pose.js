// The plane's attitude. Room: up +y, the plane's nose +x when level. A
// position ('+x' .. '-z') is the sensor's axis pointing up; a reading of the
// accelerometer at rest is the way up in the sensor's axes. Neither tells the
// heading, so that's chosen: for a position, the plane's top towards the
// eye; for a reading, the heading nearest the position asked for.
import { Euler, Quaternion, Vector3 } from 'three';

const UP = new Vector3(0, 1, 0);
const ASKEW = 0.6; // rad off face-on, so it reads as solid

// the sensor's axes (x nose, y left wing, z top) in the model's
export const toModel = ([x, y, z]) => new Vector3(x, z, -y);

export function poseOf([sign, axis], eye) {
  const up = toModel(['x', 'y', 'z'].map((a) => (a === axis ? (sign === '+' ? 1 : -1) : 0)));
  if (axis === 'z') return new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), sign === '+' ? 0 : Math.PI);
  const q = new Quaternion().setFromUnitVectors(up, UP);
  const top = new Vector3(0, 1, 0).applyQuaternion(q);
  return q.premultiply(new Quaternion().setFromAxisAngle(UP, Math.atan2(eye.x, eye.z) + ASKEW - Math.atan2(top.x, top.z)));
}

// accel (g), near the pose q
export function poseFrom(accel, q) {
  const up = toModel(accel).normalize().applyQuaternion(q);
  return new Quaternion().setFromUnitVectors(up, UP).multiply(q);
}

// flying: heading (turning right +), pitch (nose up +), roll (right side down +), rad
export const poseFlying = ({ heading, pitch, roll }) => new Quaternion().setFromEuler(new Euler(roll, -heading, pitch, 'YZX'));
