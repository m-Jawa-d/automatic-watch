/**
 * The running watch, as pure logic. No graphics and no clock access: the caller
 * passes in the device time, which is the only time source.
 *
 * `lagT` is how far the going train is behind the clock, `lagH` how far the hands
 * are behind it. They differ because the cannon pinion can slip on the centre
 * arbor. A lag of whole minutes in the train still shows the right second.
 */
import { TAU, POWER, LEVER, DEG } from '../spec.js';
import { stepRotor, joltRotor } from './rotor.js';
import { trainPose, handsPose, windingPose, rotorPose, REVERSER_PER_RATCHET, nextSeat, CROWN_PER_RATCHET, slidingForSetting, HAND_SECONDS_PER_CROWN_RAD } from './kinematics.js';

const { min, max, abs, exp, floor, round } = Math;
const SECONDS_PER_TURN = POWER.barrelHoursPerTurn * 3600;
export const FULL_TURNS = POWER.hours / POWER.barrelHoursPerTurn;
const HALF_DAY = 43200;
const CLICK = TAU / 54;
/** Turns of the spring that it takes to set a stopped watch going: ten minutes of running. */
export const START_TURNS = 0.02;
const smooth = (t) => t * t * t * (t * (6 * t - 15) + 10);
const wrap = (v, n) => v - n * round(v / n);
const since = (then, now) => (((now - then) % (2 * HALF_DAY)) + 2 * HALF_DAY) % (2 * HALF_DAY); // to the last time a clock said that
const NONE = { x: 0, y: 0 };
const clamp01 = (v) => min(1, max(0, v));

export class Movement {
  constructor({ reserve = 1, now = 0 } = {}) {
    this.now = now;
    this.turns = reserve * FULL_TURNS; // mainspring turns stored
    this.lagT = 0;
    this.lagH = 0;
    this.setLag = 0; // hand lag chosen by the wearer (0 = device time)
    this.rate = 1; // < 1 = slow motion
    this.running = this.turns > 0;
    this.enabled = true; // false while the watch is in pieces
    this.amplitude = this.running ? LEVER.amplitude : 0;
    this.ratchet = 0;
    this.stem = 0;
    this.stemPull = 0; // 0 in, 1 out
    this.crownOut = false;
    this.rotor = -90 * DEG;
    this.rotorSpeed = 0;
    this.rotorGrip = 0; // the direction in which it is winding now, or 0
    this.pull = { x: 0, y: 0 }; // gravity along the dial, as the watch is held (mm/s²)
    this.pendingWind = 0; // crown radians still to turn
    this.pendingSet = 0; // hand seconds still to move
    this.catch = null;
    this.stemRef = 0;
    this.handsMoved = false; // set by hand since the crown was pulled out
  }

  // --- Between two visits ---------------------------------------------------
  /** What there is to remember. A stopped watch also has the moment that it shows. */
  keep() {
    const shows = this.running ? null : { train: this.trainTime, hands: this.handTime };
    return { turns: this.turns, setLag: this.setLag, shows };
  }
  /** Picked up again after lying there for `away` seconds. */
  recall({ turns, setLag, shows }, away = 0) {
    this.turns = min(FULL_TURNS, max(0, turns));
    this.setLag = this.lagH = setLag || 0;
    this.lagT = 0;
    this.running = !shows;
    if (shows) {
      this.lagT = since(shows.train, this.now);
      this.lagH = since(shows.hands, this.now);
    } else {
      const left = this.turns - away / SECONDS_PER_TURN;
      this.turns = max(0, left);
      if (left <= 0) this.#ranOut(-left * SECONDS_PER_TURN);
    }
    this.amplitude = this.running ? LEVER.amplitude : 0;
  }
  /** It stopped some seconds ago while nobody was looking: the hands still show that moment. */
  #ranOut(ago) {
    const T = this.trainTime - ago, late = ago + T - floor(T * 8) / 8; // the balance rests in the middle
    this.running = false;
    this.lagT += late;
    this.lagH += late;
  }

  get reserve() {
    return clamp01(this.turns / FULL_TURNS);
  }
  get trainTime() {
    return this.now - this.lagT;
  }
  get handTime() {
    return this.now - this.lagH;
  }
  /** Hand error against the device clock, in seconds, within ±6 h. */
  get handError() {
    return -wrap(this.lagH, HALF_DAY);
  }

  // --- Things a wearer or watchmaker can do ---------------------------------
  /** Wind by turning the crown forwards. */
  wind(crownTurns) {
    if (this.crownOut) return;
    const full = this.turns >= FULL_TURNS;
    this.pendingWind = min(this.pendingWind + crownTurns * TAU, full ? 0.6 * TAU : 14 * TAU);
  }
  pullCrown() {
    if (this.crownOut) return;
    this.crownOut = true;
    this.handsMoved = false;
    this.pendingWind = 0;
    // Turn the crown to where the teeth of the setting wheel line up: backwards, so that
    // the one-way teeth slip and the mainspring is not touched.
    const want = slidingForSetting(handsPose(this.handTime).setting) - this.stem;
    this.align = { from: this.stem, to: this.stem + want - floor(want / (TAU / 14)) * (TAU / 14), t: 0 };
  }
  pushCrown() {
    if (!this.crownOut) return;
    this.crownOut = false;
    this.pendingSet = 0;
    this.align = null;
    if (this.handsMoved) this.setLag = this.lagH; // or it goes on to the time it was on its way to
  }
  /** Move the hands while the crown is out. */
  setHands(seconds) {
    if (!this.crownOut) return;
    this.pendingSet += seconds;
    this.handsMoved = true;
  }
  matchClock() {
    this.setLag = 0;
    this.handsMoved = false;
    if (this.crownOut) this.pendingSet = this.lagH = wrap(this.lagH, HALF_DAY); // 12 hours look the same on the hands
    else this.catch = null;
  }
  /** Back in one piece, as if it had never been taken apart. */
  resume(turns, running = turns > 0) {
    this.enabled = true;
    this.turns = turns;
    this.pendingWind = 0;
    this.catch = null;
    this.running = running;
    this.amplitude = this.running ? LEVER.amplitude : 0;
    if (!this.running) return; // it had stopped before, and still shows that moment
    this.lagT = 0;
    this.lagH = this.setLag;
  }
  /** Watchmaker's let-down: release the click and let the spring unwind. */
  letDown() {
    this.turns = 0;
    this.pendingWind = 0;
    this.rotorSpeed = 0; // or it would wind the spring again
  }
  /**
   * What the hand does to the watch, all measured in the plane of the dial.
   * @param pull gravity as the watch feels it, mm/s²
   * @param jolt change of the speed of the watch, mm/s
   * @param spin change of its turning speed about its own centre, rad/s
   */
  feel({ pull, jolt, spin }) {
    this.pull = pull;
    if (this.enabled) this.rotorSpeed += joltRotor(this.rotor, jolt) - spin;
  }

  // --- Simulation -----------------------------------------------------------
  update(dt, now) {
    const elapsed = max(0, now - this.now);
    this.now = now;
    this.#crown(dt);
    this.#rotor(dt); // your hand moves in real time, even when the train is shown slowly
    this.#run(elapsed, dt);
    if (this.running && this.rate === 1) this.#catchUp(dt);
    else this.catch = null;
  }

  #run(elapsed, dt) {
    if (!this.running) {
      this.lagT += elapsed;
      this.lagH += elapsed;
      this.amplitude *= exp(-dt * 3);
      if (this.enabled && this.turns > START_TURNS) this.#start();
      return;
    }
    const want = elapsed * this.rate;
    const can = this.enabled ? max(0, this.turns * SECONDS_PER_TURN) : 0;
    let ran = want;
    if (can < want || !this.enabled) {
      // Out of power: stop where the balance passes its rest position.
      const T = this.trainTime - elapsed;
      ran = floor((T + can) * 8) / 8 - T;
      if (ran < 0) ran = Math.ceil(T * 8 - 1e-6) / 8 - T;
      ran = min(ran, max(want, 0.13));
      this.running = false;
      if (this.enabled) this.turns = 0;
    }
    this.lagT += elapsed - ran;
    this.lagH += elapsed - ran;
    this.turns = max(0, this.turns - ran / SECONDS_PER_TURN);
    // Amplitude falls a little as the spring runs down.
    const target = LEVER.amplitude * (0.74 + 0.26 * min(1, this.reserve * 3));
    this.amplitude += (target - this.amplitude) * (1 - exp(-dt / 1.1));
  }
  #start() {
    this.running = true;
    this.amplitude = 45 * DEG; // the balance starts from rest at a zero crossing
    this.catch = null;
  }

  /** Bring a watch that fell behind back to the right time without jumping. */
  #catchUp(dt) {
    if (this.crownOut || this.stemPull > 0) return;
    if (!this.catch) {
      const wholeMinutes = 60 * floor(this.lagT / 60 + 1e-7);
      const dT = this.lagT - wholeMinutes;
      const dH = wrap(this.lagH - this.setLag, HALF_DAY);
      this.lagH = this.setLag + dH; // the hands cannot tell morning from evening, but the clock can
      if (dT < 1e-4 && abs(dH) < 1e-4) return;
      this.catch = { t: 0, wait: 0.6, dur: min(6, 1.6 + dT / 14 + abs(dH) / 5400), T0: this.lagT, T1: wholeMinutes, H0: this.lagH, H1: this.setLag };
    }
    const c = this.catch;
    c.t += dt;
    const k = smooth(clamp01((c.t - c.wait) / c.dur));
    this.lagT = c.T0 + (c.T1 - c.T0) * k;
    this.lagH = c.H0 + (c.H1 - c.H0) * k;
    if (k >= 1) {
      this.catch = null;
      this.lagH = this.setLag;
    }
  }

  #crown(dt) {
    const goal = this.crownOut ? 1 : 0;
    const step = dt / 0.28;
    if (this.align) {
      this.align.t = min(1, this.align.t + dt / 0.14);
      this.stem = this.align.from + (this.align.to - this.align.from) * this.align.t;
      if (this.align.t >= 1) this.align = null;
      return;
    }
    this.stemPull += max(-step, min(step, goal - this.stemPull));
    if (this.pendingWind > 0 && this.stemPull === 0) {
      const d = min(this.pendingWind, dt * TAU * 2.2 * min(1, 0.15 + this.pendingWind / 2));
      this.pendingWind = this.pendingWind - d < 1e-4 ? 0 : this.pendingWind - d;
      this.#turnCrownForward(d);
    }
    if (this.crownOut && this.stemPull === 1) {
      if (this.pendingSet) {
        const speed = max(90, abs(this.pendingSet) * 3);
        const d = max(-speed * dt, min(speed * dt, this.pendingSet));
        this.pendingSet = abs(this.pendingSet - d) < 1e-6 ? 0 : this.pendingSet - d;
        this.lagH -= d;
      }
      // Crown and setting wheel are geared together, so the crown follows the hands.
      const want = slidingForSetting(handsPose(this.handTime).setting);
      this.stem += wrap(want - this.stem, TAU / 14);
    }
  }
  #turnCrownForward(d) {
    // Take up play in the one-way teeth first, then drive.
    const w = windingPose(this.ratchet).windingPinion;
    this.stem -= d;
    const slack = seatedStem(w, this.stem + d) - this.stem;
    if (slack > 0) this.#addWind(slack / CROWN_PER_RATCHET);
  }
  #addWind(ratchetAngle) {
    this.ratchet += ratchetAngle;
    if (this.enabled) this.turns = min(FULL_TURNS, this.turns + ratchetAngle / TAU); // beyond full, the bridle slips
  }

  #rotor(dt) {
    if (!this.enabled) {
      // Held by the watchmaker.
      this.rotorSpeed *= exp(-dt * 8);
      if (abs(this.rotorSpeed) < 0.05) this.rotorSpeed = 0;
    }
    const steps = max(1, Math.ceil(dt * 240)), h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const v = (this.rotorSpeed = stepRotor(this.rotor, this.rotorSpeed, h, {
        pull: this.enabled ? this.pull : NONE,
        grip: this.rotorGrip,
        spring: this.reserve,
      }));
      if (!v) continue;
      this.rotorGrip = this.turnRotor(v * h) ? Math.sign(v) : 0; // 0: taking up play in the reversers
    }
  }
  /** Turn the rotor by an angle. Either direction winds, through one of the reversers. @returns whether it wound */
  turnRotor(d) {
    const a = this.#reversers();
    const seatA = nextSeat(a.qA), seatB = nextSeat(a.qB);
    this.rotor += d;
    const b = this.#reversers();
    const push = max(0, b.qA - seatA, b.qB - seatB);
    if (push > 0) this.#addWind(push / REVERSER_PER_RATCHET);
    return push > 0;
  }
  #reversers() {
    const w = windingPose(this.ratchet), r = rotorPose(this.rotor);
    return { qA: w.pinionA - r.outerA, qB: w.pinionB - r.outerB };
  }

  /** Every angle the 3D model needs. */
  pose() {
    const w = windingPose(this.ratchet);
    const r = rotorPose(this.rotor);
    return {
      ...trainPose(this.trainTime, this.amplitude),
      ...handsPose(this.handTime),
      ...w,
      ...r,
      slipA: w.pinionA - r.outerA,
      slipB: w.pinionB - r.outerB,
      stem: this.stem,
      stemPull: this.stemPull,
      turns: this.turns,
      reserve: this.reserve,
      amplitude: this.amplitude,
      running: this.running,
    };
  }
}

export const ONE_WAY_TEETH = 14;
const SAW = TAU / ONE_WAY_TEETH;
/** Stem angle at which the sloped teeth are next fully seated against the winding pinion. */
export const seatedStem = (windingPinion, stem) => {
  // The stem may lead the pinion only until the next tooth catches.
  const k = floor((stem - windingPinion) / SAW + 1e-9);
  return windingPinion + k * SAW;
};
/** Fraction (0…1) of tooth height the sliding pinion is lifted by the sloped teeth. */
export const sawLift = (windingPinion, stem) => {
  const u = (stem - windingPinion) / SAW;
  return u - floor(u + 1e-9);
};
export { CLICK, HAND_SECONDS_PER_CROWN_RAD };
