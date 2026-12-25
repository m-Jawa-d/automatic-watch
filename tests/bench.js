/** The mat, the assembly and helpers to pose the rig in it, for tests. */
import { makeRig, solids } from './collide.js';
import { Movement } from '../src/mech/movement.js';
import { restPoses } from '../src/modes/lay.js';
import { layoutMat } from '../src/modes/layout.js';
import { Assembly } from '../src/modes/assembly.js';
import { PARTS } from '../src/parts/index.js';
import { makeBenchMeshes } from '../src/scene/bench.js';
import { MeshBasicMaterial } from 'three';

export function makeBench({ aspect = 1.6, text = 2.3, maxWidth, stop } = {}) {
  const rig = makeRig();
  const m = new Movement({ now: 36576, reserve: 0 });
  const pose = m.pose();
  rig.apply(pose);
  const rest = restPoses(rig, pose);
  const sizes = new Map([...rest].map(([id, r]) => [id, { w: r.box.max.x - r.box.min.x, h: r.box.max.y - r.box.min.y }]));
  const layout = layoutMat({ defs: PARTS, sizes, aspect, text, maxWidth });
  const assembly = new Assembly(rest, layout);
  if (stop) {
    // The watch was stopped somewhere else: other gear, crown and rotor angles.
    const n = new Movement({ now: stop.now, reserve: 0 });
    n.rotor = stop.rotor;
    n.ratchet = stop.ratchet;
    n.stem = n.pose().windingPinion + stop.stem;
    const other = n.pose();
    rig.apply(other);
    assembly.straighten(pose, other);
  }
  const show = (t, only) => {
    assembly.begin(t);
    for (const [id, p] of rig.parts) {
      if (only && !only.has(id)) continue;
      p.node.matrixAutoUpdate = false;
      p.node.matrix.copy(assembly.matrix(id));
      p.node.updateMatrixWorld(true);
    }
  };
  const plain = new MeshBasicMaterial();
  const { mat, holder } = makeBenchMeshes(layout, rest, () => plain);
  const bench = [['mat', mat], ['holder', holder]].map(([id, obj]) => { obj.updateMatrixWorld(true); return { id, part: id, obj, meshes: obj.children, shape: null }; });
  return { bench, rig, rest, sizes, layout, assembly, show, list: solids(rig) };
}
