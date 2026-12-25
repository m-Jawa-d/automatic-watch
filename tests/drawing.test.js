import { describe, it, expect, beforeAll } from 'vitest';
import { MeshBasicMaterial } from 'three';
import { Rig } from '../src/scene/rig.js';
import { Movement } from '../src/mech/movement.js';
import { PARTS } from '../src/parts/index.js';
import { frontView } from '../src/app/framing.js';
import { TAU } from '../src/spec.js';
import { makeRig } from './collide.js';

describe('drawing on the loading screen', () => {
  const got = new Map(), now = 10 * 3600 + 9 * 60 + 36;
  let rig;
  beforeAll(async () => {
    const mat = new MeshBasicMaterial();
    rig = await Rig.load(() => mat, new Movement({ now }).pose(), (p) => got.set(p.index, p));
  });

  it('every part is drawn once, in order', () => {
    expect([...got.keys()]).toEqual(PARTS.map((_, i) => i + 1));
    for (const { name, lines } of got.values()) expect(lines.length, name).toBeGreaterThan(0);
  });
  it('all lines lie on the watch', () => {
    for (const { name, lines } of got.values()) for (const { pts } of lines) for (let i = 0; i < pts.length; i += 3) {
      expect(Number.isFinite(pts[i] + pts[i + 1] + pts[i + 2]), name).toBe(true);
      expect(Math.hypot(pts[i], pts[i + 1]), name).toBeLessThan(27.5);
    }
  });
  it('the hands show the present time', () => {
    const tip = (id) => {
      const { lines } = got.get(PARTS.findIndex((p) => p.id === id) + 1);
      let best = [0, 0];
      for (const { pts } of lines) for (let i = 0; i < pts.length; i += 3) if (Math.hypot(pts[i], pts[i + 1]) > Math.hypot(...best)) best = [pts[i], pts[i + 1]];
      return ((Math.atan2(best[0], best[1]) / TAU) * 360 + 360) % 360;
    };
    expect(Math.abs(tip('minuteHand') - 57.6)).toBeLessThan(0.5);
    expect(Math.abs(tip('hourHand') - 304.8)).toBeLessThan(0.7);
  });
  it('noting the edges changes nothing in the parts', () => {
    const plain = makeRig();
    for (const [id, p] of rig.parts) {
      const a = p.body.children, b = plain.parts.get(id).body.children;
      expect(a.length, id).toBe(b.length);
      a.forEach((m, i) => expect(m.geometry.attributes.position.count, id).toBe(b[i].geometry.attributes.position.count));
      expect(p.body.userData.lines, id).toBeUndefined();
    }
  });
  it('fits every shape of screen, with room for the text', () => {
    for (const [w, h] of [[1440, 900], [390, 844], [667, 375], [320, 568], [820, 1180]]) {
      const v = frontView(w, h), [, top] = v.at(0, 23.8, -5), [, low] = v.at(0, -23.8, -5), [right] = v.at(24, 0, -2);
      expect(top).toBeGreaterThan(0);
      expect(low).toBeLessThan(h - 40);
      expect(right).toBeLessThanOrEqual(w);
    }
  });
});

describe('back to the finished watch', () => {
  it('runs at once, on time and as full as before', () => {
    const m = new Movement({ now: 5000.4, reserve: 0.6 }), turns = m.turns;
    m.enabled = false;
    m.turns = 0;
    for (let i = 0; i < 300; i++) m.update(1 / 60, m.now + 1 / 60);
    expect(m.running).toBe(false);
    m.resume(turns);
    m.update(1 / 60, m.now + 1 / 60);
    expect(m.running).toBe(true);
    expect(Math.abs(m.handError)).toBeLessThan(1e-3);
    expect(m.turns).toBeCloseTo(turns, 3);
  });
  it('a watch that had stopped stays stopped, and keeps the time you set', () => {
    const m = new Movement({ now: 5000, reserve: 0 });
    m.enabled = false;
    m.update(1 / 60, 5010);
    m.resume(0);
    expect(m.running).toBe(false);
    const n = new Movement({ now: 5000 });
    n.setLag = n.lagH = -3600;
    n.enabled = false;
    n.update(1 / 60, 5010);
    n.resume(3);
    n.update(1 / 60, 5010.02);
    expect(n.handError).toBeCloseTo(3600, 1);
  });
});
