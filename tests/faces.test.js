import { it, expect } from 'vitest';
import { ShapeUtils } from 'three';
import { Builder } from '../src/core/geom3d.js';
import { PARTS } from '../src/parts/index.js';

it('every flat face is covered exactly once by its triangles', () => {
  const bad = [];
  let id = '';
  Builder.audit = (lists, faces, z) => {
    const all = lists.flat();
    const want = lists.reduce((s, l, i) => s + (i ? -1 : 1) * Math.abs(ShapeUtils.area(l)), 0);
    const got = faces.reduce((s, [a, b, c]) => s + Math.abs(ShapeUtils.area([all[a], all[b], all[c]])), 0);
    if (Math.abs(got - want) > 1e-3 + want * 1e-4) bad.push(`${id} z=${z.toFixed(2)}: outline ${want.toFixed(3)}, triangles ${got.toFixed(3)}`);
  };
  for (const p of PARTS) {
    id = p.id;
    p.build?.(new Builder());
    for (const k of p.children ?? []) { id = `${p.id}.${k.key}`; k.build?.(new Builder()); }
  }
  Builder.audit = null;
  expect(bad).toEqual([]);
});
