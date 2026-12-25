/**
 * Dev helper: runs steps in the real app and takes screenshots.
 * node tools/app.mjs out-dir '[["name","js to run in the page (app = window.__app)", waitMs], …]' [WxH] [scale] [touch]
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [dir, json, size = '1440x900', scale = '1', touch] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.env.FLAGS?.split(' ') ?? [])] });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +scale, hasTouch: !!touch, isMobile: !!touch });
const page = await ctx.newPage();
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 1500)));
page.on('pageerror', (e) => console.log('pageerror', e.message, e.stack?.slice(0, 600)));
const t0 = Date.now();
await page.goto(process.env.URL ?? 'http://localhost:5199/');
await page.waitForFunction(() => window.__app, null, { timeout: 60000 });
console.log('ready after', Date.now() - t0, 'ms');
for (const [name, js, wait = 300] of JSON.parse(json)) {
  const r = await page.evaluate(`(async()=>{const app=window.__app;${js}})()`);
  if (r !== undefined) console.log(name, JSON.stringify(r));
  await page.waitForTimeout(wait);
  if (!name.startsWith('_')) await page.screenshot({ path: `${dir}/${name}.png` });
}
await browser.close();
