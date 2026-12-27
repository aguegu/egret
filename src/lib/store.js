// The calibrations, kept in this browser, one per sensor: the Dart it's on
// (its chip ID), the chip and its address, the way i2c.ninja keeps its own.
const KEY = 'egret/calibrations';

const read = () => {
  try {
    const all = JSON.parse(localStorage.getItem(KEY));
    return all && typeof all === 'object' ? all : {};
  } catch {
    return {}; // storage blocked, or not ours
  }
};
const write = (all) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
};
const keyOf = ({ dart, chip, address }) => `Dart:${dart}|${chip}|${address}`;

// flown without calibrating: the readings as they are
export const AS_IT_IS = { accelOffsetG: [0, 0, 0], accelScale: [1, 1, 1], gyroOffsetDps: [0, 0, 0], skipped: true };

export const anyKept = () => Object.keys(read()).length > 0;
export const calibrationFor = (sensor) => read()[keyOf(sensor)] ?? null;

// false when the browser won't keep it
export const saveCalibration = (sensor, values) => write({ ...read(), [keyOf(sensor)]: { ...values, ...sensor, savedAt: new Date().toISOString() } });

export function forgetCalibration(sensor) {
  const all = read();
  delete all[keyOf(sensor)];
  return write(all);
}
