import { it, expect } from 'vitest';
import { makeRig, solids, clashes } from './collide.js';
import { Movement } from '../src/mech/movement.js';
import { explodeOffset } from '../src/modes/explode.js';
import { same } from './running.js';

it('nothing touches at any stage of the exploded view, while the watch runs', () => {
  const rig = makeRig(), list = solids(rig), m = new Movement({ now: 36576.02 }), bad = new Set();
  for (const e of [0.02, 0.06, 0.1, 0.15, 0.2, 0.26, 0.33, 0.4, 0.5, 0.6, 0.7, 0.85, 1]) {
    m.now += 0.137;
    m.stemPull = 0;
    rig.apply(m.pose());
    for (const [id, p] of rig.parts) { const o = explodeOffset(id, e); p.node.position.set(o.x, 0, o.z); }
    rig.root.updateMatrixWorld(true);
    for (const h of clashes(list, { skip: same })) bad.add(`${e}: ${h}`);
  }
  expect([...bad]).toEqual([]);
});
