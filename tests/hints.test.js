import { describe, it, expect } from 'vitest';
import { Hints, HINTS } from '../src/app/hints.js';

const store = (known = []) => ({ known, load() { return this.known; }, save(v) { this.known = v; } });
const ALL = { wind: true, turn: true, swing: true };
const run = (h, seconds, free = true, ready = ALL) => { let now = null; for (let t = 0; t < seconds; t += 0.1) now = h.update(0.1, free, ready); return now; };

describe('hints of the first visit', () => {
  it('come one at a time, each after the last one was tried', () => {
    const h = new Hints(store());
    expect(h.update(0.1, true, ALL)).toBe(null); // not at once
    for (const name of HINTS) {
      expect(run(h, 2)).toBe(name);
      expect(run(h, 30)).toBe(name); // it waits as long as it takes
      h.did(name);
      expect(run(h, 1)).not.toBe(name);
    }
    expect(run(h, 5)).toBe(null);
  });
  it('come soon after the opening move, since the watch may be standing still', () => {
    const h = new Hints(store());
    expect(run(h, 3, false)).toBe(null);
    expect(run(h, 0.6)).toBe('wind');
    h.did('wind');
    run(h, 2, false);
    expect(run(h, 0.6)).toBe(null); // the others leave more time
    expect(run(h, 1)).toBe('turn');
  });
  it('leave out what the visitor found alone, and stay away for good', () => {
    const s = store(), h = new Hints(s);
    h.did('turn');
    expect(run(h, 2)).toBe('wind');
    h.did('wind');
    expect(run(h, 4)).toBe('swing');
    h.skip();
    expect(run(h, 4)).toBe(null);
    expect(run(new Hints(s), 5)).toBe(null);
  });
  it('step back for a panel, and when their place is out of sight', () => {
    const h = new Hints(store());
    expect(run(h, 2)).toBe('wind');
    expect(run(h, 0.1, false)).toBe(null);
    expect(run(h, 0.5)).toBe(null);
    expect(run(h, 2)).toBe('wind');
    expect(run(h, 0.1, true, { ...ALL, wind: false })).toBe(null);
  });
  it('at the back the rotor comes first, since the crown cannot be seen there', () => {
    const h = new Hints(store()), back = { wind: false, turn: false, swing: true };
    h.did('turn');
    expect(run(h, 2, true, back)).toBe('swing');
    expect(run(h, 3, true, { ...ALL, swing: false })).toBe('wind');
  });
  it('survive a broken or closed storage', () => {
    expect(run(new Hints(store({ odd: 1 })), 2)).toBe('wind');
  });
});
