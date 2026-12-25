import { describe, it, expect } from 'vitest';
import { Quality, paceOf } from '../src/app/quality.js';

/** A device: `work` is the time one picture takes at full resolution and with shadows, `hz` the rate of the display. */
function device({ hz, work, dpr = 2, saved = null, pace = 1 / hz }) {
  let stored = saved;
  const d = { hz, work, q: new Quality({ dpr, pace, store: { read: () => stored, write: (v) => { stored = v; } } }), get stored() { return stored; } };
  let late = 0, n = 0;
  d.run = (seconds) => {
    let t = 0, pictures = 0;
    while (t < seconds) {
      const { q } = d, share = (q.ratio / q.top) ** 2, shadow = ++n % q.shadowEvery === 0 ? 1 : 0;
      const need = d.work * (0.2 + 0.6 * share + 0.2 * shadow) + late, beat = 1 / d.hz;
      // The display shows a picture at its next beat. One that is a little late can catch up.
      const beats = Math.max(1, Math.ceil(need / beat - 0.35));
      late = Math.max(0, need - beats * beat);
      const dt = beats * beat * (1 + 0.02 * Math.sin(n * 2.4));
      q.tick(dt);
      t += dt;
      pictures++;
    }
    return pictures / seconds;
  };
  return d;
}

describe('frame rate follows the display', () => {
  for (const hz of [60, 90, 120, 144, 165, 240]) it(`a strong device runs at ${hz} Hz, fully sharp`, () => {
    const d = device({ hz, work: 0.7 / hz });
    d.run(10);
    expect(d.run(5)).toBeGreaterThan(hz * 0.97);
    expect(d.q.ratio).toBe(2);
    expect(d.q.shadowEvery).toBe(1);
    expect(d.q.hz).toBe(Math.round(hz / 10) * 10);
  });
  it('gives up some sharpness to reach 120 Hz, instead of staying at 60', () => {
    const d = device({ hz: 120, work: 0.012 });
    d.run(15);
    expect(d.run(5)).toBeGreaterThan(112);
    expect(d.q.ratio).toBeGreaterThanOrEqual(1.3);
    expect(d.q.ratio).toBeLessThan(2);
  });
  it('does not blur the picture for a rate it cannot reach', () => {
    const d = device({ hz: 120, work: 0.024 });
    d.run(20);
    expect(d.run(5)).toBeGreaterThan(55);
    expect(d.q.ratio).toBeGreaterThanOrEqual(1.3);
  });
  it('a weak device at 60 Hz goes as low as it must', () => {
    const d = device({ hz: 60, work: 0.034 });
    d.run(20);
    expect(d.run(5)).toBeGreaterThan(55);
    expect(d.q.ratio).toBeLessThanOrEqual(1.3);
  });
  it('finds out that the display is faster than it seemed while loading', () => {
    const d = device({ hz: 120, work: 0.006, pace: 1 / 60 });
    d.run(5);
    expect(d.q.hz).toBe(120);
    expect(d.run(5)).toBeGreaterThan(115);
  });
  it('stays sharp when the display slows down: another monitor or battery saver', () => {
    for (const slow of [60, 30]) {
      const d = device({ hz: 120, work: 0.006 });
      d.run(5);
      d.hz = slow;
      d.run(12);
      expect(d.q.ratio).toBe(2);
      expect(d.q.hz).toBe(slow);
      d.hz = 120;
      d.run(5);
      expect(d.run(3)).toBeGreaterThan(115);
      expect(d.q.ratio).toBe(2);
    }
  });
  it('remembers its choice, but only for a display of the same speed', () => {
    const d = device({ hz: 60, work: 0.034 });
    d.run(20);
    const { stored } = d;
    expect(device({ hz: 60, work: 0.034, saved: stored }).q.ratio).toBe(d.q.ratio);
    expect(device({ hz: 120, work: 0.006, saved: stored }).q.ratio).toBe(2);
  });
  it('comes back to full sharpness when the load is gone', () => {
    const d = device({ hz: 120, work: 0.02 });
    d.run(6);
    expect(d.q.ratio).toBeLessThan(2);
    d.work = 0.004;
    d.run(90);
    expect(d.q.ratio).toBe(2);
  });
  it('does not flicker between two resolutions', () => {
    const d = device({ hz: 120, work: 0.012 });
    d.run(10);
    let changes = 0, last = d.q.i;
    for (let i = 0; i < 60; i++) { d.run(1); if (d.q.i !== last) { changes++; last = d.q.i; } }
    expect(changes).toBeLessThan(8);
  });
  it('reads the pace from uneven times', () => {
    expect(1 / paceOf([0.0083, 0.0084, 0.0166, 0.05, 0.0083, 0.033, 0.0084, 0.0083, 0.0167, 0.0083, 0.1, 0.0001])).toBeCloseTo(120, 0);
    expect(paceOf([])).toBeCloseTo(1 / 60, 6);
  });
});
