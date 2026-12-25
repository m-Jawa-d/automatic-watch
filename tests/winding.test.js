import { describe, it, expect } from 'vitest';
import { CLICK_TIP, CLICK_PITCH, clickAngle, PAWL_TIP, PAWL, pawlAngle, ringTeeth, RING } from '../src/mech/contact.js';
import { gear, wheelOf } from '../src/core/gears.js';
import { MESH, TAU } from '../src/spec.js';
import { poly } from '../src/core/geom2d.js';
import { overlapArea, gap } from './helpers.js';

describe('click', () => {
  const ratchet = gear(wheelOf(MESH.crownRatchet));
  const click = poly(CLICK_TIP).offset(-0.004, 'miter');
  it('rides over every tooth without cutting into it', () => {
    let worst = 0, far = 0;
    for (let i = 0; i < 90; i++) {
      const r = (i / 90) * CLICK_PITCH * 1.5;
      const w = ratchet.rotate(r), c = click.rotate(clickAngle(r)).move(3.95, 3.1);
      worst = Math.max(worst, overlapArea(w, c));
      far = Math.max(far, gap(w, c));
    }
    expect(worst).toBeLessThan(1e-6);
    expect(far).toBeLessThan(0.03);
  });
  it('drops into the gap and lifts again once per tooth', () => {
    const a = Array.from({ length: 100 }, (_, i) => -clickAngle((i / 100) * CLICK_PITCH));
    expect(Math.min(...a)).toBeLessThan(0.02);
    expect(Math.max(...a)).toBeGreaterThan(0.05);
  });
});

describe('reverser pawls', () => {
  const ring = poly(ringTeeth());
  const pawl = poly(PAWL_TIP).offset(-0.004);
  it('stay inside the toothed ring and never cut into it', () => {
    let worst = 0;
    for (const h of [0, 1]) for (let i = 0; i < 80; i++) {
      const q = (i / 80) * (TAU / RING.n);
      const p = pawl.rotate(pawlAngle(q, h)).move(...PAWL.pivot).rotate(h * Math.PI);
      worst = Math.max(worst, Math.abs(p.diff(ring.rotate(-q)).area()));
    }
    expect(worst).toBeLessThan(2e-5);
  });
  it('one of the two pawls is seated at every half tooth', () => {
    const nearSeat = -1e-3; // just before the pinion would run ahead
    for (let k = 0; k < RING.n * 2; k++) {
      const q = (k * Math.PI) / RING.n + nearSeat;
      expect(Math.min(pawlAngle(q, 0), pawlAngle(q, 1))).toBeLessThan(0.03);
    }
  });
});
