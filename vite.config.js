import { appendFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';

// the timing meter's numbers (?perf, components/PerfMeter.vue), posted by the
// page to the dev or preview server it came from: a JSON line each in
// PERF_LOG (i2c.ninja's way)
const PERF_LOG = process.env.PERF_LOG || '/tmp/egret-perf.log';
const MOST_BYTES = 64 * 1024;
function perfLog(req, res, next) {
  if (req.url !== '/__perf' || req.method !== 'POST') return next();
  let body = '';
  req.on('data', (c) => { if (body.length <= MOST_BYTES) body += c; });
  req.on('end', () => {
    try {
      if (body.length > MOST_BYTES) throw new Error('too long');
      appendFileSync(PERF_LOG, `${JSON.stringify({ at: new Date().toISOString(), from: req.socket.remoteAddress, ...JSON.parse(body) })}\n`);
      res.statusCode = 204;
    } catch {
      res.statusCode = 400;
    }
    res.end();
  });
}
const perfLogPlugin = {
  name: 'perf-log',
  configureServer: (server) => { server.middlewares.use(perfLog); },
  configurePreviewServer: (server) => { server.middlewares.use(perfLog); },
};

// one port, the dev server's and the preview's: a browser keeps the
// calibrations by the page's address, so another port would lose them
const PORT = 5180;

export default defineConfig({
  base: './', // at a domain's root, or in a folder of one (GitHub's own address)
  server: { port: PORT, strictPort: true },
  preview: { port: PORT, strictPort: true },
  plugins: [vue(), tailwindcss(), perfLogPlugin],
});
