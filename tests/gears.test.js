import { describe, it, expect } from 'vitest';
import { MESH, POS, centerDistance, TAU, BEAT, POWER } from '../src/spec.js';
import { gear, wheelOf, pinionOf, meshAngle, dirOf } from '../src/core/gears.js';
import { place, overlapArea, gap } from './helpers.js';

const pairs = {
  barrelCenter: ['B', 'C'], centerThird: ['C', 'T'], thirdFourth: ['T', 'F'], fourthEscape: ['F', 'E'],
  minuteCannon: ['M', 'C'], hourMinute: ['C', 'M'], settingMinute: ['M', 'S'], crownRatchet: ['B', 'K'],
  drivingRatchet: ['B', 'D'], reductionDriving: ['D', 'L'], reverserReduction: ['L', 'RA'], rotorReverser: ['C', 'RA'], reverserPair: ['RA', 'RB'],
};

describe('ratios from the brief', () => {
  const r = (k) => MESH[k].wheel / MESH[k].pinion;
  it('center to fourth is 60:1, so the seconds hand turns once a minute', () => expect(r('centerThird') * r('thirdFourth')).toBe(60));
  it('fourth to escape is 12:1, one escape turn per 5 s', () => expect(60 / r('fourthEscape')).toBe(BEAT.escapePeriod));
  it('gives 28,800 vibrations per hour', () => expect((r('fourthEscape') / 60) * BEAT.escapeTeeth * 2 * 3600).toBe(28800));
  it('motion works give 12:1', () => expect(r('minuteCannon') * r('hourMinute')).toBe(12));
  it('barrel turns 5 times in 40 hours', () => {
    expect(r('barrelCenter')).toBe(POWER.barrelHoursPerTurn);
    expect(POWER.hours / POWER.barrelHoursPerTurn).toBe(5);
  });
  it('automatic winding ratio is inside the textbook range of 110 to 180', () => {
    const q = (30 / 36) * r('reverserReduction') * r('reductionDriving') * r('drivingRatchet');
    expect(q).toBeCloseTo(135, 6);
  });
});

describe('axes are spaced for their gears', () => {
  for (const [k, [a, b]] of Object.entries(pairs)) {
    it(k, () => expect(Math.hypot(POS[a][0] - POS[b][0], POS[a][1] - POS[b][1])).toBeCloseTo(centerDistance(MESH[k]), 6));
  }
  it('second reverser also reaches the reduction wheel but not the rotor gear', () => {
    const d = (a, b) => Math.hypot(POS[a][0] - POS[b][0], POS[a][1] - POS[b][1]);
    expect(d('L', 'RB')).toBeCloseTo(centerDistance(MESH.reverserReduction), 6);
    expect(d('C', 'RB')).toBeGreaterThan(1.9 + 1.6 + 0.05);
  });
});

describe('teeth touch without cutting into each other', () => {
  for (const [k, [a, b]] of Object.entries(pairs)) {
    it(k, () => {
      const p = MESH[k];
      const w = gear(wheelOf(p)), q = gear(pinionOf(p));
      const A = POS[a], B = POS[b], dir = dirOf(A, B);
      let worst = 0, widest = 0;
      const N = 12;
      for (let i = 0; i < N; i++) {
        const t = 0.3 + (i / N) * (TAU / p.wheel);
        const gw = place(w, A, t), gp = place(q, B, meshAngle(t, p.wheel, p.pinion, dir));
        worst = Math.max(worst, overlapArea(gw, gp));
        widest = Math.max(widest, gap(gw, gp));
      }
      expect(worst, 'overlap area').toBeLessThan(1e-7);
      expect(widest, 'largest gap').toBeLessThan(0.02);
    });
  }
});
