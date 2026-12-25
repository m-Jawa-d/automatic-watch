/**
 * What the label of a part says: numbers from the spec, size and weight measured on
 * the drawn part, and its neighbours in the mechanism.
 */
import { MESH, FACE_MESH, BEAT, POWER, LEVER, DEG } from '../spec.js';
import { CROWN_PER_RATCHET, REVERSER_PER_RATCHET } from '../mech/kinematics.js';
import { HAIR, MAIN } from '../core/springs.js';
import { PART } from './index.js';

const HOUR = 3600, TURN = POWER.barrelHoursPerTurn * HOUR;
const { round, abs, PI } = Math;

// --- Teeth and speed ------------------------------------------------------------
/** Seconds for one turn while the watch runs. */
const center = HOUR, third = center / (MESH.centerThird.wheel / MESH.centerThird.pinion), fourth = third / (MESH.thirdFourth.wheel / MESH.thirdFourth.pinion);
const minute = center * (MESH.minuteCannon.wheel / MESH.minuteCannon.pinion);
export const PERIOD = {
  barrel: center * (MESH.barrelCenter.wheel / MESH.barrelCenter.pinion), barrelCover: TURN,
  centerWheel: center, thirdWheel: third, fourthWheel: fourth, escapeWheel: fourth / (MESH.fourthEscape.wheel / MESH.fourthEscape.pinion),
  cannonPinion: center, minuteWheel: minute, hourWheel: minute * (MESH.hourMinute.wheel / MESH.hourMinute.pinion),
  settingWheel: minute * (MESH.settingMinute.pinion / MESH.settingMinute.wheel),
  minuteHand: center, hourHand: 12 * HOUR, secondsHand: fourth,
};
/** Turns of a winding part for one turn of the ratchet wheel. */
const driving = MESH.drivingRatchet.wheel / MESH.drivingRatchet.pinion, reduction = driving * (MESH.reductionDriving.wheel / MESH.reductionDriving.pinion);
const rotor = REVERSER_PER_RATCHET / (MESH.rotorReverser.wheel / MESH.rotorReverser.pinion);
export const PER_RATCHET = {
  ratchetWheel: 1, barrelArbor: 1, crownWheel: MESH.crownRatchet.wheel / MESH.crownRatchet.pinion,
  windingPinion: CROWN_PER_RATCHET, slidingPinion: CROWN_PER_RATCHET, stem: CROWN_PER_RATCHET, crown: CROWN_PER_RATCHET,
  drivingWheel: driving, reductionWheel: reduction, reverserA: REVERSER_PER_RATCHET, reverserB: REVERSER_PER_RATCHET, rotorBearing: rotor, rotor,
};
/** Teeth of the wheel, and of the pinion on the same arbor. */
export const TEETH = {
  barrel: [MESH.barrelCenter.wheel], centerWheel: [MESH.centerThird.wheel, MESH.barrelCenter.pinion], thirdWheel: [MESH.thirdFourth.wheel, MESH.centerThird.pinion],
  fourthWheel: [MESH.fourthEscape.wheel, MESH.thirdFourth.pinion], escapeWheel: [BEAT.escapeTeeth, MESH.fourthEscape.pinion],
  ratchetWheel: [MESH.crownRatchet.wheel], crownWheel: [MESH.crownRatchet.pinion, FACE_MESH.windingCrown.wheel, 'face'],
  drivingWheel: [MESH.reductionDriving.wheel, MESH.drivingRatchet.pinion], reductionWheel: [MESH.reverserReduction.wheel, MESH.reductionDriving.pinion],
  reverserA: [MESH.rotorReverser.pinion, MESH.reverserReduction.pinion], reverserB: [MESH.reverserPair.pinion, MESH.reverserReduction.pinion], rotorBearing: [MESH.rotorReverser.wheel],
  windingPinion: [FACE_MESH.windingCrown.pinion], slidingPinion: [FACE_MESH.slidingSetting.pinion], settingWheel: [MESH.settingMinute.pinion],
  cannonPinion: [MESH.minuteCannon.pinion], minuteWheel: [MESH.minuteCannon.wheel, MESH.hourMinute.pinion], hourWheel: [MESH.hourMinute.wheel],
};
export function periodText(s) {
  for (const [unit, name] of [[HOUR, 'hour'], [60, 'minute'], [1, 'second']]) {
    const n = s / unit;
    if (abs(n - 1) < 1e-9) return `Once ${name === 'hour' ? 'an' : 'a'} ${name}`;
    if (n > 1) return `Once in ${+n.toFixed(1)} ${name}s`;
    if (n > 0.1) return `${+(1 / n).toFixed(1)} times ${name === 'hour' ? 'an' : 'a'} ${name}`;
  }
  return `${+(1 / s).toFixed(1)} times a second`;
}
/** Running time that one turn puts into the spring. */
export function storedText(perRatchet) {
  const m = TURN / perRatchet / 60;
  if (m < 10) return `${m.toFixed(1)} min`;
  return m < 60 ? `${round(m)} min` : `${+(m / 60).toFixed(1)} hours`;
}
const count = (v) => v.toLocaleString('en-US');
const OWN = {
  mainspring: [['Length', `${round(MAIN.length)} mm`], ['Runs for', `${POWER.hours} hours`]],
  hairspring: [['Coils', String(HAIR.turns)], ['Length', `${round(((HAIR.r0 + HAIR.r1) / 2) * HAIR.turns * 2 * PI)} mm`]],
  balanceWheel: [['Beats', `${count(BEAT.vibrationsPerSecond * HOUR)} an hour`], ['Swing', `${round(LEVER.amplitude / DEG)}° each way`]],
  palletFork: [['Moves', `${BEAT.vibrationsPerSecond} times a second`], ['Swing', `${round((2 * LEVER.bank) / DEG)}° in all`]],
  roller: [['Pushed', `${BEAT.vibrationsPerSecond} times a second`]],
};

// --- Materials ---------------------------------------------------------------------
/** What a part is made of, and the weight of that in g/mm³. `by` = finishes that differ. */
const BRASS = 8.5e-3, STEEL = 7.9e-3, RUBY = 4e-3, GOLD = 15.5e-3;
const M = {
  plated: { text: 'Brass, plated with rhodium', rho: BRASS },
  wheel: { text: 'Brass, with a steel pinion', rho: BRASS, by: { steelPolished: STEEL, steelSun: STEEL } },
  brass: { text: 'Brass', rho: BRASS },
  dial: { text: 'Silvered brass', rho: BRASS },
  steel: { text: 'Steel', rho: STEEL },
  spring: { text: 'Spring steel', rho: STEEL },
  blued: { text: 'Steel, blued by heat', rho: STEEL },
  hand: { text: 'Blued steel, luminous filling', rho: STEEL, by: { lume: 2.5e-3 } },
  marker: { text: 'Steel, luminous filling', rho: STEEL, by: { lume: 2.5e-3 } },
  fork: { text: 'Steel, with ruby pallet stones', rho: STEEL, by: { ruby: RUBY, goldPolished: BRASS } },
  roller: { text: 'Steel, with a ruby jewel', rho: STEEL, by: { ruby: RUBY } },
  balance: { text: 'Gilded brass, steel staff', rho: BRASS, by: { steelPolished: STEEL } },
  hairspring: { text: 'Blued spring alloy, brass ends', rho: STEEL, by: { goldPolished: BRASS } },
  ruby: { text: 'Synthetic ruby', rho: RUBY },
  chaton: { text: 'Synthetic ruby in a gold ring', rho: RUBY, by: { goldPolished: GOLD } },
  shock: { text: 'Synthetic ruby, gilded setting', rho: BRASS, by: { ruby: RUBY } },
  rotor: { text: 'Steel, with a tungsten rim', rho: STEEL, by: { tungsten: 17.5e-3, goldPolished: GOLD } },
  case: { text: 'Stainless steel', rho: STEEL },
  sapphire: { text: 'Synthetic sapphire', rho: 3.98e-3 },
  rubber: { text: 'Rubber', rho: 1.3e-3 },
};
const MADE = [
  [/^(mainPlate|trainBridge|barrelBridge|balanceCock|palletBridge|autoLower|autoUpper)$/, 'plated'],
  [/^(plateJewel|palletJewel|autoLowerJewel|autoUpperJewel)/, 'ruby'], [/^(trainJewel|barrelBridgeJewel)/, 'chaton'], [/Shock$/, 'shock'],
  [/^(centerWheel|thirdWheel|fourthWheel|drivingWheel|reductionWheel|reverser[AB]|minuteWheel)$/, 'wheel'], [/^(barrel|hourWheel|dialSupport)$/, 'brass'],
  [/^balanceWheel$/, 'balance'], [/^roller$/, 'roller'], [/^palletFork$/, 'fork'], [/^hairspring$/, 'hairspring'], [/^(mainspring|clickSpring|yokeSpring|jumper)$/, 'spring'],
  [/^(rotor)$/, 'rotor'], [/Screw\d*$/, 'blued'], [/^(hourHand|minuteHand)$/, 'hand'], [/^secondsHand$/, 'blued'], [/^marker/, 'marker'], [/^dial$/, 'dial'],
  [/^(middleCase|bezel|caseback|crown|caseTube)$/, 'case'], [/rystal$/, 'sapphire'], [/Gasket$/, 'rubber'], [/./, 'steel'],
];
export const madeOf = (id) => M[MADE.find(([re]) => re.test(id))[1]];
/** g/mm³ of a finish on a part. */
export const densityOf = (id) => { const m = madeOf(id); return (finish) => m.by?.[finish] ?? m.rho; };
const weightText = (g) => { const mg = g * 1000; return mg < 1 ? 'Under 1 mg' : mg < 10 ? `${mg.toFixed(1)} mg` : mg < 1000 ? `${+mg.toPrecision(2)} mg` : `${+g.toPrecision(2)} g`; };
const mm = (v) => String(+v.toFixed(v < 1 ? 2 : 1));
/** Looks round from above but is not. */
const FLAT = new Set(['regulator']);
export const sizeText = (id, { x, y, z }) => (abs(x - y) < 0.05 * x && !FLAT.has(id) ? `Ø ${mm(x)} × ${mm(z)} mm` : `${[mm(x), mm(y), mm(z)].join(' × ')} mm`);

// --- Neighbours ----------------------------------------------------------------------
/** Each kind of connection reads differently from its two ends. In the order in which a label lists them. */
const VERBS = {
  drive: ['Drives', 'Driven by'], wind: ['Winds', 'Wound by'], push: ['Pushes', 'Pushed by'], move: ['Moves', 'Moved by'], pullBack: ['Pulls back', 'Pulled back by'],
  lock: ['Stops', 'Stopped by'], press: ['Presses on', 'Pressed by'], adjust: ['Adjusts', 'Adjusted by'],
  carry: ['Carries', 'Sits on'], set: ['Carries', 'Set in'], bear: ['Bearing for', 'Runs in'], hold: ['Holds', 'Held by'], seal: ['Seals', 'Sealed by'],
};
const range = (id, n) => Array.from({ length: n }, (_, i) => `${id}${i + 1}`);
const each = (verb, from, to) => [from].flat().flatMap((a) => [to].flat().map((b) => [a, verb, b]));
const pairs = (verb, from, to) => from.map((a, i) => [a, verb, to[i]]);
const chain = (...ids) => ids.slice(1).map((b, i) => [ids[i], 'drive', b]);
export const RELATIONS = [
  // Power from the spring to the hands.
  ...chain('mainspring', 'barrel', 'centerWheel', 'thirdWheel', 'fourthWheel', 'escapeWheel', 'palletFork'),
  ['palletFork', 'push', 'roller'], ['palletFork', 'lock', 'escapeWheel'], ['hairspring', 'pullBack', 'balanceWheel'], ['balanceWheel', 'carry', 'roller'],
  ...chain('centerWheel', 'cannonPinion', 'minuteWheel', 'hourWheel'),
  ['cannonPinion', 'carry', 'minuteHand'], ['hourWheel', 'carry', 'hourHand'], ['fourthWheel', 'carry', 'secondsHand'],
  // Winding, by crown and by rotor, and setting.
  ...chain('crown', 'stem', 'slidingPinion', 'windingPinion', 'crownWheel', 'ratchetWheel', 'barrelArbor'), ['barrelArbor', 'wind', 'mainspring'],
  ...chain('rotor', 'rotorBearing', 'reverserA', 'reverserB', 'reductionWheel', 'drivingWheel', 'ratchetWheel'), ['reverserA', 'drive', 'reductionWheel'],
  ...chain('slidingPinion', 'settingWheel', 'minuteWheel'),
  ['stem', 'move', 'settingLever'], ['settingLever', 'move', 'yoke'], ['yoke', 'move', 'slidingPinion'], ['yokeSpring', 'press', 'yoke'], ['jumper', 'press', 'settingLever'],
  ['click', 'lock', 'ratchetWheel'], ['clickSpring', 'press', 'click'],
  // The balance.
  ['studCarrier', 'hold', 'hairspring'], ['regulator', 'adjust', 'hairspring'], ...each('carry', 'balanceCock', ['regulator', 'studCarrier']),
  ['balanceCock', 'set', 'upperShock'], ['mainPlate', 'set', 'lowerShock'], ...each('bear', ['lowerShock', 'upperShock'], 'balanceWheel'),
  // Bearings.
  ...pairs('bear', range('plateJewel', 5), ['centerWheel', 'thirdWheel', 'fourthWheel', 'escapeWheel', 'palletFork']), ...each('set', 'mainPlate', range('plateJewel', 5)),
  ...pairs('bear', range('trainJewel', 4), ['centerWheel', 'thirdWheel', 'fourthWheel', 'escapeWheel']), ...each('set', 'trainBridge', range('trainJewel', 4)),
  ['palletJewel1', 'bear', 'palletFork'], ['palletBridge', 'set', 'palletJewel1'], ['barrelBridgeJewel1', 'bear', 'drivingWheel'], ['barrelBridge', 'set', 'barrelBridgeJewel1'],
  ...pairs('bear', range('autoLowerJewel', 3), ['reverserA', 'reverserB', 'reductionWheel']), ...each('set', 'autoLower', range('autoLowerJewel', 3)),
  ...pairs('bear', range('autoUpperJewel', 4), ['reverserA', 'reverserB', 'reductionWheel', 'drivingWheel']), ...each('set', 'autoUpper', range('autoUpperJewel', 4)),
  ['barrelBridge', 'bear', 'barrelArbor'], ['autoLower', 'carry', 'rotorBearing'],
  // What stands on what, and what holds it.
  ...each('carry', 'mainPlate', ['trainBridge', 'barrelBridge', 'balanceCock', 'palletBridge', 'dialSupport']), ['autoLower', 'carry', 'autoUpper'],
  ['barrel', 'carry', 'barrelCover'], ['barrelCover', 'hold', 'mainspring'], ...each('hold', 'minuteCover', ['minuteWheel', 'settingWheel']),
  ...each('hold', range('trainScrew', 3), 'trainBridge'), ...each('hold', range('barrelScrew', 3), 'barrelBridge'), ['cockScrew', 'hold', 'balanceCock'], ...each('hold', range('palletScrew', 2), 'palletBridge'),
  ...each('hold', range('autoFootScrew', 3), 'autoLower'), ...each('hold', range('autoTopScrew', 3), 'autoUpper'), ...each('hold', range('coverScrew', 2), 'minuteCover'),
  ['ratchetScrew', 'hold', 'ratchetWheel'], ['crownWheelScrew', 'hold', 'crownWheel'], ['clickScrew', 'hold', 'click'], ['rotorScrew', 'hold', 'rotorBearing'], ['jumperScrew', 'hold', 'jumper'],
  // Dial and case.
  ['dialSupport', 'carry', 'dial'], ...each('carry', 'dial', range('marker', 12)),
  ...each('carry', 'middleCase', ['bezel', 'caseback', 'caseTube']), ...each('hold', range('clamp', 2), 'mainPlate'), ...pairs('hold', range('clampScrew', 2), range('clamp', 2)),
  ['bezel', 'set', 'crystal'], ['caseback', 'set', 'casebackCrystal'], ['crystalGasket', 'seal', 'crystal'], ['casebackGasket', 'seal', 'caseback'], ['crownGasket', 'seal', 'crown'],
];
const shortName = (id) => PART[id].name.replace(/ and (pinion|ruby jewel)$/, '');
const LIMIT = 4;

/** Rows of neighbours: [{ verb, parts: [{ id, name }] }]. Things that come driven stand first. */
export function neighbours(id) {
  const rows = new Map();
  for (const [verb, [from, to]] of Object.entries(VERBS)) for (const [end, word] of [[1, to], [0, from]]) {
    const ids = RELATIONS.filter((r) => r[1] === verb && r[end ? 2 : 0] === id).map((r) => r[end ? 0 : 2]);
    if (!ids.length) continue;
    if (!rows.has(word)) rows.set(word, []);
    const row = rows.get(word);
    // A set of equal parts is one entry; it leads to the first of them.
    for (const other of ids) {
      const { set } = PART[other], many = set && ids.filter((o) => PART[o].set === set).length > 1;
      // "Lower jewel" is enough on the label of the wheel that runs in it.
      const full = many ? set : shortName(other), own = `${shortName(id)} `;
      const name = full.startsWith(own) ? full[own.length].toUpperCase() + full.slice(own.length + 1) : full;
      if (!row.some((p) => p.name === name)) row.push({ id: other, name });
    }
  }
  return [...rows].map(([verb, parts]) => ({ verb, parts: parts.slice(0, LIMIT) }));
}

/**
 * The rows of numbers: [[label, value], …].
 * @param size { x, y, z } mm as it lies on the mat  @param mass g
 */
export function facts(id, { size, mass }) {
  const out = [];
  const [n, p, where] = TEETH[id] ?? [];
  if (n) out.push(['Teeth', p ? `${n}, ${where ?? 'pinion'} ${p}` : String(n)]);
  if (PERIOD[id]) out.push(['Turns', periodText(PERIOD[id])]);
  if (PER_RATCHET[id]) out.push(['One turn stores', storedText(PER_RATCHET[id])]);
  out.push(...(OWN[id] ?? []));
  return [...out, ['Material', madeOf(id).text], ['Size', sizeText(id, size)], ['Weight', weightText(mass)]];
}
