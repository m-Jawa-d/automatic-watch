import { it, expect } from 'vitest';
import { makeRig, solids, clashes } from './collide.js';
import { poses } from './poses.js';
import { same, checkRunning } from './running.js';

it('no two of all the parts overlap in the resting watch', () => {
  const rig = makeRig();
  rig.apply(poses()[0].pose);
  rig.root.updateMatrixWorld(true);
  expect(clashes(solids(rig), { skip: same })).toEqual([]);
});
checkRunning(['balance at one end', 'balance at the other end', 'pull', 'slip']);
