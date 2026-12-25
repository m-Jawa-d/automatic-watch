/** Spring-mounted balance bearing: setting ring, hole jewel, cap jewel and spring. */
import { circle, band, rect, union, capsule } from '../core/geom2d.js';
import { DEG } from '../spec.js';

export const SETTING = { r: 0.98 };

/**
 * `z` is the outer face; `dir` = +1 if that face looks to the dial, -1 to the back.
 * The staff's pivot ends just short of the cap jewel.
 */
export function shockSetting(b, z, dir) {
  const flip = (p) => p.map(([r, d, m]) => [r, z - dir * d, m]);
  // Ring with a conical seat.
  b.lathe(flip([[SETTING.r, 0.03], [SETTING.r - 0.03, 0], [0.8, 0], [0.8, 0.2], [0.62, 0.26], [0.62, 0.42], [0.34, 0.46], [0.34, 0.54], [SETTING.r, 0.54]]), { mat: 'goldPolished' });
  // Cap jewel over hole jewel, both in a small bush.
  b.lathe(flip([[0.6, 0.12], [0.56, 0.08], [0, 0.08], [0, 0.22], [0.6, 0.22]]), { mat: 'ruby' });
  b.lathe(flip([[0.6, 0.235], [0.075, 0.235], [0.075, 0.34], [0.2, 0.41], [0.6, 0.41]]), { mat: 'ruby' });
  // Three-lobed retaining spring.
  const lobes = [0, 120, 240].map((a) => union(
    capsule([0.18 * Math.cos(a * DEG), 0.18 * Math.sin(a * DEG)], [0.72 * Math.cos((a + 38) * DEG), 0.72 * Math.sin((a + 38) * DEG)], 0.045),
    capsule([0.18 * Math.cos(a * DEG), 0.18 * Math.sin(a * DEG)], [0.72 * Math.cos((a - 38) * DEG), 0.72 * Math.sin((a - 38) * DEG)], 0.045),
  ));
  const spring = union(circle(0, 0, 0.22).diff(circle(0, 0, 0.12)), ...lobes, circle(0, 0, 0.785).diff(circle(0, 0, 0.7)));
  const [a, c] = dir > 0 ? [z - 0.07, z - 0.02] : [z + 0.02, z + 0.07];
  b.prism(spring, a, c, { mat: 'goldPolished', bt: 0.01, bb: 0.01 });
}
export { band, rect };
