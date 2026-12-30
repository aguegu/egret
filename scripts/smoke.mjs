// The page in a real browser, headless: serves dist/ (vite preview), connects
// the fake Dart (?fake), lets it go through the six positions, and checks the
// values found are the ones it was made with, that they're kept over a
// reload, and that no error is thrown. Screenshots to SHOTS (default /tmp).
// Seven parts, two at once, each its own browser storage: one calibrates and
// flies, three start calibrated, one flies by the keyboard, one over a city's buildings, one is the live site's, going offline.
//
//   npm run build && npm run smoke      (-- calibrate, places, cities, tour, buildings, keys or offline: one part only)
//   CHROMIUM=/usr/bin/chromium npm run smoke   (playwright-core brings no browser)
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { GYRO, OFFSET, SCALE } from '../src/lib/fakeDart.js';

const CHROMIUM = process.env.CHROMIUM ?? '/usr/bin/chromium';
const SHOTS = process.env.SHOTS ?? '/tmp';
const PHONE = { width: 390, height: 844 };
const WIDE = [['desktop', { width: 1280, height: 720 }], ['phone-sideways', { width: 740, height: 360 }]];

// what calibrating the fake finds, kept as src/lib/store.js keeps it
const SENSOR = { dart: 'FAKE', chip: 'MPU-6050', address: 0x68 };
const SEED = ['egret/calibrations', JSON.stringify({ [`Dart:${SENSOR.dart}|${SENSOR.chip}|${SENSOR.address}`]: { accelOffsetG: OFFSET, accelScale: SCALE, gyroOffsetDps: GYRO, ...SENSOR, savedAt: new Date().toISOString() } })];

const kept = mkdtempSync(join(tmpdir(), 'egret-smoke-'));
process.env.PERF_LOG = join(kept, 'perf.log'); // vite.config.js reads it
const server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: false }, logLevel: 'silent' });
const url = `${server.resolvedUrls.local[0]}?fake=held`;
const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok    ' : 'FAIL  '} ${what} (${(performance.now() / 1000).toFixed(0)} s)`);
  if (!ok) failed++;
};
// a page of its own, and the ways to work it
async function open(seed) {
  const context = await browser.newContext({ viewport: PHONE }), page = await context.newPage(), errors = [];
  if (seed) await page.addInitScript(([k, v]) => { localStorage.setItem(k, v); }, seed);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const connect = () => page.getByRole('button', { name: 'Connect your Dart' }).click();
  const shot = (name) => page.screenshot({ path: `${SHOTS}/egret-${name}.png` });
  const card = page.locator('main'), menu = page.getByRole('button', { name: 'Menu', exact: true });
  const pick = async (name) => {
    await menu.click();
    await page.getByRole('button', { name, exact: true }).click();
  };
  const goTo = async (name) => {
    await menu.click();
    const there = page.getByRole('radio', { name, includeHidden: true }); // picked, the menu closes
    await there.click();
    const came = await page.waitForFunction((e) => e.ariaChecked === 'true', await there.elementHandle(), { timeout: 20000 }).then(() => true, () => false);
    return came && soon(page.locator('.mask'), 'hidden');
  };
  const flip = async (name) => {
    await menu.click();
    await page.getByRole('switch', { name }).click();
    await page.keyboard.press('Escape');
  };
  const soon = (what, state = 'visible') => what.waitFor({ state, timeout: 20000 }).then(() => true, () => false);

  const inSpace = () => page.locator('.space').evaluate((e) => getComputedStyle(e).opacity === '1');
  // the grid's own pixels, between the header and the ring
  const gridSeen = async () => {
    const png = (await page.screenshot({ clip: { x: 0, y: 70, width: PHONE.width, height: 70 } })).toString('base64');
    return page.evaluate(async (data) => {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const g = new OffscreenCanvas(img.width, img.height).getContext('2d');
      g.drawImage(img, 0, 0);
      const px = g.getImageData(0, 0, img.width, img.height).data;
      let lit = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i + 2] > 60) lit++;
      return lit / (px.length / 4);
    }, png);
  };

  // the map: its colours, few; and whether it's turned or moved on
  const map = page.getByLabel(/^Map:/);
  const mapNow = () => map.locator('canvas').evaluate((c) => {
    const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const colours = new Set();
    let sea = 0, sum = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 2] > px[i]) sea++;
      colours.add(px[i] * 65536 + px[i + 1] * 256 + px[i + 2]);
      sum = (sum * 31 + px[i]) % 1000003;
    }
    return { side: c.width, sea: sea / (px.length / 4), sum, colours: colours.size };
  });

  const pose = (n) => page.evaluate((detail) => { dispatchEvent(new CustomEvent('fake-pose', { detail })); }, n);
  const dials = page.getByLabel('Instruments'), altitude = async () => Number((await dials.innerText()).match(/Altitude\s+(\d+)/)?.[1]);
  return { page, errors, connect, shot, card, menu, pick, flip, goTo, soon, inSpace, gridSeen, map, mapNow, pose, dials, altitude };
}
const NUMBERS = 'Your sensor\'s numbers';

async function calibrateAndFly() {
  const { page, errors, connect, shot, card, menu, pick, soon, inSpace, gridSeen, map, mapNow, pose, dials, altitude } = await open();
  await page.goto(url);
  check(await page.title() === 'Meshmass Egret', 'its name in the title');
  check(await soon(page.locator('.mask'), 'hidden'), 'the loading mask goes once it\'s drawn');
  check(await page.getByRole('link', { name: 'What\'s a Dart?' }).getAttribute('href') === 'https://i2c.ninja/dart', 'the card tells what a Dart is');
  await shot('start');
  await connect();
  for (const [i, name] of ['Level', 'Upside down', 'Nose up', 'Nose down', 'Left wing up', 'Right wing up'].entries()) {
    const seen = await page.getByRole('heading', { name, exact: true }).waitFor({ timeout: 20000 }).then(() => true, () => false);
    check(seen, `asks for ${name}`);
    await page.waitForTimeout(700); // the plane turned
    await shot(`pose-${i + 1}`);
    if (i === 0) {
      check(await page.getByLabel('Instruments').isHidden() && await map.isHidden(), 'no instruments, no map while calibrating');
      const lit = await gridSeen();
      check(await inSpace() && lit > 0.02 && lit < 0.7, `calibrating in space, over a grid: ${(lit * 100).toFixed(0)}% of it lines`);
    }
    await pose(i); // the sensor turned so, and held
  }
  check(await soon(page.getByText('All set!')), 'all six recorded');
  await page.waitForTimeout(250);
  await shot('done');
  check(await soon(card, 'hidden'), 'the card goes once it\'s done');
  await page.waitForTimeout(1200); // the plane glided to the middle
  await shot('flying');
  check(!await inSpace(), 'flying in the sky');
  await pose(null);
  const from = await mapNow();
  await page.waitForTimeout(1000);
  const to = await mapNow();
  check(await map.isVisible() && from.side > 80 && from.sum !== to.sum, `the map, moving: ${(to.sea * 100).toFixed(0)}% sea`);
  const first = await altitude();
  check(await dials.isVisible() && /Speed\s+162\s+km\/h/.test(await dials.innerText()) && Math.abs(first - 300) < 60, `the instruments: 162 km/h, ${first} m`);
  check(await page.waitForFunction((a) => Math.abs(Number(document.querySelector('.instruments').innerText.match(/Altitude\s+(\d+)/)[1]) - a) > 5, first, { timeout: 15000 }).then(() => true, () => false), 'nose up or down, the altitude changes');
  // a photo: a file, of the scene's own size, with a sky and the plane in it
  const saving = page.waitForEvent('download', { timeout: 15000 });
  await page.getByRole('button', { name: 'Take a photo' }).click();
  const saved = await saving;
  await saved.saveAs(`${SHOTS}/egret-photo.png`);
  await shot('beside'); // to compare the photo with
  const picture = await page.evaluate(async (data) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), c = document.querySelector('canvas');
    const g = new OffscreenCanvas(img.width, img.height).getContext('2d');
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, img.width, img.height).data;
    // the ground of the attitude indicator, brown as nothing else is; the map's rim
    let orange = 0, brown = 0;
    for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i] - 155) < 4 && Math.abs(px[i + 1] - 107) < 4 && Math.abs(px[i + 2] - 61) < 4) brown++;
    for (let i = 0; i < px.length; i += 4) if (px[i] > 200 && px[i + 1] < 130 && px[i + 2] < 60) orange++;
    return { whole: img.width === c.width && img.height === c.height, orange, brown };
  }, readFileSync(`${SHOTS}/egret-photo.png`).toString('base64'));
  check(/^egret-[\d-]+\.png$/.test(saved.suggestedFilename()) && picture.whole && picture.orange > 200 && picture.brown > 1000, `a photo saved, the plane and the instruments in it: ${saved.suggestedFilename()}`);
  await menu.click();
  await page.waitForTimeout(500);
  check(await page.getByRole('link', { name: 'Egret on GitHub' }).getAttribute('href') === 'https://github.com/aguegu/egret', 'the menu links to GitHub');
  check(await page.getByRole('link', { name: /Make your own game/ }).getAttribute('href') === 'https://github.com/aguegu/egret/blob/main/skills/tilt-game/SKILL.md', 'and to making your own');
  await shot('menu');
  await page.keyboard.press('Escape');
  await pick(NUMBERS);
  const rows = await page.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('td')].map((td) => Number(td.textContent.replace('−', '-')))));
  const near = (a, b, by) => Math.abs(a - b) <= by;
  check(rows.length === 3 && rows.every(([o, s, g], k) => near(o, OFFSET[k], 0.003) && near(s, SCALE[k], 0.003) && near(g, GYRO[k], 0.03)), `finds the fake's own errors: ${JSON.stringify(rows)}`);
  await page.waitForTimeout(500);
  await shot('numbers');
  await page.reload();
  check(await soon(page.getByRole('heading', { name: 'Ready to fly' })), 'the start says no calibration is needed');
  await soon(page.locator('.mask'), 'hidden');
  await shot('known');
  await connect();
  check(await soon(card, 'hidden'), 'kept over a reload: no card, straight to the sky');
  await pick(NUMBERS);
  await page.getByRole('button', { name: 'Forget them' }).click();
  check(await soon(page.getByRole('heading', { name: 'Level' })), 'forgotten when asked: the poses again');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  check(await soon(card, 'hidden'), 'the calibration can be skipped');
  await page.reload();
  await connect();
  check(await soon(card, 'hidden'), 'and isn\'t asked for again');
  await pick('Calibrate');
  check(await soon(page.getByRole('heading', { name: 'Level' })), 'until it\'s wanted');
  await pick('Disconnect');
  check(await soon(page.getByRole('button', { name: 'Connect your Dart' })), 'disconnected from the menu');
  check(!errors.length, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.context().close(); // drawing no more, for the other part's sake
}

async function partAndMeter() {
  const { page, errors, connect, shot, card, menu, pick, flip, goTo, soon, altitude, mapNow } = await open(SEED);
  await page.goto(url);
  await connect();
  check(await soon(card, 'hidden'), 'calibrated before: straight to the sky');
  // the sensor off its connector, and on again
  const part = () => page.evaluate(() => { dispatchEvent(new Event('fake-part')); });
  const warning = page.getByRole('alert').filter({ hasText: 'MPU-6050 not answering' });
  await part();
  check(await soon(warning) && await card.isHidden(), 'the sensor gone: a frame round the display, no card');
  check(await page.locator('.gap-frame').evaluate((e) => {
    const r = e.getBoundingClientRect();
    return r.width === innerWidth && r.height === innerHeight && getComputedStyle(e).boxShadow.includes('inset');
  }), 'the frame is the whole display\'s');
  await shot('gone');
  await page.setViewportSize(WIDE[0][1]);
  await page.waitForTimeout(500);
  await shot('gone-wide');
  const stood = await altitude();
  await page.waitForTimeout(500);
  check(await altitude() === stood, 'the sensor gone, the flight waits');
  await page.setViewportSize(PHONE);
  await part();
  check(await soon(warning, 'hidden'), 'the sensor back: the frame goes');
  await menu.click();
  check(await soon(page.getByText(/^Dart-FAKE · MPU-6050 · [1-9]\d* readings\/s$/)), 'the menu tells the sensor, reading again');
  await page.keyboard.press('Escape');
  await flip('Night');
  await pick('Calibrate again');
  await page.waitForTimeout(700);
  await shot('night');
  await part();
  check(await soon(warning), 'the frame while calibrating too');
  await shot('gone-night');
  await part();
  await soon(warning, 'hidden');
  await page.waitForTimeout(500);
  check(!await page.getByText('far from 1 g').isVisible(), 'and set up again when it\'s back: it reads right');
  await page.getByRole('button', { name: 'Keep the old one' }).click();
  check(await soon(card, 'hidden'), 'the old values kept when asked');
  await pick(NUMBERS);
  for (const [name, size] of WIDE) {
    await page.setViewportSize(size);
    await page.waitForTimeout(500);
    await shot(name);
    check(await page.evaluate(() => {
      const c = document.querySelector('canvas').getBoundingClientRect(), p = document.querySelector('main').getBoundingClientRect();
      return c.width === innerWidth && c.height === innerHeight && p.top >= 0 && p.bottom <= innerHeight && p.right < innerWidth / 2;
    }), `${name}: the scene fills the page, the panel at its left`);
  }
  await page.setViewportSize(PHONE);
  // the hills: off until they're wanted, then kept
  const flat = await mapNow();
  await goTo('Hills');
  await page.waitForTimeout(1500);
  const hilly = await mapNow();
  check(hilly.colours > 3 * flat.colours, `the hills switched on, shaded on the map: ${flat.colours} colours, then ${hilly.colours}`);
  await shot('hills');
  // the timing meter: shown, reading, and tracked by the server
  await page.goto(`${url}&perf`);
  await connect();
  const meter = page.getByLabel('Timing meter', { exact: true });
  check(await meter.getByText(/readings [1-9]/).waitFor({ timeout: 10000 }).then(() => true, () => false), 'the timing meter counts frames and readings');
  await page.waitForTimeout(2500);
  await shot('meter');
  await page.setViewportSize(WIDE[0][1]);
  await page.waitForTimeout(700);
  await shot('wide');
  const lines = readFileSync(process.env.PERF_LOG, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  check(lines.some((l) => l.fps > 0 && l.readings > 0 && l.version && l.page), `its numbers reach the server: ${lines.length} reports`);
  const bad = await page.evaluate(() => fetch('/__perf', { method: 'POST', body: '{nonsense' }).then((r) => r.status));
  check(bad === 400, 'a broken report is refused, the server carries on');
  errors.splice(0, errors.length, ...errors.filter((e) => !/status of 400/.test(e))); // the one just made
  await menu.click();
  check(await page.getByRole('radio', { name: 'Hills' }).getAttribute('aria-checked') === 'true', 'the hills kept over a reload');
  await page.keyboard.press('Escape');
  await flip('Timing meter');
  check(await meter.isHidden(), 'the menu switches the meter off');
  check(!errors.length, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.context().close(); // drawing no more, for the other parts' sake
}

// the switch for a city's buildings: over a city only, off at first
async function buildings() {
  const { page, errors, connect, shot, card, menu, flip, goTo, soon, altitude } = await open(SEED);
  await page.setViewportSize({ width: 360, height: 480 });
  const asked = [], mask = page.locator('.mask'), tall = page.getByRole('switch', { name: '3D buildings', includeHidden: true });
  page.on('request', (r) => { if (r.url().endsWith('.blocks')) asked.push(r.url()); });
  const isOn = async () => await tall.getAttribute('aria-checked') === 'true';
  await page.goto(url);
  await connect();
  await soon(card, 'hidden');
  check(await tall.count() === 0, 'no switch for buildings over the islands');
  check(await goTo(/Shanghai/) && !await isOn() && !asked.length, 'over Shanghai it\'s there, off, and no buildings are fetched');
  await flip('3D buildings');
  check(await page.waitForFunction((e) => e.ariaChecked === 'true', await tall.elementHandle(), { timeout: 30000 }).then(() => true, () => false) && await soon(mask, 'hidden'), 'switched on, the buildings come');
  await page.waitForTimeout(1500);
  check(await altitude() > 60, `the plane above them: ${await altitude()} m`);
  await shot('buildings');
  await menu.click();
  check(await page.getByText(/GHS-BUILT-H/).isVisible(), 'their heights credited');
  await page.keyboard.press('Escape');
  await page.reload();
  check(await soon(mask, 'hidden') && await isOn(), 'kept over a reload');
  await flip('3D buildings');
  check(!await isOn() && await mask.isHidden(), 'switched off, the flat map at once');
  await page.waitForTimeout(500);
  await shot('buildings-off');
  check(!errors.length, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.context().close();
}

async function cities() {
  const { page, errors, connect, shot, card, menu, flip, goTo, soon, altitude, mapNow } = await open(SEED);
  await page.setViewportSize({ width: 360, height: 480 }); // small, as it's much to draw without a graphics card
  // to hear it: how loud, and the music's own player
  await page.addInitScript(() => {
    const join = AudioNode.prototype.connect, Player = window.Audio;
    window.Audio = function (...a) { return (window.tune = new Player(...a)); };
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode) join.call(this, window.ear ??= new AnalyserNode(this.context, { fftSize: 32768 }));
      return join.call(this, to, ...rest);
    };
    window.loudest = () => {
      const heard = new Float32Array(window.ear.fftSize);
      window.ear.getFloatTimeDomainData(heard);
      return Math.max(...heard.map(Math.abs));
    };
  });
  await page.goto(url);
  await connect();
  check(await soon(card, 'hidden'), 'calibrated before: straight to the sky');
  const plays = () => page.waitForFunction(() => window.tune.currentTime > 0.2 && !window.tune.paused, null, { timeout: 10000 }).then(() => true, () => false);
  check(await plays(), 'the music plays');
  await flip('Music');
  check(await page.waitForFunction(() => window.tune.paused, null, { timeout: 10000 }).then(() => true, () => false), 'and stops when switched off');
  await page.waitForTimeout(800);
  const engine = await page.evaluate(() => window.loudest());
  await flip('Sound');
  await page.waitForTimeout(3000);
  const quiet = await page.evaluate(() => window.loudest());
  check(engine > 0.01 && engine < 0.5 && quiet < 0.001, `the engine and the wind heard, silent when switched off: ${engine.toFixed(3)}, then ${quiet.toFixed(5)}`);
  await flip('Sound');
  await flip('Music');
  check(await plays(), 'the music again when switched on');
  const wild = await mapNow();
  // held up on its way, then refused, then let through
  let letGo;
  const mask = page.locator('.mask'), held = new Promise((r) => { letGo = r; });
  await page.route('**/fuzhou.city', async (route) => { await held; await route.abort(); });
  await menu.click();
  await page.getByRole('radio', { name: /Fuzhou/ }).click();
  check(await soon(mask.getByText('Loading Fuzhou 福州…')) && await page.getByRole('dialog').isHidden(), 'a mask while Fuzhou is on its way, the menu gone');
  await page.waitForTimeout(500);
  await shot('loading');
  letGo();
  check(await soon(mask.getByText('Fuzhou 福州 didn\'t come')), 'it says so when it doesn\'t come');
  await page.waitForTimeout(300);
  await shot('not-come');
  await mask.getByRole('button', { name: 'Stay over Islands' }).click();
  check(await soon(mask, 'hidden'), 'and stays over the islands when asked');
  await page.unroute('**/fuzhou.city');
  errors.splice(0, errors.length, ...errors.filter((e) => !/ERR_FAILED/.test(e))); // the one just refused
  check(await goTo(/Fuzhou/), 'Fuzhou comes when picked');
  await page.waitForTimeout(3000);
  const streets = await mapNow();
  check(streets.colours > 1000 && streets.sum !== wild.sum && /^\d+$/.test(String(await altitude())), `flying over it, its streets on the map: ${streets.colours} colours`);
  check(await page.getByText('© OpenStreetMap contributors, Overture Maps').isVisible(), 'the map data credited');
  await shot('fuzhou');
  check(!errors.length, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.context().close();
}

// from one city to the next, by night
async function tour() {
  const { page, errors, connect, shot, card, flip, goTo, soon, mapNow } = await open(SEED);
  await page.setViewportSize({ width: 360, height: 480 });
  await page.goto(url);
  await connect();
  await soon(card, 'hidden');
  await flip('Night');
  let was = await mapNow();
  for (const [name, file] of [[/Shanghai/, 'shanghai'], [/Guangzhou/, 'guangzhou'], [/Fuzhou/, 'fuzhou']]) {
    const came = await goTo(name);
    await page.waitForTimeout(2000);
    const now = await mapNow();
    check(came && now.colours > 1000 && now.sum !== was.sum, `${file} comes when picked, its own streets on the map: ${now.colours} colours`);
    if (file !== 'fuzhou') await shot(file);
    was = now;
  }
  // started there: the scene itself drawn, not just the page's sky behind it
  await page.reload();
  await connect();
  await page.waitForTimeout(3500);
  const png = (await page.screenshot({ clip: { x: 0, y: 130, width: 360, height: 190 } })).toString('base64');
  const seen = await page.evaluate(async (data) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const g = new OffscreenCanvas(img.width, img.height).getContext('2d');
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, img.width, img.height).data, colours = new Set();
    for (let i = 0; i < px.length; i += 4) colours.add(px[i] * 65536 + px[i + 1] * 256 + px[i + 2]);
    return colours.size;
  }, png);
  check(seen > 1000, `Fuzhou kept, and drawn when started there: ${seen} colours`);
  await shot('fuzhou-kept');
  check(!errors.length, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.context().close(); // drawing no more, for the other part's sake
}

// no Dart, no calibration: the keyboard
async function byKeyboard() {
  const { page, errors, shot, card, menu, pick, goTo, soon, dials, altitude } = await open();
  // a Dvorak board
  await page.addInitScript(() => { navigator.keyboard.getLayoutMap = async () => new Map([['KeyW', ','], ['KeyA', 'a'], ['KeyS', 'o'], ['KeyD', 'e']]); });
  await page.goto(url);
  await soon(page.locator('.mask'), 'hidden');
  await page.keyboard.press('ArrowRight');
  check(await card.isVisible() && await card.getByText(/keyboard/i).count() === 0, 'the card is the Dart\'s: no keyboard on it, nor started by a key');
  await menu.click();
  check((await page.getByRole('dialog').locator('kbd').allInnerTexts()).join(' ') === ', A O E', 'the menu offers it, by the letters on this board');
  await page.waitForTimeout(400);
  await shot('dvorak');
  await page.getByRole('button', { name: 'Fly with the keyboard' }).click();
  const until = (what, arg) => page.waitForFunction(what, arg, { timeout: 15000 }).then(() => true, () => false);
  const moved = ([from, way]) => (Number(document.querySelector('.instruments').innerText.match(/Altitude\s+(\d+)/)[1]) - from) * way > 5; // m
  await page.keyboard.down('ArrowRight');
  check(await soon(card, 'hidden') && await dials.isVisible(), 'picked, and it flies');
  await page.waitForTimeout(1200);
  await shot('keys');
  await page.keyboard.up('ArrowRight');
  let was = await altitude();
  await page.keyboard.down('s');
  check(await until(moved, [was, 1]), 'S pulls the stick: it climbs');
  await page.keyboard.up('s');
  await page.waitForTimeout(1500);
  was = await altitude();
  await page.keyboard.down('ArrowUp');
  check(await until(moved, [was, -1]), 'up pushes it: it goes down');
  await page.keyboard.press('Space');
  const paused = page.getByText('Paused', { exact: true });
  check(await soon(paused), 'Space pauses');
  await page.waitForTimeout(300);
  was = await altitude();
  await page.waitForTimeout(1000);
  check(await altitude() === was, 'paused, the flight waits, a key held or not');
  await shot('paused');
  await page.keyboard.press('Space');
  check(await soon(paused, 'hidden') && await until(moved, [was, -1]), 'and goes on after');
  await page.keyboard.up('ArrowUp');
  // the button last clicked isn't Space's to press
  let photos = 0;
  page.on('download', () => { photos++; });
  const saving = page.waitForEvent('download', { timeout: 15000 });
  await page.getByRole('button', { name: 'Take a photo' }).click();
  await saving;
  await page.keyboard.press('Space');
  check(await soon(paused), 'Space pauses after a photo too');
  await page.waitForTimeout(1000);
  check(photos === 1, 'and takes no other');
  await page.getByRole('button', { name: 'Fly on' }).click();
  check(await soon(paused, 'hidden'), 'a button to fly on');
  await menu.click();
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  check(await paused.isHidden(), 'in the menu the keys are the menu\'s');
  await pick('Pause');
  check(await soon(paused), 'paused from the menu');
  check(await goTo('Hills') && await paused.isHidden() && await dials.isVisible(), 'elsewhere: flying on, by the keyboard still');
  await pick('Back to the start');
  check(await soon(card) && await dials.isHidden(), 'back to the start');
  await pick('Fly with the keyboard');
  check(await soon(card, 'hidden'), 'and off again');
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Back to the start' }).click();
  check(await soon(card) && await paused.isHidden(), 'back to the start from the pause too');
  await page.getByRole('button', { name: 'Connect your Dart' }).click();
  check(await soon(page.getByRole('heading', { name: 'Level' })), 'a Dart connected after');
  await page.keyboard.press('ArrowLeft');
  check(await card.isVisible() && await dials.isHidden(), 'the keys are nothing to its calibration');
  check(!errors.length, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.context().close();
}

// The service worker registers on the live site's name only (src/lib/pwa.js):
// a server and a browser of its own, reached by that name; then the server's
// stopped, so nothing at all can come from it.
async function offline() {
  const LIVE = 'egret.i2c.ninja';
  const live = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: false, allowedHosts: [LIVE] }, logLevel: 'silent' });
  const site = `http://${LIVE}:${live.httpServer.address().port}`;
  const own = await chromium.launch({ executablePath: CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--host-resolver-rules=MAP ${LIVE} 127.0.0.1`, `--unsafely-treat-insecure-origin-as-secure=${site}`] });
  try {
    const page = await own.newPage({ viewport: { width: 360, height: 480 } }), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const mask = page.locator('.mask'), soon = (what, state = 'visible') => what.waitFor({ state, timeout: 30000 }).then(() => true, () => false);
    const credit = page.getByRole('link', { name: '© OpenStreetMap contributors' }); // over a city
    const pick = async (name) => {
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await page.getByRole('radio', { name }).click();
    };
    await page.goto(`${site}/`);
    check(await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 20000 }).then(() => true, () => false), 'the service worker takes the page');
    const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    check(await page.evaluate(() => navigator.serviceWorker.controller.scriptURL) === `${site}/sw.js?v=${version}`, 'this release\'s own');
    const wanted = await page.evaluate(async () => {
      const at = document.querySelector('link[rel=manifest]').href, m = await (await fetch(at)).json();
      const icons = await Promise.all(m.icons.map(async (i) => { const b = await createImageBitmap(await (await fetch(new URL(i.src, at))).blob()); return `${b.width}x${b.height}` === i.sizes; }));
      return { name: m.name, icons };
    });
    check(wanted.name === 'Meshmass Egret' && wanted.icons.length === 3 && wanted.icons.every(Boolean), 'its manifest, and the icons it tells of');
    await soon(mask, 'hidden');
    await pick(/Shanghai/);
    check(await soon(credit) && await soon(mask, 'hidden'), 'Shanghai visited, online');
    const whole = await page.evaluate(async () => (await (await fetch('sounds/music.mp3')).arrayBuffer()).byteLength); // as keepWhole() does once it plays
    await page.waitForTimeout(500);
    await new Promise((done) => {
      live.httpServer.close(done);
      live.httpServer.closeAllConnections();
    });
    await page.reload();
    check(await soon(page.getByRole('heading', { name: 'Pre-flight check' })) && await soon(credit) && await soon(mask, 'hidden'), 'offline: it opens, over Shanghai as it was left');
    await page.screenshot({ path: `${SHOTS}/egret-offline.png` });
    const piece = await page.evaluate(async () => {
      const r = await fetch('sounds/music.mp3', { headers: { range: 'bytes=1000-1999' } });
      return { status: r.status, size: (await r.arrayBuffer()).byteLength };
    });
    check(whole > 1e6 && piece.status === 206 && piece.size === 1000, 'offline: the music, in parts as a player asks for it');
    await pick(/Guangzhou/);
    check(await soon(mask.getByText('Guangzhou 广州 didn\'t come')), 'offline: a city never visited can\'t come, and it says so');
    await mask.getByRole('button', { name: 'Stay over' }).click();
    await soon(mask, 'hidden');
    await pick('Hills');
    check(await soon(credit, 'hidden') && await soon(mask, 'hidden'), 'offline: the hills');
    check(!errors.length, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  } finally {
    await own.close();
    if (live.httpServer.listening) await new Promise((done) => live.httpServer.close(done));
  }
}

const PARTS = { calibrate: calibrateAndFly, places: partAndMeter, cities, tour, buildings, keys: byKeyboard, offline };
const AT_ONCE = 2; // it's much to draw without a graphics card
const parts = PARTS[process.argv[2]] ? [PARTS[process.argv[2]]] : Object.values(PARTS);
try {
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let part = parts.shift(); part; part = parts.shift()) await part().catch((e) => check(false, `stopped: ${e.stack}`));
  }));
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
  rmSync(kept, { recursive: true });
}
process.exit(failed ? 1 : 0);
