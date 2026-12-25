import { describe, it, expect } from 'vitest';
import { MeshBVH } from 'three-mesh-bvh';
import { BufferGeometry, BufferAttribute, Matrix4, Vector3 } from 'three';
import { makeRig } from './collide.js';
import { weigh } from '../src/core/weigh.js';
import { restPoses } from '../src/modes/lay.js';
import { Movement } from '../src/mech/movement.js';
import { trainPose, handsPose, windingPose, rotorPose } from '../src/mech/kinematics.js';
import { FACE_MESH, ROTOR, TAU } from '../src/spec.js';
import { PARTS, PART } from '../src/parts/index.js';
import { facts, neighbours, densityOf, RELATIONS, PERIOD, PER_RATCHET, TEETH, periodText, storedText } from '../src/parts/facts.js';

const rig = makeRig(), pose = new Movement({ now: 36576, reserve: 0.6 }).pose();
rig.apply(pose);
rig.root.updateMatrixWorld(true);
const rest = restPoses(rig, pose);
const solidsOf = (id) => { const p = rig.parts.get(id); return [p.body, ...p.kids.map((k) => k.g)].flatMap((g) => g.children.filter((o) => o.isMesh)); };
const about = (id) => {
  const b = rest.get(id).box;
  return { size: new Vector3().subVectors(b.max, b.min), mass: weigh(solidsOf(id), densityOf(id)).mass };
};

describe('facts on the part labels', () => {
  it('every part has a material, a size and a believable weight', () => {
    let total = 0;
    for (const { id } of PARTS) {
      const { size, mass } = about(id), rows = facts(id, { size, mass });
      expect(rows.map((r) => r[0]), id).toEqual(expect.arrayContaining(['Material', 'Size', 'Weight']));
      for (const r of rows) for (const text of r) expect(text, id).toMatch(/^[^\s].*[^\s]$|^\d+$/);
      expect(rows.join(), id).not.toMatch(/NaN|undefined|Infinity|-\d/);
      // It cannot be heavier than a full block of its size.
      expect(mass, id).toBeGreaterThan(0);
      expect(mass, id).toBeLessThan(size.x * size.y * size.z * 17.5e-3);
      total += mass;
    }
    expect(total).toBeGreaterThan(50); // g: a steel watch head weighs 60 to 100 g
    expect(total).toBeLessThan(110);
    expect(about('rotor').mass).toBeCloseTo(ROTOR.mass, 1);
  });

  it('speeds are those at which the parts really turn', () => {
    const wrap = (a) => a - TAU * Math.round(a / TAU);
    const rate = (f, t, dt) => Math.abs(wrap(f(t + dt) - f(t))) / dt;
    const names = { centerWheel: 'center', thirdWheel: 'third', fourthWheel: 'fourth', escapeWheel: 'escape', barrel: 'barrel' };
    for (const [id, key] of Object.entries(names)) expect(TAU / rate((t) => trainPose(t)[key], 1000, 1), id).toBeCloseTo(PERIOD[id], id === 'barrel' ? 0 : 1);
    for (const [id, key] of Object.entries({ cannonPinion: 'cannon', minuteWheel: 'minute', hourWheel: 'hourWheel', hourHand: 'hourHand', settingWheel: 'setting' })) expect(TAU / rate((t) => handsPose(t)[key], 5000, 60), id).toBeCloseTo(PERIOD[id], 2);
    for (const [id, key] of Object.entries({ crownWheel: 'crownWheel', windingPinion: 'windingPinion', drivingWheel: 'driving', reductionWheel: 'reduction', reverserA: 'pinionA' })) expect(rate((t) => windingPose(t)[key], 1, 1e-4), id).toBeCloseTo(PER_RATCHET[id], 5);
    expect(PER_RATCHET.reverserA / rate((t) => rotorPose(t).outerA, 1, 1e-3)).toBeCloseTo(PER_RATCHET.rotor, 6);
    expect(PER_RATCHET.rotor).toBeCloseTo(135, 9);
    for (const id in PERIOD) expect(PART[id], id).toBeTruthy();
  });

  it('writes times the way people say them', () => {
    expect([43200, 28800, 3600, 450, 60, 5].map(periodText)).toEqual(['Once in 12 hours', 'Once in 8 hours', 'Once an hour', '8 times an hour', 'Once a minute', 'Once in 5 seconds']);
    expect([1, 18 / 7, 5.4, 135].map(storedText)).toEqual(['8 hours', '3.1 hours', '1.5 hours', '3.6 min']);
  });

  it('teeth of two wheels that drive each other fit their speeds', () => {
    const slow = (id) => PERIOD[id] ?? 1 / PER_RATCHET[id];
    let n = 0;
    for (const [a, verb, b] of RELATIONS) {
      if (verb !== 'drive' || !TEETH[a] || !TEETH[b] || (PERIOD[a] === undefined) !== (PERIOD[b] === undefined)) continue;
      if (PERIOD[a] && PERIOD[a] === PERIOD[b]) continue; // held together by friction
      const want = slow(a) / slow(b); // turns of b for one turn of a
      const fits = TEETH[a].some((p) => TEETH[b].some((q) => typeof p === 'number' && typeof q === 'number' && Math.abs(p / q / want - 1) < 1e-9));
      if (b === 'reverserB') expect(TEETH[a][0]).toBe(TEETH[b][0]); // equal outer wheels, turning opposite ways
      else if (a === 'rotorBearing') expect(TEETH[a][0] / TEETH[b][0]).toBeCloseTo(PER_RATCHET.reverserA / PER_RATCHET.rotor, 9);
      else expect(fits, `${a} → ${b}`).toBe(true);
      n++;
    }
    expect(n).toBeGreaterThan(12);
    expect(FACE_MESH.windingCrown.wheel).toBe(TEETH.crownWheel[1]);
  });

  it('every part is linked to others, both ways, with short rows', () => {
    for (const { id } of PARTS) {
      const rows = neighbours(id);
      expect(rows.length, id).toBeGreaterThan(0);
      expect(rows.length, id).toBeLessThanOrEqual(6);
      for (const { parts } of rows) {
        expect(parts.length, id).toBeGreaterThan(0);
        expect(parts.length, id).toBeLessThanOrEqual(4);
        for (const p of parts) { expect(PART[p.id], `${id} → ${p.id}`).toBeTruthy(); expect(p.id).not.toBe(id); }
      }
    }
    // From the spring you can walk the whole way to the hands.
    const seen = new Set(['mainspring']), next = ['mainspring'];
    while (next.length) for (const { parts } of neighbours(next.pop())) for (const { id } of parts) if (!seen.has(id)) { seen.add(id); next.push(id); }
    for (const id of ['secondsHand', 'minuteHand', 'hourHand', 'rotor', 'crown', 'balanceWheel']) expect(seen.has(id), id).toBe(true);
  });

  it('linked parts really touch, or nearly', () => {
    const shapes = new Map();
    const shape = (id) => {
      if (shapes.has(id)) return shapes.get(id);
      const pos = [], idx = [], v = new Vector3();
      for (const m of solidsOf(id)) {
        const p = m.geometry.attributes.position, base = pos.length / 3;
        for (let i = 0; i < p.count; i++) pos.push(...v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray());
        for (const i of m.geometry.index.array) idx.push(i + base);
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.setIndex(idx);
      g.boundsTree = new MeshBVH(g, { maxLeafTris: 6 });
      shapes.set(id, g);
      return g;
    };
    // The sliding pinion meets the setting wheel only when the crown is out; the cover lies loosely over that wheel.
    const loose = { 'slidingPinion → settingWheel': 0.4, 'minuteCover → settingWheel': 0.6 };
    const one = new Matrix4(), far = [];
    for (const [a, , b] of RELATIONS) {
      const hit = shape(a).boundsTree.closestPointToGeometry(shape(b), one, {}, {}, 0.12);
      if (!hit || hit.distance > (loose[`${a} → ${b}`] ?? 0.3)) far.push(`${a} → ${b}: ${hit?.distance.toFixed(2)}`);
    }
    expect(far).toEqual([]);
  });
});
