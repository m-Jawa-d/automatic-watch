/** Dial, hands and case. */
import * as Y from './layout.js';
import { screw } from './common.js';
import { gearPoints } from '../core/gears.js';
import { TAU } from '../spec.js';
import { bezier } from './movement.js';
import { ringText } from './lettering.js';

const { C, F, W, circle, rect, capsule, union, band, poly, Region, Z, SIZE, DEG, STEM_Z, P2 } = Y;
const { cos, sin, sqrt, asin, PI } = Math;
const steel = 'steelPolished';

// --- Dial -----------------------------------------------------------------------
const SUB = { r0: 2.75, r1: 3.62 };
const DIAL = { inner: 11.35, outer: SIZE.dial };
const dialOutline = union(
  circle(0, 0, DIAL.outer).diff(circle(0, 0, DIAL.inner)),
  circle(F[0], F[1], SUB.r1),
  circle(0, 0, 1.75),
  capsule([0, 0], [0, -3.4], 0.42), capsule([0, 0], P2(11.8, 34), 0.3, 0.42), capsule([0, 0], P2(11.8, 146), 0.3, 0.42),
).round(0, 0.55).diff(circle(F[0], F[1], SUB.r0), circle(0, 0, 1.08)).union(union(capsule([F[0], F[1]], [0, F[1] + SUB.r0 + 0.2], 0.24), capsule([F[0], F[1]], P2(1, 0).map((v, i) => F[i] + (SUB.r0 + 0.2) * [cos(210 * DEG), sin(210 * DEG)][i]), 0.24), capsule([F[0], F[1]], [0, 1].map((i) => F[i] + (SUB.r0 + 0.2) * [cos(330 * DEG), sin(330 * DEG)][i]), 0.24), circle(F[0], F[1], 0.62)).round(0, 0.25)).diff(circle(F[0], F[1], 0.25));

export const HOUR_ANGLES = Array.from({ length: 12 }, (_, i) => PI / 2 - ((i + 1) * TAU) / 12);
export const display = [
  {
    id: 'dialSupport', name: 'Dial support ring', group: 'Display',
    info: 'Sets the dial at the right height above the motion works.',
    build: (b) => b.lathe([[14.5, 0.02], [14.95, 0.02], [14.95, 1.55], [14.92, 1.58], [14.33, 1.58], [14.3, 1.55], [14.3, 0.3], [14.33, 0.27], [14.5, 0.27]], { mat: 'brass' }),
  },
  {
    id: 'dial', name: 'Skeleton dial', group: 'Display',
    info: 'An open dial that shows the movement. The small ring at 6 o’clock is for the seconds.',
    build(b) {
      b.prism(dialOutline, Z.dial[0], Z.dial[1] - 0.06, { mat: 'dial', side: 'dialEdge', bevel: 'dialEdge', bt: 0.05, bb: 0.02 });
      for (const p of Y.DIAL_FEET) b.at(p[0], p[1], 0, (q) => q.shaft(-0.78, [[0.3, Z.dial[0] + 0.02]], 'brass'));
      // Raised minute track and seconds track.
      const top = Z.dial[1] - 0.06;
      const ink = [];
      for (let i = 0; i < 60; i++) {
        const a = PI / 2 - (i * TAU) / 60, five = i % 5 === 0;
        const r0 = five ? 14.02 : 14.28, w = five ? 0.075 : 0.035;
        ink.push(capsule([r0 * cos(a), r0 * sin(a)], [14.6 * cos(a), 14.6 * sin(a)], w));
      }
      for (let i = 0; i < 60; i++) {
        const a = PI / 2 - (i * TAU) / 60, five = i % 5 === 0;
        const r0 = i % 15 === 0 ? 2.95 : five ? 3.1 : 3.24;
        ink.push(capsule([F[0] + r0 * cos(a), F[1] + r0 * sin(a)], [F[0] + 3.42 * cos(a), F[1] + 3.42 * sin(a)], i % 15 === 0 ? 0.05 : five ? 0.035 : 0.018));
      }
      for (const m of ink) b.prism(m, top - 0.005, top + 0.012, { mat: 'ink' });
      b.lathe([[11.62, top - 0.01], [11.72, top - 0.01], [11.72, top + 0.012], [11.62, top + 0.012]], { mat: 'ink' });
    },
  },
  ...HOUR_ANGLES.map((a, i) => ({
    id: `marker${i + 1}`, name: `Hour marker, ${i + 1} o’clock`, set: 'Hour markers', group: 'Display', home: [12.8 * cos(a), 12.8 * sin(a)], turn: a,
    info: i === 11 ? 'A double bar of polished steel with luminous centers. It marks 12 o’clock.' : 'A polished steel bar with a luminous center, fixed to the dial ring.',
    build: (b) => b.at(0, 0, 0, (q) => {
      const h = i + 1, r0 = -0.87, r1 = 0.87, w = h % 3 === 0 ? 0.33 : 0.27;
      for (const o of h === 12 ? [-0.42, 0.42] : [0]) {
        const s = poly([[r0, o - w * 0.82], [r1, o - w], [r1, o + w], [r0, o + w * 0.82]]);
        const slot = poly([[r0 + 0.24, o - w * 0.4], [r1 - 0.22, o - w * 0.5], [r1 - 0.22, o + w * 0.5], [r0 + 0.24, o + w * 0.4]]).round(0.03, 0);
        q.prism(s.diff(slot), Z.dial[1] - 0.05, Z.dial[1] + 0.3, { mat: steel, bt: 0.09 });
        q.prism(slot.offset(-0.004), Z.dial[1] - 0.05, Z.dial[1] + 0.21, { mat: 'lume', bt: 0.03 });
      }
    }, a),
  })),
  {
    id: 'hourHand', name: 'Hour hand', group: 'Display', drive: 'hourHand',
    info: 'Pressed onto the tube of the hour wheel. One turn in 12 hours.',
    build: (b) => hand(b, { z: Z.hourHand, bore: 0.69, hub: 1.02, len: 8.9, tail: 0, w0: 0.36, w1: 0.72, tip: 7.2, slot: [2.6, 7.1] }),
  },
  {
    id: 'minuteHand', name: 'Minute hand', group: 'Display', drive: 'cannon',
    info: 'Pressed onto the cannon pinion. One turn an hour.',
    build(b) {
      hand(b, { z: Z.minuteHand, bore: 0.45, hub: 0.74, len: 13.45, tail: 2.9, w0: 0.27, w1: 0.52, tip: 11.7, slot: [3.6, 11.5] });
    },
  },
  {
    id: 'secondsHand', name: 'Small seconds hand', group: 'Display', home: F, drive: 'seconds',
    info: 'Sits on the arbor of the fourth wheel at 6 o’clock. It moves in 8 small steps a second.',
    build(b) {
      const s = union(capsule([0, 0], [0, 3.05], 0.085, 0.03), capsule([0, 0], [0, -0.95], 0.085, 0.05), circle(0, 0, 0.34), circle(0, -1.02, 0.2)).round(0, 0.08).diff(circle(0, 0, 0.138));
      b.prism(s, Z.secondsHand[0], Z.secondsHand[1], { mat: 'blueSteel', bt: 0.03, bb: 0.01 });
    },
  },
];

/** Faceted sword hand pointing to 12, with a luminous slot. */
function hand(b, { z, bore, hub, len, tail, w0, w1, tip, slot }) {
  const outline = union(
    poly([[-w0, 0], [w0, 0], [w1, tip], [0.05, len], [-0.05, len], [-w1, tip]]),
    ...(tail ? [capsule([0, 0], [0, -tail], w0 * 0.8, w0 * 1.25)] : []),
    circle(0, 0, hub),
  ).round(0, 0.35).diff(circle(0, 0, bore));
  const at = (y) => w0 + ((w1 - w0) * y) / tip;
  const [y0, y1] = slot;
  const win = poly([[-at(y0) * 0.45, y0], [at(y0) * 0.45, y0], [at(y1) * 0.52, y1], [0, y1 + 0.75], [-at(y1) * 0.52, y1]]).round(0.04, 0);
  b.prism(outline.diff(win), z[0], z[1], { mat: 'blueSteel', bt: 0.1, bb: 0.01 });
  b.prism(win.offset(-0.006), z[0] + 0.03, z[1] - 0.03, { mat: 'lume' });
}

// --- Case -------------------------------------------------------------------------
const RO = SIZE.caseOuter;
const TUBE_R = 1.42;
const caseProfile = [
  [15.32, 1.42], [19.55, 1.42, 'casePolished'], [RO, 0.95, 'caseBrushed'], [RO, -5.35, 'casePolished'], [19.35, -6.3, 'casePolished'],
  [18.75, -6.3], [18.75, -5.9], [16.95, -5.9], [16.95, -3.12], [15.32, -3.12],
];
function middleCase(b) {
  const half = asin(2.6 / RO);
  b.lathe(caseProfile, { mat: 'caseInner', a0: half, a1: TAU - half, segs: 200 });
  // The sector at 3 o'clock, pierced for the crown tube.
  const N = 12;
  const holeAt = (r) => poly(Array.from({ length: 64 }, (_, i) => {
    const a = (i / 64) * TAU;
    return [asin((TUBE_R * cos(a)) / r), STEM_Z + TUBE_R * sin(a)];
  }));
  const face = (z0, z1, r0, r1, out, mat) => {
    const slope = (r0 - r1) / (z1 - z0);
    const radius = (z) => r0 + ((r1 - r0) * (z - z0)) / (z1 - z0);
    const hole = holeAt((r0 + r1) / 2);
    for (let i = 0; i < N; i++) {
      const a = -half + (2 * half * i) / N, c = -half + (2 * half * (i + 1)) / N;
      b.wallPatch(rect(a, z0, c, z1).diff(hole), radius, out, mat, slope);
    }
  };
  face(0.95, 1.42, RO, 19.55, 1, 'casePolished');
  face(-5.35, 0.95, RO, RO, 1, 'caseBrushed');
  face(-6.3, -5.35, 19.35, RO, 1, 'casePolished');
  face(-3.12, 1.42, 15.32, 15.32, -1, 'caseInner');
  face(-5.9, -3.12, 16.95, 16.95, -1, 'caseInner');
  face(-6.3, -5.9, 18.75, 18.75, -1, 'caseInner');
  b.ringFace(1.42, 15.32, 19.55, -half, half, 1, 'caseInner');
  // The tube hole also cuts the ledge.
  const cut = sqrt(TUBE_R ** 2 - (STEM_Z + 3.12) ** 2);
  b.flat(band(0, 0, 15.32, 16.95, -half, half).diff(rect(14, -cut, 18, cut)), -3.12, -1, 'caseInner');
  b.ringFace(-5.9, 16.95, 18.75, -half, half, -1, 'caseInner');
  b.ringFace(-6.3, 18.75, 19.35, -half, half, -1, 'casePolished');
  // Bore of the tube hole.
  const n = 64, ch = b.ch('caseInner');
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU, y = TUBE_R * cos(a), z = STEM_Z + TUBE_R * sin(a);
    const xi = sqrt((z > -3.12 ? 15.32 : 16.95) ** 2 - y * y);
    const cur = [ch.v(xi, y, z, 0, -cos(a), -sin(a)), ch.v(sqrt(RO * RO - y * y), y, z, 0, -cos(a), -sin(a))];
    if (prev) { ch.t(prev[0], cur[1], cur[0]); ch.t(prev[0], prev[1], cur[1]); }
    prev = cur;
  }
  // Lugs: side view extruded across the strap width, with polished chamfers.
  const side = poly([
    [14.7, 0.9], ...bezier([16.6, 0.9], [20.4, 0.95], [23.0, -1.5], [23.7, -5.6], 36), ...bezier([23.75, -5.9], [23.85, -6.6], [23.5, -6.95], [22.9, -6.95], 10),
    ...bezier([22.6, -6.95], [21.6, -6.9], [21.0, -5.9], [18.8, -5.86], 18), [14.9, -5.4], [15.6, -3.0],
  ]);
  const hole2 = circle(22.35, -5.0, 0.42);
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    // Extrude along X from the inner to the outer flank.
    b.sideExtrude(side.diff(hole2), sx * 10.35, sx * 13.35, sy, { mat: 'caseBrushed', side: 'caseBrushedTop', bevel: 'casePolished', c: 0.3, taper: (y) => { const t = Math.max(0, Math.min(1, (y - 15) / 8.8)); return 0.95 * t * t; } });
  }
}
const tube = [[0.62, 15.6], [1.4, 15.6], [1.4, 20.02], [1.32, 20.1], [1.32, 21.95], [1.26, 22.0], [0.62, 22.0]];
export const exterior = [
  {
    id: 'middleCase', name: 'Middle case', group: 'Case',
    info: 'The body of the watch, with four lugs for a strap. Brushed sides, polished edges.',
    build: middleCase,
  },
  {
    id: 'caseTube', name: 'Crown tube', group: 'Case', axis: 'x',
    info: 'Lines the hole in the case. The crown gasket seals against it.',
    build: (b) => b.axial((q) => q.lathe(tube, { mat: steel })),
  },
  {
    id: 'bezel', name: 'Bezel', group: 'Case',
    info: 'The polished ring that holds the crystal. Its inner slope frames the dial.',
    build: (b) => b.lathe([
      [14.75, 1.94, 'rehaut'], [15.72, 3.36, 'casePolished'], [15.8, 3.45], [16.2, 3.45], [16.2, 4.24, 'casePolished'], [16.36, 4.38, 'casePolished'], [16.95, 4.4, 'casePolished'],
      [18.9, 3.1, 'casePolished'], [19.35, 2.45, 'casePolished'], [19.35, 1.52, 'caseInner'], [19.25, 1.44], [15.26, 1.44], [15.26, 1.94],
    ], { mat: 'caseInner', segs: 240 }),
  },
  {
    id: 'crystal', name: 'Sapphire crystal', group: 'Case',
    info: 'A domed window of synthetic sapphire. Only diamond scratches it easily.',
    build(b) {
      const n = 14, R = 15.98;
      const top = Array.from({ length: n + 1 }, (_, i) => { const r = (R - 0.25) * (1 - i / n); return [r, 4.62 + 0.62 * (1 - (r / R) ** 2)]; });
      const bot = Array.from({ length: n + 1 }, (_, i) => { const r = (15.6 * i) / n; return [r, 3.58 + 0.55 * (1 - (r / R) ** 2)]; });
      b.lathe([...top, ...bot.slice(0), [R, 3.58], [R, 4.42]], { mat: 'crystal', segs: 160 });
    },
  },
  {
    id: 'crystalGasket', name: 'Crystal gasket', group: 'Case',
    info: 'A thin ring that seals the crystal in the bezel.',
    build: (b) => b.lathe([[16.0, 3.47], [16.18, 3.47], [16.18, 4.26], [16.14, 4.3], [16.04, 4.3], [16.0, 4.26]], { mat: 'gasket' }),
  },
  {
    id: 'crown', name: 'Crown', group: 'Case', axis: 'x', drive: 'stem', slide: (p) => p.stemPull * Y.KEYLESS.pull,
    info: 'Turn it to wind the watch. Pull it out to set the hands.',
    build(b) {
      b.axial((q) => {
        const flutes = poly(gearPoints({ z: 32, m: 0.186, ha: 0.55, hf: 0.65, slack: 0.5, steps: 3 })).round(0.03, 0.03);
        q.prism(flutes.diff(circle(0, 0, 2.0)), 20.55, 23.35, { mat: 'casePolished', bt: 0.22, bb: 0.18 });
        q.lathe([[2.01, 22.7], [2.7, 23.2], [2.7, 23.36], ...Array.from({ length: 13 }, (_, i) => { const r = 2.42 * (1 - i / 12); return [r, 23.95 - 0.27 * (r / 2.42) ** 2.6]; }), [0, 23.1], [0.42, 23.1], [0.42, 22.25], [0.7, 22.25], [0.7, 22.7]], { mat: 'casePolished' });
      });
    },
  },
  {
    id: 'crownGasket', name: 'Crown gasket', group: 'Case', axis: 'x', drive: 'stem', slide: (p) => p.stemPull * Y.KEYLESS.pull,
    info: 'A rubber ring inside the crown. It keeps water out.',
    build: (b) => b.axial((q) => q.lathe(Array.from({ length: 14 }, (_, i) => [1.665 + 0.32 * cos((i * TAU) / 14), 21.1 + 0.32 * sin((i * TAU) / 14)]), { mat: 'gasket' })),
  },
  ...Y.CLAMPS.map((p, i) => ({
    id: `clamp${i + 1}`, name: 'Casing clamp', set: 'Casing clamps', group: 'Case', home: p, clamp: true,
    info: 'A small plate that holds the movement in the case.',
    build(b) {
      const a = Math.atan2(p[1], p[0]);
      const s = rect(-0.6, -0.72, 2.0, 0.72).round(0.25, 0).diff(circle(0, 0, 0.27)).rotate(a);
      b.prism(s, -3.42, -3.14, { mat: steel, bb: 0.05, bt: 0.02 });
    },
  })),
  ...Y.CLAMPS.map((p, i) => ({
    id: `clampScrew${i + 1}`, name: 'Casing clamp screw', set: 'Casing clamp screws', group: 'Screws', home: p, screw: -1,
    info: 'Blued steel screw. It holds a casing clamp.',
    build: (b) => screw(b, { r: 0.5, h: 0.24, s: 0.22, len: 1.3, seat: -3.43, slotAngle: 0.7 + i }),
  })),
  {
    id: 'casebackGasket', name: 'Caseback gasket', group: 'Case',
    info: 'A rubber ring between caseback and case. It keeps water and dust out.',
    build: (b) => b.lathe([[17.55, -6.22], [18.25, -6.22], [18.32, -6.15], [18.32, -5.99], [18.25, -5.92], [17.55, -5.92], [17.48, -5.99], [17.48, -6.15]], { mat: 'gasket' }),
  },
  {
    id: 'caseback', name: 'Caseback ring', group: 'Case',
    info: 'Screws into the case and holds the rear crystal. The six notches are for the opening tool.',
    build(b) {
      const notch = [0, 1, 2, 3, 4, 5].map((k) => { const a = ((k * 60 + 30) * PI) / 180; return poly([[17.35, -0.85], [19, -0.85], [19, 0.85], [17.35, 0.85]]).round(0.2, 0).rotate(a); });
      b.lathe([[13.6, -7.62], [13.6, -7.36], [15.1, -7.2], [15.1, -4.6], [16.9, -4.6], [16.9, -6.25], [18.6, -6.33], [18.6, -7.4], [13.95, -7.4], [13.95, -7.62]], { mat: 'caseInner', segs: 200 });
      b.prism(ringText('AUTOMATIC · 25 JEWELS · 28 800 VIBRATIONS PER HOUR · 40 HOURS OF RESERVE · ', 15.95, 0.95, 0.055), -8.158, -8.14, { mat: 'engraving' });
      b.prism(circle(0, 0, 18.6).diff(circle(0, 0, 14.5), ...notch), -8.15, -7.39, { mat: 'caseSun', side: 'casePolished', bevel: 'casePolished', bb: 0.22 });
    },
  },
  {
    id: 'casebackCrystal', name: 'Caseback crystal', group: 'Case',
    info: 'A flat sapphire window that shows the rotor and bridges.',
    build: (b) => b.lathe([[0, -8.05], [14.3, -8.05], [14.45, -7.9], [14.45, -7.64], [0, -7.64]], { mat: 'crystal', segs: 160 }),
  },
];
export { band, C, W, Region };
