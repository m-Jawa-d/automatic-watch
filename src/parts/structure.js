/** Main plate, bridges, cocks, their screws and jewels. */
import * as Y from './layout.js';
import { screw, jewel } from './common.js';
import { SETTING } from './shock.js';

const { C, T, F, E, P, W, B, K, S, M, D, L, RA, RB, circle, rect, capsule, union, band, poly, Z, SIZE, DEG, holes, P2, KEYLESS, STEM_Z } = Y;
const R = SIZE.plate;
const cap = (a, b, r, q) => capsule(a, b, r, q);

/** Jewels: axis, radii and which layer they sit in. Lower = plate, upper = bridge. */
const J = {
  center: { c: C, r: 0.78, hole: 0.415 },
  third: { c: T, r: 0.55, hole: 0.1 },
  fourth: { c: F, r: 0.55, hole: 0.145 },
  escape: { c: E, r: 0.5, hole: 0.09 },
};
export const JEWEL_R = J;

// --- Main plate -------------------------------------------------------------
const hub = (p, r) => circle(p[0], p[1], r);
function floorOutline() {
  const slab = poly([[6.1, -4.4], [12.9, -5.4], [14, 0], [13, 6.6], [6.3, 6.4], [6.0, 2.2]]).round(0.6);
  const web = union(
    slab,
    hub(C, 1.75), hub(T, 1.25), hub(F, 1.35), hub(E, 1.25), hub(P, 1.05), hub(W, 1.95), hub(B, 1.55), hub(M, 1.0),
    ...Y.PALLET_FEET.map((p) => hub(p, 0.95)), ...Y.COVER_FEET.map((p) => hub(p, 0.85)),
    cap(C, T, 1.0, 0.85), cap(T, F, 0.8), cap(F, E, 0.8), cap(E, P, 0.75), cap(P, W, 0.8, 0.9),
    cap(P, Y.PALLET_FEET[0], 0.7), cap(P, Y.PALLET_FEET[1], 0.7), cap(Y.PALLET_FEET[1], C, 0.65, 0.9),
    cap(W, P2(14, 176), 1.15, 1.6), cap(W, P2(14, 138), 1.0, 1.9),
    cap(Y.PALLET_FEET[0], P2(14, 217), 0.75, 1.6), cap(E, P2(14, 236), 0.75, 1.5),
    cap(F, P2(14, -98), 0.9, 1.7), cap(F, P2(14, -72), 0.8, 1.5), cap(T, P2(14, -46), 0.8, 1.6),
    cap(C, B, 0.95, 1.05), cap(B, P2(14, 52), 0.9, 1.6), cap(B, P2(14, 84), 0.9, 1.6), cap(C, P2(14, 112), 0.8, 1.7),
    cap(M, Y.COVER_FEET[0], 0.8), cap(Y.COVER_FEET[0], [8, -4], 0.9, 1.5), cap(Y.COVER_FEET[1], T, 0.75),
    cap(C, [6.4, 3.2], 0.9, 1.6),
  );
  return union(web, Y.Region.of(...[]).union(circle(0, 0, R - 0.02).diff(circle(0, 0, 12.75))))
    .round(0, 0.62)
    .inter(circle(0, 0, R));
}
/** Hollow in the dial face that holds the keyless levers. */
const recess = poly([[6.6, -1.3], [10.2, -1.3], [13.6, -0.9], [14.05, 1.4], [13.75, 5.9], [11.5, 7.6], [7.2, 6.2], [6.15, 5.2], [6.5, 1.75]]).round(0.5).inter(circle(0, 0, 14.12));
const stemSlots = union(
  capsule([KEYLESS.stud, 0], [KEYLESS.stud + KEYLESS.pull, 0], 0.32),
);
const settingPocket = circle(S[0], S[1], 1.56);

export const mainPlate = {
  id: 'mainPlate', name: 'Main plate', group: 'Structure',
  info: 'The base of the movement. Every wheel, lever and bridge is mounted on it. This one is pierced so the train can be seen from the dial.',
  build(b) {
    const o = { mat: 'plate', side: 'plateSide', bevel: 'plateBevel' };
    const jewelHoles = [hub(C, J.center.r + 0.01), hub(T, J.third.r + 0.01), hub(F, J.fourth.r + 0.01), hub(E, J.escape.r + 0.01), hub(P, 0.43), hub(W, SETTING.r + 0.02)];
    const common = [...jewelHoles, hub(B, 0.52), settingPocket, Y.rects.pinions, stemSlots, ...holes(Y.DIAL_FEET, 0.33)];
    const floor = floorOutline();
    const posts = [hub(M, 0.55), ...Y.COVER_FEET.map((p) => hub(p, 0.55))];
    b.prism(floor.diff(...common, recess, ...holes([...Y.COVER_FEET], 0.2)), Z.recess[0] - 0.01, 0, { ...o, bt: 0.09 });
    b.prism(floor.diff(...common, circle(...KEYLESS.jumperScrew, 0.24)), Z.floor[0], Z.floor[1], o);

    // Rim and the block that carries the stem.
    const channel = rect(10, -0.62, 16, 0.62);
    const tip = rect(5.3, -0.3, 6.6, 0.3);
    const block = poly([[6.4, -4.6], [13.6, -5], [13.6, 5], [9.6, 4.4], [8.4, 2.6], [6.4, 1.5]]);
    const rim = circle(0, 0, R).diff(circle(0, 0, 13.43));
    const solid = union(rim, block).diff(Y.pocket(-3.09, -0.9), Y.rects.pinions).round(0.12, 0.3).diff(Y.rects.pinions);
    const screwHoles = [...holes([...Y.TRAIN_SCREWS, ...Y.BARREL_SCREWS], 0.32), circle(...Y.COCK_SCREW, 0.32), ...holes(Y.COCK_PINS, 0.23), ...holes(Y.CLAMPS, 0.24)];
    b.prism(solid.diff(...screwHoles), -3.09, -2.9, { ...o, bb: 0.05 });
    b.prism(solid.diff(...screwHoles, channel, tip), -2.905, -1.595, o);
    b.prism(solid.diff(stemSlots, ...screwHoles), -1.6, -0.89, { ...o, bottom: 'plateSide' });

    // Pillars: pallet bridge, banking pins.
    for (const p of Y.PALLET_FEET) b.prism(hub(p, 0.6).diff(hub(p, 0.215)), -1.84, -0.9, { ...o, bb: 0.03 });
    for (const p of bankingPins()) b.prism(hub(p, 0.16), -1.66, -0.9, { mat: 'steelPolished', bb: 0.03 });

    // Setting wheel stud on its own web, below the wheel.
    const web = union(cap(S, [6.05, -2.7], 0.5, 0.8), cap([6.05, -2.7], [7.4, -3.2], 0.8, 0.95)).round(0, 0.3);
    b.prism(web, -1.95, -1.52, { ...o, bb: 0.03 });
    b.prism(union(rect(5.75, -0.62, 6.3, -0.3), rect(5.75, 0.3, 6.3, 0.5)), -2.5, -1.95, o);
    b.at(S[0], S[1], 0, (q) => q.shaft(-1.53, [[0.3, 0.93]], 'steelPolished'));
    // Minute wheel post and cover pillars.
    b.at(M[0], M[1], 0, (q) => q.shaft(-0.05, [[0.5, 0.12], [0.26, 0.93]], 'steelPolished'));
    for (const p of Y.COVER_FEET) b.prism(hub(p, 0.55).diff(hub(p, 0.2)), 0, 0.95, { ...o, bt: 0.03 });
    // Lever pivots.
    for (const p of [KEYLESS.leverPivot, KEYLESS.yokePivot]) b.at(p[0], p[1], 0, (q) => q.shaft(-0.46, [[0.3, -0.005]], 'steelPolished'));
    // Anchor pin of the yoke spring.
    b.at(9.75, 5.85, 0, (q) => q.shaft(-0.46, [[0.22, -0.005]], 'steelPolished'));
    void posts;
  },
};
/** Banking pins stand where the lever reaches the end of its travel. */
export function bankingPins() {
  const x = 2.25, y = 0.325 + 0.16 + 0.012;
  return [1, -1].map((s) => {
    const a = s * Y.LEVER.bank;
    const px = x * Math.cos(a) - s * y * Math.sin(a), py = x * Math.sin(a) + s * y * Math.cos(a);
    const t = Math.atan2(Y.LINE[1], Y.LINE[0]);
    return [P[0] + px * Math.cos(t) - py * Math.sin(t), P[1] + px * Math.sin(t) + py * Math.cos(t)];
  });
}

// --- Bridges ----------------------------------------------------------------
const bridgeFinish = { mat: 'geneva', bottom: 'plateSide', top: 'plateSide', side: 'bridgeSide', bevel: 'bevel' };
/** Two layers so that screw heads sit in counterbores. The visible face is at low z. */
function bridge(b, region, [z0, z1], { through = [], sinks = [], head = 0.3, bevel = 0.13, seatHoles = [] }) {
  const zs = z0 + head + 0.02;
  b.prism(region.diff(...through, ...sinks), z0, zs, { ...bridgeFinish, bottom: 'geneva', bb: bevel });
  b.prism(region.diff(...through, ...seatHoles), zs, z1, { ...bridgeFinish, top: 'bridgeUnder', bottom: 'geneva' });
}
const spots = (list, s) => ({ sinks: holes(list, s.r + 0.035), seatHoles: holes(list, s.s + 0.02) });

const trainOutline = union(
  band(0, 0, 10.9, SIZE.bridge, -123 * DEG, -34 * DEG),
  cap([0.3, -11.8], F, 2.3, 1.55), cap(F, C, 1.3, 1.65), cap(F, E, 1.35, 1.2), cap(T, [4.6, -10.6], 1.25, 1.9), cap(T, C, 1.15, 1.5),
  cap(T, Y.AUTO_FEET[2], 1.15, 0.95), cap(Y.AUTO_FEET[2], P2(12.6, -40), 0.95, 1.9), hub(Y.AUTO_FEET[0], 0.95),
).round(0, 0.95).inter(circle(0, 0, SIZE.bridge));

export const trainBridge = {
  id: 'trainBridge', name: 'Train bridge', group: 'Structure',
  info: 'Holds the upper pivots of the center, third, fourth and escape wheels. The stripes and polished bevels are decoration by hand.',
  build(b) {
    const js = [hub(C, J.center.r + 0.13), hub(T, J.third.r + 0.13), hub(F, J.fourth.r + 0.13), hub(E, J.escape.r + 0.13)];
    const s = spots(Y.TRAIN_SCREWS, Y.SCREW.bridge);
    bridge(b, trainOutline, Z.bridge, {
      through: [hub(C, J.center.r + 0.01), hub(T, J.third.r + 0.01), hub(F, J.fourth.r + 0.01), hub(E, J.escape.r + 0.01)],
      sinks: [...s.sinks, ...js, ...holes([Y.AUTO_FEET[0], Y.AUTO_FEET[2]], 0.24)],
      seatHoles: [...s.seatHoles, ...holes([Y.AUTO_FEET[0], Y.AUTO_FEET[2]], 0.24)],
    });
  },
};

const barrelOutline = union(
  band(0, 0, 10.9, SIZE.bridge, -17 * DEG, 126 * DEG),
  circle(B[0], B[1], 6.15), circle(K[0], K[1], 3.85), cap(D, B, 1.1, 2), cap(Y.AUTO_FEET[1], P2(12.8, 104), 1.0, 1.9), cap(K, P2(12.9, 8), 3.3, 3.2),
  cap(D, Y.AUTO_FEET[1], 1.0, 1.0), cap(Y.CLICK_PIVOT, P2(12.9, 50), 1.3, 1.6),
).round(0, 0.9).diff(circle(C[0], C[1], 1.95), trainOutline.offset(0.14)).inter(circle(0, 0, SIZE.bridge)).round(0.5, 0);
const barrelWindows = union(
  band(B[0], B[1], 4.3, 5.55, 62 * DEG, 128 * DEG), band(B[0], B[1], 4.3, 5.55, 205 * DEG, 262 * DEG),
).round(0.45, 0);
export const CROWN_SEAT = { boss: 1.2, r0: 2.3, r1: 3.28 };

export const barrelBridge = {
  id: 'barrelBridge', name: 'Barrel bridge', group: 'Structure',
  info: 'Holds the upper end of the barrel arbor. The ratchet wheel, crown wheel and click sit on top of it.',
  build(b) {
    const s = spots(Y.BARREL_SCREWS, Y.SCREW.bridge);
    const groove = circle(K[0], K[1], CROWN_SEAT.r1).diff(circle(K[0], K[1], CROWN_SEAT.r0));
    const opening = rect(8.7, -1.5, 10.15, 1.5);
    const upperSlot = rect(6.3, -0.8, 8.8, 0.8);
    const deep = -3.38;
    const base = barrelOutline.diff(barrelWindows, hub(B, 0.62), hub(D, 0.51), circle(...Y.CLICK_PIVOT, 0.24), circle(...Y.AUTO_FEET[1], 0.24));
    const zs = Z.bridge[0] + 0.32;
    b.prism(base.diff(groove, ...s.sinks, hub(D, 0.64), hub(K, 0.26), circle(...CLICK_SPRING_PIN, 0.2)), Z.bridge[0], zs, { ...bridgeFinish, bottom: 'geneva', bb: 0.13 });
    b.prism(base.diff(groove, rect(8.9, -1.1, 9.95, 1.1), ...s.seatHoles, hub(K, 0.26)), zs, deep, { ...bridgeFinish, bottom: 'geneva', top: 'plateSide' });
    b.prism(base.diff(opening, upperSlot, ...s.seatHoles), deep, Z.bridge[1], { ...bridgeFinish, bottom: 'plateSide' });
    // Seat for the crown wheel.
    b.prism(circle(K[0], K[1], CROWN_SEAT.boss).diff(hub(K, 0.26)), -4.27, Z.bridge[0], { mat: 'steelPolished', bb: 0.04 });
  },
};
export const CLICK_SPRING_PIN = [9.3, 10.35];

const cockFoot = band(0, 0, 10.2, SIZE.bridge, 130 * DEG, 160 * DEG).diff(circle(W[0], W[1], SIZE.balance + 0.35)).round(0.6, 0);
const cockArm = union(cockFoot, cap(P2(12.6, 145), W, 2.3, 1.75)).round(0, 1.4);
export const balanceCock = {
  id: 'balanceCock', name: 'Balance cock', group: 'Structure',
  info: 'A bridge with one foot. It carries the upper balance bearing, the regulator and the hairspring stud.',
  build(b) {
    const s = Y.SCREW.bridge;
    const zs = Z.cock[0] + s.h + 0.02;
    const set = hub(W, SETTING.r + 0.02);
    b.prism(cockArm.diff(set, circle(...Y.COCK_SCREW, s.r + 0.035)), Z.cock[0], zs, { ...bridgeFinish, bottom: 'geneva', bb: 0.13 });
    b.prism(cockArm.diff(set, circle(...Y.COCK_SCREW, s.s + 0.02)), zs, Z.cock[1], { ...bridgeFinish, bottom: 'geneva' });
    b.prism(cockFoot.diff(circle(...Y.COCK_SCREW, s.s + 0.02), ...holes(Y.COCK_PINS, 0.2)), Z.cock[1], -3.1, { ...bridgeFinish });
    for (const p of Y.COCK_PINS) b.at(p[0], p[1], 0, (q) => q.shaft(-3.7, [[0.19, -2.7]], 'steelPolished'));
  },
};

const palletOutline = union(cap(Y.PALLET_FEET[0], P, 0.78, 0.72), cap(P, Y.PALLET_FEET[1], 0.72, 0.68)).round(0, 0.8);
export const palletBridge = {
  id: 'palletBridge', name: 'Pallet bridge', group: 'Structure',
  info: 'A small bridge that holds the upper pivot of the pallet fork.',
  build(b) {
    const s = { r: 0.44, h: 0.2, s: 0.2 };
    bridge(b, palletOutline, Z.palletBridge, { through: [hub(P, 0.43)], ...spots(Y.PALLET_FEET, s), head: s.h, bevel: 0.07 });
  },
};

const coverOutline = union(cap(M, S, 0.85, 0.75), cap(M, Y.COVER_FEET[0], 0.8), cap(S, Y.COVER_FEET[0], 0.75), cap(M, Y.COVER_FEET[1], 0.85, 0.75)).round(0, 0.5);
export const minuteCover = {
  id: 'minuteCover', name: 'Minute-work cover', group: 'Structure',
  info: 'Keeps the minute wheel and setting wheel on their posts under the dial.',
  build(b) {
    b.prism(coverOutline.diff(hub(M, 0.2), hub(S, 0.2), ...holes(Y.COVER_FEET, 0.22)), Z.cover[0], Z.cover[1], { mat: 'steelBrushed', side: 'steelPolished', bevel: 'steelPolished', bt: 0.05, bb: 0.02 });
  },
};

// --- Automatic module bridges -------------------------------------------------
const uDisc = [hub(RA, 1.0), hub(RB, 1.0), hub(L, 1.05), hub(D, 1.05)];
const lowerOutline = union(
  circle(0, 0, 2.5), ...uDisc,
  cap(C, Y.AUTO_FEET[0], 1.6, 0.95), cap(C, Y.AUTO_FEET[2], 1.4, 0.95), cap(C, RA, 1.6, 0.9), cap(RA, L, 0.8), cap(RB, L, 0.8), cap(C, RB, 1.4, 0.9), cap(L, D, 0.85), cap(D, Y.AUTO_FEET[1], 0.9),
  cap(C, Y.AUTO_POSTS[0], 1.3, 0.8), cap(C, Y.AUTO_POSTS[1], 1.3, 0.8), cap(L, Y.AUTO_POSTS[2], 0.85, 0.8), cap(Y.AUTO_POSTS[2], Y.AUTO_FEET[1], 0.75, 0.9), cap(RA, D, 0.7), cap(RA, Y.AUTO_POSTS[0], 0.8),
).round(0, 0.55);
export const autoLower = {
  id: 'autoLower', name: 'Automatic lower bridge', group: 'Automatic winding',
  info: 'The base of the self-winding module. Its center post carries the rotor bearing.',
  build(b) {
    const j = [hub(RA, 0.43), hub(RB, 0.43), hub(L, 0.43)];
    const big = hub(D, 1.0); // the driving pinion passes through here
    const s = spots(Y.AUTO_FEET, Y.SCREW.small);
    bridge(b, lowerOutline, Z.autoLower, { through: [...j, big, ...holes(Y.AUTO_POSTS, 0.23)], ...s, head: 0.24, bevel: 0.08 });
    for (const p of Y.AUTO_FEET) b.prism(hub(p, 0.62).diff(hub(p, 0.24)), Z.autoLower[1], -3.91, { mat: 'bridgeSide' });
    for (const p of Y.AUTO_POSTS) b.prism(hub(p, 0.5).diff(hub(p, 0.23)), Z.autoUpper[1] + 0.01, Z.autoLower[0], { mat: 'bridgeSide' });
    b.lathe([[0.27, -6.16], [0.46, -6.16], [0.46, -5.5], [1.05, -5.42], [1.05, -4.9], [0.27, -4.9]], { mat: 'steelPolished' });
  },
};
const upperOutline = union(
  circle(0, 0, 3.05), hub(RA, 1.0), hub(RB, 1.05), hub(L, 1.15), hub(D, 1.1), cap(RA, RB, 0.8), cap(RB, L, 0.9), cap(L, D, 0.95), cap(RA, D, 0.85), cap(L, Y.AUTO_POSTS[2], 0.95, 0.85), cap(D, Y.AUTO_POSTS[2], 0.8), cap(C, Y.AUTO_POSTS[0], 2.4, 0.85), cap(C, Y.AUTO_POSTS[1], 2.4, 0.85),
).round(0, 0.5);
export const autoUpper = {
  id: 'autoUpper', name: 'Automatic upper bridge', group: 'Automatic winding',
  info: 'Closes the self-winding module and holds the upper pivots of its wheels.',
  build(b) {
    const j = [hub(RA, 0.43), hub(RB, 0.43), hub(L, 0.43), hub(D, 0.43)];
    const s = spots(Y.AUTO_POSTS, Y.SCREW.small);
    bridge(b, upperOutline, Z.autoUpper, { through: [...j, circle(0, 0, 2.12)], ...s, head: 0.24, bevel: 0.11 });
  },
};

// --- Screws -------------------------------------------------------------------
let turn = 0;
const screwPart = (id, name, p, spec, info) => {
  const slotAngle = (turn = (turn * 1.7 + 0.9) % 3.1); // each slot stops at its own angle
  return {
    id, name, set: name.replace(/screw$/, 'screws'), group: 'Screws', info, home: [p[0], p[1]], screw: spec.up ?? -1,
    build: (b) => screw(b, { slotAngle, ...spec }),
  };
};
const bridgeSeat = Z.bridge[0] + 0.305;
const many = (prefix, name, list, spec, info) => list.map((p, i) => screwPart(`${prefix}${i + 1}`, name, p, spec, info));
const hold = (what) => `Blued steel screw. It holds the ${what}.`;
export const screws = [
  ...many('trainScrew', 'Train bridge screw', Y.TRAIN_SCREWS, { ...Y.SCREW.bridge, len: 1.7, seat: bridgeSeat }, hold('train bridge')),
  ...many('barrelScrew', 'Barrel bridge screw', Y.BARREL_SCREWS, { ...Y.SCREW.bridge, len: 1.7, seat: bridgeSeat }, hold('barrel bridge')),
  screwPart('cockScrew', 'Balance cock screw', Y.COCK_SCREW, { ...Y.SCREW.bridge, len: 2.0, seat: Z.cock[0] + 0.305 }, hold('balance cock')),
  ...many('palletScrew', 'Pallet bridge screw', Y.PALLET_FEET, { r: 0.44, h: 0.2, s: 0.2, len: 1.0, seat: Z.palletBridge[0] + 0.205 }, hold('pallet bridge')),
  ...many('autoFootScrew', 'Automatic lower bridge screw', Y.AUTO_FEET, { ...Y.SCREW.small, len: 1.35, seat: Z.autoLower[0] + 0.245 }, hold('self-winding module on the movement')),
  ...many('autoTopScrew', 'Automatic upper bridge screw', Y.AUTO_POSTS, { ...Y.SCREW.small, len: 1.2, seat: Z.autoUpper[0] + 0.245 }, hold('upper bridge of the self-winding module')),
  ...many('coverScrew', 'Minute-work cover screw', Y.COVER_FEET, { r: 0.44, h: 0.22, s: 0.18, len: 0.9, seat: Z.cover[1] + 0.01, up: 1 }, hold('minute-work cover')),
];

// --- Jewels -------------------------------------------------------------------
/** Every jewel is a part of its own; `set` is the shared label for the row on the mat. */
const jewelSet = (id, set, list, info) => list.map(([of, j], i) => ({
  id: `${id}${i + 1}`, name: `${of} jewel`, set, group: 'Jewels', info, home: [j.c[0], j.c[1]], build: (b) => jewel(b, j),
}));
const low = { z0: -0.42, z1: -0.06, cup: 1 };
const up = { z0: -3.84, z1: -3.48, cup: -1, chaton: 0.11 };
const auto = (c, z) => ({ c, r: 0.42, hole: 0.1, ...z });
const names = { center: 'Center wheel', third: 'Third wheel', fourth: 'Fourth wheel', escape: 'Escape wheel' };
const train = (z) => Object.entries(J).map(([k, j]) => [names[k], { ...j, ...z }]);
export const jewels = [
  ...jewelSet('plateJewel', 'Plate jewels', [...train(low), ['Pallet fork', { c: P, r: 0.42, hole: 0.08, ...low }]].map(([n, j]) => [`${n} lower`, j]),
    'Synthetic ruby bearing in the main plate for a lower pivot. Ruby is hard and smooth, so the pivot hardly wears.'),
  ...jewelSet('trainJewel', 'Train bridge jewels', train(up).map(([n, j]) => [`${n} upper`, j]),
    'Ruby bearing for an upper pivot of the gear train, set in a polished gold ring. The small cup holds a drop of oil.'),
  ...jewelSet('palletJewel', 'Pallet bridge jewel', [['Pallet fork upper', { c: P, r: 0.42, hole: 0.08, z0: -2.3, z1: -1.98, cup: -1 }]], 'Ruby bearing for the upper pivot of the pallet fork.'),
  ...jewelSet('barrelBridgeJewel', 'Driving wheel jewel', [['Driving wheel lower', { c: D, r: 0.5, hole: 0.1, z0: -3.84, z1: -3.48, cup: -1, chaton: 0.11 }]], 'Ruby bearing in the barrel bridge for the lower pivot of the ratchet driving wheel.'),
  ...jewelSet('autoLowerJewel', 'Automatic lower jewels', [['First reverser lower', RA], ['Second reverser lower', RB], ['Reduction wheel lower', L]].map(([n, c]) => [n, auto(c, { z0: -4.86, z1: -4.6, cup: 1 })]),
    'Ruby bearing for a lower pivot of the self-winding wheels.'),
  ...jewelSet('autoUpperJewel', 'Automatic upper jewels', [['First reverser upper', RA], ['Second reverser upper', RB], ['Reduction wheel upper', L], ['Driving wheel upper', D]].map(([n, c]) => [n, auto(c, { z0: -6.36, z1: -6.02, cup: -1 })]),
    'Ruby bearing for an upper pivot of the self-winding wheels.'),
];
