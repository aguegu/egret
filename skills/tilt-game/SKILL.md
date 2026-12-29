---
name: tilt-game
description: Build a small 3D browser game steered by a motion sensor held in the hand (an MPU-6050 on a Dart, over Web Bluetooth), or by the keyboard, in the maker's own theme. Use when asked to make a game like Meshmass Egret, a tilt-controlled game, or a flying, sailing, diving or driving game for kids in the browser.
license: MIT
---

# A game you hold in your hand

[Meshmass Egret](https://egret.i2c.ninja) is a little plane flown by tilting a
sensor. This is what making it taught, for a game of **your own**: a submarine,
a dragon, a paper boat, a bee. Take the way of working, not the look.

## 1. Ask first

Before any code, ask the maker, a few at a time, and suggest an answer to each:

- **What are you, and where?** A bee in a garden, a submarine by a reef.
- **What does tilting do?** Left and right, and nose up and down. Say it in a sentence a child understands.
- **What's worth finding?** One surprise beats a hundred things alike.
- **Who plays?** For small children: no crash, no losing, no way to get stuck.
- **What does the sensor hang on?** A Dart over Bluetooth, or nothing yet: the keyboard is enough to begin.

Write the answers at the top of the project's `CLAUDE.md` or `AGENTS.md`; they
settle later choices.

## 2. Begin with this

```
npm create vite@latest my-game -- --template vanilla
cd my-game && npm install three atiic
```

Copy [`tilt.js`](tilt.js) from beside this file into `src/`. It does the
hardware: connects, tells the chip, joins gyro and gravity, falls back to the
keys. A game needs only this:

```js
import { createTilt } from './tilt.js';

const tilt = createTilt({ onState: (state, error) => show(state, error?.message) });
connectButton.onclick = () => tilt.connect(); // only from a click
levelButton.onclick = () => tilt.setLevel(); // "hold it level, and press"

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); // a tab left and come back to doesn't jump
  last = now;
  const { nose, right } = tilt.read(dt); // -1 to 1 each
  move(player, nose, right, dt); // your game's rules
  draw(player);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

**The sensor's way round:** chip up, the X arrow pointing away from the player,
Y to the left. Held level, Z reads +1 g. If up and down feel wrong, ask the
maker which they want: a stick (pull back to climb) or a pointer (push up to
climb). People differ, and it's one sign.

## 3. One small version at a time

Each one runs, is looked at, and is liked before the next:

1. Your player on the screen, tilting as the hand does. Nothing else.
2. It moves through a plain world: a floor or a sea, a sky, mist far away.
3. The rules that keep it safe and gentle.
4. Something worth finding.
5. Sound, a pause, a photo button.
6. Put online; then installed and offline.

Commit each. Keep a `CHANGELOG.md` in words a player understands.

## 4. What makes it feel good

- **Tilt sets how fast it turns, not where it points.** Nothing under about 1.5 degrees, everything at 30, eased between.
- **Ease everything.** `v += (wanted - v) * (1 - Math.exp(-rate * dt))` with a rate of 3 to 6 a second; never set a speed at once. It's the same on a slow screen.
- **Limits are leaned into, never hit.** Near the top, the ground or the world's edge, slow and turn the player back. Look some 10 seconds ahead for hills.
- **The camera follows late**, so a turn is seen: ease its heading too.
- **The world moves, the player stays at the origin.** Big coordinates make a graphics card's numbers shake.
- **Mist hides the end of the world.** Fade the ground into the sky's own colour; nothing should pop up or vanish.
- **Give the eye somewhere to go.** All green is dull. A pink grove behind a hill isn't.
- **Say little.** Few words, big buttons, an answer to every touch.

## 5. What went wrong for us, so it needn't for you

- **Bluetooth needs a click, HTTPS or localhost, and Chrome or Edge** (Bluefy on an iPhone or iPad). Say so on the page when it's missing, and offer the keys.
- **The link stalls about 0.1 s now and then.** `tilt.js` carries the turning on between readings. Never wait for a reading inside a frame.
- **The accelerometer alone shakes**, and the gyro alone drifts. Use both.
- **A sensor's zero is off by a few degrees.** Give a "this is level" button first. Egret has six poses for a proper calibration; add that only if it's missed.
- **A wire comes loose.** Stop the player, say so, carry on when it's back. No error page.
- **Use `event.code` for keys, not `event.key`:** the same places on any layout. Handle Space yourself, or it presses the last button clicked.
- **Sound only starts after a click**; be silent when the page is hidden.
- **Thousands of trees or puffs: one `InstancedMesh`**, only those near. Cap the pixel ratio at 2.
- **Offline:** don't ask a site for its service worker while it's still publishing; a cache in front may keep the "not found". Put the version in its address.

## 6. Test it without the hardware

- Keep the rules (moving, limits, the world's shape) in plain `.js` files with no drawing, and test them with `node --test`: whatever the tilt, it stays in the world.
- `createTilt({ openBus })` takes a pretend bus. Egret's
  [`fakeDart.js`](https://github.com/aguegu/egret/blob/main/src/lib/fakeDart.js) shows what one must answer.
- Open the page in a headless browser, press a key, take a picture, **and look at it**. A test can pass on a blank screen.
- A real sensor in a real hand, before calling it done. Say plainly what hasn't been tried.

## 7. Yours, and honestly so

- Make your own name, player, colours and world. Don't copy Egret's.
- Use only models, sounds and maps whose licence allows it, and credit them in a `CREDITS.md`. No licence means no. **Read [`assets.md`](assets.md) before fetching any**: where to find models, sound effects and music, what each licence asks, and what's better made in code.
- **This folder is MIT**, `tilt.js` too: use it in any game, keeping its notice.
- **The rest of Egret is [PolyForm Noncommercial](https://github.com/aguegu/egret/blob/main/LICENSE)**: read it for ideas; copy from it only within that. [atiic](https://github.com/aguegu/atiic), the sensor's drivers, is MIT.
- A map of a real place has its own terms (OpenStreetMap: credit, and share alike), and some countries regulate publishing maps. Ask the maker first.
- For children: no accounts, no ads, no tracking, nothing sent anywhere.
