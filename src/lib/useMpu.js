// An MPU-6050 (or MPU-6500) on a Dart, for a page: connect, tell the chip by
// its WHO_AM_I, then read it once a sample period, raw. A sensor that stops
// answering (a magnetic connector parted) is waited for and set up again
// (atiic's recovery option); the Dart itself gone is a failure.
import { onBeforeUnmount, ref } from 'vue';
import { Mpu6050, Mpu6500 } from 'atiic';
import { openDart } from './dart.js';
import { noteReading } from './perf.js';

const DRIVERS = [Mpu6050, Mpu6500];
const SCL_HZ = 400000;
const REG_WHO_AM_I = 0x75;
const SAMPLE_MS = 16; // atiic's sample rate, 62.5 Hz
const RATE_EVERY_MS = 1000;
const GYRO_RANGE = '500', ACCEL_RANGE = '4';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const xyz = ({ x, y, z }) => [x, y, z];

// onReading(t ms, accel g, gyro deg/s)
export function useMpu(onReading) {
  const state = ref('idle'); // idle, connecting, running
  const failure = ref(null); // { title, detail }
  const sensor = ref(null); // { dart, chip, address }
  const rate = ref(0); // readings a second
  const lost = ref(false); // the sensor isn't answering, the Dart is
  let bus = null, mpu = null, generation = 0;

  async function disconnect() {
    generation++;
    const b = bus, m = mpu;
    bus = mpu = null;
    state.value = 'idle';
    rate.value = 0;
    lost.value = false;
    b?.device.removeEventListener('gattserverdisconnected', onGone);
    await m?.sleep().catch(() => {}); // gone already
    await b?.close().catch(() => {});
  }

  function fail(title, detail) {
    failure.value = { title, detail };
    return disconnect();
  }
  const onGone = () => { fail('The Dart disconnected', 'Check it has power and is near, then connect again.'); };

  async function loop(mine) {
    let reads = 0, from = performance.now();
    while (mine === generation) {
      const t0 = performance.now();
      const m = await mpu.measure();
      if (mine !== generation) return;
      lost.value = !m;
      const now = performance.now();
      if (m) {
        reads++;
        noteReading(now);
        onReading(now, xyz(m.accelerometers), xyz(m.gyroscopes));
      }
      if (now - from >= RATE_EVERY_MS) {
        rate.value = Math.round((reads * 1000) / (now - from));
        reads = 0;
        from = now;
      }
      await delay(Math.max(0, SAMPLE_MS - (performance.now() - t0)));
    }
  }

  async function connect() {
    failure.value = null;
    state.value = 'connecting';
    const mine = ++generation;
    try {
      const opened = await openDart(SCL_HZ);
      if (mine !== generation) { await opened.close(); return; } // left meanwhile
      bus = opened;
      bus.device.addEventListener('gattserverdisconnected', onGone);
      const { uniqueId } = await bus.info();
      const address = (await bus.scan()).find((a) => Mpu6050.addresses.includes(a));
      if (address === undefined) { await fail('No MPU-6050 answers', 'Nothing at 0x68 or 0x69: check the sensor\'s wires and power.'); return; }
      const [who] = await bus.writeRead(address, [REG_WHO_AM_I], 1);
      const Driver = DRIVERS.find((d) => d.chip.whoAmI === who);
      if (!Driver) { await fail('Not an MPU-6050', `The chip at 0x${address.toString(16)} calls itself 0x${who.toString(16)}.`); return; }
      mpu = new Driver(bus, address, { recovery: true });
      await mpu.init(GYRO_RANGE, ACCEL_RANGE);
      if (mine !== generation) return;
      sensor.value = { dart: uniqueId, chip: Driver.chip.name, address };
      state.value = 'running';
      loop(mine).catch((e) => { if (mine === generation) fail('Reading the sensor failed', e.message); });
    } catch (e) {
      if (mine === generation) await fail(e.title ?? 'The sensor didn\'t start', e.detail ?? e.message);
    }
  }

  onBeforeUnmount(disconnect);
  return { state, failure, sensor, rate, lost, connect, disconnect };
}
