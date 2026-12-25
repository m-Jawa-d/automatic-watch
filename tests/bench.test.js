import { describe, it, expect, beforeAll } from 'vitest';
import { makeBench } from './bench.js';
import { boxOf } from './journeys.js';
import { clash } from './collide.js';
import { PARTS } from '../src/parts/index.js';
import { HOLDER } from '../src/modes/assembly.js';

describe('mat and assembly', () => {
  let B;
  beforeAll(() => { B = makeBench(); });
  const lying = (b) => {
    b.show(0);
    const all = [...b.list, ...b.bench], boxes = all.map(boxOf), bad = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++)
      if (all[i].part !== all[j].part && boxes[i].intersectsBox(boxes[j]) && clash(all[i], all[j])) bad.push(`${all[i].id} × ${all[j].id}`);
    return bad;
  };
  it('every part has its own place on a wide mat, in holes where needed', () => expect(lying(B)).toEqual([]));
  it('the same holds for a narrow phone screen', () => {
    const P = makeBench({ maxWidth: 120, text: 2.6 });
    expect(P.layout.width).toBeLessThanOrEqual(120);
    expect(lying(P)).toEqual([]);
  });
  it('labels do not overlap each other', () => {
    for (const opt of [{}, { maxWidth: 120, text: 2.6 }, { aspect: 2.2 }]) {
      const { layout: L } = makeBench(opt);
      const r = L.labels.map((l) => { const w = l.text.length * L.text * 0.5 * (l.size / L.text), x = l.align === 'left' ? l.x : l.x - w / 2; return [x, l.y - l.size / 2, x + w, l.y + l.size / 2, l.text]; });
      const bad = [];
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (r[i][0] < r[j][2] && r[j][0] < r[i][2] && r[i][1] < r[j][3] && r[j][1] < r[i][3]) bad.push(`${r[i][4]} / ${r[j][4]}`);
      expect(bad).toEqual([]);
    }
  });
  it('every part is assembled exactly once, after the part it is fitted to is free', () => {
    const { assembly: A } = B;
    for (const p of PARTS) {
      const trips = A.by.get(p.id);
      expect(trips, p.id).toBeTruthy();
      expect(trips.filter((j) => !j.out).length - trips.filter((j) => j.out).length, p.id).toBe(1);
    }
    for (const j of A.journeys) if (j.on) expect(A.by.get(j.on)[0].t0).toBeGreaterThanOrEqual(j.t1);
  });
  it('the watch turns over well clear of holder and mat, and rests on the ring', () => {
    const { assembly: A, show, bench } = B, bad = new Set();
    for (const f of A.flips) for (let i = 0; i <= 10; i++) {
      show(f.t0 + ((f.t1 - f.t0) * i) / 10);
      for (const s of B.list) for (const h of bench) if (clash(s, h)) bad.add(`${f.to} ${i}: ${s.id} × ${h.id}`);
    }
    expect([...bad]).toEqual([]);
    show(A.end);
    const low = Math.min(...B.list.map((s) => boxOf(s).min.z));
    expect(low - HOLDER.top).toBeGreaterThan(0);
    expect(low - HOLDER.top).toBeLessThan(0.03);
  });
  it('at the end every part is exactly in its place', () => {
    B.show(B.assembly.end);
    const W = B.assembly.work(B.assembly.end).elements;
    for (const [id, p] of B.rig.parts) p.node.matrix.elements.forEach((v, i) => expect(v, id).toBeCloseTo(W[i], 6));
  });
  it('the checker catches a wrong path', () => {
    const j = B.assembly.by.get('slidingPinion')[0], via = j.via;
    j.via = [0, 0, 0];
    let hits = 0;
    const [a, b] = ['slidingPinion', 'windingPinion'].map((id) => B.list.find((s) => s.id === id));
    for (let u = 0.6; u < 1; u += 0.02) { B.show(j.t0 + (j.t1 - j.t0) * u); if (clash(a, b)) hits++; }
    j.via = via;
    expect(hits).toBeGreaterThan(0);
  });
});
