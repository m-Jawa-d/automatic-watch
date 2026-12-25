/** The watchmaker's mat with a hole for every arbor and screw, and the movement holder. */
import { Group, Mesh } from 'three';
import { Builder } from '../core/geom3d.js';
import { circle, rect, union } from '../core/geom2d.js';
import { HOLDER } from '../modes/assembly.js';

export const MAT_THICK = 9;
/** Extra holes below sub-assemblies whose inner part reaches lower than the outer one. */
const EXTRA = { barrel: 1.45 };

export function matGeometry(layout, rest) {
  const holes = [];
  for (const [id, r] of rest) {
    const s = layout.slots.get(id);
    const cx = (r.box.min.x + r.box.max.x) / 2, cy = (r.box.min.y + r.box.max.y) / 2;
    for (const h of r.holes) holes.push(circle(s.x + h.x - cx, s.y + h.y - cy, h.r));
    if (EXTRA[id]) holes.push(circle(s.x, s.y, EXTRA[id]));
  }
  const { width: w, height: h } = layout;
  const outline = rect(-w / 2, -h / 2, w / 2, h / 2).round(5, 0);
  return new Builder().prism(outline.diff(union(...holes)), -MAT_THICK, 0, { mat: 'mat', side: 'matSide', bevel: 'mat', bt: 0.12 }).build();
}
export function holderGeometry() {
  const { top, r0, r1, base, baseTop } = HOLDER;
  const b = new Builder();
  b.lathe([[r0, baseTop], [r0, top - 0.06], [r0 + 0.06, top], [r1 - 0.06, top], [r1, top - 0.06], [r1, baseTop + 0.5], [r1 + 0.5, baseTop], [base - 0.4, baseTop], [base, baseTop - 0.4], [base, 0.4], [base - 0.3, 0.02], [4, 0.02], [4, baseTop - 0.3], [4.3, baseTop]], { mat: 'holder', segs: 160 });
  return b.build();
}
export function makeBenchMeshes(layout, rest, material) {
  const mat = new Group(), holder = new Group();
  for (const [k, g] of Object.entries(matGeometry(layout, rest))) mat.add(new Mesh(g, material(k)));
  for (const [k, g] of Object.entries(holderGeometry())) holder.add(new Mesh(g, material(k)));
  holder.position.set(layout.holder.x, layout.holder.y, 0);
  return { mat, holder };
}
