// The site in a real browser, headless: serves dist/ (vite preview), opens
// the home page, then flies over every city with ?fake: by the arrow keys,
// then by the fake sensor, by day and by night; fails on any page error, or
// an egret that doesn't move. Then, as the live site, that it works offline
// once visited (the PWA). Screenshots to SHOTS (default /tmp).
//
//   npm run build && npm run smoke
//   npm run smoke -- pages     (or offline: one half)
//   CHROMIUM=/usr/bin/chromium npm run smoke   (playwright-core brings no browser)
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { CITIES } from '../cities/index.js';

const CHROMIUM = process.env.CHROMIUM ?? '/usr/bin/chromium';
const SHOTS = process.env.SHOTS ?? '/tmp';
const RUN_MS = 2000;
const LOAD_MS = 40000;
const LIVE_HOST = 'egret.i2c.ninja'; // any *.i2c.ninja: where lib/pwa.js registers
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

const server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: false, allowedHosts: [LIVE_HOST] }, logLevel: 'silent' });
const base = server.resolvedUrls.local[0].replace(/\/$/, '');
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok    ' : 'FAIL  '} ${what}`);
  if (!ok) failed++;
};
const flown = (page) => page.waitForSelector('canvas[data-flown]', { timeout: LOAD_MS }).then((c) => c.getAttribute('data-flown'), () => null);

async function pages() {
  const browser = await chromium.launch({ executablePath: CHROMIUM, args: GL });
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`${base}/`);
    const cards = await page.locator('main a').allTextContents();
    for (const c of CITIES) check(cards.some((t) => t.includes(c.name)), `home lists ${c.name}`);
    await page.screenshot({ path: `${SHOTS}/egret-home.png` });
    for (const c of CITIES) {
      await page.goto(`${base}/${c.slug}?fake`);
      const from = await flown(page);
      check(from !== null, `/${c.slug} opens and draws`);
      await page.keyboard.down('ArrowRight');
      // without a graphics card the first frames can take seconds
      const flies = await page.waitForFunction((was) => document.querySelector('canvas').dataset.flown !== was, from, { timeout: LOAD_MS }).then(() => true, () => false);
      await page.waitForTimeout(RUN_MS);
      await page.keyboard.up('ArrowRight');
      check(flies, `/${c.slug}: the egret flies`);
      await page.getByRole('button', { name: 'Connect a sensor' }).click();
      const running = await page.getByText(/readings\/s/).waitFor({ timeout: 15000 }).then(() => true, () => false);
      check(running, `/${c.slug} reads the fake sensor`);
      await page.waitForTimeout(RUN_MS);
      await page.screenshot({ path: `${SHOTS}/egret-${c.slug}.png` });
      await page.getByRole('button', { name: 'Switch to night' }).click();
      await page.waitForTimeout(RUN_MS);
      await page.screenshot({ path: `${SHOTS}/egret-${c.slug}-night.png` });
    }
    check(!errors.length, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  } finally {
    await browser.close();
  }
}

async function offline() {
  const site = `http://${LIVE_HOST}:${new URL(base).port}`;
  const browser = await chromium.launch({
    executablePath: CHROMIUM,
    args: [...GL, `--host-resolver-rules=MAP ${LIVE_HOST} 127.0.0.1`, `--unsafely-treat-insecure-origin-as-secure=${site}`],
  });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${site}/`);
    const controlled = await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 20000 }).then(() => true, () => false);
    check(controlled, 'the service worker installs and takes the page');
    await context.setOffline(true);
    await page.reload();
    check(await page.locator('main a', { hasText: CITIES[0].name }).isVisible(), 'offline: the home page opens');
    await page.goto(`${site}/${CITIES[0].slug}`);
    check(await flown(page) !== null, `offline: /${CITIES[0].slug} opens and draws`);
  } finally {
    await browser.close();
  }
}

const only = process.argv[2]; // pages or offline: just that half
try {
  if (only !== 'offline') await pages();
  if (only !== 'pages') await offline();
} finally {
  await new Promise((resolve) => server.httpServer.close(resolve));
}
process.exit(failed ? 1 : 0);
