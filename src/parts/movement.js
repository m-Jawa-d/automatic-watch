/** Gear train, escapement, power and automatic winding. */
import * as Y from './layout.js';
import { screw, wheel, pinion } from './common.js';
import { shockSetting } from './shock.js';
import { MESH, LEVER, TAU } from '../spec.js';
import { gear, wheelOf, pinionOf, spokeWindows } from '../core/gears.js';
import { escapeOutline, STONES, RIM_R, jewelPath } from '../mech/escapement.js';
import { HAIR, hairspringPath, mainspringPath, RibbonGeometry, MAIN } from '../core/springs.js';
import { clickAngle, CLICK_TIP, ringTeeth, RING, PAWL, PAWL_TIP, pawlAngle } from '../mech/contact.js';

const { C, T, F, E, P, W, B, K, D, L, RA, RB, circle, rect, capsule, union, band, poly, Z, SIZE, DEG } = Y;
const { cos, sin, PI } = Math;
const steel = 'steelPolished';

// --- Gear train ---------------------------------------------------------------
export const train = [
  {
    id: 'centerWheel', name: 'Center wheel and pinion', group: 'Gear train', home: C, drive: 'center',
    info: 'Turns once an hour. Its pinion is driven by the barrel, and its long arbor carries the minute hand.',
    build(b) {
      wheel(b, wheelOf(MESH.centerThird), Z.centerWheel, { mat: 'brass', n: 5, hub: 0.95, rim: 0.36, width: 0.4, curve: 0.35 });
      pinion(b, pinionOf(MESH.barrelCenter), Z.centerPinion);
      b.shaft(-3.8, [[0.4, -3.46], [0.48, -1.42], [0.62, -1.02], [0.48, -0.45], [0.4, 0.02], [0.34, 1.95]], steel);
    },
  },
  {
    id: 'thirdWheel', name: 'Third wheel and pinion', group: 'Gear train', home: T, drive: 'third',
    info: 'Passes power from the center wheel to the fourth wheel. Turns eight times an hour.',
    build(b) {
      wheel(b, wheelOf(MESH.thirdFourth), Z.thirdWheel, { mat: 'brass', n: 5, hub: 0.62, rim: 0.34, width: 0.32, curve: 0.35 });
      pinion(b, pinionOf(MESH.centerThird), Z.thirdPinion);
      b.shaft(-3.78, [[0.088, -3.46], [0.2, -2.32], [0.34, -1.98], [0.2, -0.45], [0.088, -0.1]], steel, { c: 0.03 });
    },
  },
  {
    id: 'fourthWheel', name: 'Fourth wheel and pinion', group: 'Gear train', home: F, drive: 'fourth',
    info: 'Turns once a minute. Its arbor reaches through the dial and carries the small seconds hand.',
    build(b) {
      wheel(b, wheelOf(MESH.fourthEscape), Z.fourthWheel, { mat: 'brass', n: 5, hub: 0.62, rim: 0.32, width: 0.3, curve: 0.35 });
      pinion(b, pinionOf(MESH.thirdFourth), Z.fourthPinion);
      b.shaft(-3.78, [[0.13, -3.46], [0.24, -2.92], [0.36, -2.58], [0.24, -0.45], [0.13, 2.27]], steel, { c: 0.03 });
    },
  },
  {
    id: 'escapeWheel', name: 'Escape wheel and pinion', group: 'Escapement', home: E, drive: 'escape',
    info: 'Twenty club-shaped teeth. The pallet fork lets it advance half a tooth at each beat: 8 steps a second, one turn in 5 seconds.',
    build(b) {
      const region = poly(escapeOutline()).diff(circle(0, 0, 0.12), spokeWindows({ n: 4, r0: 0.52, r1: RIM_R - 0.3, width: 0.26, fillet: 0.12 }));
      b.prism(region, Z.escapeWheel[0], Z.escapeWheel[1], { mat: 'steelSun', side: steel, bevel: steel, bt: 0.012, bb: 0.012 });
      pinion(b, pinionOf(MESH.fourthEscape), Z.escapePinion, { c: 0.012 });
      b.shaft(-3.78, [[0.078, -3.46], [0.16, -1.42], [0.3, -1.08], [0.16, -0.45], [0.078, -0.1]], steel, { c: 0.03 });
    },
  },
];

// --- Pallet fork and balance --------------------------------------------------
const forkBody = (() => {
  const x = LEVER.forkToBalance;
  const arm = (q) => {
    const m = (u, v) => [(q[0][0] + q[1][0]) / 2 * (1 - u) + (q[2][0] + q[3][0]) / 2 * u, (q[0][1] + q[1][1]) / 2 * (1 - u) + (q[2][1] + q[3][1]) / 2 * u];
    return union(capsule([0, 0], m(0.72), 0.34, 0.24), capsule(m(0.42), m(0.92), 0.235));
  };
  const jewel = union(jewelPath().map((p) => circle(p[0], p[1], 0.132 + 0.012, 28)));
  const horns = union(
    capsule([2.75, 0], [3.2, 0], 0.46, 0.5),
    capsule([3.05, 0.34], [3.42, 0.52], 0.2, 0.1), capsule([3.05, -0.34], [3.42, -0.52], 0.2, 0.1),
  );
  const lever = union(capsule([0, 0], [2.9, 0], 0.36, 0.28), horns, circle(0, 0, 0.42));
  // Room for the roller jewel's full circle once it has left the notch.
  const free = circle(x, 0, LEVER.jewelRadius + 0.16);
  return union(lever.diff(jewel, free.inter(rect(3.28, -2, 6, 2))), arm(STONES.entry), arm(STONES.exit))
    .round(0, 0.12)
    .diff(jewel, circle(0, 0, 0.1), poly(STONES.entry).offset(0.004), poly(STONES.exit).offset(0.004));
})();

export const escapement = [
  {
    id: 'palletFork', name: 'Pallet fork', group: 'Escapement', home: P, drive: 'fork', offset: Y.LINE_ANGLE,
    info: 'Swings between two stops. Its two ruby pallet stones lock and release the escape wheel, and pass a small push to the balance.',
    build(b) {
      b.prism(forkBody, Z.fork[0], Z.fork[1], { mat: 'steelBrushed', side: steel, bevel: steel, bt: 0.02, bb: 0.02 });
      for (const q of Object.values(STONES)) b.prism(poly(q).offset(-0.0025, 'miter'), -1.6, -1.1, { mat: 'ruby', bt: 0.01, bb: 0.01 });
      // Guard pin under the notch.
      b.prism(union(capsule([2.72, 0], [3.4, 0], 0.13, 0.07), poly([[3.35, -0.07], [3.53, 0], [3.35, 0.07]])), -1.37, -1.2, { mat: 'goldPolished', bt: 0.015, bb: 0.01 });
      b.prism(circle(2.86, 0, 0.09), -1.43, -1.3, { mat: 'goldPolished' });
      b.shaft(-2.26, [[0.068, -1.95], [0.15, -1.64], [0.2, -1.38], [0.15, -0.45], [0.068, -0.1]], steel, { c: 0.02 });
    },
  },
  {
    id: 'balanceWheel', name: 'Balance wheel', group: 'Regulator', home: W, drive: 'balance', offset: Y.LINE_ANGLE,
    info: 'The timekeeper. It swings to and fro 4 times a second, which is 28,800 vibrations an hour. The small gold screws set its balance.',
    build(b) {
      const r = SIZE.balance;
      const rim = circle(0, 0, r - 0.22).diff(circle(0, 0, r - 0.74));
      b.prism(rim, -2.92, -2.46, { mat: 'goldPolished', side: 'goldPolished', bt: 0.04, bb: 0.04 });
      const arms = union(circle(0, 0, 0.62), ...[0, 1, 2, 3].map((k) => capsule([0, 0], [(r - 0.62) * cos((k * PI) / 2 + PI / 4), (r - 0.62) * sin((k * PI) / 2 + PI / 4)], 0.27, 0.19))).round(0, 0.3).inter(circle(0, 0, r - 0.6)).diff(circle(0, 0, 0.1));
      b.prism(arms, -2.78, -2.6, { mat: 'brass', side: 'goldPolished', bevel: 'goldPolished', bt: 0.03, bb: 0.03 });
      for (let k = 0; k < 16; k++) {
        if (k % 4 === 0) continue;
        const a = (k * TAU) / 16 + PI / 4;
        b.at(0, 0, -2.69, (q) => q.axial((s) => {
          s.lathe([[0, r - 0.23], [0.1, r - 0.23], [0.1, r - 0.16], [0.17, r - 0.16], [0.17, r - 0.03], [0.14, r], [0, r]], { mat: 'goldPolished', segs: 14 });
        }), a);
      }
      // Staff.
      b.shaft(-3.898, [[0.06, -3.68], [0.19, -3.56], [0.26, -2.98], [0.4, -2.52], [0.26, -2.02], [0.19, -0.62], [0.06, -0.252]], steel, { c: 0.02 });
    },
  },
  {
    id: 'roller', name: 'Roller and ruby jewel', group: 'Regulator', home: W, drive: 'balance', offset: Y.LINE_ANGLE,
    info: 'A double roller on the balance staff. Its ruby jewel unlocks the pallet fork and receives the push. The small lower disc stops the fork from slipping after a knock.',
    build(b) {
      const rj = LEVER.jewelRadius;
      const jewel = circle(-rj, 0, 0.132).diff(rect(-rj - 0.4, -0.2, -rj - 0.075, 0.2));
      b.prism(circle(0, 0, 1.0).diff(circle(0, 0, 0.2), poly([[-1.2, 0.28], [-0.86, 0.22], [-0.86, -0.22], [-1.2, -0.28]]).round(0.05), jewel.offset(0.004)), -1.99, -1.8, { mat: 'steelSun', side: steel, bevel: steel, bt: 0.02, bb: 0.02 });
      b.prism(jewel, -1.98, -1.4, { mat: 'ruby', bt: 0.012 });
      b.prism(circle(0, 0, 0.45).diff(circle(0, 0, 0.2), circle(-0.56, 0, 0.27)), -1.37, -1.18, { mat: steel, bt: 0.015, bb: 0.015 });
      b.lathe([[0.2, -1.81], [0.33, -1.81], [0.33, -1.36], [0.2, -1.36]], { mat: steel });
    },
  },
  {
    id: 'hairspring', name: 'Hairspring', group: 'Regulator', home: W,
    info: 'A fine spiral spring. It always pulls the balance back to the middle. Its length sets the rate of the watch.',
    build(b) {
      // Stud end block.
      const e = hairspringPath(0);
      const p = e[e.length - 1];
      b.at(p[0], p[1], 0, (q) => q.prism(rect(-0.07, -0.1, 0.12, 0.1), -3.44, -3.2, { mat: 'goldPolished' }), HAIR.studAngle);
    },
    children: [
      { key: 'collet', drive: 'balance', offset: Y.LINE_ANGLE, build: (b) => b.prism(circle(0, 0, 0.49).diff(circle(0, 0, 0.265), rect(0.2, -0.04, 0.6, 0.04)), -3.46, -3.18, { mat: 'goldPolished', bt: 0.02, bb: 0.02 }) },
      { key: 'coil', mat: 'hairspring', dynamic: { make: () => new RibbonGeometry(hairspringPath(0), HAIR.half, Z.hairspring[0], Z.hairspring[1]), path: (p) => hairspringPath(p.balance), key: (p) => p.balance, eps: 1e-4 } },
    ],
  },
  {
    id: 'lowerShock', name: 'Lower shock setting', group: 'Regulator', home: W,
    info: 'A jewelled balance bearing held by a small spring. It gives way if the watch is dropped and saves the thin pivots.',
    build: (b) => shockSetting(b, -0.02, 1),
  },
  {
    id: 'upperShock', name: 'Upper shock setting', group: 'Regulator', home: W,
    info: 'The upper balance bearing, spring-mounted like the lower one.',
    build(b) {
      shockSetting(b, -4.13, -1);
      b.lathe([[0.87, -4.36], [0.96, -4.36], [0.96, -4.12], [0.87, -4.12]], { mat: 'goldPolished' });
    },
  },
  {
    id: 'regulator', name: 'Regulator', group: 'Regulator', home: W,
    info: 'Two pins set the working length of the hairspring. Moving the index makes the watch run a little faster or slower.',
    build(b) {
      const a = HAIR.studAngle - 0.34, u = [cos(a), sin(a)];
      const e = hairspringPath(0);
      const at = e.reduce((m, p) => (Math.abs(Math.atan2(p[1], p[0]) - a) < 0.02 && Math.hypot(...p) > 2.6 ? Math.hypot(...p) : m), 2.86);
      const ring = circle(0, 0, 1.3).diff(circle(0, 0, 0.985));
      const t = a + PI + 0.5;
      const shape = union(ring, capsule([1.15 * u[0], 1.15 * u[1]], [at * u[0], at * u[1]], 0.16, 0.2), capsule([1.1 * cos(t), 1.1 * sin(t)], [2.5 * cos(t), 2.5 * sin(t)], 0.17, 0.05)).diff(circle(0, 0, 0.985)).round(0, 0.1).diff(circle(0, 0, 0.985));
      b.prism(shape, -4.24, -4.17, { mat: 'steelBrushed', side: steel, bevel: steel, bb: 0.02 });
      for (const s of [-1, 1]) b.at((at + s * 0.095) * u[0], (at + s * 0.095) * u[1], 0, (q) => q.shaft(-4.18, [[0.045, -3.16]], 'goldPolished', { c: 0.015 }));
    },
  },
  {
    id: 'studCarrier', name: 'Stud carrier', group: 'Regulator', home: W,
    info: 'Holds the outer end of the hairspring. Turning it centers the beat of the watch.',
    build(b) {
      const a = HAIR.studAngle, u = [cos(a), sin(a)];
      const e = hairspringPath(0), p = e[e.length - 1], r = Math.hypot(...p) + 0.22;
      const shape = union(circle(0, 0, 1.3).diff(circle(0, 0, 0.985)), capsule([1.15 * u[0], 1.15 * u[1]], [r * u[0], r * u[1]], 0.17, 0.2)).round(0, 0.1).diff(circle(0, 0, 0.985));
      b.prism(shape, -4.33, -4.26, { mat: 'steelBrushed', side: steel, bevel: steel, bb: 0.02 });
      b.at(r * u[0], r * u[1], 0, (q) => q.prism(rect(-0.085, -0.1, 0.1, 0.1), -4.27, -3.16, { mat: steel, bt: 0.01 }), a);
    },
  },
];

// --- Mainspring barrel and winding wheels -----------------------------------------
const square = (h) => rect(-h, -h, h, h);
const ratchetGear = wheelOf(MESH.crownRatchet);
const crownGear = pinionOf(MESH.crownRatchet);
/** Bends a thin spring: `at` is the fixed end's distance along x, movement grows with the square of the distance. */
export const power = [
  {
    id: 'barrel', name: 'Barrel', group: 'Power', home: B, drive: 'barrel',
    info: 'A toothed drum that holds the mainspring. Its 96 teeth drive the center pinion. One turn takes 8 hours.',
    build(b) {
      const g = wheelOf(MESH.barrelCenter);
      const windows = spokeWindows({ n: 6, r0: 1.25, r1: 4.75, width: 0.5, widthOut: 0.62, fillet: 0.35, curve: 0.3 });
      b.prism(gear(g).diff(circle(0, 0, 0.62), windows), Z.barrelTeeth[0], Z.barrelTeeth[1], { mat: 'brass', side: 'brass', bevel: 'goldPolished', bt: 0.03, bb: 0.012 });
      b.lathe([[SIZE.drumInner, -2.94], [5.4, -2.94], [5.43, -2.91], [5.43, -1.84], [SIZE.drumInner, -1.84]], { mat: 'brass' });
    },
  },
  {
    id: 'barrelCover', name: 'Barrel cover', group: 'Power', home: B, drive: 'barrel',
    info: 'Snaps into the drum and keeps the mainspring flat.',
    build(b) {
      const windows = spokeWindows({ n: 6, r0: 1.25, r1: 4.75, width: 0.5, widthOut: 0.62, fillet: 0.35, curve: -0.3 });
      b.prism(circle(0, 0, SIZE.drumInner - 0.015).diff(circle(0, 0, 0.62), windows), -2.93, -2.75, { mat: 'steelSnail', side: steel, bevel: steel, bb: 0.03, bt: 0.03 });
    },
  },
  {
    id: 'barrelArbor', name: 'Barrel arbor', group: 'Power', home: B, drive: 'ratchet',
    info: 'The axle of the barrel. The inner end of the mainspring hooks onto it, and the ratchet wheel turns it to wind the spring.',
    build(b) {
      b.shaft(-3.94, [[0.56, -2.72], [SIZE.arbor, -1.89], [0.58, -1.48], [0.49, -0.08]], steel, { bore: 0.2, boreTo: -3.0 });
      b.prism(square(0.36).round(0.04, 0).diff(circle(0, 0, 0.2)), -4.255, -3.93, { mat: steel, bb: 0.02 });
    },
  },
  {
    id: 'mainspring', name: 'Mainspring', group: 'Power', home: B,
    info: 'A long steel strip that stores the energy. Fully wound it runs the watch for 40 hours. Its outer end slips along the drum wall when full, so it cannot be overwound.',
    build() {},
    children: [
      { key: 'coil', mat: 'mainspring', drive: 'ratchet', dynamic: { make: () => new RibbonGeometry(mainspringPath(5), MAIN.t / 2, MAIN.z[0], MAIN.z[1]), path: (p) => mainspringPath(p.turns), key: (p) => p.turns, eps: 0.004 } },
    ],
  },
  {
    id: 'ratchetWheel', name: 'Ratchet wheel', group: 'Power', home: B, drive: 'ratchet',
    info: 'Sits on the square of the barrel arbor. Both the crown and the rotor turn it to wind the mainspring.',
    build(b) {
      b.prism(gear(ratchetGear).diff(square(0.375)), Z.ratchet[0], Z.ratchet[1], { mat: 'steelSnail', side: steel, bevel: steel, bt: 0.02, bb: 0.035 });
    },
  },
  { id: 'ratchetScrew', name: 'Ratchet wheel screw', group: 'Screws', home: B, drive: 'ratchet', screw: -1, info: 'Blued steel screw. It holds the ratchet wheel on the arbor.', build: (b) => screw(b, { r: 0.92, h: 0.21, s: 0.185, len: 1.1, seat: -4.27 }) },
  {
    id: 'crownWheel', name: 'Crown wheel', group: 'Winding and setting', home: K, drive: 'crownWheel',
    info: 'Turns the winding motion through a right angle. Face teeth below meet the winding pinion, edge teeth drive the ratchet wheel.',
    build(b) {
      b.prism(gear(crownGear).diff(circle(0, 0, 1.22)), Z.ratchet[0], Z.ratchet[1], { mat: 'steelSnail', side: steel, bevel: steel, bt: 0.02, bb: 0.035 });
      b.faceTeeth(steel, { n: 28, r0: 2.52, r1: 3.06, zBase: -3.978, zTip: -3.5, base: 0.27, tip: 0.13 });
    },
  },
  { id: 'crownWheelScrew', name: 'Crown wheel screw', group: 'Screws', home: K, screw: -1, info: 'Blued steel screw. It holds the crown wheel on its seat. In real watches it often has a left-hand thread.', build: (b) => screw(b, { r: 1.72, h: 0.2, s: 0.23, len: 0.86, seat: -4.285, slotAngle: 1.1 }) },
  {
    id: 'click', name: 'Click', group: 'Power', home: Y.CLICK_PIVOT, drive: (p) => clickAngle(p.ratchet),
    info: 'A pawl that lets the ratchet wheel turn forwards only. It makes the clicking sound when you wind a watch.',
    build(b) {
      const arm = union(poly(CLICK_TIP).offset(-0.004, 'miter'), circle(0, 0, 0.62), capsule([0, 0], [-2.05, 0.93], 0.5, 0.26)).round(0, 0.12).diff(circle(0, 0, 0.27));
      b.prism(arm, Z.ratchet[0], Z.ratchet[1], { mat: 'steelBrushed', side: steel, bevel: steel, bb: 0.04, bt: 0.02 });
    },
  },
  { id: 'clickScrew', name: 'Click screw', group: 'Screws', home: Y.CLICK_PIVOT, screw: -1, info: 'Blued steel screw. The click turns on its shoulder.', build: (b) => screw(b, { r: 0.52, h: 0.2, s: 0.22, len: 0.95, seat: -4.27, slotAngle: 2.2 }) },
  {
    id: 'clickSpring', name: 'Click spring', group: 'Power',
    info: 'A thin wire spring. It presses the click into the teeth of the ratchet wheel.',
    build() {},
    children: [{
      key: 'wire', mat: 'springSteel',
      dynamic: {
        make: () => new RibbonGeometry(clickSpringPath(0), 0.055, -4.2, -4.03),
        path: (p) => clickSpringPath(-clickAngle(p.ratchet)), key: (p) => clickAngle(p.ratchet), eps: 1e-3,
      },
    }, {
      key: 'anchor', build: (b) => b.at(9.3, 10.35, 0, (q) => q.shaft(-4.24, [[0.3, -4.0], [0.3, -3.92], [0.185, -3.62]], steel)),
    }],
  },
];
/** Wire from its anchor to the back of the click; the free end follows the click's lift. */
export function clickSpringPath(lift) {
  const [x, y] = Y.CLICK_PIVOT;
  const c = cos(-lift), s = sin(-lift);
  const l = [-1.75, 0.79 + 0.29 + 0.075];
  const end = [x + l[0] * c - l[1] * s, y + l[0] * s + l[1] * c];
  const P0 = [9.0, 10.42], P1 = [7.6, 11.55], P2 = [5.6, 11.1 + lift * 0.8], P3 = [end[0], end[1] + 0.0];
  return bezier(P0, P1, P2, P3, 40);
}
export const bezier = (a, b, c, d, n) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t;
  return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
});

// --- Automatic winding ---------------------------------------------------------
const reverser = (id, name, home, outer, inner, slip) => ({
  id, name, group: 'Automatic winding', home,
  info: 'Contains two pawls that grip in one direction only. The pair turn opposite ways, so the rotor winds the spring whichever way it swings.',
  drive: outer,
  build(b) {
    const g = gear({ z: 30, m: 0.1 });
    b.prism(g.diff(poly(ringTeeth())), Z.autoReverser[0], Z.autoReverser[1], { mat: 'brass', side: 'brass', bevel: 'goldPolished', bt: 0.012, bb: 0.012 });
    const cover = circle(0, 0, 1.36).diff(circle(0, 0, 0.17), ...[0, 1, 2, 3, 4].map((k) => circle(0.74 * cos((k * TAU) / 5), 0.74 * sin((k * TAU) / 5), 0.27)));
    b.prism(cover, -5.91, -5.849, { mat: 'steelSun', side: steel, bevel: steel, bb: 0.012 });
  },
  children: [
    {
      key: 'hub', drive: inner,
      build(b) {
        b.prism(circle(0, 0, 1.0), -5.635, -5.57, { mat: 'steelSun', side: steel, bt: 0.01, bb: 0.01 });
        pinion(b, pinionOf(MESH.reverserReduction), [-5.575, -5.31], { c: 0.012 });
        b.shaft(-6.3, [[0.088, -6.0], [0.15, -5.0], [0.088, -4.64]], steel, { c: 0.02 });
        for (const s of [1, -1]) b.at(s * PAWL.pivot[0], s * PAWL.pivot[1], 0, (q) => q.shaft(-5.84, [[0.075, -5.63]], steel, { c: 0.015 }));
      },
    },
    ...[0, 1].map((h) => ({
      key: `pawl${h}`, drive: (p) => p[inner] + pawlAngle(p[slip], h), offset: 0,
      // A pawl turns with the hub and swings about its own pin.
      pivot: { at: PAWL.pivot, turn: h * PI, carrier: inner, own: (p) => pawlAngle(p[slip], h) },
      build(b) {
        const s = union(poly(PAWL_TIP), circle(0, 0, 0.2)).round(0, 0.05).offset(-0.004).diff(circle(0, 0, 0.085));
        b.prism(s, -5.83, -5.655, { mat: steel, bt: 0.012, bb: 0.012 });
      },
    })),
  ],
});
const RO = SIZE.rotor;
const rotorWindows = union(
  band(0, 0, 3.5, 11.2, 191 * DEG, 246 * DEG), band(0, 0, 3.5, 11.2, 251.5 * DEG, 288.5 * DEG), band(0, 0, 3.5, 11.2, 294 * DEG, 349 * DEG),
).round(0.7, 0);
export const automatic = [
  {
    id: 'drivingWheel', name: 'Ratchet driving wheel', group: 'Automatic winding', home: D, drive: 'driving',
    info: 'The last gear of the self-winding train. Its pinion turns the ratchet wheel.',
    build(b) {
      wheel(b, wheelOf(MESH.reductionDriving), Z.autoDriving, { mat: 'brass', n: 4, hub: 0.55, rim: 0.34, width: 0.32, curve: 0.3 });
      pinion(b, pinionOf(MESH.drivingRatchet), [-4.6, -3.97]);
      b.shaft(-6.3, [[0.088, -6.0], [0.2, -5.28], [0.3, -4.94], [0.24, -3.88], [0.088, -3.52]], steel, { c: 0.02 });
    },
  },
  {
    id: 'reductionWheel', name: 'Reduction wheel', group: 'Automatic winding', home: L, drive: 'reduction',
    info: 'Slows the fast rotor and adds force. In total the rotor turns 135 times for one turn of the ratchet wheel.',
    build(b) {
      wheel(b, wheelOf(MESH.reverserReduction), Z.autoReduction, { mat: 'brass', n: 5, hub: 0.55, rim: 0.34, width: 0.3, curve: 0.3 });
      pinion(b, pinionOf(MESH.reductionDriving), [-5.23, -4.99], { c: 0.014 });
      b.shaft(-6.3, [[0.088, -6.0], [0.18, -5.6], [0.28, -5.26], [0.18, -4.92], [0.088, -4.64]], steel, { c: 0.02 });
    },
  },
  reverser('reverserA', 'First reversing wheel', RA, 'outerA', 'pinionA', 'slipA'),
  reverser('reverserB', 'Second reversing wheel', RB, 'outerB', 'pinionB', 'slipB'),
  {
    id: 'rotorBearing', name: 'Rotor ball bearing', group: 'Automatic winding',
    info: 'Seven steel balls let the rotor turn almost without friction. The toothed outer ring drives the reversing wheels.',
    drive: 'rotor',
    build(b) {
      b.prism(gear({ z: 36, m: 0.1 }).diff(circle(0, 0, 1.4)), Z.autoReverser[0], Z.autoReverser[1], { mat: 'steelSun', side: steel, bevel: steel, bt: 0.012, bb: 0.012 });
      b.lathe([[1.17, -5.56], [1.5, -5.56], [1.5, -6.5], [1.42, -6.54], [1.42, -6.93], [1.38, -6.97], [1.17, -6.97], [1.17, -6.02], [1.215, -5.94], [1.215, -5.82], [1.17, -5.74]], { mat: steel });
    },
    children: [
      { key: 'inner', build: (b) => b.lathe([[0.475, -5.52], [0.83, -5.52], [0.83, -5.74], [0.785, -5.82], [0.785, -5.94], [0.83, -6.02], [0.83, -6.18], [0.475, -6.18]], { mat: steel }) },
      {
        key: 'balls', drive: (p) => p.rotor * 0.44,
        build(b) {
          for (let k = 0; k < 7; k++) {
            const a = (k * TAU) / 7, n = 10;
            b.at(cos(a), sin(a), -5.88, (q) => q.lathe(Array.from({ length: n + 1 }, (_, i) => [0.19 * sin((i * PI) / n), -0.19 * cos((i * PI) / n)]), { mat: steel, segs: 16 }));
          }
        },
      },
    ],
  },
  {
    id: 'rotor', name: 'Rotor', group: 'Automatic winding', drive: 'rotor',
    info: 'A heavy half-disc that swings as the wearer moves. Drag the watch quickly to swing it. It winds the mainspring in both directions.',
    build(b) {
      const half = band(0, 0, 2.0, RO, 180 * DEG, 360 * DEG);
      const web = union(half, circle(0, 0, 2.7)).round(0, 0.8).inter(circle(0, 0, RO)).diff(rotorWindows, circle(0, 0, 1.44));
      b.prism(web, Z.rotor[0], Z.rotor[1], { mat: 'rotor', bottom: 'rotor', top: 'bridgeSide', side: steel, bevel: 'bevel', bb: 0.12, bt: 0.03 });
      const rim = band(0, 0, 12.35, RO, 181.5 * DEG, 358.5 * DEG).round(0.3, 0);
      b.prism(rim, Z.rotor[1] - 0.005, Z.rotorRim[1], { mat: 'tungsten', side: 'tungsten', bevel: 'tungsten', bt: 0.08 });
      const inlay = band(0, 0, 11.75, 12.0, 184 * DEG, 356 * DEG).round(0.1, 0);
      b.prism(inlay, Z.rotor[0] - 0.05, Z.rotor[0] + 0.01, { mat: 'goldPolished', bb: 0.03 });
    },
  },
  { id: 'rotorScrew', name: 'Rotor screw', group: 'Screws', screw: -1, info: 'Blued steel screw. It fixes the bearing, and so the rotor, to the movement.', build: (b) => screw(b, { r: 0.76, h: 0.26, s: 0.25, len: 1.05, seat: -6.2, slotAngle: 0.8 }) },
];
export { RING };
