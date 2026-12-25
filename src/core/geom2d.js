/** 2D outlines with robust boolean operations and offsets (Clipper). */
import ClipperLib from 'clipper-lib';

const S = 1e5;
const TOL = 0.004;
const { cos, sin, PI, ceil, acos, max, min } = Math;
const { ClipType, PolyType, PolyFillType, JoinType, EndType } = ClipperLib;

const toInt = (pts) => pts.map(([x, y]) => ({ X: Math.round(x * S), Y: Math.round(y * S) }));
const toReal = (path) => path.map((p) => [p.X / S, p.Y / S]);

export const segsFor = (r) => max(12, min(360, ceil((2 * PI) / acos(1 - TOL / max(r, TOL * 2)))));

export class Region {
  constructor(paths = []) {
    this.paths = paths;
  }
  static of(...outlines) {
    return new Region(outlines.map(toInt));
  }
  #clip(type, others) {
    const c = new ClipperLib.Clipper();
    if (this.paths.length) c.AddPaths(this.paths, PolyType.ptSubject, true);
    for (const o of others) if (o.paths.length) c.AddPaths(o.paths, PolyType.ptClip, true);
    const out = new ClipperLib.Paths();
    c.Execute(type, out, PolyFillType.pftNonZero, PolyFillType.pftNonZero);
    return new Region(out);
  }
  union(...o) {
    return this.#clip(ClipType.ctUnion, o.flat());
  }
  diff(...o) {
    const list = o.flat();
    return list.length ? this.#clip(ClipType.ctDifference, list) : this;
  }
  inter(...o) {
    return this.#clip(ClipType.ctIntersection, o.flat());
  }
  offset(d, join = 'round') {
    const co = new ClipperLib.ClipperOffset(3, 0.003 * S);
    const jt = join === 'round' ? JoinType.jtRound : join === 'miter' ? JoinType.jtMiter : JoinType.jtSquare;
    co.AddPaths(this.paths, jt, EndType.etClosedPolygon);
    const out = new ClipperLib.Paths();
    co.Execute(out, d * S);
    return new Region(out);
  }
  /** Round convex corners by `a` and concave corners by `b`. */
  round(a, b = a) {
    let r = this;
    if (a > 0) r = r.offset(-a).offset(a);
    if (b > 0) r = r.offset(b).offset(-b);
    return r;
  }
  map(fn) {
    return new Region(this.paths.map((p) => toInt(toReal(p).map(fn))));
  }
  move(x, y) {
    return this.map(([a, b]) => [a + x, b + y]);
  }
  rotate(t) {
    const c = cos(t), s = sin(t);
    return this.map(([x, y]) => [x * c - y * s, x * s + y * c]);
  }
  /** Mirror about the Y axis, keeping outlines counter-clockwise. */
  mirrorX() {
    return new Region(this.paths.map((p) => toInt(toReal(p).map(([x, y]) => [-x, y]).reverse())));
  }
  area() {
    return this.paths.reduce((a, p) => a + ClipperLib.Clipper.Area(p), 0) / (S * S);
  }
  contains(x, y) {
    let inside = 0;
    for (const p of this.paths) {
      const hit = ClipperLib.Clipper.PointInPolygon({ X: x * S, Y: y * S }, p);
      if (hit) inside += ClipperLib.Clipper.Orientation(p) ? 1 : -1;
    }
    return inside > 0;
  }
  outlines() {
    return this.paths.map(toReal);
  }
  /** [{ outer, holes }] with near-duplicate points removed. */
  shapes(minSeg = 0.0015) {
    const c = new ClipperLib.Clipper();
    c.AddPaths(this.paths, PolyType.ptSubject, true);
    const tree = new ClipperLib.PolyTree();
    c.Execute(ClipType.ctUnion, tree, PolyFillType.pftNonZero, PolyFillType.pftNonZero);
    return ClipperLib.JS.PolyTreeToExPolygons(tree)
      .map((e) => ({ outer: tidy(toReal(e.outer), minSeg), holes: e.holes.map((h) => tidy(toReal(h), minSeg)).filter((h) => h.length > 2) }))
      .filter((s) => s.outer.length > 2);
  }
}

function tidy(pts, minSeg) {
  const out = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > minSeg) out.push(p);
  }
  while (out.length > 3 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= minSeg) out.pop();
  // Drop collinear points: they only create slivers.
  const res = [];
  for (let i = 0; i < out.length; i++) {
    const a = out[(i + out.length - 1) % out.length], b = out[i], d = out[(i + 1) % out.length];
    const cross = (b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(d[0] - b[0], d[1] - b[1]);
    if (Math.abs(cross) > 1e-5 * len) res.push(b);
  }
  return res;
}

export const circlePts = (x, y, r, n = segsFor(r)) =>
  Array.from({ length: n }, (_, i) => [x + r * cos((i / n) * 2 * PI), y + r * sin((i / n) * 2 * PI)]);
export const circle = (x, y, r, n) => Region.of(circlePts(x, y, r, n));
export const poly = (pts) => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    a += x0 * y1 - x1 * y0;
  }
  return Region.of(a < 0 ? [...pts].reverse() : pts);
};
export const rect = (x0, y0, x1, y1) => poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
export const arcPts = (x, y, r, a0, a1, n = max(2, ceil((segsFor(r) * Math.abs(a1 - a0)) / (2 * PI)))) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = a0 + ((a1 - a0) * i) / n;
    return [x + r * cos(t), y + r * sin(t)];
  });
export function capsule(a, b, ra, rb = ra) {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const k = d > 0 ? Math.asin(max(-1, min(1, (ra - rb) / d))) : 0;
  return poly([
    ...arcPts(a[0], a[1], ra, t + PI / 2 - k, t + (3 * PI) / 2 + k),
    ...arcPts(b[0], b[1], rb, t - PI / 2 + k, t + PI / 2 - k),
  ]);
}
export const band = (x, y, r0, r1, a0, a1) =>
  poly([...arcPts(x, y, r1, a0, a1), ...arcPts(x, y, r0, a1, a0)]);
export const ring = (x, y, r0, r1) => circle(x, y, r1).diff(circle(x, y, r0));
export const union = (...r) => new Region().union(...r.flat());
export const path = (pts, r) => union(pts.slice(1).map((p, i) => capsule(pts[i], p, r)));
