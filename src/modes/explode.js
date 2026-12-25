/**
 * Exploded view: every part moves along the axis of the watch, in the reverse of
 * its assembly order, so nothing passes through anything else at any stage.
 * The stem and crown first slide out sideways; only then can the case move.
 */
import { PARTS } from '../parts/index.js';

const { min, max } = Math;
const S = 0.74;
const LEVEL = {
  crystal: 62, crystalGasket: 57, bezel: 51, middleCase: 42, caseTube: 42,
  minuteHand: 32, hourHand: 29.5, secondsHand: 27, marker: 24, dial: 21, dialSupport: 17.5,
  coverScrew: 16, minuteCover: 13.5, hourWheel: 11, minuteWheel: 9, cannonPinion: 7,
  jumperScrew: 11.5, jumper: 9, yokeSpring: 6, settingLever: 6, yoke: 6, settingWheel: 6, plateJewel: 3.5, lowerShock: 3.5,
  mainPlate: 0, windingPinion: 0, slidingPinion: 0, stem: 0, crown: 0, crownGasket: 0,
  centerWheel: -6, barrel: -6, barrelArbor: -9, mainspring: -11.5, barrelCover: -14, thirdWheel: -9, escapeWheel: -8, fourthWheel: -13,
  palletFork: -11, palletBridge: -15, palletJewel: -17, palletScrew: -19,
  trainBridge: -20, trainJewel: -23, trainScrew: -26, barrelBridge: -20, barrelBridgeJewel: -23, barrelScrew: -26,
  crownWheel: -25, crownWheelScrew: -28.5, clickSpring: -25, click: -26.5, clickScrew: -29.5, ratchetWheel: -27.5, ratchetScrew: -31,
  roller: -19, balanceWheel: -22, hairspring: -26, balanceCock: -31, cockScrew: -36, regulator: -34, studCarrier: -36.5, upperShock: -39,
  clamp: -10, clampScrew: -13.5,
  autoLower: -42, autoLowerJewel: -44.5, autoFootScrew: -47, drivingWheel: -48, reductionWheel: -50, reverserB: -52, reverserA: -52, autoUpper: -57, autoUpperJewel: -59.5, autoTopScrew: -62,
  rotorBearing: -66, rotor: -70, rotorScrew: -75, casebackGasket: -80, caseback: -86, casebackCrystal: -92,
};
/** Sideways track of the winding stem (mm along +x). */
const SIDE = { stem: 19.5, crownGasket: 23.5, crown: 27 };
const CASE = new Set(['middleCase', 'caseTube']);

const keyOf = (id) => (id in LEVEL ? id : id.replace(/\d+$/, ''));
for (const p of PARTS) if (!(keyOf(p.id) in LEVEL)) throw new Error(`No level for ${p.id}`);
const span = (v, a, b) => min(1, max(0, (v - a) / (b - a)));
const smooth = (t) => t * t * (3 - 2 * t);

export const DEPTH = { front: LEVEL.crystal * S + 5, back: LEVEL.casebackCrystal * S - 8 };

/** Offset of a part for e = 0 (together) … 1 (fully apart). */
export function explodeOffset(id, e, out = { x: 0, z: 0 }) {
  const k = keyOf(id);
  const s = CASE.has(k) ? smooth(span(e, 0.5, 1)) : smooth(e);
  out.z = LEVEL[k] * S * s;
  out.x = k in SIDE ? SIDE[k] * smooth(span(e, 0.14, 0.48)) : 0;
  return out;
}
