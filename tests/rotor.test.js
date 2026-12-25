import { describe, it, expect } from 'vitest';
import { PerspectiveCamera, Matrix4 } from 'three';
import { Movement } from '../src/mech/movement.js';
import { GRAVITY, SWING_LENGTH } from '../src/mech/rotor.js';
import { Hand } from '../src/app/hand.js';
import { Phone, toScreen, upOf } from '../src/app/phone.js';
import { ROTOR, TAU, DEG } from '../src/spec.js';
import { weigh } from './weight.js';

const DOWN = { x: 0, y: -GRAVITY }, STILL = { x: 0, y: 0 };
const held = (m, pull = DOWN) => m.feel({ pull, jolt: STILL, spin: 0 });
const watch = (angle = 0, reserve = 0.5) => { const m = new Movement({ now: 100, reserve }); m.rotor = angle; held(m); return m; };
const run = (m, seconds, each, dt = 1 / 60) => { for (let i = 0; i < Math.round(seconds / dt); i++) { m.update(dt, m.now + dt); each?.(m); } };
const wrap = (a) => a - TAU * Math.round(a / TAU);

describe('rotor as a pendulum', () => {
  it('uses the weight and balance of the part that is drawn', () => {
    const w = weigh('rotor'), b = weigh('rotorBearing');
    expect(w.mass).toBeCloseTo(ROTOR.mass, 2);
    expect(w.x).toBeCloseTo(0, 3);
    expect(-w.y).toBeCloseTo(ROTOR.reach, 2);
    expect(w.inertia + b.inertia).toBeCloseTo(ROTOR.inertia, 0);
  });
  it('hangs still with the heavy half down', () => {
    const m = watch(0);
    run(m, 5);
    expect(m.rotor).toBe(0);
  });
  it('falls from any angle, swings a few times and comes to rest near the bottom', () => {
    for (const a of [40, 90, 150, -120, 178]) {
      const m = watch(a * DEG);
      let turns = 0, dir = 0;
      run(m, 12, () => { const d = Math.sign(m.rotorSpeed); if (d && dir && d !== dir) turns++; if (d) dir = d; });
      expect(m.rotorSpeed).toBe(0);
      expect(Math.abs(wrap(m.rotor))).toBeLessThan(16 * DEG);
      expect(turns).toBeGreaterThan(a === 40 ? 0 : 1);
      expect(turns).toBeLessThan(16);
    }
  });
  it('swings at the pace of its size on the screen', () => {
    expect(TAU * Math.sqrt(SWING_LENGTH / GRAVITY)).toBeGreaterThan(0.5);
    expect(TAU * Math.sqrt(SWING_LENGTH / GRAVITY)).toBeLessThan(0.8);
  });
  it('never gains energy on its own', () => {
    const m = watch(170 * DEG);
    const energy = () => m.rotorSpeed ** 2 / 2 - (GRAVITY / SWING_LENGTH) * Math.cos(m.rotor);
    let e = energy();
    run(m, 8, () => { expect(energy()).toBeLessThan(e + 0.6); e = Math.min(e, energy()); });
  });
  it('moves the same at 30 and at 120 frames a second', () => {
    const a = watch(120 * DEG), b = watch(120 * DEG);
    run(a, 1.5, null, 1 / 30);
    run(b, 1.5, null, 1 / 120);
    expect(Math.abs(a.rotor - b.rotor)).toBeLessThan(2 * DEG);
  });
  it('lies where it is when the watch lies flat', () => {
    const m = watch(70 * DEG);
    held(m, { x: 0, y: -0.01 * GRAVITY });
    run(m, 3);
    expect(m.rotor / DEG).toBeCloseTo(70, 0);
  });
  it('winds as it swings, and a full spring is not overwound', () => {
    const m = watch(150 * DEG, 0.5), t = m.turns;
    run(m, 2);
    expect(m.turns).toBeGreaterThan(t);
    const f = watch(150 * DEG, 1);
    run(f, 2);
    expect(f.reserve).toBeLessThanOrEqual(1);
  });
  it('starts an empty watch when it is shaken long enough', () => {
    const m = watch(0, 0);
    let t = 0;
    run(m, 25, () => { t += 1 / 60; held(m, { x: 2 * GRAVITY * Math.sign(Math.sin(t * 9)), y: -GRAVITY }); });
    expect(m.running).toBe(true);
    expect(m.turns).toBeGreaterThan(0);
  });
  it('is held fast while the watch is in pieces', () => {
    const m = watch(0);
    m.rotorSpeed = 20;
    m.enabled = false;
    run(m, 1.6);
    expect(m.rotorSpeed).toBe(0);
    const at = m.rotor, turns = m.turns;
    m.feel({ pull: { x: 9000, y: 0 }, jolt: { x: 400, y: 0 }, spin: 3 });
    run(m, 1);
    expect(m.rotor).toBe(at);
    expect(m.turns).toBeCloseTo(turns, 3);
  });
});

describe('moving the picture moves the rotor', () => {
  const rig = () => {
    const camera = new PerspectiveCamera(), root = new Matrix4(), hand = new Hand();
    const look = (az, el, target = [0, 0, 0]) => {
      const a = az * DEG, e = el * DEG;
      camera.position.set(target[0] + 200 * Math.sin(a) * Math.cos(e), target[1] + 200 * Math.sin(e), target[2] + 200 * Math.cos(a) * Math.cos(e));
      camera.lookAt(...target);
      camera.updateMatrixWorld();
      return hand;
    };
    return { camera, root, hand, look };
  };
  /** Drag over `time` seconds with an even start and stop, then let go. Returns the swing, seen on the screen. */
  const drag = (from, to, time, { settle = 0 } = {}) => {
    const { camera, root, hand, look } = rig(), m = watch(0), out = [];
    const f = (o) => { m.feel(hand.update(camera, root, 1 / 60, o)); m.update(1 / 60, m.now + 1 / 60); out.push(m.rotor); };
    look(...from);
    f();
    const n = Math.round(time * 60);
    for (let i = 1; i <= n; i++) { const k = i / n, s = k * k * (3 - 2 * k); look(from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s); f(); }
    for (let i = 0; i < settle * 60; i++) f();
    return { m, out, top: Math.max(...out.map(Math.abs)), first: out.find((v) => Math.abs(v) > 0.02) };
  };

  it('gravity points to the bottom of the screen from the front, the back and above', () => {
    for (const [az, el, k] of [[0, 0, 1], [180, 0, 1], [0, 60, 0.5], [180, 60, 0.5]]) {
      const { camera, root, look } = rig(), p = look(az, el).update(camera, root, 1 / 60).pull;
      expect(p.x).toBeCloseTo(0, 3);
      expect(p.y / GRAVITY).toBeCloseTo(-k, 4);
    }
  });
  it('a standing picture gives no push', () => {
    const { camera, root, look } = rig(), h = look(170, 8);
    for (let i = 0; i < 5; i++) {
      const f = h.update(camera, root, 1 / 60);
      expect(Math.hypot(f.jolt.x, f.jolt.y) + Math.abs(f.spin)).toBeLessThan(1e-9);
    }
  });
  it('the weight stays behind: watch to the right, heavy half to the left, from both sides', () => {
    // The camera going left shows the watch turning to the right.
    const front = drag([0, 0], [-40, 0], 0.5), back = drag([180, 0], [140, 0], 0.5);
    expect(front.first).toBeLessThan(0); // left when seen from the front
    expect(back.first).toBeGreaterThan(0); // mirrored from behind, so left again
  });
  it('a calm drag swings it a little, a fast one much further, a slow one not at all', () => {
    const slow = drag([180, 6], [160, 6], 3), calm = drag([180, 6], [140, 6], 0.7, { settle: 1 }), fast = drag([180, 6], [90, 6], 0.35, { settle: 2 });
    expect(slow.top / DEG).toBeLessThan(12);
    expect(calm.top / DEG).toBeGreaterThan(15);
    expect(calm.top / DEG).toBeLessThan(80);
    expect(fast.top / DEG).toBeGreaterThan(90);
    expect(fast.top).toBeGreaterThan(2 * calm.top);
  });
  it('it calms down again after the drag', () => {
    const { m } = drag([180, 6], [90, 6], 0.35, { settle: 14 });
    expect(m.rotorSpeed).toBe(0);
  });
  it('sliding the watch across the screen swings it too', () => {
    const { camera, root, look } = rig(), h = look(180, 0);
    h.update(camera, root, 1 / 60);
    let x = 0;
    for (let i = 1; i < 10; i++) x += look(180, 0, [i * 4, 0, 0]).update(camera, root, 1 / 60).jolt.x;
    expect(Math.abs(x)).toBeGreaterThan(150);
  });
  it('a jump of the picture is not felt', () => {
    const { camera, root, look } = rig(), h = look(0, 0);
    h.update(camera, root, 1 / 60);
    const f = look(120, 30).update(camera, root, 1 / 60, { quiet: true });
    expect(f.jolt).toEqual(STILL);
    const g = h.update(camera, root, 1 / 60);
    expect(Math.hypot(g.jolt.x, g.jolt.y)).toBeLessThan(1e-9);
  });
});

describe('motion sensor of a phone', () => {
  const fake = ({ angle = 0, sign = 1, ask, orientation = true } = {}) => {
    const on = {}, win = { isSecureContext: true, performance: { now: () => win.t }, t: 0, screen: { orientation: { angle } }, addEventListener: (k, f) => { on[k] = f; }, DeviceMotionEvent: {}, DeviceOrientationEvent: {} };
    if (ask) win.DeviceMotionEvent.requestPermission = win.DeviceOrientationEvent.requestPermission = ask;
    const hold = (beta, gamma, push = [0, 0, 0]) => {
      const u = upOf(beta, gamma);
      if (orientation) on.deviceorientation({ beta, gamma });
      on.devicemotion({ accelerationIncludingGravity: { x: sign * (u.x * 9.81 + push[0]), y: sign * (u.y * 9.81 + push[1]), z: sign * (u.z * 9.81 + push[2]) } });
      win.t += 16;
    };
    return { win, hold };
  };
  const near = (a, b) => { for (const k of ['x', 'y', 'z']) expect(a[k]).toBeCloseTo(b[k], 3); };

  it('finds down on phones of both kinds', async () => {
    for (const sign of [1, -1]) {
      const { win, hold } = fake({ sign }), p = new Phone(win);
      expect(await p.begin()).toBe('on');
      expect(p.felt).toBe(null);
      for (let i = 0; i < 10; i++) hold(90, 0);
      near(p.felt, { x: 0, y: -1, z: 0 });
      hold(0, 0); // flat on a table
      near(p.felt, { x: 0, y: 0, z: -1 });
      hold(0, 90); // standing on its right edge
      near(p.felt, { x: 1, y: 0, z: 0 });
      hold(90, 0, [5, 0, 0]); // pushed to the right: the weight is left behind
      expect(p.felt.x).toBeLessThan(-0.4);
    }
  });
  it('follows the picture when the phone is held sideways', () => {
    // Top of the phone to the left: its right edge is up.
    near(toScreen({ x: -1, y: 0, z: 0 }, 90), { x: 0, y: -1, z: 0 });
    near(toScreen({ x: 1, y: 0, z: 0 }, 270), { x: 0, y: -1, z: 0 });
    near(toScreen({ x: 0, y: 1, z: 0 }, 180), { x: 0, y: -1, z: 0 });
  });
  it('goes back to the picture when the sensor falls silent or gives no tilt', async () => {
    const a = fake(), p = new Phone(a.win);
    await p.begin();
    for (let i = 0; i < 10; i++) a.hold(80, 0);
    a.win.t += 800; // a short gap changes nothing
    expect(p.felt.y).toBeLessThan(-0.9);
    a.win.t += 3000;
    expect(p.felt).toBe(null);
    const b = fake({ orientation: false }), q = new Phone(b.win);
    await q.begin();
    for (let i = 0; i < 10; i++) b.hold(80, 0);
    expect(q.felt).toBe(null);
  });
  it('asks where asking is needed and stays quiet elsewhere', async () => {
    const no = fake({ ask: () => Promise.reject(new Error('needs a tap')) });
    expect(await new Phone(no.win).begin()).toBe('ask');
    const yes = fake({ ask: () => Promise.resolve('granted') });
    expect(await new Phone(yes.win).begin()).toBe('on');
    const denied = fake({ ask: () => Promise.resolve('denied') });
    expect(await new Phone(denied.win).ask()).toBe('none');
    const http = fake();
    http.win.isSecureContext = false;
    expect(await new Phone(http.win).begin()).toBe('none');
  });
});
