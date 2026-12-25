/** Where a label goes, and the line from a part to it. Plain geometry in pixels, no page access. */
const { min, max, abs, hypot } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
export const cuts = (p, q, gap = 0) => p.x < q.x + q.w + gap && q.x < p.x + p.w + gap && p.y < q.y + q.h + gap && q.y < p.y + p.h + gap;
/** Distance from a point to a box, 0 inside. */
export const reach = (b, p) => hypot(max(b.x - p.x, 0, p.x - b.x - b.w), max(b.y - p.y, 0, p.y - b.y - b.h));

const STEP = 20;
/**
 * Best free place for a label.
 * @param screen { w, h }  @param size { w, h } of the label  @param anchor { x, y } the point it speaks about
 * @param avoid boxes { x, y, w, h } that must stay free
 * @param dots  points { x, y, r, k } of the model that would rather not be covered, k = how much it matters
 * @param edge  distance to the edge of the screen
 * @param want  best length of the line
 */
export function placeLabel({ screen, size, anchor, avoid = [], dots = [], edge = 16, want = 90 }) {
  const x1 = screen.w - edge - size.w, y1 = screen.h - edge - size.h;
  let best = null;
  const steps = (a, b) => { const n = max(1, Math.ceil((b - a) / STEP)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
  for (const hard of [true, false]) {
    for (const y of steps(edge, max(edge, y1))) for (const x of steps(edge, max(edge, x1))) {
      const b = { x, y, w: size.w, h: size.h };
      let cost = 0;
      if (hard ? avoid.some((a) => cuts(a, b, 12)) : false) continue;
      if (!hard) for (const a of avoid) if (cuts(a, b, 12)) cost += 4000;
      const d = reach(b, anchor);
      if (d < 26) cost += 6000; // never on top of the part itself
      cost += d < want ? (want - d) * 2.5 : (d - want) * 0.8;
      for (const q of dots) if (q.x > x - q.r && q.x < x + size.w + q.r && q.y > y - q.r && q.y < y + size.h + q.r) cost += 40 * (q.k ?? 1);
      if (!best || cost < best.cost) best = { x, y, cost };
    }
    if (best) break;
  }
  return { x: Math.round(best.x), y: Math.round(best.y) };
}

/**
 * The line from the anchor to a box: slanted first, then a short level shelf at the
 * height of the heading. Straight up or down when the box lies above or below.
 * @param shelf height of the heading below the top of the box
 * @returns points [[x, y], …] from the anchor to the box, or null when the box covers the anchor
 */
export function leader(anchor, box, { shelf = 30, flat = 26, ring = 5 } = {}) {
  const { x, y } = anchor, r = box.x + box.w, b = box.y + box.h;
  if (x > box.x - ring && x < r + ring && y > box.y - ring && y < b + ring) return null;
  const sy = box.y + min(shelf, box.h / 2);
  let pts;
  const side = x < box.x ? -1 : x > r ? 1 : 0;
  const room = side < 0 ? box.x - x : x - r;
  if (side && room >= flat * 0.8) {
    const ex = side < 0 ? box.x : r;
    pts = [[ex + side * min(flat, room), sy], [ex, sy]];
  } else {
    // Above or below: down from the edge, near the anchor but not at a corner.
    const ex = clamp(x, box.x + 24, max(box.x + 24, r - 24)), up = y < box.y, ey = up ? box.y : b, gap = abs(y - ey);
    pts = [[ex, ey + (up ? -1 : 1) * min(flat * 0.7, gap)], [ex, ey]];
  }
  // Start at the edge of the ring, not in its middle.
  const [fx, fy] = pts[0], d = hypot(fx - x, fy - y);
  const start = d > ring ? [x + ((fx - x) * ring) / d, y + ((fy - y) * ring) / d] : [x, y];
  return [start, ...pts];
}
/** Can the point be seen: on the screen and not under a box? */
export const visible = (p, screen, avoid, edge = 24) => p.x > edge && p.y > edge && p.x < screen.w - edge && p.y < screen.h - edge && !avoid.some((a) => reach(a, p) < 14);

/** Middle of the largest free rectangle between the boxes: where a part is brought to when it is hidden. */
export function freeSpot(screen, avoid, edge = 16) {
  const xs = [edge, screen.w - edge], ys = [edge, screen.h - edge];
  for (const a of avoid) { xs.push(a.x - 12, a.x + a.w + 12); ys.push(a.y - 12, a.y + a.h + 12); }
  const order = (v, m) => [...new Set(v.map((q) => clamp(q, edge, m - edge)))].sort((a, b) => a - b);
  const X = order(xs, screen.w), Y = order(ys, screen.h);
  let best = { area: 0, x: screen.w / 2, y: screen.h / 2 };
  for (let i = 0; i < X.length; i++) for (let j = i + 1; j < X.length; j++) for (let k = 0; k < Y.length; k++) for (let l = k + 1; l < Y.length; l++) {
    const b = { x: X[i], y: Y[k], w: X[j] - X[i], h: Y[l] - Y[k] }, area = b.w * b.h;
    if (area > best.area && !avoid.some((a) => cuts(a, b))) best = { area, x: b.x + b.w / 2, y: b.y + b.h / 2 };
  }
  return { x: best.x, y: best.y };
}
