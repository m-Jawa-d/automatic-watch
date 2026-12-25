/** Poses that cover the full movement of every moving part. */
import { Movement, FULL_TURNS } from '../src/mech/movement.js';
import { LEVER, TAU, DEG } from '../src/spec.js';

export function poses() {
  const out = [];
  const at = (label, fn) => {
    const m = new Movement({ now: 36576.3 });
    fn(m);
    out.push({ label, pose: m.pose() });
  };
  // One full vibration cycle of the escapement, dense where the parts touch.
  for (let i = 0; i < 28; i++) {
    const half = i < 14 ? 0 : 1, k = (i % 14) / 13;
    const theta = (-30 + 60 * k) * DEG;
    at(`beat ${i}`, (m) => { m.now = 36576 + (half + Math.asin(theta / LEVER.amplitude) / Math.PI) / 8; });
  }
  at('balance at one end', (m) => { m.now = 36576 + 0.5 / 8; });
  at('balance at the other end', (m) => { m.now = 36576 + 1.5 / 8; });
  // The train and hands at scattered times of day.
  for (let i = 0; i < 14; i++) at(`time ${i}`, (m) => { m.now = 3101.37 * (i + 1) + i * 0.217; });
  // Winding: every phase of the ratchet, with all spring states.
  for (let i = 0; i < 16; i++) at(`winding ${i}`, (m) => { m.ratchet = (i / 16) * (TAU / 54) * 1.01 + i * 0.4; m.turns = (FULL_TURNS * i) / 15; m.stem = m.pose().windingPinion; });
  // One-way teeth slipping: rotor winding while the crown stands still.
  for (let i = 0; i < 10; i++) at(`slip ${i}`, (m) => { m.stem = m.pose().windingPinion + (i / 10) * (TAU / 14); });
  // Rotor all the way round, winding through the reversers as it goes.
  for (let i = 0; i < 24; i++) at(`rotor ${i}`, (m) => { for (let k = 0; k < i * 6; k++) m.turnRotor(0.0437 * (i % 2 ? 1 : -1)); m.rotor += 0; });
  // Crown pulled out and hands set.
  for (let i = 0; i <= 8; i++) at(`pull ${i}`, (m) => {
    m.pullCrown();
    for (let k = 0; k < 12; k++) m.update(1 / 60, m.now + 1 / 60);
    m.stemPull = i / 8;
  });
  for (let i = 0; i < 10; i++) at(`setting ${i}`, (m) => {
    m.pullCrown();
    for (let k = 0; k < 60; k++) m.update(1 / 60, m.now + 1 / 60);
    m.setHands(37 * i + 5);
    for (let k = 0; k < 400; k++) m.update(1 / 60, m.now + 1 / 60);
  });
  return out;
}
