// MIT License, (c) 2026 aGuegu, https://github.com/aguegu/egret/tree/main/skills/tilt-game
//
// A sensor held in the hand, as a game's controls: an MPU-6050 (or MPU-6500)
// on a Dart, over Bluetooth; the keyboard when there's none.
//
//   const tilt = createTilt({ onState: (state, error) => { … } });
//   button.onclick = () => tilt.connect();   // from a click: browsers insist
//   const { nose, right } = tilt.read(dt);   // each frame, dt s; -1 to 1
//
// nose +1: the sensor's far edge up, as a stick pulled back. right +1: its
// right side down. Sensor: chip up, X arrow away from the player, Y to the left.
import { Mpu6050, Mpu6500 } from 'atiic';
import Dart, { BLE_REQUEST } from 'atiic/adapters/dart';

const SCL_HZ = 400000, SAMPLE_MS = 16, REG_WHO_AM_I = 0x75;
const STILL_DEG = 1.5, FULL_DEG = 30; // nothing under the one, all of it at the other
const TRUST_S = 0.5; // how long the gyro's believed over gravity
const CARRY_S = 0.12; // carried on at its last turning between readings: the link stalls some 0.1 s
const GAP_S = 0.25; // longer without one: start again
const KEYS_PER_S = 5; // how quickly a key leans over
const WAYS = { KeyW: [-1, 0], ArrowUp: [-1, 0], KeyS: [1, 0], ArrowDown: [1, 0], KeyA: [0, -1], ArrowLeft: [0, -1], KeyD: [0, 1], ArrowRight: [0, 1] };

const DEG = 180 / Math.PI;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const unit = (v) => { const n = Math.hypot(...v) || 1; return v.map((c) => c / n); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const eased = (deg) => Math.sign(deg) * clamp((Math.abs(deg) - STILL_DEG) / (FULL_DEG - STILL_DEG), 0, 1);

// which way is up, in the sensor's axes: the gyro for the quick part, gravity
// to keep it from drifting. The accelerometer alone would shake with the hand
export class Upright {
  up = null;
  rate = [0, 0, 0]; // rad/s

  // accel g, gyro deg/s, dt s since the last
  feed(accel, gyro, dt) {
    this.rate = gyro.map((g) => g / DEG);
    if (!this.up || dt > GAP_S) this.up = unit(accel);
    else {
      const turned = this.after(dt), k = dt / (TRUST_S + dt), pull = unit(accel);
      this.up = unit(turned.map((v, i) => v + (pull[i] - v) * k));
    }
  }

  after(s) {
    const turn = cross(this.up, this.rate);
    return unit(this.up.map((v, i) => v + turn[i] * s));
  }
}

async function openDart() {
  if (!globalThis.navigator?.bluetooth) throw new Error('No Web Bluetooth here: use Chrome or Edge, over HTTPS or localhost');
  const device = await navigator.bluetooth.requestDevice(BLE_REQUEST);
  return new Dart(device).open(SCL_HZ);
}

export function createTilt({ onState = () => {}, openBus = openDart, page = globalThis } = {}) {
  const upright = new Upright(), down = new Set(), hand = [0, 0];
  let bus = null, run = 0, readAt = 0, level = [0, 0];
  const angles = () => {
    const [x, y] = upright.after(clamp((performance.now() - readAt) / 1000, 0, CARRY_S));
    return [x, y].map((v) => Math.asin(clamp(v, -1, 1)) * DEG);
  };

  page.addEventListener?.('keydown', (e) => {
    if (!WAYS[e.code] || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); // the page doesn't scroll
    down.add(e.code);
  });
  page.addEventListener?.('keyup', (e) => { down.delete(e.code); });
  page.addEventListener?.('blur', () => { down.clear(); });

  async function disconnect(error) {
    run++;
    const was = bus;
    bus = null;
    upright.up = null;
    onState('idle', error);
    await was?.close().catch(() => {});
  }

  async function connect() {
    const mine = ++run;
    onState('connecting');
    try {
      const opened = await openBus();
      if (mine !== run) { await opened.close(); return; }
      bus = opened;
      bus.device?.addEventListener('gattserverdisconnected', () => { if (mine === run) disconnect(new Error('The Dart disconnected')); });
      const address = (await bus.scan()).find((a) => Mpu6050.addresses.includes(a));
      if (address === undefined) throw new Error('No MPU-6050 answers: check its wires and power');
      const [who] = await bus.writeRead(address, [REG_WHO_AM_I], 1);
      const Driver = [Mpu6050, Mpu6500].find((d) => d.chip.whoAmI === who);
      if (!Driver) throw new Error(`Not an MPU-6050: it calls itself 0x${who.toString(16)}`);
      const imu = new Driver(bus, address, { recovery: true }); // a loose wire gives null, not an error
      await imu.init('500', '4'); // deg/s, g
      if (mine !== run) return;
      onState('running');
      while (mine === run) {
        const from = performance.now(), m = await imu.measure();
        if (mine !== run) return;
        if (m) {
          const now = performance.now(), { accelerometers: a, gyroscopes: g } = m;
          upright.feed([a.x, a.y, a.z], [g.x, g.y, g.z], (now - readAt) / 1000);
          readAt = now;
        }
        await new Promise((done) => setTimeout(done, Math.max(0, SAMPLE_MS - (performance.now() - from))));
      }
    } catch (e) {
      if (mine === run) await disconnect(e);
    }
  }

  return {
    connect,
    disconnect: () => disconnect(),
    // however it's held now is level: offer it as a button
    setLevel() { if (upright.up) level = angles(); },
    // dt: s since the last frame
    read(dt) {
      if (upright.up) {
        const [nose, right] = angles().map((deg, i) => eased(deg - level[i]));
        return { nose, right, from: 'sensor' };
      }
      for (const way of [0, 1]) {
        const to = clamp([...down].reduce((sum, code) => sum + WAYS[code][way], 0), -1, 1);
        hand[way] += (to - hand[way]) * (1 - Math.exp(-KEYS_PER_S * dt));
      }
      return { nose: hand[0], right: hand[1], from: 'keys' };
    },
  };
}
