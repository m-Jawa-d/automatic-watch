/**
 * Setting lever, yoke and jumper: flat levers that push each other. Their
 * outlines are defined here so that motion can be solved from real contact.
 */
import { circle, capsule, union, poly } from '../core/geom2d.js';

const { sin, cos, asin, hypot, PI, max } = Math;
export const PULL = 0.75;
export const STUD_X = 11.4;
export const GROOVE_X = 8.05;
export const LEVER_PIVOT = [STUD_X + PULL / 2, 2.5];
export const YOKE_PIVOT = [GROOVE_X - PULL / 2, 3.6];
export const ARM_ROOT = [12.95, 4.55];

const rel = (p, o) => [p[0] - o[0], p[1] - o[1]];
const L = (x, y) => rel([x, y], LEVER_PIVOT);
const Y = (x, y) => rel([x, y], YOKE_PIVOT);

/** Setting-lever angle for a stem pull 0…1: its stud stays in the stem groove. */
const stud = L(STUD_X, 0), studR = hypot(...stud);
export const leverAngle = (pull) => asin((stud[0] + pull * PULL) / studR) - asin(stud[0] / studR);
/** Yoke angle for a sliding-pinion shift in mm towards the centre. */
const finger = Y(GROOVE_X, 0), fingerR = hypot(...finger);
export const yokeAngle = (shift) => asin((finger[0] - shift) / fingerR) - asin(finger[0] / fingerR);

export const DETENT = L(13.05, 1.35);
export const DETENT_R = 0.13;
const push = L(10.08, 3.42), nose = Y(10.1, 2.895);
export const LEVER_STUD = stud, YOKE_FINGER = finger;

export const leverShape = union(circle(0, 0, 0.68), capsule([0, 0], stud, 0.48, 0.32), capsule([0, 0], push, 0.36, 0.18), capsule([0, 0], DETENT, 0.42, 0.26)).round(0, 0.3).diff(circle(0, 0, 0.31));
export const yokeShape = union(
  circle(0, 0, 0.62), capsule([0, 0], [finger[0] - 0.12, finger[1] + 0.9], 0.36, 0.26), capsule([finger[0] - 0.12, finger[1] + 0.9], finger, 0.26, 0.19), capsule([0, 0], nose, 0.36, 0.22),
).round(0, 0.3).diff(circle(0, 0, 0.31));

const pinAt = (pull) => {
  const a = leverAngle(pull);
  return [LEVER_PIVOT[0] + DETENT[0] * cos(a) - DETENT[1] * sin(a), LEVER_PIVOT[1] + DETENT[0] * sin(a) + DETENT[1] * cos(a)];
};
/** Spring arm of the jumper, with one notch for each crown position. */
export const armShape = (() => {
  const a = rel(pinAt(0), ARM_ROOT), b = rel(pinAt(1), ARM_ROOT);
  const d = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], n = [t[1], -t[0]]; // n points away from the lever
  const at = (p, u, v) => [p[0] + t[0] * u + n[0] * v, p[1] + t[1] * u + n[1] * v];
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const body = union(capsule([0, 0], at(b, 0.75, 0.3), 0.17, 0.12), capsule(at(b, 0.75, 0.3), at(b, 0.1, 0.22), 0.12, 0.2), capsule(at(b, 0.1, 0.22), at(a, -0.25, 0.22), 0.2, 0.18));
  const side = poly([at(mid, -1.2, 0.075), at(mid, 0.62, 0.075), at(mid, 0.95, -0.4), at(mid, -1.2, -0.6)]);
  return body.round(0, 0.12).diff(side, circle(a[0], a[1], DETENT_R + 0.012), circle(b[0], b[1], DETENT_R + 0.012));
})();

// --- Solve contacts over the pull ---------------------------------------------
const place = (r, a, o) => r.rotate(a).move(o[0], o[1]);
const hits = (p, q) => Math.abs(p.inter(q).area()) > 1e-9;
const N = 24;
const solve = (free, limit) => {
  const out = [];
  let v = 0;
  for (let i = 0; i <= N; i++) {
    const clear = free(i / N);
    let u = out.length && clear.follow ? 0 : v;
    if (!clear.ok(u)) {
      let lo = u, hi = u;
      while (hi < limit && !clear.ok(hi)) hi += limit / 40;
      lo = max(0, hi - limit / 40);
      for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2; if (clear.ok(m)) hi = m; else lo = m; }
      u = hi;
    }
    out.push(u);
    v = u;
  }
  return out;
};
const yokeTable = solve((p) => {
  const lever = place(leverShape.offset(0.004), leverAngle(p), LEVER_PIVOT);
  return { ok: (s) => !hits(lever, place(yokeShape, yokeAngle(s), YOKE_PIVOT)) };
}, 1);
const armTable = solve((p) => {
  const c = pinAt(p), pin = circle(c[0], c[1], DETENT_R + 0.006);
  return { follow: true, ok: (a) => !hits(pin, place(armShape, a, ARM_ROOT)) };
}, 0.2);
const read = (t, u) => {
  const x = Math.min(1, max(0, u)) * N, i = Math.min(N - 1, Math.floor(x));
  return t[i] + (t[i + 1] - t[i]) * (x - i);
};
/** Shift of the sliding pinion caused by the setting lever alone. */
export const leverShift = (pull) => read(yokeTable, pull);
/** How far the jumper's arm is pushed aside. Kept a hair clear while passing the hump. */
export const armAngle = (pull) => read(armTable, pull) + 0.004 * sin(PI * pull);
