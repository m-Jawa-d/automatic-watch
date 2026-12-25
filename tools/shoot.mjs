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
  /** The drawing on the loading screen, and how it turns into the watch. */
  async loading({ page, shot, app, check, until }) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 3 }); // slow enough to look at
    await page.reload();
    await page.waitForFunction(() => /^(4|5)\d of/.test(document.querySelector('#load .count')?.textContent), null, { timeout: 30000 });
    await shot('0-loading');
    await page.waitForFunction(() => window.__app, null, { timeout: 60000 });
    check('every part was drawn', await page.textContent('#load .count').catch(() => '') === '116 of 116');
    await until('the drawing is gone', '!document.getElementById("load")');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await until('the first view', '!a.cam.tween && a.state().mode === "watch"');
    // The drawing stands exactly where the watch then appears, on every shape of screen.
    for (const [width, height] of [[1440, 900], [820, 1180], [390, 844], [667, 375]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(400);
      const off = await app(`const { frontView } = await import('/src/app/framing.js'); a.cam.jump({ ...a.view.watch(), az: 0, el: 0 }); a.cam.insetNow = { ...a.cam.inset }; a.cam.update(0);
        const f = frontView(innerWidth, innerHeight), v = a.studio.camera.position.clone();
        return Math.max(...[[0, 0, 0], [20, 0, 0], [0, -20, 1.4], [14, 3, -5]].map((p) => { v.set(...p).project(a.studio.camera); const [x, y] = f.at(...p); return Math.hypot((v.x + 1) / 2 * innerWidth - x, (1 - v.y) / 2 * innerHeight - y); }))`);
      check(`drawing and watch match at ${width} × ${height}`, off < 0.5, `${off} px`);
    }
  },
  /** Nothing covers anything else, on any shape of screen. */
  async sizes({ page, app, check, press, until }) {
    await until('the first view', '!document.getElementById("load") && !a.cam.tween');
    const all = [[320, 568], [360, 640], [568, 320], [667, 375], [820, 700], [821, 900], [1024, 768], [1920, 1080]];
    const look = async (what) => {
      for (const [width, height] of all) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(120);
        const { over } = await app(LAYOUT);
        const cut = await app("return [...document.querySelectorAll('#modes button')].filter((b) => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || b.scrollWidth > b.clientWidth + 1; }).map((b) => b.textContent)");
        check(`${what} at ${width} × ${height}`, !over.length && !cut.length, [...over, ...cut].join());
      }
    };
    await look('the watch');
    await press('Inspect');
    await until('pulled apart', 'a.world.explode === 1');
    await look('the inspection');
    await press('Assemble');
    await until('assembly runs', 'a.state().playing');
    await look('the assembly');
  },
  /** The Watch button leads straight to the finished watch from anywhere. */
  async watch({ page, shot, app, check, press, until }) {
    await until('the first view', '!document.getElementById("load") && !a.cam.tween');
    const first = await app('return a.studio.camera.position.toArray()'), turns = await app('return a.m.turns');
    const whole = async (from, limit) => {
      const t0 = Date.now();
      await press('Watch');
      await until(`the finished watch, from ${from}`, 'a.world.bench === 0 && !a.world.onMat && a.world.explode === 0 && !a.cam.tween && a.m.running && a.state().mode === "watch"');
      const s = (Date.now() - t0) / 1000;
      await page.waitForTimeout(400); // and it stays there
      const p = await app('return a.studio.camera.position.toArray()');
      check(`from ${from} the finished watch is there in ${limit} s`, s < limit, s);
      check(`from ${from} it is the first view again`, Math.hypot(...p.map((v, i) => v - first[i])) < 0.5, p);
      // After slow motion the hands run on to the right time, without a jump.
      await until(`the device time, from ${from}`, 'Math.abs(a.m.handError) < 0.01', 9000);
      check('the button is lit', await page.getAttribute('[data-mode="watch"]', 'aria-pressed') === 'true');
    };
    await press('Parts');
    await until('laid out', 'a.world.onMat && a.world.t === 0');
    await whole('the parts', 3.5);
    check('the spring is as full as before', Math.abs(await app('return a.m.turns') - turns) < 0.05, await app('return a.m.turns'));
    await shot('0-watch-again');
    await press('Assemble');
    await until('assembly runs', 'a.state().playing');
    await page.waitForTimeout(1500);
    await whole('the assembly', 3.5);
    await press('Inspect');
    await until('pulled apart', 'a.world.explode === 1');
    await whole('the inspection', 3.5);
    // In the middle of a move, and twice in a row.
    await press('Parts');
    await page.waitForTimeout(500);
    await press('Watch');
    await whole('a half finished move', 3.5);
    // Before the first picture of the move.
    await app("document.querySelector('[data-mode=parts]').click(); await null; document.querySelector('[data-mode=watch]').click()");
    await whole('a move that has just begun', 3.5);
    await page.mouse.move(720, 400);
    await page.mouse.down();
    await page.mouse.move(980, 460, { steps: 6 });
    await page.mouse.up();
    await whole('a watch that is still turning', 3.5);
  },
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
  async swing({ page, shot, app, check, press, until }) {
    await page.waitForTimeout(2600);
    await app('a.cam.jump(a.view.back())');
    await page.waitForTimeout(1500);
    const watch = (ms) => app(`return new Promise((done) => { const out = [], t0 = performance.now(); const f = () => { out.push(a.m.rotor * 180 / Math.PI); performance.now() - t0 < ${ms} ? requestAnimationFrame(f) : done(out); }; f(); })`);
    const rest = await watch(300);
    check('the rotor hangs still when nobody moves the watch', Math.max(...rest) - Math.min(...rest) < 0.01 && Math.abs(rest[0]) < 15, rest[0]);
    const drag = async (dx, dy, steps, pause) => {
      const seen = watch(4500);
      await page.mouse.move(720, 420);
      await page.mouse.down();
      for (let i = 1; i <= steps; i++) { await page.mouse.move(720 + (dx * i) / steps, 420 + (dy * i) / steps); if (pause) await page.waitForTimeout(pause); }
      await page.mouse.up();
      return seen;
    };
    const turns = await app('return a.m.turns'), sweep = (v) => Math.max(...v) - Math.min(...v);
    const slow = await drag(-60, 0, 24, 12);
    check('a gentle drag moves it a little', sweep(slow) > 3 && sweep(slow) < 90, sweep(slow));
    const fast = await drag(420, 20, 7, 0);
    check('a quick drag swings it far', sweep(fast) > 60 && sweep(fast) > sweep(slow), sweep(fast));
    check('it calms down by itself', Math.abs(fast.at(-1) - fast.at(-20)) < 1.5, fast.at(-1) - fast.at(-20));
    check('swinging winds the spring', (await app('return a.m.turns')) > turns);
    // A strip of moments during one swing.
    await app('a.cam.jump(a.view.back())');
    await page.waitForTimeout(400);
    await page.mouse.move(720, 420);
    await page.mouse.down();
    for (const [x, n] of [[-110, 7], [150, 9], [0, 7]]) { const from = await app('return a.lastX ?? 0'); for (let i = 1; i <= n; i++) { await page.mouse.move(720 + from + ((x - from) * i) / n, 420); await page.waitForTimeout(10); } await app(`a.lastX = ${x}`); }
    await page.mouse.up();
    for (let i = 1; i <= 4; i++) await shot(`s${i}-swing`);
    await page.waitForTimeout(2500);
    // An empty watch starts when it is shaken.
    await app('a.m.letDown()');
    await until('the watch stopped', '!a.m.running');
    await app('a.cam.jump(a.view.back())');
    await page.mouse.move(720, 420);
    await page.mouse.down();
    for (let i = 0; i < 400 && !(await app('return a.m.running')); i++) await page.mouse.move(720 + 300 * Math.sin(i * 0.55), 420 + 40 * Math.cos(i * 0.55));
    await page.mouse.up();
    check('shaking an empty watch starts it', await app('return a.m.running'), await app('return a.m.turns'));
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
    // The phone is turned on its side in the hand, then shaken.
    // The readings come from inside the page, as evenly as those of a real sensor.
    const feel = (beta, gamma, shake, ms) => app(`return new Promise((done) => {
      const b = ${beta} * Math.PI / 180, g = ${gamma} * Math.PI / 180, t0 = performance.now(); let top = 0;
      const send = () => {
        const t = performance.now() - t0;
        dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: ${beta}, gamma: ${gamma} }));
        dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: -Math.cos(b) * Math.sin(g) * 9.81 + ${shake} * Math.sin(t / 45), y: Math.sin(b) * 9.81, z: Math.cos(b) * Math.cos(g) * 9.81 } }));
        const now = a.m.rotor * 180 / Math.PI;
        top = Math.max(top, now);
        t < ${ms} ? setTimeout(send, 16) : done({ now, top });
      };
      send();
    })`);
    const tilt = await feel(20, 60, 0, 4500);
    check('tilting the phone to the right lets the rotor fall to the right', tilt.now > 45 && tilt.now < 90 && tilt.top < 140, JSON.stringify(tilt));
    const before = await app('return a.m.turns');
    await feel(70, 0, 25, 1800);
    check('shaking the phone winds the spring', (await app('return a.m.turns')) > before);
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
    // As on an iPhone, which shares its motion only after a tap.
    const asks = () => page.isVisible('text=Swing it with this phone');
    await app('a.ui.askMotion(true)');
    check('the page offers to use the motion of the phone', await asks());
    check('the offer covers nothing', !(await app(LAYOUT)).over.length);
    await press('Inspect');
    check('the offer makes way for the panel', !(await asks()));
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
