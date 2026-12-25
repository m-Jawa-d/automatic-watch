/** Positions shared by several parts: screws, pillars, pockets and lever pivots. */
import { POS, Z, LINE, LINE_ANGLE, LEVER, DEG, SIZE, STEM_Z } from '../spec.js';
import { circle, rect, capsule, poly, union, band, Region } from '../core/geom2d.js';
import { STONES } from '../mech/escapement.js';
import { PULL, LEVER_PIVOT, YOKE_PIVOT, STUD_X } from '../mech/levers.js';

const { cos, sin, hypot } = Math;
export const P2 = (r, deg) => [r * cos(deg * DEG), r * sin(deg * DEG)];
export const { C, T, F, E, P, W, B, K, S, M, D, L, RA, RB } = POS;

/** Screw sizes: head radius, head height, shank radius. */
export const SCREW = {
  bridge: { r: 0.62, h: 0.3, s: 0.3 },
  small: { r: 0.46, h: 0.24, s: 0.22 },
};

export const TRAIN_SCREWS = [P2(13.86, -42), P2(13.86, -84), P2(13.86, -119)];
export const BARREL_SCREWS = [P2(13.86, 14), P2(13.86, 62), P2(13.86, 112)];
export const COCK_SCREW = P2(13.3, 143);
export const COCK_PINS = [P2(14.0, 152), P2(14.0, 134)];
export const PALLET_FEET = [[-7.9, -6.1], [-4.4, -1.62]];
export const CLAMPS = [P2(14.2, 196), P2(14.2, -26)];
export const DIAL_FEET = [P2(13.55, 96), P2(13.55, 218)];
export const COVER_FEET = [[5.45, -2.75], [1.05, -4.85]];
export const AUTO_FEET = [[-0.9, -3.2], [-2.75, 9.9], [4.05, -4.15]];
export const AUTO_POSTS = [[1.75, 3.35], [-3.25, -1.25], [-3.75, 8.2]];
export const CLICK_PIVOT = [B[0] + 3.95, B[1] + 3.1];

// Keyless works (dial side). x positions along the stem with the crown pushed in.
export const KEYLESS = {
  pull: PULL,
  leverPivot: LEVER_PIVOT,
  yokePivot: YOKE_PIVOT,
  stud: STUD_X, // stem groove
  jumperScrew: [12.35, 4.95],
  sliding: [7.2, 8.65], // tooth tips … saw base
  saw: { r0: 0.62, r1: 1.0, h: 0.26, base: 8.65 },
  winding: [9.05, 9.75],
};

/** The fork's own footprint swept through its travel (watch coordinates). */
export const lineToWatch = (r) => r.rotate(LINE_ANGLE).move(P[0], P[1]);
const forkSweep = lineToWatch(
  union(
    poly([[-0.5, -0.6], [3.6, -1.15], [4.0, 0], [3.6, 1.15], [-0.5, 0.6]]),
    ...Object.values(STONES).map((q) => poly(q).offset(0.62)),
    circle(0, 0, 0.8),
  ),
);

/** Space needed by everything that turns between plate and bridges. */
export const ENVELOPES = [
  { c: C, r: 3.92, z: Z.centerWheel },
  { c: C, r: 0.95, z: Z.centerPinion },
  { c: B, r: 5.95, z: Z.barrel },
  { c: T, r: 3.47, z: Z.thirdWheel },
  { c: T, r: 0.66, z: Z.thirdPinion },
  { c: F, r: 3.44, z: Z.fourthWheel },
  { c: F, r: 0.62, z: Z.fourthPinion },
  { c: E, r: 2.83, z: Z.escapeWheel },
  { c: E, r: 0.42, z: Z.escapePinion },
  { c: W, r: SIZE.balance + 0.06, z: Z.balance },
  { c: W, r: 1.08, z: [-2.05, -1.0] },
  { c: W, r: 2.95, z: Z.hairspring },
  { region: forkSweep, z: [-1.65, -1.05] },
];
export const pocket = (lo, hi, clear = 0.16) =>
  union(ENVELOPES.filter((e) => e.z[0] < hi + 0.05 && e.z[1] > lo - 0.05).map((e) => (e.region ? e.region.offset(clear) : circle(e.c[0], e.c[1], e.r + clear))));

export const rects = {
  /** Opening for the sliding and winding pinions. */
  pinions: union(rect(6.36, -1.16, 9.0, 1.16), rect(8.55, -1.72, 10.1, 1.72)),
};
export const holes = (list, r) => list.map((p) => circle(p[0], p[1], r));
export { circle, rect, capsule, poly, union, band, Region, hypot, STEM_Z, Z, LINE, LINE_ANGLE, LEVER, SIZE, DEG };
