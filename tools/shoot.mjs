/**
 * Drives the real app in a headless browser with real clicks, checks what
 * happens, and saves screenshots of every mode to shots/.
 *
 *   npm run shots                 all scenarios, three at a time
 *   npm run shots -- crown        only the named ones
 *
 * It starts its own server on a free port and closes it at the end.
 */
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';

const DESK = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const SIDEWAYS = { ...PHONE, viewport: { width: 667, height: 375 } };
const out = 'shots';
mkdirSync(out, { recursive: true });

/** Runs in the page: area of the picture taken by the parts, and overlaps between the boxes on top of it. */
const LAYOUT = `
  const v = a.studio.camera.position.clone(), b = [1e9, 1e9, -1e9, -1e9];
  for (const p of a.world.rig.parts.values()) p.node.traverse((o) => {
    const q = o.isMesh && o.geometry.attributes.position;
    for (let i = 0; q && i < q.count; i += 5) {
      v.fromBufferAttribute(q, i).applyMatrix4(o.matrixWorld).project(a.studio.camera);
      const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight;
      b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
    }
  });
  const box = Object.fromEntries(['state', 'reserve', 'panel', 'modes'].map((k) => [k, document.getElementById(k).getBoundingClientRect()]));
  const cut = (p, q) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom;
  const names = Object.keys(box), over = [];
  names.forEach((m, i) => names.slice(i + 1).forEach((n) => cut(box[m], box[n]) && over.push(m + '/' + n)));
  const parts = { left: b[0], top: b[1], right: b[2], bottom: b[3] };
  return { over, hidden: cut(parts, box.panel) || cut(parts, box.modes), out: b[0] < 0 || b[1] < 0 || b[2] > innerWidth || b[3] > innerHeight, b };`;

const scenarios = {
  async crown({ page, shot, app, check, press, until }) {
    await page.waitForTimeout(2600);
    await shot('1-watch');
    const err = await app('const d = new Date(); const s = d.getHours()*3600 + d.getMinutes()*60 + d.getSeconds() + d.getMilliseconds()/1000; const x = (a.m.handTime - s) % 86400; return Math.abs(x > 43200 ? x - 86400 : x)');
    check('hands show the device time', err < 0.05, err);
    const at = () => app('const p = a.studio.camera.position.clone().set(22.4 + a.m.stemPull*0.75, 0, -2.25).project(a.studio.camera); return [(p.x+1)/2*innerWidth, (1-p.y)/2*innerHeight]');
    const before = await app('return a.m.turns');
    await page.mouse.click(...(await at()));
    await until('winding stops', 'a.m.pendingWind === 0');
    const gain = (await app('return a.m.turns')) - before;
    check('a click on the crown winds the spring', gain > 0.5 && gain < 1, gain);
    await press('Pull out to set the time');
    await until('crown is out', 'a.m.stemPull === 1');
    await press('+1 h');
    await until('hands have moved', 'a.m.pendingSet === 0');
    const ahead = await app('return a.m.handError');
    check('the hands were set one hour ahead', Math.abs(ahead - 3600) < 0.5, ahead);
    await page.waitForTimeout(700);
    await shot('2-setting');
    await press('Match this device');
    await until('hands match', 'a.m.pendingSet === 0');
    await press('Push in');
    await until('crown is in', 'a.m.stemPull === 0');
    check('the hands are back on time', Math.abs(await app('return a.m.handError')) < 0.05);
  },
  async stop({ page, shot, app, check, press, until }) {
    await page.waitForTimeout(1500);
    await press('Inspect');
    await until('pulled apart', 'a.world.explode === 1');
    await page.waitForTimeout(500);
    await shot('3-inspect');
    const L = await app(LAYOUT);
    check('the exploded watch is fully visible', !L.hidden && !L.out && !L.over.length, [L.b, L.over]);
    const hit = await app('const p = a.world.centreOf("ratchetWheel").project(a.studio.camera); return [(p.x+1)/2*innerWidth, (1-p.y)/2*innerHeight]');
    await page.mouse.click(...hit);
    await page.waitForTimeout(300);
    const title = await page.textContent('#panel section:not([hidden]) h2');
    check('a click on a part shows its name', !!title, title);
    await shot('4-part');
    await press('Back');
    await until('together', 'a.world.explode === 0');
    await press('Swing the rotor');
    const t0 = await app('return a.m.turns');
    await page.waitForTimeout(2200);
    check('the swinging rotor winds the spring', (await app('return a.m.turns')) > t0);
    await shot('5-back');
    await press('Escapement');
    await page.waitForTimeout(2200);
    await shot('6-escapement');
    await press('Unwind the spring');
    await until('the watch stopped', '!a.m.running');
    await page.waitForTimeout(1500);
    const lag = await app('return a.m.lagT');
    check('a stopped watch falls behind', lag > 1, lag);
    await press('Inspect');
    await until('back to the watch', '!a.world.pieces && a.state().mode === "watch"');
    await page.waitForTimeout(1300);
    await shot('7-stopped');
    await app('a.m.wind(14)');
    await until('back on time', 'a.m.running && Math.abs(a.m.handError) < 0.001 && !a.m.catch && a.m.lagT % 60 < 0.001', 25000);
    check('after winding the watch is back on time', true);
  },
  async parts({ page, shot, app, check, press, until }) {
    await page.waitForTimeout(1500);
    await press('Parts');
    await until('laid out', 'a.world.onMat && a.world.t === 0');
    await page.waitForTimeout(500);
    await shot('8-parts');
    const seen = await app('const out = []; a.world.rig.root.updateMatrixWorld(); for (const id of a.world.rig.parts.keys()) { const p = a.world.centreOf(id).project(a.studio.camera); if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) out.push(id); } return out');
    check('every part is in the picture', seen.length === 0, seen.join());
    await page.mouse.move(420, 380);
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -260); await page.waitForTimeout(60); }
    await page.waitForTimeout(900);
    await shot('9-parts-close');
  },
  async build({ page, shot, app, check, press, until }) {
    await page.waitForTimeout(1500);
    await press('Assemble');
    await until('assembly runs', 'a.state().playing');
    for (const [t, name] of [[6, 'a-prepare'], [33, 'b-train'], [54, 'c-automatic'], [73, 'd-dial'], [84, 'e-casing'], [95, 'f-rotor']]) {
      await app(`a.world.t = a.world.assembly.end * ${t} / 100`);
      await page.waitForTimeout(1900);
      await shot(name);
    }
    await until('the watch runs by itself', 'a.m.enabled && a.m.running && a.world.bench === 0', 20000);
    await until('it catches up with the clock', 'Math.abs(a.m.handError) < 0.001 && a.m.lagT % 60 < 0.001', 20000);
    check('after assembly the watch starts and finds the right time', true);
    await shot('g-running');
  },
  async phone({ page, shot, press, until, check, app }) {
    await page.waitForTimeout(2600);
    await shot('p1-watch');
    await press('Parts');
    await until('laid out', 'a.world.onMat && a.world.t === 0');
    await page.waitForTimeout(400);
    await shot('p2-parts');
    await press('Assemble');
    await until('assembly runs', 'a.state().playing');
    await app('a.world.t = 45');
    await page.waitForTimeout(2200);
    await shot('p3-assemble');
    await press('Inspect');
    await until('pulled apart', 'a.world.explode === 1', 20000);
    await page.waitForTimeout(700);
    await shot('p4-inspect');
    const L = await app(LAYOUT);
    check('no box covers another', !L.over.length, L.over);
    check('the exploded watch is fully visible', !L.hidden && !L.out, L.b);
    check('the page does not scroll sideways', await app('return document.documentElement.scrollWidth <= innerWidth'));
  },
  async sideways({ page, shot, press, until, check, app }) {
    await page.waitForTimeout(2600);
    await press('Inspect');
    await until('pulled apart', 'a.world.explode === 1');
    await page.waitForTimeout(700);
    await shot('q1-inspect');
    const L = await app(LAYOUT);
    check('no box covers another', !L.over.length, L.over);
    check('the exploded watch is fully visible', !L.hidden && !L.out, L.b);
    await press('Assemble');
    await until('assembly runs', 'a.state().playing');
    await page.waitForTimeout(2500);
    await shot('q2-assemble');
    check('no box covers another during assembly', !(await app(LAYOUT)).over.length);
  },
};

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(scenarios);
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = 0;
async function run(name) {
  const ctx = await browser.newContext({ phone: PHONE, sideways: SIDEWAYS }[name] ?? DESK);
  const page = await ctx.newPage();
  const log = [];
  const check = (what, ok, value) => { if (!ok) bad++; log.push(`  ${ok ? '✓' : '✗'} ${what}${value !== undefined && !ok ? ` (${value})` : ''}`); };
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && check(`console: ${m.text().slice(0, 300)}`, false));
  page.on('pageerror', (e) => check(`page error: ${e.message}`, false));
  const app = (js) => page.evaluate(`(async () => { const a = window.__app; ${/return/.test(js) ? js : `${js};`} })()`);
  const until = (what, js, timeout = 15000) => page.waitForFunction(`(() => { const a = window.__app; return ${js}; })()`, null, { timeout }).catch(() => check(`waited in vain: ${what}`, false));
  const press = (text) => page.click(`button:text-is("${text}")`, { timeout: 5000 }).catch((e) => check(`button "${text}": ${e.message.slice(0, 120)}`, false));
  try {
    await page.goto(url);
    await page.waitForFunction(() => window.__app, null, { timeout: 60000 });
    await scenarios[name]({ page, app, check, until, press, shot: (n) => page.screenshot({ path: `${out}/${n}.png` }) });
  } catch (e) { check(e.message.slice(0, 300), false); }
  console.log(`${name}\n${log.join('\n')}`);
  await ctx.close();
}
const queue = [...wanted];
await Promise.all([0, 1, 2].map(async () => { while (queue.length) await run(queue.shift()); }));
await browser.close();
await server.close();
console.log(bad ? `${bad} problem(s)` : 'All checks passed');
process.exit(bad ? 1 : 0);
