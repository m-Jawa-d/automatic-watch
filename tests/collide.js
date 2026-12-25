/** Triangle-level collision checks on the same meshes the app draws. */
import { BufferGeometry, BufferAttribute, Matrix4, Box3, MeshBasicMaterial, Vector3, Ray, DoubleSide } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { Rig } from '../src/scene/rig.js';

const mat = new MeshBasicMaterial();
export const makeRig = (only) => new Rig(() => mat, { only });

/** One entry per rigid piece: a part's body and each of its moving children. */
export function solids(rig) {
  const out = [];
  for (const [id, part] of rig.parts) {
    const add = (obj, name) => {
      const ms = obj.children.filter((c) => c.isMesh);
      if (!ms.length) return;
      out.push({ id: name, part: id, obj, meshes: ms, shape: null });
    };
    add(part.body, id);
    part.kids.forEach((k) => add(k.g, k.g.name));
  }
  return out;
}
function shape(s) {
  const version = s.meshes.reduce((v, m) => v + m.geometry.attributes.position.version, 0);
  if (s.shape?.version === version) return s.shape;
  const pos = [], idx = [];
  for (const m of s.meshes) {
    const base = pos.length / 3;
    for (const v of m.geometry.attributes.position.array) pos.push(v);
    for (const i of m.geometry.index.array) idx.push(i + base);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeBoundingBox();
  g.boundsTree = new MeshBVH(g, { maxLeafTris: 6 }); // both sides need a tree for a fast tree-to-tree test
  s.shape = { version, g, bvh: g.boundsTree, box: g.boundingBox.clone() };
  return s.shape;
}
const inv = new Matrix4(), rel = new Matrix4();
const dirs = [new Vector3(0.577, 0.211, 0.789).normalize(), new Vector3(-0.311, 0.742, -0.594).normalize()];

/** True if one solid cuts, or lies inside, the other. */
export function clash(a, b) {
  const A = shape(a), B = shape(b);
  const ba = new Box3().copy(A.box).applyMatrix4(a.obj.matrixWorld), bb = new Box3().copy(B.box).applyMatrix4(b.obj.matrixWorld);
  if (!ba.intersectsBox(bb)) return false;
  rel.multiplyMatrices(inv.copy(a.obj.matrixWorld).invert(), b.obj.matrixWorld);
  if (A.bvh.intersectsGeometry(B.g, rel)) return true;
  return inside(A, B, rel) || inside(B, A, new Matrix4().copy(rel).invert());
}
/** Is a vertex of Q inside P? Adds up signed surface crossings along two slanted rays. */
function inside(P, Q, qToP) {
  const p = new Vector3().fromBufferAttribute(Q.g.attributes.position, 0).applyMatrix4(qToP);
  if (!P.box.containsPoint(p)) return false;
  return dirs.every((d) => {
    let winding = 0;
    for (const h of P.bvh.raycast(new Ray(p, d), DoubleSide)) winding += Math.sign(h.face.normal.dot(d));
    return winding > 0;
  });
}

/** All clashing pairs. `pairs` limits which pairs are looked at. */
export function clashes(list, { skip = () => false } = {}) {
  const boxes = list.map((s) => new Box3().copy(shape(s).box).applyMatrix4(s.obj.matrixWorld));
  const hits = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    if (!boxes[i].intersectsBox(boxes[j])) continue;
    if (skip(list[i], list[j])) continue;
    if (clash(list[i], list[j])) hits.push(`${list[i].id} × ${list[j].id}`);
  }
  return hits;
}
