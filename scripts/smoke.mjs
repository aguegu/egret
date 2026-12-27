// The page in a real browser, headless: serves dist/ (vite preview), connects
// the fake Dart (?fake), lets it go through the six positions, and checks the
// values found are the ones it was made with, that they're kept over a
// reload, and that no error is thrown. Screenshots to SHOTS (default /tmp).
//
//   npm run build && npm run smoke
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

const kept = mkdtempSync(join(tmpdir(), 'egret-smoke-'));
process.env.PERF_LOG = join(kept, 'perf.log'); // vite.config.js reads it
const server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: false }, logLevel: 'silent' });
const url = `${server.resolvedUrls.local[0]}?fake`;
const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok    ' : 'FAIL  '} ${what}`);
  if (!ok) failed++;
};
try {
  const page = await browser.newPage({ viewport: PHONE });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const connect = () => page.getByRole('button', { name: 'Connect your Dart' }).click();
  const shot = (name) => page.screenshot({ path: `${SHOTS}/egret-${name}.png` });
  const done = page.getByRole('heading', { name: 'All set!' });

  await page.goto(url);
  check(await page.title() === 'Meshmass Egret', 'its name in the title');
  await shot('start');
  await connect();
  for (const [i, name] of ['Level', 'Upside down', 'Nose up', 'Nose down', 'Left wing up', 'Right wing up'].entries()) {
    const seen = await page.getByRole('heading', { name, exact: true }).waitFor({ timeout: 20000 }).then(() => true, () => false);
    check(seen, `asks for ${name}`);
    await page.waitForTimeout(700); // the plane turned
    await shot(`pose-${i + 1}`);
  }
  check(await done.waitFor({ timeout: 20000 }).then(() => true, () => false), 'all six recorded');
  const rows = await page.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('td')].map((td) => Number(td.textContent.replace('−', '-')))));
  const near = (a, b, by) => Math.abs(a - b) <= by;
  check(rows.length === 3 && rows.every(([o, s, g], k) => near(o, OFFSET[k], 0.003) && near(s, SCALE[k], 0.003) && near(g, GYRO[k], 0.03)), `finds the fake's own errors: ${JSON.stringify(rows)}`);
  await page.waitForTimeout(250);
  await shot('done');
  await page.getByText('The numbers').click();
  await shot('numbers');
  await page.reload();
  await connect();
  check(await done.waitFor({ timeout: 10000 }).then(() => true, () => false), 'kept over a reload');
  await page.getByRole('button', { name: 'Switch to night' }).click();
  await page.getByRole('button', { name: 'Play again' }).click();
  await page.waitForTimeout(700);
  await shot('night');
  await page.getByRole('button', { name: 'Keep the old one' }).click();
  check(await done.isVisible(), 'the old values kept when asked');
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
  await page.getByRole('button', { name: 'Forget it' }).click();
  check(await done.isHidden(), 'forgotten when asked');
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
  await page.getByRole('button', { name: 'Close the timing meter' }).click();
  check(await meter.isHidden(), 'the meter closes');
  check(!errors.length, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
  rmSync(kept, { recursive: true });
}
process.exit(failed ? 1 : 0);
