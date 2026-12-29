// The keys as a hand: W A S D by where they are on the board, whatever it
// types, or the arrows. It leans over and back in its own time, so a key is as
// gentle as a sensor. As a
// plane's stick, the owner's choice: W and up push it, nose down; S and down
// pull it, nose up.
const WAYS = { KeyW: [-1, 0], ArrowUp: [-1, 0], KeyS: [1, 0], ArrowDown: [1, 0], KeyA: [0, -1], ArrowLeft: [0, -1], KeyD: [0, 1], ArrowRight: [0, 1] }; // nose, right
const LEAN = Math.sin(28 * Math.PI / 180); // nearly all lib/flight.js takes
const QUICK = 5; // 1/s

// what those four keys type on this keyboard: , A O E on a Dvorak one. Chrome
// and Edge tell; W A S D elsewhere
const LETTERS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
export async function letters(board = globalThis.navigator?.keyboard) {
  const map = await board?.getLayoutMap?.().catch(() => null);
  return LETTERS.map((code) => (map?.get(code) ?? code.at(-1)).toUpperCase());
}

export const steers = (code) => Object.hasOwn(WAYS, code);

export function createKeys() {
  const down = new Set();
  let nose = 0, right = 0;
  return {
    press: (code) => { down.add(code); },
    release: (code) => { down.delete(code); },
    letGo: () => { down.clear(); },
    // the way up in a sensor's axes, held so; dt s
    up(dt) {
      const near = 1 - Math.exp(-QUICK * dt), to = (way) => Math.max(-1, Math.min(1, [...down].reduce((sum, code) => sum + WAYS[code][way], 0))) * LEAN;
      nose += (to(0) - nose) * near;
      right += (to(1) - right) * near;
      return [nose, right, Math.sqrt(1 - nose * nose - right * right)];
    },
  };
}
