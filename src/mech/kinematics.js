/** Turns the watch's few state variables into an angle for every moving part. */
import { POS, MESH, FACE_MESH, TAU, LINE_ANGLE, LEVER } from '../spec.js';
import { meshAngle, dirOf } from '../core/gears.js';
import { escapementAt } from './escapement.js';

const { PI, floor } = Math;
const DAY = 86400;
const HALF_DAY = 43200;
const mod = (a, n) => ((a % n) + n) % n;
const drive = (t, z1, z2, a, b) => meshAngle(t, z1, z2, dirOf(POS[a], POS[b]));

const wheel0 = escapementAt(0).wheel;

/** Going train for a train time in seconds. */
export function trainPose(T, amplitude = LEVER.amplitude) {
  const e = escapementAt(mod(T, DAY) * 8, amplitude);
  const escape = LINE_ANGLE + e.wheel;
  const fourth = drive(escape, MESH.fourthEscape.pinion, MESH.fourthEscape.wheel, 'E', 'F');
  const third = drive(fourth, MESH.thirdFourth.pinion, MESH.thirdFourth.wheel, 'F', 'T');
  const center = drive(third, MESH.centerThird.pinion, MESH.centerThird.wheel, 'T', 'C');
  const barrel = drive(center, MESH.barrelCenter.pinion, MESH.barrelCenter.wheel, 'C', 'B');
  return { balance: e.balance, fork: e.fork, escape, fourth, third, center, barrel, seconds: -(e.wheel - wheel0) / 12 };
}

/** Motion works for a displayed time in seconds. All wheels here follow the cannon pinion. */
export function handsPose(H) {
  const h = mod(H, HALF_DAY * 2);
  const cannon = (-h / 3600) * TAU;
  const minute = drive(cannon, MESH.minuteCannon.pinion, MESH.minuteCannon.wheel, 'C', 'M');
  const hourWheel = drive(minute, MESH.hourMinute.pinion, MESH.hourMinute.wheel, 'M', 'C');
  const setting = drive(minute, MESH.settingMinute.wheel, MESH.settingMinute.pinion, 'M', 'S');
  return { cannon, minute, hourWheel, setting, hourHand: (-h / HALF_DAY) * TAU };
}

/** Winding works for a ratchet-wheel angle (positive = winding). */
export function windingPose(ratchet) {
  const crownWheel = drive(ratchet, MESH.crownRatchet.wheel, MESH.crownRatchet.pinion, 'B', 'K');
  const driving = drive(ratchet, MESH.drivingRatchet.wheel, MESH.drivingRatchet.pinion, 'B', 'D');
  const reduction = drive(driving, MESH.reductionDriving.wheel, MESH.reductionDriving.pinion, 'D', 'L');
  const pinionA = drive(reduction, MESH.reverserReduction.wheel, MESH.reverserReduction.pinion, 'L', 'RA');
  const pinionB = drive(reduction, MESH.reverserReduction.wheel, MESH.reverserReduction.pinion, 'L', 'RB');
  return { ratchet, crownWheel, driving, reduction, pinionA, pinionB, windingPinion: windingPinionAngle(crownWheel) };
}
const FW = FACE_MESH.windingCrown;
/** Winding pinion angle about +X. A gap faces the crown wheel when a face tooth is at 3 o'clock. */
export const windingPinionAngle = (crownWheel) => (FW.wheel / FW.pinion) * crownWheel;
/** Stem turns per ratchet turn. */
export const CROWN_PER_RATCHET = (MESH.crownRatchet.wheel / MESH.crownRatchet.pinion) * (FW.wheel / FW.pinion);

const FS = FACE_MESH.slidingSetting;
/** Sliding pinion angle (about +X) that meshes with the setting wheel when the crown is out. */
export const slidingForSetting = (setting) => -(FS.wheel / FS.pinion) * setting;
/** Seconds of hand movement per radian of crown, crown pulled out. */
export const HAND_SECONDS_PER_CROWN_RAD = (() => {
  const a = handsPose(0).setting, b = handsPose(60).setting;
  return 60 / (slidingForSetting(b) - slidingForSetting(a));
})();

/** Reverser outer wheels for a rotor angle. */
export function rotorPose(rotor) {
  const outerA = drive(rotor, MESH.rotorReverser.wheel, MESH.rotorReverser.pinion, 'C', 'RA');
  const outerB = drive(outerA, MESH.reverserPair.wheel, MESH.reverserPair.pinion, 'RA', 'RB');
  return { rotor, outerA, outerB };
}

/** Ratio: reverser pinion turns per ratchet turn. */
export const REVERSER_PER_RATCHET =
  (MESH.drivingRatchet.wheel / MESH.drivingRatchet.pinion) * (MESH.reductionDriving.wheel / MESH.reductionDriving.pinion) * (MESH.reverserReduction.wheel / MESH.reverserReduction.pinion);
export const PAWL_TEETH = 11;
/** Two opposed pawls in an odd-toothed ring grip every half tooth. */
export const PAWL_SEAT = PI / PAWL_TEETH;
export const nextSeat = (q) => -floor(-q / PAWL_SEAT + 1e-9) * PAWL_SEAT;
