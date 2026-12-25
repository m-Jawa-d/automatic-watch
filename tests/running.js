import { describe, it, expect, beforeAll } from 'vitest';
import { makeRig, solids, clashes } from './collide.js';
import { poses } from './poses.js';

/** Pieces of one part are allowed to touch, except inside the reversers and the ball bearing. */
export const same = (a, b) => a.part === b.part && !/reverser|rotorBearing/.test(a.part);
const key = (s) => s.obj.matrixWorld.elements.map((v) => v.toFixed(7)).join();

/** Collision check over some of the pose groups. Split over several files so they run in parallel; `part` of `of` splits one group. */
export function checkRunning(groups, { part = 0, of = 1 } = {}) {
  describe('no two parts overlap while running', () => {
    let rig, list, rest;
    const all = poses();
    const show = (pose) => { rig.apply(pose); rig.root.updateMatrixWorld(true); };
    beforeAll(() => {
      rig = makeRig();
      list = solids(rig);
      show(all[0].pose);
      rest = new Map(list.map((s) => [s, key(s)]));
    });
    for (const g of groups) it(g, () => {
      const bad = new Set();
      for (const { label, pose } of all.filter((p) => p.label.replace(/ \d+$/, '') === g).filter((_, i) => i % of === part)) {
        show(pose);
        // Pairs that both stand where they stood in the resting watch were checked there.
        const moved = new Set(list.filter((s) => s.meshes.some((m) => m.geometry.write) || key(s) !== rest.get(s)));
        for (const h of clashes(list, { skip: (a, b) => same(a, b) || !(moved.has(a) || moved.has(b)) })) bad.add(`${label}: ${h}`);
      }
      expect([...bad].slice(0, 14)).toEqual([]);
    });
  });
}
