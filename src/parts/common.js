/** Small repeated pieces: screws, jewels, wheels. */
import { Matrix4 } from 'three';
import { circle, rect, Region, union } from '../core/geom2d.js';
import { Builder } from '../core/geom3d.js';
import { gear, spokeWindows, rootRadius } from '../core/gears.js';

const FLIP = new Matrix4().makeRotationX(Math.PI);

/**
 * Slotted screw. `seat` is the z of the underside of the head; `up` says which
 * way the head faces (+1 dial side, -1 bridge side).
 */
export function screw(b, { r, h, s, len, seat, up = -1, mat = 'blueSteel', slotAngle = 0.5 }) {
  const u = new Builder();
  const deep = h * 0.45;
  const disc = circle(0, 0, r);
  const slot = rect(-r * 1.2, -r * 0.13, r * 1.2, r * 0.13).rotate(slotAngle);
  u.prism(disc, 0, h - deep, { mat, top: 'slotFloor', bb: 0.02 });
  u.prism(disc.diff(slot), h - deep, h, { mat, bt: Math.min(0.05, h * 0.2) });
  u.shaft(-len, [[s, 0.01]], mat, { c: s * 0.35 });
  const m = up > 0 ? new Matrix4() : FLIP.clone();
  m.setPosition(0, 0, seat);
  return b.add(u, m);
}

/** Pressed ruby ring with an oil cup on the outer face; optional gold setting. */
export function jewel(b, { r, hole, z0, z1, cup = 1, chaton = 0 }) {
  const c = 0.035, k = Math.min(0.12, (z1 - z0) * 0.4), R = r - 0.07;
  const top = cup > 0 ? [[r, z1 - c], [r - c, z1], [R * 0.86, z1], [hole + 0.06, z1 - k], [hole, z1 - k - 0.02]] : [[r, z1 - c], [r - c, z1], [hole + 0.02, z1], [hole, z1 - 0.02]];
  const bot = cup < 0 ? [[hole, z0 + k + 0.02], [hole + 0.06, z0 + k], [R * 0.86, z0], [r - c, z0], [r, z0 + c]] : [[hole, z0 + 0.02], [hole + 0.02, z0], [r - c, z0], [r, z0 + c]];
  b.lathe([...top, ...bot], { mat: 'ruby' });
  if (chaton) {
    const i = r + 0.004, o = r + chaton;
    const [a, d] = cup > 0 ? [z1 - 0.24, z1 + 0.01] : [z0 - 0.01, z0 + 0.24];
    b.lathe([[i, a], [o, a], [o, d - 0.03], [o - 0.03, d], [i + 0.03, d], [i, d - 0.03]], { mat: 'goldPolished' });
  }
  return b;
}

/** Spoked wheel with bevelled teeth and openings. */
export function wheel(b, g, z, { mat, bevel = 'goldPolished', n = 5, hub = 0.7, rim = 0.42, width = 0.36, bore = 0.2, c = 0.014, fillet = 0.12, curve = 0, side = mat }) {
  const outer = gear(g);
  const r1 = rootRadius(g) - rim;
  let region = outer.diff(circle(0, 0, bore));
  if (n) region = region.diff(spokeWindows({ n, r0: hub, r1, width, fillet, curve }));
  return b.prism(region, z[0], z[1], { mat, side, bevel, bt: c, bb: c });
}
export function pinion(b, g, z, { mat = 'steelPolished', bore = 0, c = 0.02 } = {}) {
  let region = gear(g);
  if (bore) region = region.diff(circle(0, 0, bore));
  return b.prism(region, z[0], z[1], { mat, bt: c, bb: c });
}
export { Region, union };
