import { describe, it, expect } from 'vitest';
import { Movement, FULL_TURNS, START_TURNS } from '../src/mech/movement.js';
import { trainPose, handsPose, windingPose, rotorPose, CROWN_PER_RATCHET } from '../src/mech/kinematics.js';
import { TAU } from '../src/spec.js';

const run = (m, seconds, dt = 1 / 60) => {
  for (let i = 0, n = Math.round(seconds / dt); i < n; i++) m.update(dt, m.now + dt);
};
const wrapDeg = (a) => ((((a * 360) / TAU) % 360) + 540) % 360 - 180;

describe('gear train driven by the escapement', () => {
  const turn = (k, s) => (trainPose(40000 + s)[k] - trainPose(40000)[k]) / TAU;
  it('escape wheel: 12 turns a minute, counter-clockwise', () => expect(turn('escape', 60)).toBeCloseTo(12, 6));
  it('fourth wheel: 1 turn a minute, clockwise', () => expect(turn('fourth', 60)).toBeCloseTo(-1, 6));
  it('third wheel: 8 turns an hour, counter-clockwise', () => expect(turn('third', 3600)).toBeCloseTo(8, 6));
  it('center wheel: 1 turn an hour, clockwise', () => expect(turn('center', 3600)).toBeCloseTo(-1, 6));
  it('barrel: 1 turn in 8 hours, counter-clockwise', () => expect(turn('barrel', 28800)).toBeCloseTo(1, 6));
});

describe('hands show the time', () => {
  it('point to 10:09:36', () => {
    const H = 10 * 3600 + 9 * 60 + 36;
    const p = handsPose(H);
    expect(wrapDeg(p.hourHand)).toBeCloseTo(wrapDeg((-H / 43200) * TAU), 6);
    expect(wrapDeg(p.cannon)).toBeCloseTo(-57.6, 6);
    expect(wrapDeg(trainPose(H).seconds)).toBeCloseTo(144, 0);
  });
  it('hour wheel turns 12 times slower than the cannon pinion, the same way', () => {
    const a = handsPose(0), b = handsPose(43199.9999);
    expect((b.cannon - a.cannon) / (b.hourWheel - a.hourWheel)).toBeCloseTo(12, 6);
  });
  it('follows the device clock exactly over a day', () => {
    const m = new Movement({ now: 1000 });
    for (let i = 0; i < 24; i++) m.update(0.016, m.now + 3600);
    expect(m.handTime).toBeCloseTo(m.now, 6);
    expect(m.reserve).toBeCloseTo(1 - 24 / 40, 6);
  });
});

describe('power reserve', () => {
  it('runs 40 hours, then stops', () => {
    const m = new Movement({ now: 0 });
    m.update(0.016, 39.9 * 3600);
    expect(m.running).toBe(true);
    m.update(0.016, 40.5 * 3600);
    expect(m.running).toBe(false);
    expect(m.reserve).toBe(0);
    expect(m.trainTime / 3600).toBeCloseTo(40, 3);
  });
  it('stops with the balance at rest in the middle', () => {
    const m = new Movement({ now: 100.03 });
    run(m, 1);
    m.letDown();
    run(m, 3);
    expect(m.running).toBe(false);
    expect(Math.abs(m.pose().balance)).toBeLessThan(1e-3);
  });
  it('after winding, returns smoothly to the correct time', () => {
    const m = new Movement({ now: 5000.4, reserve: 0.5 });
    run(m, 1);
    m.letDown();
    run(m, 1);
    m.update(0.016, m.now + 5 * 3600 + 17); // left stopped for five hours
    expect(Math.abs(m.handError)).toBeGreaterThan(3600);
    m.wind(6);
    let prev = m.pose(), top = 0;
    for (let i = 0; i < 60 * 16; i++) {
      m.update(1 / 60, m.now + 1 / 60);
      const p = m.pose();
      top = Math.max(top, Math.abs(wrapDeg(p.hourHand - prev.hourHand)));
      expect(m.trainTime).toBeGreaterThanOrEqual(0);
      prev = p;
    }
    expect(top).toBeLessThan(4); // no jumps
    expect(Math.abs(m.handError)).toBeLessThan(1e-3);
    expect(wrapDeg(m.pose().seconds - trainPose(m.now).seconds)).toBeCloseTo(0, 3);
  });
  it('the train never runs backwards while catching up', () => {
    const m = new Movement({ now: 5000.4 });
    m.letDown();
    run(m, 40);
    m.wind(3);
    let T = m.trainTime;
    for (let i = 0; i < 900; i++) {
      m.update(1 / 60, m.now + 1 / 60);
      expect(m.trainTime).toBeGreaterThanOrEqual(T - 1e-9);
      T = m.trainTime;
    }
  });
});

describe('winding', () => {
  it('crown clockwise winds; full wind takes about 13 turns of the crown', () => {
    expect(CROWN_PER_RATCHET * FULL_TURNS).toBeCloseTo(12.857, 2);
    const m = new Movement({ reserve: 0.2, now: 0 });
    const s = m.stem, r = m.ratchet;
    m.wind(2);
    run(m, 4);
    expect(m.stem).toBeLessThan(s);
    expect((m.ratchet - r) / TAU).toBeCloseTo(2 / CROWN_PER_RATCHET, 1);
    expect(m.reserve).toBeGreaterThan(0.2);
  });
  it('cannot be overwound', () => {
    const m = new Movement({ reserve: 0.98, now: 0 });
    m.wind(5);
    run(m, 6);
    expect(m.reserve).toBeLessThanOrEqual(1);
  });
  it('rotor winds in both directions at 135:1', () => {
    for (const dir of [1, -1]) {
      const m = new Movement({ reserve: 0.1, now: 0 });
      const r = m.ratchet;
      for (let i = 0; i < 1350; i++) m.turnRotor((dir * TAU) / 10);
      expect((m.ratchet - r) / TAU).toBeCloseTo(1, 1);
    }
  });
  it('the two reversers always turn opposite ways, their pinions the same way', () => {
    const a = rotorPose(0), b = rotorPose(1);
    expect(Math.sign(b.outerA - a.outerA)).toBe(-Math.sign(b.outerB - a.outerB));
    const c = windingPose(0), d = windingPose(0.1);
    expect(Math.sign(d.pinionA - c.pinionA)).toBe(Math.sign(d.pinionB - c.pinionB));
  });
});

describe('hand setting', () => {
  it('moves the hands without disturbing the train, and keeps the new time', () => {
    const m = new Movement({ now: 36000 });
    run(m, 0.5);
    m.pullCrown();
    run(m, 1);
    const secondsBefore = m.lagT;
    m.setHands(1800);
    run(m, 8);
    expect(m.handError).toBeCloseTo(1800, 0);
    expect(m.lagT).toBeCloseTo(secondsBefore, 6);
    m.pushCrown();
    run(m, 8);
    expect(m.handError).toBeCloseTo(1800, 0);
    m.matchClock();
    run(m, 10);
    expect(Math.abs(m.handError)).toBeLessThan(1e-3);
  });
});

describe('slow motion', () => {
  it('returns to the correct time afterwards', () => {
    const m = new Movement({ now: 36000 });
    m.rate = 0.02;
    run(m, 20);
    expect(m.lagT).toBeCloseTo(19.6, 1);
    m.rate = 1;
    run(m, 9);
    expect(Math.abs(m.handError)).toBeLessThan(1e-3);
  });
});

describe('between two visits', () => {
  const lie = (m, away, now = m.now + away) => { const n = new Movement({ now }); n.recall(JSON.parse(JSON.stringify(m.keep())), away); return n; };
  const fresh = (now) => { const m = new Movement({ now }); m.recall({ turns: 0, setLag: 0, shows: { train: 36576, hands: 36576 } }); return m; };
  const reads = (m, T) => expect(Math.abs(wrapDeg(((m.handTime - T) / 86400) * TAU))).toBeLessThan(1e-3); // morning and evening are not the same
  it('a new watch stands at 10:09:36 at any time of day, until it is wound', () => {
    for (const now of [0.3, 20000, 36576, 40000.7, 60000, 80200, 86399]) {
      const m = fresh(now);
      run(m, 30);
      expect(m.running).toBe(false);
      expect(m.turns).toBe(0);
      reads(m, 36576);
      expect(wrapDeg(m.pose().seconds - trainPose(36576).seconds)).toBeCloseTo(0, 3);
      m.wind(2);
      run(m, 0.5);
      expect(m.running).toBe(true);
      run(m, 9);
      reads(m, m.now);
      expect(wrapDeg(m.pose().seconds - trainPose(m.now).seconds)).toBeCloseTo(0, 3);
    }
  });
  it('a stopped watch shows the same moment after every visit, also on another day', () => {
    let m = fresh(50000);
    run(m, 5);
    for (const [away, now] of [[60, 50065], [90000, 53600], [7, 100]]) { m = lie(m, away, now); run(m, 1); reads(m, 36576); }
    expect(m.running).toBe(false);
  });
  it('a running watch uses up its power meanwhile, and stops when that is gone', () => {
    const m = new Movement({ now: 30000, reserve: 0.5 });
    const n = lie(m, 3600);
    expect(n.running).toBe(true);
    expect(m.turns - n.turns).toBeCloseTo(1 / 8, 6);
    expect(n.handError).toBeCloseTo(0, 6);
    const e = lie(m, 25 * 3600);
    expect(e.running).toBe(false);
    reads(e, 30000 + 20 * 3600);
    run(e, 2);
    expect(e.pose().balance).toBeCloseTo(0, 6);
  });
  it('a little power that did not start the watch is kept', () => {
    const m = fresh(40000);
    m.turns = START_TURNS / 2;
    const n = lie(m, 86400);
    run(n, 1);
    expect(n.running).toBe(false);
    expect(n.turns).toBeCloseTo(START_TURNS / 2, 9);
  });
  it('pulling the crown while the hands are on their way does not make them late for good', () => {
    const m = fresh(50000);
    m.wind(2);
    run(m, 2.5);
    m.pullCrown();
    run(m, 1);
    expect(Math.abs(m.handError)).toBeGreaterThan(60);
    m.pushCrown();
    run(m, 9);
    reads(m, m.now);
  });
  it('“Match this device” on a stopped watch leads to the right half of the day', () => {
    const m = fresh(80000);
    m.pullCrown();
    run(m, 1);
    m.matchClock();
    run(m, 12);
    m.pushCrown();
    m.wind(2);
    run(m, 9);
    reads(m, m.now);
  });
});
