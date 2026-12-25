/** Involute gear outlines and meshing phase. */
import { Region, poly, circle, band, union, capsule } from './geom2d.js';
import { TAU, DEG } from '../spec.js';

const { cos, sin, tan, acos, PI, max, sqrt } = Math;
const ALPHA = 20 * DEG;
const inv = (a) => tan(a) - a;

/**
 * Outline of an involute gear, counter-clockwise, with one tooth centred on +X.
 * @param z teeth  @param m module  @param x profile shift (modules)
 */
export function gearPoints({ z, m, x = 0, ha = 1, hf = 1.25, slack = 0.05, steps = 5 }) {
  const r = (z * m) / 2;
  const rb = r * cos(ALPHA);
  const ra = r + m * (ha + x);
  const rf = r - m * (hf - x);
  const half = (PI / 2 + 2 * x * tan(ALPHA) - slack) / z; // half tooth angle at the pitch circle
  const at = (rho) => half + inv(ALPHA) - inv(acos(Math.min(1, rb / rho)));
  const start = max(rb, rf);
  const flank = [];
  if (rb > rf + 1e-6) {
    // Below the base circle the flank is relieved (undercut) so a mating tip clears it.
    flank.push([rf, at(rb) - 0.1 / z], [rf + (rb - rf) * 0.6, at(rb) - 0.05 / z]);
  }
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const rho = start + (ra - start) * t;
    flank.push([rho, max(at(rho), 0.004 / r)]);
  }
  const pts = [];
  for (let k = 0; k < z; k++) {
    const c = (k * TAU) / z;
    for (const [rho, a] of flank) pts.push([rho * cos(c - a), rho * sin(c - a)]);
    const tip = flank[flank.length - 1];
    if (tip[1] * ra > 0.03) pts.push([ra * cos(c), ra * sin(c)]);
    for (let i = flank.length - 1; i >= 0; i--) pts.push([flank[i][0] * cos(c + flank[i][1]), flank[i][0] * sin(c + flank[i][1])]);
    const mid = c + PI / z;
    pts.push([rf * cos(mid), rf * sin(mid)]);
  }
  return pts;
}
export const gear = (o) => Region.of(gearPoints(o));

export const wheelOf = (p, extra) => ({ z: p.wheel, m: p.m, x: -p.x, ...extra });
/** Strongly shifted 8-leaf pinions come to a point, so their leaves are cut shorter. */
export const pinionOf = (p, extra) => ({ z: p.pinion, m: p.m, x: p.x, ha: p.pinion < 10 ? 0.88 : 1, ...extra });
export const tipRadius = ({ z, m, x = 0, ha = 1 }) => (z * m) / 2 + m * (ha + x);
export const rootRadius = ({ z, m, x = 0, hf = 1.25 }) => (z * m) / 2 - m * (hf - x);

/**
 * Angle of gear 2 that meshes with gear 1 turned to `t1`.
 * `dir` is the direction from gear 1's centre to gear 2's centre.
 */
export const meshAngle = (t1, z1, z2, dir) => dir + PI + PI / z2 - (z1 / z2) * (t1 - dir);
export const dirOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);

/** Openings between spokes. `curve` bends the spokes. */
export function spokeWindows({ n, r0, r1, width, widthOut = width, fillet = 0.12, curve = 0, phase = 0 }) {
  const steps = curve ? 8 : 1;
  const spokes = [];
  for (let k = 0; k < n; k++) {
    const a = phase + (k * TAU) / n;
    let prev = null;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const rr = r0 * 0.6 + (r1 * 1.03 - r0 * 0.6) * t;
      const aa = a + curve * t * t;
      const p = [rr * cos(aa), rr * sin(aa)];
      if (prev) spokes.push(capsule(prev, p, (width + (widthOut - width) * (t - 1 / steps)) / 2, (width + (widthOut - width) * t) / 2));
      prev = p;
    }
  }
  const windows = circle(0, 0, r1).diff(circle(0, 0, r0), ...spokes);
  return windows.offset(-fillet).offset(fillet);
}
export { poly, band, union, sqrt };
