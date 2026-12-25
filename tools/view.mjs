/** Dev helper: node tools/view.mjs out-dir '[{"name":"front","eye":[0,0,80]}]' — needs a dev server on :5199. */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [dir, json, size = '1100x1000'] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 1500)));
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(process.env.URL ?? 'http://localhost:5199/');
await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
for (const v of JSON.parse(json)) {
  const info = await page.evaluate((o) => window.__dev.shot(o), v);
  await page.screenshot({ path: `${dir}/${v.name}.png` });
  if (process.env.INFO) console.log(v.name, JSON.stringify(info));
}
await browser.close();
