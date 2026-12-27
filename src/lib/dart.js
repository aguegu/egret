// A Dart over Bluetooth, as an I2C bus: picked in the browser's chooser and
// opened. (From i2c.ninja's lib/dongle.js, the Bluetooth part.)
import Dart, { BLE_REQUEST } from 'atiic/adapters/dart';

export const hasBluetooth = typeof navigator !== 'undefined' && 'bluetooth' in navigator;

// ?fake: no hardware (lib/fakeDart.js); never on a live site
const isFake = () => new URLSearchParams(location.search).has('fake') && /^(localhost|127\.|10\.|192\.168\.|\[::1\])/.test(location.hostname);
export const canConnect = hasBluetooth || (typeof location !== 'undefined' && isFake());

const failure = (title, detail, e) => Object.assign(new Error(e.message), { title, detail });

export async function openDart(sclHz) {
  if (isFake()) {
    const { FakeDart } = await import('./fakeDart.js');
    return new FakeDart();
  }
  let device;
  try {
    device = await navigator.bluetooth.requestDevice(BLE_REQUEST);
  } catch (e) {
    if (e.name === 'NotFoundError' && /adapter|bluetooth (is )?(off|turned off|not|unavailable)/i.test(e.message)) throw failure('No Bluetooth adapter', 'Turn Bluetooth on, then connect again.', e);
    if (e.name === 'NotFoundError') throw failure('No Dart chosen', 'If none was listed, power it on. It shows as "Dart-XXXX" while nothing else is connected to it.', e);
    throw failure('The Bluetooth chooser failed', 'Web Bluetooth needs HTTPS or localhost, and a Bluetooth adapter.', e);
  }
  try {
    return await new Dart(device).open(sclHz);
  } catch (e) {
    device.gatt?.disconnect();
    throw failure('Connecting to the Dart failed', 'Move it closer, switch it off and on, and connect again.', e);
  }
}
