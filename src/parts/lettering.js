/** A small single-line alphabet, for engraving the caseback. Letters are 1 high. */
import { capsule, union } from '../core/geom2d.js';

const { cos, sin, PI } = Math;
const arc = (x, y, rx, ry, a0, a1, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * PI) / 180; return [x + rx * cos(a), y + ry * sin(a)]; });
/** letter → [width, …strokes] */
const G = {
  A: [0.7, [[0, 0], [0.35, 1], [0.7, 0]], [[0.12, 0.34], [0.58, 0.34]]],
  B: [0.56, [[0, 0], [0, 1], ...arc(0.28, 0.76, 0.24, 0.24, 90, -90), [0, 0.52]], [[0.28, 0.52], ...arc(0.3, 0.26, 0.26, 0.26, 90, -90), [0, 0]]],
  C: [0.7, arc(0.4, 0.5, 0.4, 0.5, 45, 315, 16)],
  E: [0.5, [[0.5, 1], [0, 1], [0, 0], [0.5, 0]], [[0, 0.52], [0.42, 0.52]]],
  F: [0.48, [[0.48, 1], [0, 1], [0, 0]], [[0, 0.52], [0.4, 0.52]]],
  H: [0.62, [[0, 0], [0, 1]], [[0.62, 0], [0.62, 1]], [[0, 0.52], [0.62, 0.52]]],
  I: [0, [[0, 0], [0, 1]]],
  J: [0.4, [[0.4, 1], ...arc(0.2, 0.22, 0.2, 0.22, 0, -170, 8)]],
  L: [0.46, [[0, 1], [0, 0], [0.46, 0]]],
  M: [0.76, [[0, 0], [0, 1], [0.38, 0.32], [0.76, 1], [0.76, 0]]],
  N: [0.64, [[0, 0], [0, 1], [0.64, 0], [0.64, 1]]],
  O: [0.8, arc(0.4, 0.5, 0.4, 0.5, 0, 360, 22)],
  P: [0.54, [[0, 0], [0, 1], [0.28, 1], ...arc(0.28, 0.74, 0.26, 0.26, 90, -90), [0, 0.48]]],
  R: [0.58, [[0, 0], [0, 1], [0.28, 1], ...arc(0.28, 0.74, 0.26, 0.26, 90, -90), [0, 0.48]], [[0.28, 0.48], [0.58, 0]]],
  S: [0.54, [...arc(0.27, 0.75, 0.25, 0.25, 35, 270, 10), ...arc(0.27, 0.25, 0.27, 0.25, 90, -145, 10)]],
  T: [0.6, [[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]],
  U: [0.62, [[0, 1], ...arc(0.31, 0.3, 0.31, 0.3, 180, 360, 10), [0.62, 1]]],
  V: [0.68, [[0, 1], [0.34, 0], [0.68, 1]]],
  W: [0.96, [[0, 1], [0.24, 0], [0.48, 0.8], [0.72, 0], [0.96, 1]]],
  0: [0.58, arc(0.29, 0.5, 0.29, 0.5, 0, 360, 20)],
  2: [0.54, [...arc(0.27, 0.72, 0.26, 0.28, 165, -35, 10), [0, 0], [0.54, 0]]],
  4: [0.6, [[0.44, 0], [0.44, 1], [0, 0.28], [0.6, 0.28]]],
  5: [0.54, [[0.48, 1], [0.08, 1], [0.03, 0.55], ...arc(0.25, 0.31, 0.29, 0.31, 120, -140, 12)]],
  8: [0.54, arc(0.27, 0.76, 0.22, 0.24, 0, 360, 16), arc(0.27, 0.26, 0.27, 0.26, 0, 360, 16)],
  '·': [0.1, [[0.05, 0.45], [0.05, 0.55]]],
  ' ': [0.18],
};

/**
 * Text around a circle, readable from the back (from -z).
 * The spaces are stretched so that the text closes the full circle.
 */
export function ringText(text, r, height, stroke) {
  const chars = [...text];
  const natural = chars.reduce((s, c) => s + G[c][0] * height, 0);
  const gap = (2 * PI * r - natural) / chars.length;
  let along = 0;
  const strokes = [];
  for (const c of chars) {
    const [w, ...lines] = G[c];
    for (const line of lines) {
      // Seen from behind, clockwise runs the other way round; letters stand with their feet towards the centre.
      const pts = line.map(([x, y]) => {
        const a = PI / 2 + (along + x * height) / r, q = r + (y - 0.5) * height;
        return [q * cos(a), q * sin(a)];
      });
      strokes.push(union(pts.slice(1).map((p, i) => capsule(pts[i], p, stroke))));
    }
    along += w * height + gap;
  }
  return union(strokes);
}
