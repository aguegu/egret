// The page in a real browser, headless: serves dist/ (vite preview), connects
// the fake Dart (?fake), lets it go through the six positions, and checks the
// values found are the ones it was made with, that they're kept over a
// reload, and that no error is thrown. Screenshots to SHOTS (default /tmp).
//
//   npm run build && npm run smoke
//   CHROMIUM=/usr/bin/chromium npm run smoke   (playwright-core brings no browser)
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { GYRO, OFFSET, SCALE } from '../src/lib/fakeDart.js';

const CHROMIUM = process.env.CHROMIUM ?? '/usr/bin/chromium';
const SHOTS = process.env.SHOTS ?? '/tmp';
const PHONE = { width: 390, height: 844 };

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
  const connect = () => page.getByRole('button', { name: 'Connect a Dart' }).click();
  const shot = (name) => page.screenshot({ path: `${SHOTS}/egret-${name}.png` });
  const done = page.getByRole('heading', { name: 'Calibrated' });

  await page.goto(url);
  await shot('start');
  await connect();
  for (const [i, name] of ['Level', 'Upside down', 'Nose up', 'Nose down', 'Left wing up', 'Right wing up'].entries()) {
    const seen = await page.getByRole('heading', { name: `${i + 1} of 6: ${name}` }).waitFor({ timeout: 20000 }).then(() => true, () => false);
    check(seen, `asks for ${name}`);
    await page.waitForTimeout(700); // the plane turned
    await shot(`pose-${i + 1}`);
  }
  check(await done.waitFor({ timeout: 20000 }).then(() => true, () => false), 'all six recorded');
  const rows = await page.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('td')].map((td) => Number(td.textContent.replace('−', '-')))));
  const near = (a, b, by) => Math.abs(a - b) <= by;
  check(rows.length === 3 && rows.every(([o, s, g], k) => near(o, OFFSET[k], 0.003) && near(s, SCALE[k], 0.003) && near(g, GYRO[k], 0.03)), `finds the fake's own errors: ${JSON.stringify(rows)}`);
  await shot('done');
  await page.reload();
  await connect();
  check(await done.waitFor({ timeout: 10000 }).then(() => true, () => false), 'kept over a reload');
  await page.getByRole('button', { name: 'Switch to night' }).click();
  await page.getByRole('button', { name: 'Calibrate again' }).click();
  await page.waitForTimeout(700);
  await shot('night');
  await page.getByRole('button', { name: 'Keep the old values' }).click();
  check(await done.isVisible(), 'the old values kept when asked');
  await page.getByRole('button', { name: 'Forget' }).click();
  check(await done.isHidden(), 'forgotten when asked');
  check(!errors.length, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
process.exit(failed ? 1 : 0);
