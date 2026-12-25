/**
 * The rotor as a weighted pendulum on a ball bearing. Gravity pulls its heavy half
 * down, moving the watch leaves it behind, and winding the mainspring holds it back.
 * At angle 0 the heavy half points to 6 o'clock.
 */
import { ROTOR, HOLD, MESH } from '../spec.js';

const { sin, cos, abs, exp, sign, min, max } = Math;
/** Length of a simple pendulum that swings the same way (mm). */
export const SWING_LENGTH = ROTOR.inertia / (ROTOR.mass * ROTOR.reach);
/** Gravity for a watch shown larger than life (mm/s²). */
export const GRAVITY = 9810 / HOLD.scale;

const RATIO = (MESH.drivingRatchet.wheel / MESH.drivingRatchet.pinion) * (MESH.reductionDriving.wheel / MESH.reductionDriving.pinion) * (MESH.reverserReduction.wheel / MESH.reverserReduction.pinion) * (MESH.rotorReverser.pinion / MESH.rotorReverser.wheel);
/** Torque of the mainspring felt at the rotor, against the torque of the rotor's own weight (N·mm). */
const WEIGHT = ROTOR.mass * 1e-3 * 9.81 * ROTOR.reach;
const springLoad = (reserve) => (3 + 1.6 * reserve) / RATIO / WEIGHT;
const BEARING = 0.01; // dry friction, same measure
const DRAG = 0.2; // 1/s: air and oil
const TOP_SPEED = 60; // rad/s: faster would only blur

/** New speed after a short time h. `grip` is the direction in which the rotor is winding. */
export function stepRotor(angle, speed, h, { pull, grip, spring }) {
  // The heavy half points along (sin, −cos), so it moves along (cos, sin).
  let v = speed + ((pull.x * cos(angle) + pull.y * sin(angle)) / SWING_LENGTH) * h;
  if (!v) return 0;
  const load = BEARING + (sign(v) === grip ? springLoad(spring) : 0);
  const loss = ((load * GRAVITY) / SWING_LENGTH) * h;
  v = abs(v) <= loss ? 0 : v - sign(v) * loss;
  return max(-TOP_SPEED, min(TOP_SPEED, v * exp(-DRAG * h)));
}
/** Change of the rotor's speed when the watch is moved: the weight stays behind. */
export const joltRotor = (angle, { x, y }) => -(x * cos(angle) + y * sin(angle)) / SWING_LENGTH;
