/** Ties the movement, the scene and the controls together, and runs the three modes. */
import { Vector3 } from 'three';
import gsap from 'gsap';
import { World } from './world.js';
import { CameraRig } from './camera.js';
import { Quality, paceOf } from './quality.js';
import { isNarrow, isSmall, watchSize, lift } from './framing.js';
import { Hand } from './hand.js';
import { Phone } from './phone.js';
import { createClock, firstVisit, loadState, saveState } from './clock.js';
import { UI, spanText, clockText } from '../ui/ui.js';
import { Callouts } from './callouts.js';
import { Hints } from './hints.js';
import { Movement, FULL_TURNS, START_TURNS } from '../mech/movement.js';
import { POWER, TAU } from '../spec.js';
import { DEPTH } from '../modes/explode.js';
import { PARTS } from '../parts/index.js';

const { min, max, abs, sin, cos, PI } = Math;
const TRACE = START_TURNS / 10; // less than a minute of power counts as none
/** Taken off for the close look at the escapement. */
const COVERING = (d) => /^(auto|rotor|reverser|reduction|driving|caseback|trainBridge|trainJewel|trainScrew|palletBridge|palletJewel|palletScrew|balanceCock|cockScrew|regulator|studCarrier|upperShock|barrelBridgeJewel)/.test(d.id);

/** Lets the page paint before the next heavy step. */
const breathe = () => new Promise((r) => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 250); }); // the second for a hidden tab

/** @param sketch the loading screen */
export async function start(sketch) {
  const canvas = document.getElementById('view');
  const phone = matchMedia('(pointer: coarse)').matches && min(screen.width, screen.height) < 820;
  const lite = phone || (navigator.hardwareConcurrency || 4) < 4;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = createClock();
  firstVisit();

  // --- The movement, picked up where it was left ---------------------------------
  const m = new Movement({ now: clock() }), saved = loadState();
  m.recall(saved, saved.away);
  m.rotor = 0;

  // --- The scene. Each part is drawn on the loading screen as it is cut ---------
  const world = await World.create(canvas, { lite, pose: m.pose(), onPart: (p) => sketch.part(p) });
  const { studio } = world;
  const cam = new CameraRig(studio.camera, canvas, { reduced });
  const quality = new Quality({ lite, pace: paceOf(sketch.times) });
  const hand = new Hand(), sensor = new Phone(), hints = new Hints();

  let mode = 'watch', ticket = 0, playing = false, pace = 1, chosen = null, crownPanel = false, opened = false, kept = m.keep(), looking = null, skipping = null; // skipping: on the way to another stage { to, on }, on = plays on there
  const live = { pack: null }; // running tweens of the scene state

  // --- Views -----------------------------------------------------------------------
  const size = () => ({ w: innerWidth, h: innerHeight });
  const narrow = () => isNarrow(innerWidth, innerHeight), small = () => isSmall(innerWidth, innerHeight);
  const view = {
    watch: () => ({ x: 0, y: 0, z: 0, az: -16, el: 9, dist: cam.fit(...watchSize(innerWidth, innerHeight)) }),
    parts: () => {
      const L = world.layout, el = 68;
      if (!narrow()) return { x: 0, y: 0, z: 3, az: 0, el, dist: cam.fit(L.width, L.height, 0.97, 0.84) * 1.02 };
      const dist = cam.fit(L.width, 1, 0.98) * 1.04;
      const seen = (dist * 2 * Math.tan((studio.camera.fov * PI) / 360)) / sin((el * PI) / 180);
      return { x: 0, y: 0, z: -L.height / 2 + seen * 0.435, az: 0, el, dist };
    },
    bench: () => {
      const L = world.layout, A = world.assembly;
      if (A.stage(world.t).wide) return { x: 0, y: 0, z: 0, az: 0, el: 62, dist: cam.fit(L.width, L.height, 0.97, 0.86) * 1.07 };
      return { x: L.holder.x, y: 9, z: -L.holder.y, az: -14, el: 40, dist: cam.fit(narrow() ? 58 : 74, narrow() ? 50 : 60, 0.95, 0.9) };
    },
    apart: (e = 1) => {
      const len = DEPTH.front - DEPTH.back;
      const v = narrow()
        ? { az: -28, el: 15, dist: cam.fit(56, len * 1.04, 0.95, 0.98) }
        : { az: 55, el: 14, dist: cam.fit(len * 0.84 + 40, 66, 0.96, 0.78) };
      return { x: 0, y: 0, z: 0, ...v, dist: view.watch().dist + (v.dist - view.watch().dist) * e };
    },
    front: () => ({ ...view.watch(), az: -10, el: 6 }),
    back: () => ({ ...view.watch(), az: 168, el: 7 }),
    beat: () => ({ x: -5.2, y: -4, z: -1.8, az: 190, el: 16, dist: cam.fit(12.5, 11.5) }),
  };
  const objectMode = () => cam.mode('object', { near: 14, far: 1200, bounds: { x: 60, y: 60, z: 60 } });
  const tableMode = () => { const L = world.layout; cam.mode('table', { near: 22, far: 1400, bounds: { x: L.width / 2, y0: 0, y1: 24, z: L.height / 2 } }); };

  function resize(first) {
    const { w, h } = size();
    seen = '';
    studio.renderer.setPixelRatio(quality.ratio);
    studio.renderer.setSize(w, h, false);
    cam.resize(w, h);
    world.arrange(narrow() ? { aspect: 1, text: 2.7, maxWidth: 124 } : { aspect: (w / h) * 0.97, text: 2.3 });
    ui.stages(world.assembly.stages.slice(1).map((q) => q.t / world.assembly.end));
    panelChanged();
    if (!first) {
      if (world.bench > 0.5) tableMode();
      cam.jump(mode === 'parts' ? view.parts() : mode === 'assemble' ? view.bench() : mode === 'inspect' && world.explode > 0 ? view.apart(world.explode) : view.watch());
    }
  }
  /** Keep the watch in the middle of the space the panel leaves free. */
  function panelChanged() {
    callouts?.moved();
    const open = !ui.panel.hidden && mode !== 'parts', r = ui.panel.getBoundingClientRect(), { w, h } = size();
    cam.free = { w: open && !small() ? 1 - (r.width + 20) / w : 1, h: 1 };
    if (small()) {
      // Free band between the readouts at the top and the panel.
      const top = max(ui.state.getBoundingClientRect().bottom, getComputedStyle(ui.reserve).visibility === 'hidden' ? 0 : ui.reserve.getBoundingClientRect().bottom) + 6, low = open ? r.top - 8 : h - 84;
      cam.free = { w: 1, h: open ? max(0.2, (low - top) / h) : 1 };
      cam.inset = { x: 0, y: open ? 1 - (top + low) / h : lift(w, h) };
    } else cam.inset = { x: open ? (r.width + 32) / w : 0, y: lift(w, h) };
  }

  // --- Moves between arrangements ----------------------------------------------------
  const tween = (vars, dur, ease = 'power2.inOut') => new Promise((done) => {
    live.pack?.kill();
    live.pack = gsap.to(world, { ...vars, duration: reduced ? dur * 0.5 : dur, ease, onComplete: done });
  });
  const pause = (s) => new Promise((r) => gsap.delayedCall(s, r));
  const stale = (t) => t !== ticket;

  async function together(t) {
    openUp(false);
    if (world.explode > 0) await tween({ explode: 0 }, 0.5 + world.explode * 0.9);
    return !stale(t);
  }
  /** Finished watch → standing on the holder, with the movement at rest. */
  async function toBench(t) {
    if (world.onMat) return true;
    if (!(await together(t))) return false;
    if (m.crownOut) { m.pushCrown(); await pause(0.35); if (stale(t)) return false; }
    if (m.enabled) kept = m.keep();
    saveState(m);
    m.pendingWind = 0;
    m.rate = 1;
    m.rotorSpeed = 0;
    m.enabled = false;
    gsap.to(m, { turns: 0, duration: 0.8 });
    world.pieces = true;
    tableMode();
    cam.guide = null;
    cam.go(view.bench(), 1.6);
    world.t = world.assembly.end;
    await tween({ bench: 1 }, 1.6);
    if (stale(t)) return false;
    world.layHands(m.pose());
    world.onMat = true;
    return true;
  }
  async function toWatch(t) {
    if (world.onMat) {
      if (world.t < world.assembly.end) {
        await tween({ t: world.assembly.end }, 0.8 + 3 * (1 - world.t / world.assembly.end), 'power1.inOut');
        if (stale(t)) return false;
      }
      world.onMat = false;
    }
    if (world.bench > 0) {
      objectMode();
      cam.guide = null;
      cam.go(view.watch(), 1.8);
      await tween({ bench: 0 }, 1.8);
      if (stale(t)) return false;
    }
    if (!m.enabled) {
      // First winding: fill the spring, and the balance starts by itself.
      m.enabled = true;
      m.wind(14);
    }
    world.pieces = false;
    return true;
  }

  /** Straight from the mat to the finished watch, with a short fade, as when the page opens. */
  async function cut(t) {
    gsap.killTweensOf(m);
    canvas.classList.add('away');
    await pause(reduced ? 0 : 0.26);
    if (!stale(t)) {
      Object.assign(world, { onMat: false, bench: 0, explode: 0, t: world.assembly.end, pieces: false });
      if (!m.enabled) m.resume(kept.turns, !kept.shows);
      objectMode();
      cam.guide = null;
      const v = view.watch();
      cam.jump({ ...v, az: -42, el: 16, dist: v.dist * 1.25 });
      cam.go(v, 1.9, 'power3.out');
    }
    canvas.classList.remove('away');
  }

  async function go(next) {
    if (next === mode && next === 'inspect') next = 'watch';
    if (next === mode && next === 'parts') return;
    const t = ++ticket;
    live.pack?.kill();
    choose(null);
    playing = false;
    skipping = null;
    crownPanel = false;
    if (mode === 'inspect') m.rate = 1;
    mode = next;
    ui.mode(next);
    refresh();
    if (next === 'watch') {
      if (world.onMat || world.bench > 0 || !m.enabled) return cut(t);
      m.pushCrown();
      objectMode();
      cam.guide = null;
      cam.go(view.watch(), 1.2);
      if (!(await together(t))) return;
      world.pieces = false;
    }
    if (next === 'parts') {
      if (!(await toBench(t))) return;
      cam.guide = null;
      cam.go(view.parts(), 3.4);
      await tween({ t: 0 }, 1 + 3.6 * (world.t / world.assembly.end), 'power1.inOut');
    }
    if (next === 'assemble') {
      if (!(await toBench(t))) return;
      cam.released = false;
      cam.guide = view.bench;
      if (world.t > 0) {
        await tween({ t: 0 }, 0.8 + 3 * (world.t / world.assembly.end), 'power1.inOut');
        if (stale(t)) return;
        await pause(0.4);
        if (stale(t)) return;
      }
      playing = true;
    }
    if (next === 'inspect') {
      m.pushCrown();
      if (!(await toWatch(t))) return;
      world.pieces = true;
      objectMode();
      cam.guide = null;
      setRate(0.1);
      explodeTo(1);
    }
  }
  /** Which of the three set views is lit. Turning the watch by hand puts it out. */
  function look(k) {
    looking = k;
    ui.choose('inspect', 'look', k);
  }
  function explodeTo(e, dur = 2.4) {
    world.lean = narrow() ? 1 : 0;
    look(null);
    openUp(false);
    cam.go(e > 0 ? view.apart(e) : view.watch(), dur);
    return tween({ explode: e }, dur);
  }
  function openUp(on) {
    if (opened === on) return;
    opened = on;
    for (const p of world.rig.parts.values()) if (COVERING(p.def)) p.node.visible = !on;
    if (!on && looking === 'beat') look(null);
  }
  function setRate(r) {
    m.rate = r;
    ui.choose('inspect', 'rate', r);
  }
  function finish() {
    playing = false;
    mode = 'watch';
    ui.mode(mode);
    const t = ++ticket;
    toWatch(t).then((ok) => { if (ok) { objectMode(); refresh(); } });
    refresh();
  }

  // --- What the panel shows -------------------------------------------------------------
  const crownOpen = () => crownPanel && world.bench === 0 && mode === 'watch';
  function refresh() {
    ui.show(...(crownOpen() ? [m.crownOut ? 'crownOut' : 'crownIn'] : mode === 'assemble' ? ['assemble'] : mode === 'inspect' ? ['inspect'] : []));
  }
  /** Light a part up and show its label. @param point where it was clicked, if it was */
  function choose(id, point) {
    if (id === chosen && !id) return;
    chosen = id;
    world.highlight(id);
    callouts.choose(id, point);
  }

  const ui = new UI({
    mode: go,
    panelChanged: () => panelChanged(),
    part: (id) => choose(id),
    closePart: () => choose(null),
    closeTips: () => hints.skip(),
    closeCrown: () => { crownPanel = false; refresh(); },
    wind: (n) => { m.wind(+n); hints.did('wind'); },
    pull: () => { m.pullCrown(); refresh(); },
    push: () => { m.pushCrown(); refresh(); },
    set: (s) => m.setHands(+s),
    match: () => m.matchClock(),
    playPause: () => {
      if (skipping) { live.pack?.kill(); ticket++; playing = skipping.on; skipping = null; }
      playing = !playing;
      if (playing) { cam.released = false; choose(null); }
    },
    skip: async () => {
      const A = world.assembly, from = skipping?.to ?? world.t, next = A.stages.find((q) => q.t > from + 0.05), to = next?.t ?? A.end, on = playing || !!skipping?.on, t = ++ticket;
      choose(null);
      skipping = { to, on };
      playing = false;
      await tween({ t: to }, 0.5 + 0.035 * (to - world.t), 'power1.inOut');
      if (stale(t)) return;
      skipping = null;
      if (!next) finish();
      else playing = on;
    },
    pace: (p) => { pace = +p; ui.choose('assemble', 'pace', p); },
    scrub: (v) => { playing = false; skipping = null; choose(null); live.pack?.kill(); ticket++; world.t = v * world.assembly.end * 0.9999; },
    explode: (v) => {
      live.pack?.kill();
      openUp(false);
      look(null);
      world.lean = narrow() ? 1 : 0;
      if (world.explode === 0 && v > 0) cam.go(view.apart(), 1.2);
      world.explode = v;
    },
    rate: (r) => setRate(+r),
    look: async (k) => {
      const t = ++ticket;
      choose(null);
      cam.go(view[k](), 1.8);
      if (k !== 'beat') openUp(false);
      look(k);
      if (!(await together(t))) return;
      if (k === 'beat') { openUp(true); setRate(0.02); look(k); }
    },
    swing: () => { m.rotorSpeed += (Math.random() < 0.5 ? -1 : 1) * 34; }, // enough to go over the top
    motion: async () => { ui.askMotion(false); await sensor.ask(); panelChanged(); },
    letDown: () => { m.letDown(); },
    windUp: () => { m.wind(14); },
  });
  const callouts = new Callouts({ world, cam, ui, docked: () => small() || innerHeight <= 520 });
  cam.controls.addEventListener('start', () => { if (looking && looking !== 'beat') look(null); });

  // --- Pointer: a click that is not a drag ------------------------------------------------
  let down = null;
  const crownAt = new Vector3(), edge = new Vector3();
  const crownClickable = () => world.bench === 0 && world.explode === 0;
  const crownSpot = () => crownAt.set(22.2 + m.stemPull * 0.75, 0, -2.25);
  const overCrown = (x, y) => {
    if (!crownClickable()) return false;
    const { w, h } = size();
    const p = crownSpot().project(studio.camera), q = edge.set(22.2, 3.4, -2.25).project(studio.camera);
    const px = ((p.x + 1) / 2) * w, py = ((1 - p.y) / 2) * h, r = max(phone ? 26 : 12, abs(q.y - p.y) * h * 0.55);
    return Math.hypot(x - px, y - py) < r;
  };
  canvas.addEventListener('pointerdown', (e) => { down = e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || !e.isPrimary || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7 || e.timeStamp - down.t > 600) return;
    click(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = overCrown(e.clientX, e.clientY) ? 'pointer' : ''; });
  function click(x, y) {
    if (overCrown(x, y)) {
      if (m.crownOut) m.pushCrown();
      else m.wind(2);
      hints.did('wind');
      if (mode === 'inspect') return choose('crown');
      crownPanel = true;
      return refresh();
    }
    if (mode === 'inspect' || (mode === 'parts' && world.onMat) || (mode === 'assemble' && !playing)) {
      const hit = world.pick(x, y);
      choose(hit?.def.id ?? null, hit?.point);
    }
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (chosen) choose(null); else if (crownPanel) { crownPanel = false; refresh(); } } });
  addEventListener('resize', () => resize());
  addEventListener('visibilitychange', () => { if (document.hidden && m.enabled) saveState(m); });
  addEventListener('pagehide', () => { if (m.enabled) saveState(m); });

  // --- Every frame --------------------------------------------------------------------------
  /** Top left: the time and what the watch is doing, or what can be done with the parts. */
  function readout() {
    if (mode === 'parts') return { title: `${PARTS.length} parts`, note: phone ? 'Tap one to see what it does. Drag to move, pinch to zoom.' : 'Click one to see what it does. Drag to move, scroll to zoom.' };
    return m.enabled ? { title: clockText(m.handTime), note: note() } : {}; // the panel says how far the assembly is
  }
  function note() {
    if (m.crownOut) return abs(m.pendingSet) > 0 ? 'Setting the hands' : 'Crown out: ready to set';
    if (m.pendingWind > 0 && m.reserve < 1) return 'Winding';
    if (!m.running) return m.turns > START_TURNS ? 'Starting' : m.turns > TRACE ? 'A little power, but not enough to start.' : 'Stopped. Wind the crown or swing the watch.';
    if (opened) return m.rate < 1 ? `Bridges off, ${m.rate === 0.1 ? '1/10' : '1/50'} speed` : 'Bridges off';
    if (m.rate < 1) return `Slow motion, ${m.rate === 0.1 ? '1/10' : '1/50'}`;
    if (m.catch) return 'Catching up with this device';
    if (abs(m.handError) > 30) return `Set ${spanText(abs(m.handError))} ${m.handError > 0 ? 'ahead of' : 'behind'} this device`;
    return 'Running on device time';
  }
  // --- Lines from parts to their texts, and the hints of the first visit --------------------
  const spot = new Vector3(), facing = new Vector3();
  const CLICK = phone ? 'Tap' : 'Click';
  const HINT = {
    wind: { text: () => (!m.running ? `The watch has stopped. ${CLICK} the crown to wind it, or ${phone && sensor.on ? 'shake your phone' : 'swing it with a quick drag'}.` : m.turns < 0.25 ? `It runs, but not for long. ${CLICK} the crown to give it more power.` : `${CLICK} the crown to wind the spring.`), at: () => crownSpot().applyMatrix4(world.rig.root.matrixWorld) },
    turn: { text: () => 'Drag to turn the watch over. Its back is glass.', at: () => spot.set(-12.6, -20.4, 1).applyMatrix4(world.rig.root.matrixWorld) },
    swing: { text: () => (m.running ? 'Give it a flick. The rotor swings and winds the spring.' : 'Swing it with quick drags. The rotor winds the spring until the watch starts.'), at: () => spot.set(0, -12.4, -7).applyMatrix4(world.rig.parts.get('rotor').body.matrixWorld) },
  };
  /** How squarely we look at the back: 1 = straight. */
  const seesBack = () => -facing.copy(studio.camera.position).sub(cam.controls.target).normalize().dot(spot.set(0, 0, 1).transformDirection(world.rig.root.matrixWorld));
  let said = null; // the hint on the screen: its name and words
  function talk(dt) {
    const whole = m.enabled && world.bench === 0 && !world.onMat, back = whole ? seesBack() : 0;
    if (back > 0.5 && !cam.tween) hints.did('turn');
    if (whole && hints.last === 'swing' && m.running && abs(m.rotorSpeed) > 8) hints.did('swing');
    const free = whole && mode === 'watch' && !crownPanel && !cam.tween && !document.getElementById('load');
    const name = hints.update(dt, free, { wind: back < 0.2, turn: back < 0.2, swing: back > 0.35 });
    // The words follow what the watch does, until the thing has been done.
    if (!name) said = null;
    else if (said?.name !== name || !hints.done.has(name)) said = { name, text: HINT[name].text() };
    callouts.hint(said && { key: said.text, text: said.text, at: HINT[name].at() });
    const j = mode === 'assemble' && world.onMat && !chosen && !live.pack?.isActive() ? fitting() : null;
    callouts.update(dt, { crown: crownOpen() ? crownSpot().applyMatrix4(world.rig.root.matrixWorld) : null, part: j?.id });
  }
  /** The part on its way, or null while the movement is turned over. */
  function fitting() {
    const A = world.assembly, t = world.t;
    if (A.flips.some((f) => t > f.t0 && t < f.t1)) return null;
    // Named once it is well off the mat; until then the one before is still being seated.
    return A.journeys.findLast((q) => t >= q.t0 + 0.3 * (q.t1 - q.t0)) ?? A.journeys[0];
  }
  let lastSave = 0, last = performance.now(), frozen = false;
  function step(now) {
    const dt = min(0.1, (now - last) / 1000), real = (now - last) / 1000;
    last = now;
    if (playing) {
      world.t = min(world.assembly.end, world.t + dt * pace * 1.2);
      if (world.t >= world.assembly.end) finish();
    }
    m.update(dt, clock());
    const busy = draw(dt);
    m.feel(hand.update(studio.camera, world.rig.root.matrix, real, { quiet: cam.jumped || !m.enabled || (reduced && !!cam.tween), felt: sensor.felt }));
    cam.jumped = false;
    if (mode === 'assemble') {
      const A = world.assembly, at = A.stage(world.t), def = fitting()?.def;
      // Rows of equal parts go in so fast that their common name reads better.
      ui.step({
        stage: at.title, number: A.stages.indexOf(at) + 1, of: A.stages.length, playing: playing || !!skipping?.on,
        name: def ? def.set ?? def.name : 'Turning the movement over', info: def ? def.info : 'The holder keeps the movement safe while the other side is worked on.',
      });
      ui.slider('assemble', world.t / A.end, `${Math.round((world.t / A.end) * 100)} %`);
    }
    if (mode === 'inspect') {
      ui.slider('inspect', world.explode, `${Math.round(world.explode * 100)} %`);
      ui.stopped(m.enabled && !m.running && !m.pendingWind);
    }
    ui.readout({ ...readout(), empty: !m.running && m.turns < TRACE, reserve: m.reserve, hours: POWER.hours, whole: m.enabled });
    talk(dt);
    if (now - lastSave > 20000 && m.enabled) { lastSave = now; saveState(m); }
    if (!busy) quality.reset();
    else if (quality.tick(real)) setRatio(quality.ratio);
  }
  const setRatio = (r) => {
    if (studio.renderer.getPixelRatio() === r) return;
    studio.renderer.setPixelRatio(r);
    studio.renderer.setSize(innerWidth, innerHeight, false);
  };
  const focus = new Vector3();
  let still = 0, seen = '';
  /** Draws a frame. When nothing moves on the mat, one sharp frame is enough. @returns false if nothing was drawn */
  function draw(dt) {
    world.pose(m.pose());
    world.place();
    cam.update(dt);
    if (world.onMat && m.turns === 0) {
      const e = studio.camera.matrixWorld.elements, now = [world.t, world.lit, innerWidth, innerHeight, cam.insetNow.x.toFixed(4), cam.insetNow.y.toFixed(4), ...e.map((v) => v.toFixed(3))].join();
      still = now === seen ? still + 1 : 0;
      seen = now;
      if (still > 12) return false;
      setRatio(still === 12 ? quality.top : quality.ratio);
    } else if (still) {
      still = 0;
      setRatio(quality.ratio);
    }
    const c = cam.controls.target, dist = studio.camera.position.distanceTo(c);
    if (world.bench > 0) {
      const r = min(world.layout.width * 0.62, max(38, dist * 0.42));
      studio.fitShadow(focus.copy(c).setY(4), 2 ** (Math.ceil(Math.log2(r) * 3) / 3));
    } else {
      // Fine shadows up close, the whole watch from afar.
      const whole = 28 + 52 * world.explode, r = min(whole, max(8, dist * 0.34));
      studio.fitShadow(r < whole ? focus.copy(c) : focus.set(0, 0, 0), r);
    }
    studio.follow(c, 1 - world.bench);
    studio.scene.environmentIntensity = 0.9 - 0.27 * world.bench;
    studio.key.intensity = 2 - 0.35 * world.bench;
    const auto = quality.shadowEvery === 1 || quality.frame % quality.shadowEvery === 0 || still === 12;
    studio.renderer.shadowMap.autoUpdate = auto;
    world.render();
    return true;
  }
  const loop = (now) => { if (!frozen) step(now); requestAnimationFrame(loop); };

  // The last heavy steps, one at a time, so that the drawing goes on.
  await breathe();
  resize(true);
  objectMode();
  // Stand exactly where the drawing is: straight from the front, already shifted.
  cam.insetNow = { ...cam.inset };
  cam.jump({ ...view.watch(), az: 0, el: 0 });
  ui.mode(mode);
  ui.choose('inspect', 'rate', 1);
  ui.choose('assemble', 'pace', pace);
  refresh();
  await breathe();
  world.place();
  await studio.renderer.compileAsync(studio.scene, studio.camera);
  await sketch.finish();
  last = performance.now();
  m.update(0, clock());
  draw(0);
  await breathe();
  requestAnimationFrame(loop);
  sketch.dissolve();
  gsap.delayedCall(reduced ? 0 : 0.55, () => { if (mode === 'watch' && !cam.held && !cam.tween) cam.go(view.watch(), 2.2, 'power2.inOut'); });

  if (matchMedia('(pointer: coarse)').matches) sensor.begin().then((s) => { ui.askMotion(s === 'ask'); panelChanged(); });

  // Hooks for the screenshot and check tools.
  window.__app = {
    callouts, hints, choose, world, cam, m, hand, sensor, quality, studio, ui, go, view, step, explodeTo, FULL_TURNS, TAU,
    freeze: (v) => { frozen = v; last = performance.now(); },
    draw, state: () => ({ mode, playing, t: world.t, bench: world.bench, onMat: world.onMat, explode: world.explode, chosen }),
    info: () => ({ ...studio.renderer.info.render, ms: quality.ms, ratio: quality.ratio, hz: quality.hz, shadowEvery: quality.shadowEvery }),
  };
  void cos;
}
