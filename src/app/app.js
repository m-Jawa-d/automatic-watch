/** Ties the movement, the scene and the controls together, and runs the three modes. */
import { Vector3 } from 'three';
import gsap from 'gsap';
import { World } from './world.js';
import { CameraRig } from './camera.js';
import { Quality, paceOf } from './quality.js';
import { isNarrow, isSmall, watchSize, lift } from './framing.js';
import { Hand } from './hand.js';
import { Phone } from './phone.js';
import { createClock, loadState, saveState } from './clock.js';
import { UI, spanText } from '../ui/ui.js';
import { Movement, FULL_TURNS } from '../mech/movement.js';
import { POWER, TAU } from '../spec.js';
import { DEPTH } from '../modes/explode.js';
import { PART } from '../parts/index.js';

const { min, max, abs, sin, cos, PI } = Math;
const CROWN_IDS = ['crown', 'stem'];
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

  // --- The movement, picked up where it was left ---------------------------------
  const m = new Movement({ now: clock(), reserve: 0.7 });
  const saved = loadState();
  if (saved) {
    const away = max(0, (Date.now() - saved.at) / 1000), perTurn = POWER.barrelHoursPerTurn * 3600;
    m.turns = min(FULL_TURNS, max(0, saved.turns)) - away / perTurn;
    m.setLag = m.lagH = saved.setLag || 0;
    if (m.turns <= 0) {
      // It stopped while nobody was looking: the hands still show that moment.
      const stopped = -m.turns * perTurn;
      m.turns = 0;
      m.running = false;
      m.amplitude = 0;
      m.lagT += stopped;
      m.lagH += stopped;
    }
  }
  m.rotor = 0;

  // --- The scene. Each part is drawn on the loading screen as it is cut ---------
  const world = await World.create(canvas, { lite, pose: m.pose(), onPart: (p) => sketch.part(p) });
  const { studio } = world;
  const cam = new CameraRig(studio.camera, canvas, { reduced });
  const quality = new Quality({ lite, pace: paceOf(sketch.times) });
  const hand = new Hand(), sensor = new Phone();

  let mode = 'watch', ticket = 0, playing = false, pace = 1, chosen = null, crownPanel = false, opened = false, keptTurns = m.turns;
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
      return { x: 0, y: 0, z: -L.height / 2 + seen * 0.42, az: 0, el, dist };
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
    panelChanged();
    if (!first) {
      if (world.bench > 0.5) tableMode();
      cam.jump(mode === 'parts' ? view.parts() : mode === 'assemble' ? view.bench() : mode === 'inspect' && world.explode > 0 ? view.apart(world.explode) : view.watch());
    }
  }
  /** Keep the watch in the middle of the space the panel leaves free. */
  function panelChanged() {
    const open = !ui.panel.hidden && mode !== 'parts', r = ui.panel.getBoundingClientRect(), { w, h } = size();
    cam.free = { w: open && !small() ? 1 - (r.width + 20) / w : 1, h: 1 };
    if (small()) {
      // Free band between the readouts at the top and the panel.
      const top = Math.max(ui.state.getBoundingClientRect().bottom, ui.reserve.getBoundingClientRect().bottom) + 6, low = open ? r.top - 8 : h - 84;
      cam.free = { w: 1, h: open ? max(0.3, (low - top) / h) : 1 };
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
    if (m.enabled) keptTurns = m.turns;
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
      if (!m.enabled) m.resume(keptTurns);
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
      if (!(await toWatch(t))) return;
      world.pieces = true;
      objectMode();
      cam.guide = null;
      setRate(0.1);
      explodeTo(1);
    }
  }
  function explodeTo(e, dur = 2.4) {
    world.lean = narrow() ? 1 : 0;
    openUp(false);
    cam.go(e > 0 ? view.apart(e) : view.watch(), dur);
    return tween({ explode: e }, dur);
  }
  function openUp(on) {
    if (opened === on) return;
    opened = on;
    for (const p of world.rig.parts.values()) if (COVERING(p.def)) p.node.visible = !on;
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
  function refresh() {
    const s = [];
    if (chosen) s.push('part');
    if (crownPanel && world.bench === 0) s.push(m.crownOut ? 'crownOut' : 'crownIn');
    if (mode === 'assemble') s.push('assemble');
    if (mode === 'inspect') s.push('inspect');
    if (mode === 'parts' && !chosen) { ui.hint(phone ? 'Tap a part to see its name and job. Drag to move over the mat, pinch to zoom.' : 'Click a part to see its name and job. Drag to move over the mat, scroll to zoom.'); s.push('hint'); }
    ui.show(...s);
  }
  function choose(id) {
    chosen = id;
    world.highlight(id);
    if (id) ui.part(id);
    refresh();
  }

  const ui = new UI({
    mode: go,
    panelChanged: () => panelChanged(),
    closePart: () => choose(null),
    closeCrown: () => { crownPanel = false; refresh(); },
    wind: (n) => m.wind(+n),
    pull: () => { m.pullCrown(); refresh(); },
    push: () => { m.pushCrown(); refresh(); },
    set: (s) => m.setHands(+s),
    match: () => m.matchClock(),
    playPause: () => {
      playing = !playing;
      if (playing) cam.released = false;
    },
    skip: () => { playing = false; const t = ++ticket; tween({ t: world.assembly.end }, 3, 'power1.inOut').then(() => { if (!stale(t)) finish(); }); },
    pace: (p) => { pace = +p; ui.choose('assemble', 'pace', p); },
    scrub: (v) => { playing = false; live.pack?.kill(); ticket++; world.t = v * world.assembly.end * 0.9999; },
    explode: (v) => {
      live.pack?.kill();
      openUp(false);
      world.lean = narrow() ? 1 : 0;
      if (world.explode === 0 && v > 0) cam.go(view.apart(), 1.2);
      world.explode = v;
    },
    rate: (r) => setRate(+r),
    look: async (k) => {
      const t = ++ticket;
      choose(null);
      cam.go(view[k](), 1.8);
      if (!(await together(t))) return;
      if (k === 'beat') { openUp(true); setRate(0.02); }
    },
    swing: () => { m.rotorSpeed += (Math.random() < 0.5 ? -1 : 1) * 34; }, // enough to go over the top
    motion: async () => { ui.askMotion(false); await sensor.ask(); panelChanged(); },
    letDown: () => { m.letDown(); },
  });

  // --- Pointer: a click that is not a drag ------------------------------------------------
  let down = null;
  const crownAt = new Vector3(), edge = new Vector3();
  const crownClickable = () => world.bench === 0 && world.explode === 0;
  const overCrown = (x, y) => {
    if (!crownClickable()) return false;
    const { w, h } = size();
    const p = crownAt.set(22.2 + m.stemPull * 0.75, 0, -2.25).project(studio.camera), q = edge.set(22.2, 3.4, -2.25).project(studio.camera);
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
      crownPanel = true;
      if (mode === 'inspect') choose('crown');
      return refresh();
    }
    if (mode === 'inspect' || (mode === 'parts' && world.onMat) || (mode === 'assemble' && !playing)) choose(world.pick(x, y)?.id ?? null);
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (chosen) choose(null); else if (crownPanel) { crownPanel = false; refresh(); } } });
  addEventListener('resize', () => resize());
  addEventListener('visibilitychange', () => { if (document.hidden && m.enabled) saveState(m); });
  addEventListener('pagehide', () => { if (m.enabled) saveState(m); });

  // --- Every frame --------------------------------------------------------------------------
  function note() {
    if (!m.enabled) return mode === 'parts' ? 'Taken apart' : 'Being put together';
    if (m.crownOut) return abs(m.pendingSet) > 0 ? 'Setting the hands' : 'Crown out: ready to set';
    if (m.pendingWind > 0 && m.reserve < 1) return 'Winding';
    if (!m.running) return m.turns > 0.02 ? 'Starting' : 'Stopped: the mainspring has run down. Click the crown or swing the watch to wind it.';
    if (opened) return m.rate < 1 ? `Bridges hidden. Slow motion, ${m.rate === 0.1 ? '1/10' : '1/50'}` : 'Bridges hidden';
    if (m.rate < 1) return `Slow motion, ${m.rate === 0.1 ? '1/10' : '1/50'} of real speed`;
    if (m.catch) return 'Catching up with this device';
    if (abs(m.handError) > 30) return `Set ${spanText(abs(m.handError))} ${m.handError > 0 ? 'ahead of' : 'behind'} this device`;
    return 'Running on the time of this device';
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
      const A = world.assembly, j = A.moving(world.t).at(-1) ?? A.journeys.findLast((q) => q.t0 <= world.t);
      const turning = A.flips.some((f) => world.t > f.t0 && world.t < f.t1);
      ui.step(A.stage(world.t).title, turning ? null : j?.def ?? A.journeys[0].def, playing);
      ui.slider('assemble', world.t / A.end, `${Math.round((world.t / A.end) * 100)} %`);
    }
    if (mode === 'inspect') ui.slider('inspect', world.explode, `${Math.round(world.explode * 100)} %`);
    ui.readout({ handTime: m.handTime, note: note(), turns: m.turns, reserve: m.reserve, hours: POWER.hours, whole: m.enabled });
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
    world, cam, m, hand, sensor, quality, studio, ui, go, view, step, explodeTo, FULL_TURNS, TAU,
    freeze: (v) => { frozen = v; last = performance.now(); },
    draw, state: () => ({ mode, playing, t: world.t, bench: world.bench, onMat: world.onMat, explode: world.explode, chosen }),
    info: () => ({ ...studio.renderer.info.render, ms: quality.ms, ratio: quality.ratio, hz: quality.hz, shadowEvery: quality.shadowEvery }),
  };
  void cos;
}
