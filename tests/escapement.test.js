import { describe, it, expect } from 'vitest';
import { escapementAt, escapeOutline, STONES, TABLE, PITCH, forkAngle } from '../src/mech/escapement.js';
import { LEVER, DEG, BEAT, TAU } from '../src/spec.js';
import { poly } from '../src/core/geom2d.js';
import { overlapArea, gap } from './helpers.js';

const wheel = poly(escapeOutline());
const stones = [poly(STONES.entry), poly(STONES.exit)];

describe('escapement timing', () => {
  it('lets one tooth past every two vibrations', () => expect(TABLE.advance).toBeCloseTo(PITCH, 5));
  it('turns the wheel once in 5 seconds', () => {
    const v = BEAT.vibrationsPerSecond * BEAT.escapePeriod;
    expect(v).toBe(40);
    expect(escapementAt(v).wheel - escapementAt(0).wheel).toBeCloseTo(TAU, 6);
  });
  it('steps in near-equal halves, so the beat is even', () => {
    const half = TABLE.up[TABLE.up.length - 1] / PITCH;
    expect(half).toBeGreaterThan(0.46);
    expect(half).toBeLessThan(0.54);
  });
  it('stands still between impulses', () => {
    const a = escapementAt(10.2).wheel, b = escapementAt(10.8).wheel;
    expect(Math.abs(a - b)).toBeLessThan(1e-9);
  });
  it('moves for only a small part of each vibration', () => {
    let moving = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) if (Math.abs(escapementAt(6 + (i + 1) / N).wheel - escapementAt(6 + i / N).wheel) > 1e-7) moving++;
    expect(moving / N).toBeLessThan(0.1);
  });
  it('recoils slightly while unlocking (draw)', () => {
    expect(Math.min(...TABLE.up)).toBeLessThan(-0.05 * DEG);
    expect(Math.min(...TABLE.up)).toBeGreaterThan(-1 * DEG);
  });
  it('never jumps between vibrations', () => {
    let prev = escapementAt(0).wheel, top = 0;
    for (let v = 0.0005; v < 4; v += 0.0005) {
      const w = escapementAt(v).wheel;
      top = Math.max(top, Math.abs(w - prev));
      prev = w;
    }
    expect(top).toBeLessThan(0.6 * DEG);
  });
});

describe('escapement contact', () => {
  it('teeth and stones never cut into each other, and always touch when locked', () => {
    let worst = 0;
    for (let i = 0; i < 160; i++) {
      const theta = -31 + (62 * (i % 80)) / 79;
      const vib = i < 80 ? Math.asin((theta * DEG) / LEVER.amplitude) / Math.PI : 1 + Math.asin((theta * DEG) / LEVER.amplitude) / Math.PI;
      const s = escapementAt(vib);
      const w = wheel.rotate(s.wheel);
      for (const st of stones) worst = Math.max(worst, overlapArea(w, st.rotate(s.fork).move(LEVER.centers, 0)));
    }
    expect(worst).toBeLessThan(2e-6);
    for (const vib of [0.5, 1.5]) {
      const s = escapementAt(vib), w = wheel.rotate(s.wheel);
      const g = Math.min(...stones.map((st) => gap(w, st.rotate(s.fork).move(LEVER.centers, 0))));
      expect(g).toBeLessThan(0.004);
    }
  });
  it('fork reaches its banking exactly at the end of the lift angle', () => {
    expect(forkAngle(25 * DEG)).toBeCloseTo(LEVER.bank, 6);
    expect(forkAngle(24.999 * DEG)).toBeCloseTo(LEVER.bank, 4);
  });
});
