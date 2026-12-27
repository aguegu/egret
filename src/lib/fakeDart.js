// A Dart that isn't there, an MPU-6050 at 0x68 on it: ?fake, for trying the
// page without hardware. It answers as atiic's bus does, and is turned
// through the six positions by itself; its sensor is off by OFFSET, SCALE
// and GYRO, which the calibration should find.
export const OFFSET = [0.04, -0.02, 0.07]; // g
export const SCALE = [1.02, 0.98, 1.01];
export const GYRO = [1.2, -0.7, 0.4]; // deg/s

const ADDRESS = 0x68;
const REG_GYRO_CONFIG = 0x1b, REG_ACCEL_CONFIG = 0x1c, REG_DATA = 0x3b, REG_WHO_AM_I = 0x75;
const ACCEL_LSB_2G = 16384, GYRO_LSB_250 = 131;
const ROUND_TRIP_MS = 1;
const REST_MS = 1700, TURN_MS = 500, TURNING_DPS = 180;
const NOISE = 0.002;
const UP = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const noise = () => (Math.random() - 0.5) * 2 * NOISE;

export class FakeDart {
  constructor() {
    this.regs = new Uint8Array(128);
    this.regs[REG_WHO_AM_I] = ADDRESS;
    this.device = new EventTarget();
    this.t0 = performance.now();
  }

  async info() { return { uniqueId: 'FAKE' }; }
  async scan() { await delay(ROUND_TRIP_MS); return [ADDRESS]; }
  async close() {}

  async write(address, [reg, ...data]) {
    await delay(ROUND_TRIP_MS);
    data.forEach((b, i) => { this.regs[reg + i] = b; });
  }

  async writeRead(address, [reg], n) {
    await delay(ROUND_TRIP_MS);
    return reg === REG_DATA ? this.data(n) : this.regs.slice(reg, reg + n);
  }

  data(n) {
    const t = performance.now() - this.t0, i = Math.floor(t / (REST_MS + TURN_MS)) % UP.length;
    const turning = t % (REST_MS + TURN_MS) > REST_MS;
    const up = turning ? UP[i].map((v, k) => (v + UP[(i + 1) % UP.length][k]) / 2 + 0.4) : UP[i];
    const accel = up.map((v, k) => v * SCALE[k] + OFFSET[k] + noise());
    const gyro = GYRO.map((v) => v + (turning ? TURNING_DPS : 0) + noise());
    const aLsb = ACCEL_LSB_2G >> ((this.regs[REG_ACCEL_CONFIG] >> 3) & 3), gLsb = GYRO_LSB_250 / (1 << ((this.regs[REG_GYRO_CONFIG] >> 3) & 3));
    const v = new DataView(new ArrayBuffer(14));
    [...accel.map((a) => a * aLsb), 0, ...gyro.map((g) => g * gLsb)].forEach((w, k) => v.setInt16(2 * k, Math.round(w)));
    return new Uint8Array(v.buffer, 0, n);
  }
}
