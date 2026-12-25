/**
 * Makes the pictures that go with the page, from the page itself: app icons from
 * public/favicon.svg, and the preview for shared links, half drawing and half watch.
 *
 *   npm run images
 */
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { readFileSync } from 'node:fs';

const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

const icon = `data:image/svg+xml;base64,${readFileSync('public/favicon.svg').toString('base64')}`;
/** `fill` is the share of the square taken by the watch. Icons that get cut to a shape need room and a background. */
async function draw(file, size, fill, background) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:${background}"><img src="${icon}" style="width:${fill * 100}%">`);
  await page.waitForFunction(() => document.images[0].complete);
  await page.screenshot({ path: `public/${file}`, omitBackground: background === 'transparent' });
  await page.close();
}
async function preview() {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  // Keep the drawing on the left half instead of letting it fade.
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => { document.getElementById('load').remove = () => {}; }));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__app, null, { timeout: 60000 });
  await page.addStyleTag({ content: `#state, #reserve, #modes, #panel, #tip, #leader, #load :is(.arm, .size) { display: none !important; }
    #load.done :is(.paper, canvas) { opacity: 1 !important; transition: none !important; } #load { clip-path: inset(0 50% 0 0); }
    body::after { content: ""; position: fixed; z-index: 6; left: calc(50% - 1px); top: 0; bottom: 0; width: 2px; background: linear-gradient(transparent, #ffecc4 12% 88%, transparent); }` });
  await page.evaluate(() => { const { cam, view } = window.__app; cam.jump({ ...view.watch(), az: 0, el: 0 }); cam.go = () => Promise.resolve(); });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'public/preview.jpg', quality: 86, type: 'jpeg' });
  await page.close();
}
await Promise.all([
  draw('icon-32.png', 32, 1, 'transparent'), draw('icon-192.png', 192, 1, 'transparent'), draw('icon-512.png', 512, 1, 'transparent'),
  draw('icon-mask-512.png', 512, 0.72, '#26342e'), draw('apple-touch-icon.png', 180, 0.84, '#26342e'), preview(),
]);
await browser.close();
await server.close();
