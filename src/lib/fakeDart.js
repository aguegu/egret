// A Dart that isn't there, an MPU-6050 at 0x68 on it: ?fake, for trying the
// page without hardware. It answers as atiic's bus does, and is turned
// through the six positions by itself; its sensor is off by OFFSET, SCALE
// and GYRO, which the calibration should find. dispatchEvent(new Event(
// 'fake-part')) takes the sensor off, and once more puts it back.
// ?fake=held: it waits in the last position, and new CustomEvent('fake-pose',
// { detail: n }) turns it on to position n, to wait there; null: by itself again.
export const OFFSET = [0.04, -0.02, 0.07]; // g
export const SCALE = [1.02, 0.98, 1.01];
export const GYRO = [1.2, -0.7, 0.4]; // deg/s

const ADDRESS = 0x68;
const REG_GYRO_CONFIG = 0x1b, REG_ACCEL_CONFIG = 0x1c, REG_DATA = 0x3b, REG_PWR_MGMT_1 = 0x6b, REG_WHO_AM_I = 0x75;
const ASLEEP = 0x40; // PWR_MGMT_1 at power-on, by which atiic knows to set it up again
const ACCEL_LSB_2G = 16384, GYRO_LSB_250 = 131;
const ROUND_TRIP_MS = 1;
const REST_MS = 1700, TURN_MS = 500;
const STEP_MS = REST_MS + TURN_MS;
const NOISE = 0.002;
const UP = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const noise = () => (Math.random() - 0.5) * 2 * NOISE;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const DEG = 180 / Math.PI;

// t ms: the way up in the sensor's axes, and its turning (deg/s), at an even
// rate from one position to the next: the two agree, as a real one's do
export function motion(t) {
  const i = Math.floor(t / (REST_MS + TURN_MS)) % UP.length, part = Math.max(0, t % (REST_MS + TURN_MS) - REST_MS) / TURN_MS;
  const from = UP[i], to = UP[(i + 1) % UP.length];
  if (!part) return { up: from, gyro: [0, 0, 0] };
  const flip = from.every((v, k) => v === -to[k]); // half a turn, about any axis across; else a quarter
  const axis = flip ? [from[1], from[2], from[0]] : cross(from, to), angle = flip ? Math.PI : Math.PI / 2;
  const side = cross(axis, from), a = angle * part;
  return { up: from.map((v, k) => v * Math.cos(a) + side[k] * Math.sin(a)), gyro: axis.map((v) => -v * angle * DEG * 1000 / TURN_MS) };
}

export class FakeDart {
  constructor() {
    this.regs = new Uint8Array(128);
    this.regs[REG_WHO_AM_I] = ADDRESS;
    this.device = new EventTarget();
    this.t = 0; // ms, of its motion
    this.until = Infinity; // and where that waits
    this.readAt = performance.now();
    if (new URLSearchParams(globalThis.location?.search).get('fake') === 'held') this.t = this.until = (UP.length - 1) * STEP_MS;
    globalThis.addEventListener?.('fake-pose', ({ detail }) => {
      this.moved();
      if (detail === null) this.until = Infinity;
      else {
        const all = UP.length * STEP_MS;
        this.until = Math.floor(this.t / all) * all + detail * STEP_MS;
        if (this.until < this.t) this.until += all;
        this.t = Math.max(this.t, this.until - TURN_MS); // straight to the last turn
      }
    });
    this.parted = false;
    globalThis.addEventListener?.('fake-part', () => {
      this.parted = !this.parted;
      this.regs.fill(0, 0, REG_WHO_AM_I); // its power gone, its settings too
      this.regs[REG_PWR_MGMT_1] = ASLEEP;
    });
  }

  // its motion's time, now
  moved() {
    const now = performance.now();
    this.t = Math.min(this.until, this.t + now - this.readAt);
    this.readAt = now;
    return this.t;
  }

  async roundTrip() {
    await delay(ROUND_TRIP_MS);
    if (this.parted) throw new Error('no answer');
  }

  async info() { return { uniqueId: 'FAKE' }; }
  async scan() { await delay(ROUND_TRIP_MS); return [ADDRESS]; }
  async close() {}

  async write(address, [reg, ...data]) {
    await this.roundTrip();
    data.forEach((b, i) => { this.regs[reg + i] = b; });
  }

  async writeRead(address, [reg], n) {
    await this.roundTrip();
    return reg === REG_DATA ? this.data(n) : this.regs.slice(reg, reg + n);
  }

  data(n) {
    const { up, gyro: turning } = motion(this.moved());
    const accel = up.map((v, k) => v * SCALE[k] + OFFSET[k] + noise());
    const gyro = GYRO.map((v, k) => v + turning[k] + noise());
    const aLsb = ACCEL_LSB_2G >> ((this.regs[REG_ACCEL_CONFIG] >> 3) & 3), gLsb = GYRO_LSB_250 / (1 << ((this.regs[REG_GYRO_CONFIG] >> 3) & 3));
    const v = new DataView(new ArrayBuffer(14));
    [...accel.map((a) => a * aLsb), 0, ...gyro.map((g) => g * gLsb)].forEach((w, k) => v.setInt16(2 * k, Math.round(w)));
    return new Uint8Array(v.buffer, 0, n);
  }
}
