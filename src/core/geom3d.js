/** Builds bevelled solids from 2D outlines, grouped by surface finish. */
import { BufferGeometry, BufferAttribute, ShapeUtils, Vector2, Matrix4, Vector3, Matrix3 } from 'three';
import { segsFor, Region } from './geom2d.js';

const { cos, sin, hypot, sqrt, PI, max, min, abs, ceil } = Math;
const SMOOTH = cos((34 * PI) / 180);

class Channel {
  pos = [];
  nor = [];
  idx = [];
  v(x, y, z, nx, ny, nz) {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    return this.pos.length / 3 - 1;
  }
  t(a, b, c) {
    this.idx.push(a, b, c);
  }
}

/**
 * Rounding leaves edges of about 0.002 mm where two almost straight pieces meet.
 * As walls they are thinner than a pixel and show as dashes, so each becomes one point.
 */
function tidy(p) {
  const n = p.length;
  if (n < 12) return p;
  const dir = (i) => { const a = p[(i + n) % n], b = p[(i + 1) % n]; const x = b[0] - a[0], y = b[1] - a[1], l = hypot(x, y) || 1e-12; return [x / l, y / l, l]; };
  const out = [];
  for (let i = 0; i < n; i++) {
    const e = dir(i), a = dir(i - 1), b = dir(i + 1);
    const thin = e[2] < 0.003 && a[2] > 4 * e[2] && b[2] > 4 * e[2] && a[0] * b[0] + a[1] * b[1] > 0.98;
    if (!thin) { out.push(p[i]); continue; }
    const q = p[(i + 1) % n], m = [(p[i][0] + q[0]) / 2, (p[i][1] + q[1]) / 2];
    out.push(m);
    if (i === n - 1) out.shift();
    i++;
  }
  return out;
}

/** Per-corner normals and inward mitre vectors of a closed contour (material on the left). */
function contourFrame(p) {
  const n = p.length;
  const e = p.map((a, i) => {
    const b = p[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1;
    return [dy / l, -dx / l];
  });
  return p.map((_, i) => {
    const a = e[(i + n - 1) % n], b = e[i];
    const d = a[0] * b[0] + a[1] * b[1];
    const s = 1 / max(0.35, 1 + d);
    const mitre = [-(a[0] + b[0]) * s, -(a[1] + b[1]) * s];
    if (d > SMOOTH) {
      const l = hypot(a[0] + b[0], a[1] + b[1]) || 1;
      const m = [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
      return { in: m, out: m, mitre, smooth: true };
    }
    return { in: a, out: b, mitre, smooth: false };
  });
}

export class Builder {
  channels = new Map();
  /** Set while loading: builders then also note the edges of what they make, for the drawing on the loading screen. */
  static trace = false;
  lines = Builder.trace ? [] : null;
  /** @param side true for edges that only show when the part lies on its side */
  #edge(finish, pts, side = false) {
    this.lines?.push({ finish, side, pts: Float32Array.from(pts.flat()) });
  }
  #loop(pts, z) {
    return [...pts, pts[0]].map((p) => [p[0], p[1], z]);
  }
  ch(mat) {
    let c = this.channels.get(mat);
    if (!c) this.channels.set(mat, (c = new Channel()));
    return c;
  }

  /**
   * Extrude a region between z0 and z1.
   * @param o.mat    default finish; o.top, o.bottom, o.side, o.bevel override it
   * @param o.bt/bb  bevel size at the top (high z) and bottom (low z) edges
   */
  prism(region, z0, z1, o) {
    const { mat, top = mat, bottom = top, side = mat, bevel = side, bt = 0, bb = 0, warp } = o;
    const start = warp ? this.#mark() : null;
    for (const { outer, holes } of region.shapes()) {
      const contours = [outer, ...holes].map(tidy).map((pts) => ({ pts, f: contourFrame(pts) }));
      const wall = this.ch(side);
      const [tt, dt] = insetAll(contours, bt), [bbt, db] = bb === bt ? [tt, dt] : insetAll(contours, bb);
      if (this.lines) for (const { pts } of contours) {
        this.#edge(top ?? mat, this.#loop(pts, z1));
        this.#edge(side, this.#loop(pts, z0), true);
        const r = pts.map((p) => hypot(p[0], p[1])), n = pts.length;
        pts.forEach((p, i) => { if (p[1] > -1e-6 && r[i] > r[(i + 1) % n] && r[i] >= r[(i + n - 1) % n]) this.#edge(side, [[...p, z0], [...p, z1]], true); });
      }
      contours.forEach(({ pts, f }, i) => {
        this.#strip(wall, pts, f, pts, z0 + db, pts, z1 - dt, 0);
        if (dt) this.#strip(this.ch(bevel), pts, f, pts, z1 - dt, tt[i], z1, 1);
        if (db) this.#strip(this.ch(bevel), pts, f, bbt[i], z0, pts, z0 + db, -1);
      });
      if (top) this.#cap(this.ch(top), tt, z1, 1);
      if (bottom) this.#cap(this.ch(bottom), bbt, z0, -1);
    }
    if (warp) this.#warp(start, warp);
    return this;
  }
  #strip(c, pts, f, lo, z0, hi, z1, tilt) {
    const n = pts.length;
    const k = tilt ? Math.SQRT1_2 : 1;
    const put = (i, nn) => [
      c.v(lo[i][0], lo[i][1], z0, nn[0] * k, nn[1] * k, tilt * k),
      c.v(hi[i][0], hi[i][1], z1, nn[0] * k, nn[1] * k, tilt * k),
    ];
    const out = f.map((q, i) => put(i, q.out));
    const inn = f.map((q, i) => (q.smooth ? out[i] : put(i, q.in)));
    for (let i = 0; i < n; i++) {
      const a = out[i], b = inn[(i + 1) % n];
      c.t(a[0], b[0], b[1]);
      c.t(a[0], b[1], a[1]);
    }
  }
  /** Set by tests to check that every flat face is cut into triangles correctly. */
  static audit = null;
  #cap(c, contours, z, dir) {
    const lists = contours.map((pts) => pts.map((p) => new Vector2(p[0], p[1])));
    const faces = ShapeUtils.triangulateShape(lists[0], lists.slice(1));
    const all = lists.flat();
    if (Builder.audit) Builder.audit(lists, faces, z);
    const ids = all.map((p) => c.v(p.x, p.y, z, 0, 0, dir));
    for (const [i, j, k] of faces) {
      const A = all[i], B = all[j], D = all[k];
      const s = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x);
      if (s * dir > 0) c.t(ids[i], ids[j], ids[k]);
      else c.t(ids[i], ids[k], ids[j]);
    }
  }

  /**
   * Revolve a closed profile [[r, z], …] about the Z axis.
   * A third entry on a point names the finish of the edge that starts there.
   */
  lathe(profile, { mat, segs, a0 = 0, a1 = 2 * PI, cx = 0, cy = 0, flat = false }) {
    let area = 0;
    for (let i = 0; i < profile.length; i++) {
      const a = profile[i], b = profile[(i + 1) % profile.length];
      area += a[0] * b[1] - b[0] * a[1];
    }
    let p = profile;
    if (area < 0) {
      // Reverse, keeping each edge's finish with its edge.
      const n = profile.length;
      p = profile.map((_, i) => {
        const v = profile[n - 1 - i], e = profile[(2 * n - 2 - i) % n];
        return [v[0], v[1], e[2]];
      });
    }
    const n = p.length;
    const rMax = max(...p.map((q) => q[0]));
    const full = abs(a1 - a0 - 2 * PI) < 1e-9;
    const S = segs ?? max(10, ceil(segsFor(rMax) * ((a1 - a0) / (2 * PI))));
    const f = contourFrame(p.map((q) => [q[0], q[1]]));
    if (this.lines) {
      // Real edges and the outline only, not the steps of a dome.
      const seen = [], rim = p.map((q, i) => ({ r: q[0], z: q[1], m: q[2], sharp: !f[i].smooth || q[0] === rMax })).filter((q) => q.sharp);
      for (const { r, z, m } of rim.sort((a, b) => b.z - a.z)) {
        if (r < 0.1 || seen.some((v) => abs(v - r) < 0.16)) continue;
        seen.push(r);
        const N = min(S, 120);
        this.#edge(m ?? mat, Array.from({ length: N + 1 }, (_, i) => { const t = a0 + ((a1 - a0) * i) / N; return [cx + r * cos(t), cy + r * sin(t), z]; }));
      }
      for (const k of [1, -1]) this.#edge(mat, p.map((q) => [cx + k * q[0], cy, q[1]]), true);
    }
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n];
      if (a[0] < 1e-6 && b[0] < 1e-6) continue;
      const c = this.ch(a[2] ?? mat);
      const na = f[i].out, nb = f[(i + 1) % n].in;
      let prev = null;
      for (let s = 0; s <= S; s++) {
        const t = a0 + ((a1 - a0) * s) / S, ct = cos(t), st = sin(t);
        const cur = [
          c.v(cx + a[0] * ct, cy + a[0] * st, a[1], na[0] * ct, na[0] * st, na[1]),
          c.v(cx + b[0] * ct, cy + b[0] * st, b[1], nb[0] * ct, nb[0] * st, nb[1]),
        ];
        if (prev) {
          if (a[0] > 1e-6) c.t(prev[0], cur[0], cur[1]);
          if (b[0] > 1e-6) c.t(prev[0], cur[1], prev[1]);
        }
        prev = cur;
      }
    }
    if (!full) {
      const pts = p.map((q) => new Vector2(q[0], q[1]));
      const faces = ShapeUtils.triangulateShape(pts, []);
      const c = this.ch(mat);
      for (const [t, dir] of [[a0, -1], [a1, 1]]) {
        const ct = cos(t), st = sin(t);
        const ids = pts.map((q) => c.v(cx + q.x * ct, cy + q.x * st, q.y, -st * dir, ct * dir, 0));
        for (const [i, j, k] of faces) {
          const A = pts[i], B = pts[j], D = pts[k];
          const s = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x);
          if (s * dir < 0) c.t(ids[i], ids[j], ids[k]);
          else c.t(ids[i], ids[k], ids[j]);
        }
      }
    }
    return this;
  }

  /** Stepped shaft about Z: steps [[radius, zTop], …] listed upwards from zBottom. */
  shaft(z0, steps, mat, { bore = 0, boreFrom = z0, boreTo, c = 0.02, segs } = {}) {
    const pts = [];
    let z = z0;
    steps.forEach(([r, z1], i) => {
      const cb = i === 0 ? min(c, r * 0.4) : 0, ct = i === steps.length - 1 ? min(c, r * 0.4) : 0;
      if (cb) pts.push([r - cb, z], [r, z + cb]);
      else pts.push([r, z]);
      if (ct) pts.push([r, z1 - ct], [r - ct, z1]);
      else pts.push([r, z1]);
      z = z1;
    });
    if (bore) {
      const top = boreTo ?? z;
      if (top >= z - 1e-9 && boreFrom <= z0 + 1e-9) pts.push([bore, z], [bore, z0]);
      else if (top >= z - 1e-9) pts.push([bore, z], [bore, boreFrom], [0, boreFrom], [0, z0]);
      else pts.push([0, z], [0, top], [bore, top], [bore, z0]);
    } else pts.push([0, z], [0, z0]);
    return this.lathe(pts, { mat, segs });
  }

  /** Eight-cornered solid: bottom ring of 4 (counter-clockwise from above), then top ring of 4. */
  hexa(mat, q) {
    const c = this.ch(mat);
    const face = (a, b, d, e) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      const m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = hypot(...m) || 1;
      const ids = [a, b, d, e].map((p) => c.v(p[0], p[1], p[2], m[0] / l, m[1] / l, m[2] / l));
      c.t(ids[0], ids[1], ids[2]);
      c.t(ids[0], ids[2], ids[3]);
    };
    const [a, b, d, e, A, B, D, E] = q;
    face(e, d, b, a);
    face(A, B, D, E);
    face(a, b, B, A);
    face(b, d, D, B);
    face(d, e, E, D);
    face(e, a, A, E);
    return this;
  }

  /** Ring of teeth standing on a face (contrate gear). Teeth run from zBase to zTip. */
  faceTeeth(mat, { n, r0, r1, zBase, zTip, base, tip }) {
    for (let k = 0; k < n; k++) {
      const t = (k / n) * 2 * PI, ct = cos(t), st = sin(t);
      const at = (r, s, z) => [r * ct - s * st, r * st + s * ct, z];
      const rm = (r0 + r1) / 2;
      const ring = (z, w) => [at(r0, (-w * r0) / rm, z), at(r1, (-w * r1) / rm, z), at(r1, (w * r1) / rm, z), at(r0, (w * r0) / rm, z)];
      const lo = ring(min(zBase, zTip), zBase < zTip ? base / 2 : tip / 2);
      const hi = ring(max(zBase, zTip), zBase < zTip ? tip / 2 : base / 2);
      this.hexa(mat, [...lo, ...hi]);
    }
    return this;
  }

  /**
   * One-way (sloped) teeth on an end face. Height falls from 1 to 0 across each tooth.
   * side = 1: teeth point to +z from zBase. side = -1: the matching teeth, pointing to -z.
   */
  sawTeeth(mat, { n, r0, r1, z, h, solid, side = 1, gap = 0 }) {
    const c = this.ch(mat);
    const sub = 5;
    const skew = side < 0 ? -0.006 : 0; // driving faces stop a hair short of each other
    const surf = (u) => z + h * (1 - u) + (side < 0 ? gap : 0);
    for (let k = 0; k < n; k++) {
      let prev = null;
      for (let i = 0; i <= sub; i++) {
        const u = i / sub, t = ((k + u) / n) * 2 * PI + skew, ct = cos(t), st = sin(t), zz = surf(u);
        const slope = (h * n) / (PI * (r0 + r1)), l = side * hypot(slope, 1);
        const nn = [(-st * slope) / l, (ct * slope) / l, 1 / l];
        const cur = {
          t,
          a: c.v(r0 * ct, r0 * st, zz, ...nn), b: c.v(r1 * ct, r1 * st, zz, ...nn),
          o0: c.v(r1 * ct, r1 * st, solid, ct, st, 0), o1: c.v(r1 * ct, r1 * st, zz, ct, st, 0),
          i0: c.v(r0 * ct, r0 * st, solid, -ct, -st, 0), i1: c.v(r0 * ct, r0 * st, zz, -ct, -st, 0),
        };
        if (prev) {
          const q = (a, b, d, e, flip) => (flip ? (c.t(a, d, b), c.t(a, e, d)) : (c.t(a, b, d), c.t(a, d, e)));
          q(prev.a, prev.b, cur.b, cur.a, side < 0);
          q(prev.o0, cur.o0, cur.o1, prev.o1, side < 0);
          q(prev.i0, prev.i1, cur.i1, cur.i0, side < 0);
          const base = [[prev.t, r0], [prev.t, r1], [t, r1], [t, r0]].map(([w, r]) => c.v(r * cos(w), r * sin(w), solid, 0, 0, -side));
          q(base[0], base[1], base[2], base[3], side > 0);
        }
        prev = cur;
      }
      // Steep driving face.
      const t = (k / n) * 2 * PI + skew, ct = cos(t), st = sin(t);
      const A = surf(1), B = surf(0);
      const nn = side > 0 ? [st, -ct, 0] : [-st, ct, 0];
      const v = [c.v(r0 * ct, r0 * st, A, ...nn), c.v(r1 * ct, r1 * st, A, ...nn), c.v(r1 * ct, r1 * st, B, ...nn), c.v(r0 * ct, r0 * st, B, ...nn)];
      if (side > 0) { c.t(v[0], v[1], v[2]); c.t(v[0], v[2], v[3]); }
      else { c.t(v[0], v[2], v[1]); c.t(v[0], v[3], v[2]); }
    }
    return this;
  }

  /** Flat strip standing on edge along a 2D path. */
  ribbon(path, half, z0, z1, mat) {
    this.#edge(mat, path.map((p) => [p[0], p[1], z1]));
    const c = this.ch(mat);
    writeRibbon(path, half, z0, z1, (...a) => c.v(...a), (...a) => c.t(...a));
    return this;
  }

  /**
   * Part of a surface of revolution about Z. `region` is drawn in (angle, z).
   * @param radius z → radius   @param out +1 faces outwards, -1 inwards
   */
  wallPatch(region, radius, out, mat, slope = 0) {
    const c = this.ch(mat), l = hypot(1, slope);
    for (const { outer, holes } of region.shapes(1e-5)) {
      const lists = [outer, ...holes].map((h) => h.map((p) => new Vector2(p[0], p[1])));
      const faces = ShapeUtils.triangulateShape(lists[0], lists.slice(1));
      const all = lists.flat();
      const ids = all.map((p) => {
        const r = radius(p.y), ct = cos(p.x), st = sin(p.x);
        return c.v(r * ct, r * st, p.y, (out * ct) / l, (out * st) / l, (out * slope) / l);
      });
      for (const [i, j, k] of faces) {
        const A = all[i], B = all[j], D = all[k];
        const s = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x);
        if (s * out > 0) c.t(ids[i], ids[j], ids[k]);
        else c.t(ids[i], ids[k], ids[j]);
      }
    }
    return this;
  }
  /** One flat face at height z; dir = +1 faces up. */
  flat(region, z, dir, mat) {
    for (const { outer, holes } of region.shapes()) this.#cap(this.ch(mat), [outer, ...holes], z, dir);
    return this;
  }
  /** Flat ring sector at height z; dir = +1 faces up. */
  ringFace(z, r0, r1, a0, a1, dir, mat, n = 16) {
    const c = this.ch(mat);
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = a0 + ((a1 - a0) * i) / n;
      const cur = [c.v(r0 * cos(t), r0 * sin(t), z, 0, 0, dir), c.v(r1 * cos(t), r1 * sin(t), z, 0, 0, dir)];
      if (prev) {
        if (dir > 0) { c.t(prev[0], prev[1], cur[1]); c.t(prev[0], cur[1], cur[0]); }
        else { c.t(prev[0], cur[1], prev[1]); c.t(prev[0], cur[0], cur[1]); }
      }
      prev = cur;
    }
    return this;
  }
  /** Extrude a (y, z) outline along X from x0 to x1; `sy` = -1 mirrors it to the other side. */
  sideExtrude(region, x0, x1, sy, { mat, side, bevel, c, taper = () => 0 }) {
    const sub = new Builder();
    const lo = min(x0, x1), hi = max(x0, x1);
    sub.prism(sy > 0 ? region : region.mirrorX(), lo, hi, { mat, side, bevel, bt: c, bb: c });
    // The outer flank leans in by taper(y).
    const inner = abs(x0) < abs(x1) ? x0 : x1, outer = inner === x0 ? x1 : x0;
    sub.warpAll((x, y, z) => [x, y, z - Math.sign(outer) * taper(abs(x)) * ((z - inner) / (outer - inner))]);
    return this.add(sub, AXIAL);
  }

  add(other, matrix) {
    const v = new Vector3(), n3 = new Matrix3().getNormalMatrix(matrix);
    for (const [mat, src] of other.channels) {
      const c = this.ch(mat), base = c.pos.length / 3;
      for (let i = 0; i < src.pos.length; i += 3) {
        v.set(src.pos[i], src.pos[i + 1], src.pos[i + 2]).applyMatrix4(matrix);
        c.pos.push(v.x, v.y, v.z);
        v.set(src.nor[i], src.nor[i + 1], src.nor[i + 2]).applyMatrix3(n3).normalize();
        c.nor.push(v.x, v.y, v.z);
      }
      for (const i of src.idx) c.idx.push(i + base);
    }
    if (this.lines) for (const l of other.lines ?? []) {
      const pts = l.pts.slice();
      for (let i = 0; i < pts.length; i += 3) v.fromArray(pts, i).applyMatrix4(matrix).toArray(pts, i);
      this.lines.push({ ...l, pts, side: l.side && matrix !== AXIAL });
    }
    return this;
  }
  /** Build with fn about a local Z axis, then lay that axis along +X (local x→y, y→z, z→x). */
  axial(fn) {
    const sub = new Builder();
    fn(sub);
    return this.add(sub, AXIAL);
  }
  at(x, y, z, fn, rotZ = 0) {
    const sub = new Builder();
    fn(sub);
    return this.add(sub, new Matrix4().makeRotationZ(rotZ).setPosition(x, y, z));
  }

  #mark() {
    return new Map([...this.channels].map(([k, c]) => [k, c.pos.length]));
  }
  warpAll(fn) {
    this.#warp(new Map(), fn);
    for (const { pts } of this.lines ?? []) for (let i = 0; i < pts.length; i += 3) pts.set(fn(pts[i], pts[i + 1], pts[i + 2]), i);
  }
  #warp(start, fn) {
    for (const [k, c] of this.channels) for (let i = start.get(k) ?? 0; i < c.pos.length; i += 3) {
      const p = fn(c.pos[i], c.pos[i + 1], c.pos[i + 2]);
      c.pos[i] = p[0]; c.pos[i + 1] = p[1]; c.pos[i + 2] = p[2];
    }
  }

  /** { finish: BufferGeometry } */
  build() {
    const out = {};
    for (const [mat, c] of this.channels) {
      if (!c.idx.length) continue;
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(c.pos), 3));
      g.setAttribute('normal', new BufferAttribute(new Float32Array(c.nor), 3));
      g.setIndex(new BufferAttribute(c.pos.length / 3 > 65535 ? new Uint32Array(c.idx) : new Uint16Array(c.idx), 1));
      out[mat] = g;
    }
    return out;
  }
}
const AXIAL = new Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);

const inset = (pts, f, d) => pts.map((p, i) => [p[0] + f[i].mitre[0] * d, p[1] + f[i].mitre[1] * d]);
const areaOf = (pts) => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + (p[0] * q[1] - q[0] * p[1]) / 2; }, 0);

/**
 * Inner edge of a bevel for all contours of one shape. Where the outline is tighter
 * than the bevel, its points gather at the corner of the true offset outline, so the
 * surface stays closed and never folds over. Shapes too thin for the bevel get a smaller one.
 * @returns [inset contours, bevel size used]
 */
function insetAll(contours, bevel) {
  const plain = contours.map((c) => c.pts);
  if (!bevel) return [plain, 0];
  const region = Region.of(contours[0].pts).diff(...contours.slice(1).map((c) => Region.of(c.pts)));
  for (let d = bevel; d > bevel * 0.12; d *= 0.8) {
    const shapes = region.offset(-d, 'miter').shapes(1e-6);
    if (shapes.length !== 1 || shapes[0].holes.length !== contours.length - 1) continue;
    const target = [shapes[0].outer, ...shapes[0].holes];
    const loops = contours.map(({ pts, f }) => inset(pts, f, d));
    const free = target.map((t, i) => i);
    let ok = true;
    const fixed = loops.map((q, i) => {
      // Matching contour of the offset outline: the one whose area is closest in place and size.
      const a = areaOf(q);
      const k = i === 0 ? 0 : free.reduce((b, j) => (j && (b === 0 || dist(target[j], q) < dist(target[b], q)) ? j : b), 0);
      const t = areaOf(target[k]) * a < 0 ? [...target[k]].reverse() : target[k];
      const folded = q.some((p, j) => { const n = (j + 1) % q.length, P = contours[i].pts; return (q[n][0] - p[0]) * (P[n][0] - P[j][0]) + (q[n][1] - p[1]) * (P[n][1] - P[j][1]) < -1e-12; });
      if (!folded && Math.abs(Math.abs(a) - Math.abs(areaOf(t))) < 1e-4 * (1 + Math.abs(a))) return q;
      const r = gather(q, t, d);
      if (!r) ok = false;
      return r;
    });
    if (ok) return [fixed, d];
  }
  return [plain, 0];
}
const mid = (c) => c.reduce((s, p) => [s[0] + p[0] / c.length, s[1] + p[1] / c.length], [0, 0]);
const dist = (a, b) => { const p = mid(a), q = mid(b); return hypot(p[0] - q[0], p[1] - q[1]); };

/** Move the points of q that left the offset outline t onto it, keeping their order. */
function gather(q, t, d) {
  const n = q.length, m = t.length;
  const at = [0];
  for (let i = 0; i < m; i++) { const b = t[(i + 1) % m]; at.push(at[i] + hypot(b[0] - t[i][0], b[1] - t[i][1])); }
  const L = at[m];
  const where = q.map((p) => {
    let best = Infinity, s = 0;
    for (let i = 0; i < m; i++) {
      const a = t[i], b = t[(i + 1) % m], ux = b[0] - a[0], uy = b[1] - a[1], l2 = ux * ux + uy * uy || 1e-18;
      const k = max(0, min(1, ((p[0] - a[0]) * ux + (p[1] - a[1]) * uy) / l2));
      const e = hypot(p[0] - a[0] - k * ux, p[1] - a[1] - k * uy);
      if (e < best) { best = e; s = at[i] + k * (at[i + 1] - at[i]); }
    }
    return { s, good: best < 0.004 * d + 2e-6 };
  });
  // A point that runs backwards along the outline belongs to a fold.
  const good = where.map((w) => w.good);
  const ahead = (a, b) => (((b - a) % L) + L) % L;
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < n; i++) if (good[i]) {
    let j = (i + 1) % n;
    while (!good[j] && j !== i) j = (j + 1) % n;
    if (j !== i && ahead(where[i].s, where[j].s) > L / 2) { good[i] = false; good[j] = false; }
  }
  if (!good.some(Boolean)) return null;
  const point = (s) => {
    const v = ((s % L) + L) % L;
    let i = 0;
    while (i < m - 1 && at[i + 1] < v) i++;
    const k = (v - at[i]) / (at[i + 1] - at[i] || 1), b = t[(i + 1) % m];
    return [t[i][0] + (b[0] - t[i][0]) * k, t[i][1] + (b[1] - t[i][1]) * k];
  };
  const out = q.map((p) => p);
  const first = good.indexOf(true);
  for (let c = 0; c < n; c++) {
    const i = (first + c) % n;
    if (!good[i]) continue;
    let run = 0;
    while (!good[(i + run + 1) % n] && run < n) run++;
    if (!run) continue;
    const s0 = where[i].s, len = ahead(s0, where[(i + run + 1) % n].s);
    const corners = at.slice(0, m).map((s) => ahead(s0, s)).filter((s) => s > 1e-9 && s < len - 1e-9).sort((x, y) => x - y);
    for (let r = 1; r <= run; r++) {
      let s = (len * r) / (run + 1);
      if (corners.length) s = corners[Math.min(corners.length - 1, Math.floor(((r - 0.5) / run) * corners.length))];
      out[(i + r) % n] = point(s0 + s);
    }
  }
  return out;
}

/** Emit a rectangular strip. Shared by fixed springs and the two that change shape while running. */
export function writeRibbon(path, half, z0, z1, v, t) {
  const n = path.length;
  let prev = null;
  for (let i = 0; i < n; i++) {
    const a = path[max(0, i - 1)], b = path[min(n - 1, i + 1)], p = path[i];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l;
    const L = [p[0] + nx * half, p[1] + ny * half], R = [p[0] - nx * half, p[1] - ny * half];
    const cur = [
      v(L[0], L[1], z0, nx, ny, 0), v(L[0], L[1], z1, nx, ny, 0),
      v(R[0], R[1], z0, -nx, -ny, 0), v(R[0], R[1], z1, -nx, -ny, 0),
      v(L[0], L[1], z1, 0, 0, 1), v(R[0], R[1], z1, 0, 0, 1),
      v(L[0], L[1], z0, 0, 0, -1), v(R[0], R[1], z0, 0, 0, -1),
    ];
    if (prev) {
      const q = (a0, b0, c0, d0) => { t(a0, b0, c0); t(a0, c0, d0); };
      q(prev[0], prev[1], cur[1], cur[0]);
      q(prev[2], cur[2], cur[3], prev[3]);
      q(prev[4], prev[5], cur[5], cur[4]);
      q(prev[6], cur[6], cur[7], prev[7]);
    } else {
      t(cur[0], cur[2], cur[3]);
      t(cur[0], cur[3], cur[1]);
    }
    if (i === n - 1) {
      t(cur[0], cur[3], cur[2]);
      t(cur[0], cur[1], cur[3]);
    }
    prev = cur;
  }
}
export { sqrt };
