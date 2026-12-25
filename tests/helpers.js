import { Region } from '../src/core/geom2d.js';

export const place = (region, [x, y], t) => region.rotate(t).move(x, y);
export const overlapArea = (a, b) => Math.abs(a.inter(b).area());

/** Shortest distance between two sets of outlines (vertices against edges, both ways). */
export function gap(a, b, near = 0.4) {
  const A = a.outlines(), B = b.outlines();
  let best = Infinity;
  const oneWay = (P, Q) => {
    for (const q of Q) for (let i = 0; i < q.length; i++) {
      const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % q.length];
      const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-12;
      for (const p of P) for (const [x, y] of p) {
        if (Math.abs(x - x0) > near || Math.abs(y - y0) > near) continue;
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2));
        const d = Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
        if (d < best) best = d;
      }
    }
  };
  // Only the teeth near the contact matter: keep points close to the other shape's box.
  const box = (O) => O.flat().reduce((m, [x, y]) => [Math.min(m[0], x), Math.min(m[1], y), Math.max(m[2], x), Math.max(m[3], y)], [1e9, 1e9, -1e9, -1e9]);
  const crop = (O, b0) => O.map((o) => o.filter(([x, y]) => x > b0[0] - near && x < b0[2] + near && y > b0[1] - near && y < b0[3] + near));
  const ba = box(A), bb = box(B);
  oneWay(crop(A, bb), B);
  oneWay(crop(B, ba), A);
  return best;
}
export { Region };
