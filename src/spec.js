/**
 * Single source of truth for the watch. Units: mm, radians, seconds.
 * +X = 3 o'clock (crown), +Y = 12 o'clock, +Z = out through the dial.
 * z = 0 is the dial-side face of the main plate; bridges sit at negative z.
 */
const { cos, sin, hypot, sqrt, PI, atan2 } = Math;
export const TAU = PI * 2;
export const DEG = PI / 180;

/** Gear pairs. `x` is the profile shift given to the pinion (the wheel gets -x). */
export const MESH = {
  barrelCenter: { wheel: 96, pinion: 12, m: 0.12, x: 0.35 },
  centerThird: { wheel: 80, pinion: 10, m: 0.095, x: 0.45 },
  thirdFourth: { wheel: 75, pinion: 10, m: 0.09, x: 0.45 },
  fourthEscape: { wheel: 96, pinion: 8, m: 0.07, x: 0.55 },
  minuteCannon: { wheel: 36, pinion: 12, m: 0.125, x: 0.35 },
  hourMinute: { wheel: 40, pinion: 10, m: 0.12, x: 0.45 },
  settingMinute: { wheel: 36, pinion: 20, m: 0.125, x: 0.35 },
  crownRatchet: { wheel: 54, pinion: 42, m: 0.145, x: 0.45 },
  drivingRatchet: { wheel: 54, pinion: 10, m: 0.145, x: 0.45 },
  reductionDriving: { wheel: 40, pinion: 10, m: 0.12, x: 0.45 },
  reverserReduction: { wheel: 60, pinion: 8, m: 0.09, x: 0.55 },
  rotorReverser: { wheel: 36, pinion: 30, m: 0.1, x: 0 },
  reverserPair: { wheel: 30, pinion: 30, m: 0.1, x: 0 },
};
export const centerDistance = (p) => ((p.wheel + p.pinion) / 2) * p.m;

/** Pairs meshing at a right angle. */
export const FACE_MESH = {
  windingCrown: { pinion: 14, wheel: 28, m: 0.2 },
  slidingSetting: { pinion: 14, wheel: 20, m: 0.125 },
};

export const BEAT = {
  hz: 4,
  vibrationsPerSecond: 8,
  escapeTeeth: 20,
  escapePeriod: 5,
};

/** Swiss lever drafting values (angles in radians). */
export const LEVER = {
  R: 2.7, // locking circle of the escape wheel
  spanTeeth: 3.5,
  halfSpan: ((3.5 * 360) / 20 / 2) * DEG,
  lock: 1.75 * DEG, // total lock, measured at the pallet centre
  run: 0.25 * DEG,
  toothLift: 3 * DEG,
  bank: 5.125 * DEG, // fork angle each side of the centre line
  toothWidth: 3.2 * DEG, // at the wheel centre
  palletWidth: 4.6 * DEG,
  draw: 12 * DEG,
  undercut: 24 * DEG,
  liftAngle: 50 * DEG, // of the balance
  forkToBalance: 3.9,
  amplitude: 285 * DEG,
};
LEVER.centers = LEVER.R / cos(LEVER.halfSpan);
{
  const t = Math.tan(LEVER.bank);
  const h = LEVER.liftAngle / 2;
  LEVER.jewelRadius = (LEVER.forkToBalance * t) / (sin(h) + t * cos(h));
}

// --- Axis positions -------------------------------------------------------
const C = [0, 0];
const dBC = centerDistance(MESH.barrelCenter);
const dCT = centerDistance(MESH.centerThird);
const dTF = centerDistance(MESH.thirdFourth);
const dFE = centerDistance(MESH.fourthEscape);
const dCM = centerDistance(MESH.minuteCannon);
const dSM = centerDistance(MESH.settingMinute);
const dBK = centerDistance(MESH.crownRatchet);

/** Intersection of two circles; side = +1/-1 picks which one. */
export function circles(a, ra, b, rb, side = 1) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = hypot(dx, dy);
  const t = (ra * ra - rb * rb + d * d) / (2 * d);
  const h = sqrt(Math.max(0, ra * ra - t * t));
  return [a[0] + (t * dx) / d - (side * h * dy) / d, a[1] + (t * dy) / d + (side * h * dx) / d];
}
const polar = (o, r, deg) => [o[0] + r * cos(deg * DEG), o[1] + r * sin(deg * DEG)];

const F = [0, -6.8];
const T = circles(C, dCT, F, dTF, 1);
const E = polar(F, dFE, 172);
const ew = [-4.5, 5.8], el = hypot(...ew);
/** Unit vector along the escape-pallet-balance line. */
export const LINE = [ew[0] / el, ew[1] / el];
export const LINE_ANGLE = atan2(LINE[1], LINE[0]);
const P = [E[0] + LINE[0] * LEVER.centers, E[1] + LINE[1] * LEVER.centers];
const W = [P[0] + LINE[0] * LEVER.forkToBalance, P[1] + LINE[1] * LEVER.forkToBalance];
const K = [6.6, 0];
const B = circles(C, dBC, K, dBK, 1);
const S = [5.35, 0];
const M = circles(C, dCM, S, dSM, -1);

// Automatic module, upper left.
const dRA = centerDistance(MESH.rotorReverser);
const dAB = centerDistance(MESH.reverserPair);
const dAL = centerDistance(MESH.reverserReduction);
const dLD = centerDistance(MESH.reductionDriving);
const dDB = centerDistance(MESH.drivingRatchet);
const D = polar(B, dDB, 180);
const L = polar(D, dLD, 210);
const RA = circles(C, dRA, L, dAL, -1);
const RB = circles(RA, dAB, L, dAL, 1);

export const POS = { C, T, F, E, P, W, B, K, S, M, D, L, RA, RB };

// --- Heights [low, high] ----------------------------------------------------
export const Z = {
  recess: [-0.45, 0],
  floor: [-0.9, -0.45],
  walls: [-3.09, -0.9],
  centerWheel: [-1.3, -1.08],
  thirdPinion: [-1.5, -0.98],
  barrelTeeth: [-1.85, -1.55],
  barrel: [-2.95, -1.5],
  centerPinion: [-1.9, -1.42],
  thirdWheel: [-2.25, -2.05],
  fourthPinion: [-2.4, -1.9],
  fourthWheel: [-2.85, -2.65],
  escapeWheel: [-1.35, -1.15],
  escapePinion: [-2.95, -2.5],
  fork: [-1.62, -1.42],
  palletBridge: [-2.32, -1.85],
  balance: [-2.95, -2.45],
  hairspring: [-3.42, -3.22],
  bridge: [-3.9, -3.1],
  cock: [-4.15, -3.6],
  regulator: [-4.33, -4.17],
  ratchet: [-4.25, -3.98],
  autoLower: [-4.95, -4.55],
  autoDriving: [-5.21, -5.01],
  autoReduction: [-5.53, -5.33],
  autoReverser: [-5.85, -5.65],
  autoUpper: [-6.4, -5.95],
  rotor: [-7.0, -6.55],
  rotorRim: [-7.0, -4.85],
  cannonTeeth: [0.12, 0.5],
  minuteWheel: [0.16, 0.38],
  minutePinion: [0.38, 0.86],
  hourWheel: [0.56, 0.78],
  cover: [0.96, 1.18],
  dial: [1.6, 1.9],
  secondsHand: [2.12, 2.24],
  hourHand: [2.45, 2.62],
  minuteHand: [2.9, 3.05],
};
export const STEM_Z = -2.25;

export const SIZE = {
  plate: 15,
  bridge: 14.85,
  dial: 15.1,
  rotor: 14.3,
  caseOuter: 20,
  balance: 5.2,
  hairspringOuter: 2.75,
  hairspringInner: 0.52,
  drumInner: 5.2,
  arbor: 1.15,
};

export const POWER = { hours: 40, barrelHoursPerTurn: 8 };

/** The rotor as a pendulum. A test weighs the drawn part and compares. Units: g, mm. */
export const ROTOR = { mass: 3.034, reach: 8.137, inertia: 508 };
/** How the watch is held. On screen it is about five times life size, and big things swing slower. */
export const HOLD = {
  scale: 5,
  arm: 95, // mm from the watch to the point it is swung about: a bent arm, at that scale
};
