/** Spring-loaded pawls: how far each is lifted by the teeth sliding past it. */
import { TAU } from '../spec.js';
import { gearPoints, wheelOf, rootRadius } from '../core/gears.js';
import { MESH, POS } from '../spec.js';

const { cos, sin, atan2, hypot, floor, PI } = Math;
const rot = ([x, y], t) => [x * cos(t) - y * sin(t), x * sin(t) + y * cos(t)];
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const hit = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
const inPoly = (p, q) => {
  let c = false;
  for (let i = 0, j = q.length - 1; i < q.length; j = i++)
    if (q[i][1] > p[1] !== q[j][1] > p[1] && p[0] < ((q[j][0] - q[i][0]) * (p[1] - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) c = !c;
  return c;
};

/**
 * Table of pawl lift against tooth phase.
 * @param line   open polyline of the toothed edge near the pawl, at phase 0
 * @param solid  tells whether a point lies inside the toothed part
 */
function liftTable({ line, solid, pawl, lift, max, steps, turn }) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const teeth = line.map((p) => rot(p, turn(i / steps)));
    const clash = (g) => {
      const q = pawl.map((p) => lift(p, g));
      for (let a = 0; a < teeth.length - 1; a++) for (let b = 0; b < q.length; b++) if (hit(teeth[a], teeth[a + 1], q[b], q[(b + 1) % q.length])) return true;
      return teeth.some((t) => inPoly(t, q)) || q.some((p) => solid(p, turn(i / steps)));
    };
    // Smallest lift that is free: step up to the first free position, then refine.
    let hi = 0;
    while (hi < max && clash(hi)) hi += max / 60;
    if (hi > 0) {
      let lo = hi - max / 60;
      for (let n = 0; n < 9; n++) {
        const mid = (lo + hi) / 2;
        if (clash(mid)) lo = mid;
        else hi = mid;
      }
    }
    out.push(hi);
  }
  return out;
}
const read = (t, u) => {
  const x = (u - floor(u)) * (t.length - 1), i = Math.min(t.length - 2, floor(x));
  // Next to a steep face take the higher neighbour, so the pawl never dips into a tooth.
  const a = t[i], b = t[i + 1];
  return Math.abs(a - b) > 0.03 ? Math.max(a, b) : a + (b - a) * (x - i);
};

// --- Click on the ratchet wheel ------------------------------------------------
const PIVOT = [3.95, 3.1]; // from the barrel axis
const CONTACT = (75 * PI) / 180;
const fromBarrel = (r, t, along = 0) => [r * cos(t) + along * sin(t) - PIVOT[0], r * sin(t) - along * cos(t) - PIVOT[1]];
/** Click outline about its own pivot. The end face props the wheel, the sloped underside lets it pass forwards. */
export const CLICK_TIP = [fromBarrel(3.74, CONTACT), fromBarrel(4.36, CONTACT, -0.02), fromBarrel(4.5, CONTACT, 0.16), fromBarrel(4.45, CONTACT, 0.9), fromBarrel(4.1, CONTACT, 0.75), fromBarrel(4.05, CONTACT, 0.36), fromBarrel(3.78, CONTACT, 0.05)];
export const CLICK_PITCH = TAU / MESH.crownRatchet.wheel;
const ratchetLine = (() => {
  const pts = gearPoints(wheelOf(MESH.crownRatchet)).map((p) => [hypot(...p), atan2(p[1], p[0])]);
  const near = pts.filter(([, a]) => a > CONTACT - 0.42 && a < CONTACT + 0.3).sort((a, b) => a[1] - b[1]);
  return near.map(([r, a]) => [r * cos(a), r * sin(a)]);
})();
const clickTable = liftTable({
  line: ratchetLine,
  solid: (p) => hypot(p[0], p[1]) < rootRadius(wheelOf(MESH.crownRatchet)) - 0.005,
  pawl: CLICK_TIP,
  lift: (p, g) => { const q = rot(p, -g); return [q[0] + PIVOT[0], q[1] + PIVOT[1]]; },
  max: 0.2, steps: 72, turn: (u) => u * CLICK_PITCH,
});
/** Click angle for a ratchet angle. */
export const clickAngle = (ratchet) => -read(clickTable, ratchet / CLICK_PITCH) - 0.002;

// --- Pawls inside the reversing wheels -------------------------------------------
export const RING = { n: 11, rOut: 1.2, rIn: 1.03 };
/** Inner saw-tooth edge of a reverser wheel; steep faces at angles k·pitch. */
export function ringTeeth() {
  const pts = [];
  const p = TAU / RING.n;
  for (let k = 0; k < RING.n; k++) {
    const a = k * p;
    pts.push([RING.rIn, a + 0.001], [RING.rOut, a - 0.001]);
    for (let i = 1; i < 6; i++) pts.push([RING.rOut + ((RING.rIn - RING.rOut) * i) / 6, a - (p * i) / 6]);
  }
  return pts.sort((a, b) => a[1] - b[1]).map(([r, a]) => [r * cos(a), r * sin(a)]);
}
export const PAWL = { pivot: [0.62 * cos(-0.95), 0.62 * sin(-0.95)] };
const ringPt = (r, a) => [r * cos(a) - PAWL.pivot[0], r * sin(a) - PAWL.pivot[1]];
/** Pawl outline about its pivot. Its tip meets a steep face when seated. */
export const PAWL_TIP = [ringPt(1.185, -0.012), ringPt(0.99, -0.004), ringPt(0.86, -0.12), ringPt(0.72, -0.62), ringPt(0.88, -0.72), ringPt(1.0, -0.34), ringPt(1.15, -0.06)];
const pawlTable = liftTable({
  line: ringTeeth().map((p) => [hypot(...p), atan2(p[1], p[0])]).filter(([, a]) => a > -1.3 && a < 0.62).sort((a, b) => a[1] - b[1]).map(([r, a]) => [r * cos(a), r * sin(a)]),
  solid: () => false,
  pawl: PAWL_TIP,
  lift: (p, g) => { const q = rot(p, g); return [q[0] + PAWL.pivot[0], q[1] + PAWL.pivot[1]]; },
  max: 0.6, steps: 72, turn: (u) => -u * (TAU / RING.n),
});
/** Pawl angle; `slip` = pinion angle minus outer-wheel angle, `half` = 0 or 1 for the two pawls. */
export const pawlAngle = (slip, half) => read(pawlTable, slip / (TAU / RING.n) + half * 0.5) + 0.01;
export { POS };
