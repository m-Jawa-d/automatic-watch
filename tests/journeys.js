import { it, expect, beforeAll } from 'vitest';
import { Box3 } from 'three';
import { makeBench } from './bench.js';
import { clash } from './collide.js';

const U = [0.08, 0.2, 0.35, 0.5, 0.6, 0.67, 0.72, 0.75, 0.77, 0.79, 0.81, 0.825, 0.84, 0.85, 0.86, 0.87, 0.88, 0.89, 0.9, 0.915, 0.93, 0.95, 0.97, 0.99];
export const boxOf = (s) => {
  if (!s.shape) clash(s, s);
  return new Box3().copy(s.shape.box).applyMatrix4(s.obj.matrixWorld);
};
/** Checks share k of n of all assembly journeys against everything else on the bench. */
/** Three different moments at which the watch may have been taken apart. */
const STOPS = [undefined, { now: 71234.625, rotor: 0, ratchet: 3.31, stem: 0.21 }, { now: 13507.125, rotor: 2.2, ratchet: 11.87, stem: 0.4 }];
export function checkJourneys(k, n, stop = 0) {
  let B;
  beforeAll(() => { B = makeBench({ stop: STOPS[stop] }); });
  it(`assembly journeys, stop ${stop + 1}, part ${k + 1} of ${n}: nothing touches a moving part`, () => {
    const { assembly: A, show } = B, all = [...B.list, ...B.bench], bad = new Set();
    A.journeys.forEach((j, i) => {
      if (i % n !== k) return;
      for (const u of U) {
        const t = j.t0 + (j.t1 - j.t0) * u;
        show(t);
        const carriedBy = (id) => A.by.get(id)?.findLast((q) => t >= q.t1)?.on;
        const mine = all.filter((s) => s.part === j.id || carriedBy(s.part) === j.id);
        for (const s of mine) {
          const b = boxOf(s);
          for (const o of all) if (!mine.includes(o) && b.intersectsBox(boxOf(o)) && clash(s, o)) bad.add(`${j.id} at ${u}: ${s.id} × ${o.id}`);
        }
      }
    });
    expect([...bad]).toEqual([]);
  });
}
