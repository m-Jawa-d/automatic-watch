/**
 * The assembly, as a pure function of time. Each part makes a journey from its
 * place on the mat to its place in the watch: lift, travel, lower, and where
 * needed slide or screw home. Playing it backwards takes the watch apart.
 *
 * Mat frame: x right, y away from the viewer, z up; the mat surface is z = 0.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { PART } from '../parts/index.js';

const { PI, min, max } = Math;
const clamp = (v) => min(1, max(0, v));
const span = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const smoother = (t) => t * t * t * (t * (6 * t - 15) + 10);
const settle = (t) => 1 - (1 - t) ** 2.4;

/** Height of the holder's top ring above the mat, and the radii of that ring. */
export const HOLDER = { top: 7.5, r0: 14.42, r1: 14.98, base: 18.6, baseTop: 2.4 };
/** Watch height (z) that rests on the ring in each stage, and which side is up. */
const REST = { A: [-3.09, 'dial'], B: [0, 'back'], C: [-4.15, 'dial'], D: [4.745, 'back'], E: [-8.16, 'dial'] };

const range = (id, n) => Array.from({ length: n }, (_, i) => `${id}${i + 1}`);

/**
 * The order of work. `on` = fitted to another part that still lies on the mat.
 * `via` = last approach, as an offset in watch coordinates, before sliding home.
 */
export const SEQUENCE = [
  { stage: 'Preparing the plates, barrel and dial', wide: true },
  ...range('plateJewel', 5).map((id) => ({ id, on: 'mainPlate' })),
  { id: 'lowerShock', on: 'mainPlate' },
  ...range('trainJewel', 4).map((id) => ({ id, on: 'trainBridge' })),
  { id: 'barrelBridgeJewel1', on: 'barrelBridge' },
  { id: 'palletJewel1', on: 'palletBridge' },
  ...range('autoLowerJewel', 3).map((id) => ({ id, on: 'autoLower' })),
  ...range('autoUpperJewel', 4).map((id) => ({ id, on: 'autoUpper' })),
  { id: 'barrelArbor', on: 'barrel' },
  { id: 'mainspring', on: 'barrel' },
  { id: 'barrelCover', on: 'barrel' },
  { id: 'roller', on: 'balanceWheel' },
  { id: 'regulator', on: 'balanceCock' },
  { id: 'studCarrier', on: 'balanceCock' },
  { id: 'upperShock', on: 'balanceCock' },
  ...range('marker', 12).map((id) => ({ id, on: 'dial' })),
  { id: 'crystalGasket', on: 'bezel' },
  { id: 'crystal', on: 'bezel' },
  { id: 'casebackCrystal', on: 'caseback' },

  { stage: 'Main plate and keyless works' },
  { id: 'mainPlate' },
  { id: 'windingPinion' },
  { id: 'slidingPinion', via: [-0.36, 0, 0] },
  { id: 'stem', via: [19.4, 0, 0] },
  { id: 'yoke' },
  { id: 'settingLever' },
  { id: 'yokeSpring' },
  { id: 'jumper' },
  { id: 'jumperScrew' },
  { id: 'settingWheel' },

  { flip: 'B' },
  { stage: 'Barrel and gear train' },
  { id: 'centerWheel' },
  { id: 'barrel' },
  { id: 'thirdWheel' },
  { id: 'escapeWheel' },
  { id: 'fourthWheel' },
  { id: 'trainBridge' },
  ...range('trainScrew', 3).map((id) => ({ id })),
  { id: 'barrelBridge' },
  ...range('barrelScrew', 3).map((id) => ({ id })),
  { id: 'crownWheel' },
  { id: 'crownWheelScrew' },
  { id: 'clickSpring' },
  { id: 'click' },
  { id: 'clickScrew' },
  { id: 'ratchetWheel' },
  { id: 'ratchetScrew' },

  { stage: 'Escapement and balance' },
  { id: 'palletFork' },
  { id: 'palletBridge' },
  ...range('palletScrew', 2).map((id) => ({ id })),
  { id: 'balanceWheel' },
  { id: 'hairspring' },
  { id: 'balanceCock' },
  { id: 'cockScrew' },

  { stage: 'Automatic winding' },
  { id: 'autoLower' },
  ...range('autoFootScrew', 3).map((id) => ({ id })),
  { id: 'drivingWheel' },
  { id: 'reductionWheel' },
  { id: 'reverserB' },
  { id: 'reverserA' },
  { id: 'autoUpper' },
  ...range('autoTopScrew', 3).map((id) => ({ id })),

  { flip: 'C' },
  { stage: 'Motion works, dial and hands' },
  { id: 'cannonPinion' },
  { id: 'minuteWheel' },
  { id: 'hourWheel' },
  { id: 'minuteCover' },
  ...range('coverScrew', 2).map((id) => ({ id })),
  { id: 'dialSupport' },
  { id: 'dial' },
  { id: 'secondsHand' },
  { id: 'hourHand' },
  { id: 'minuteHand' },

  { stage: 'Casing' },
  { release: true },
  { id: 'stem', out: true, via: [19.4, 0, 0] },
  { hold: true },
  { id: 'middleCase' },
  { id: 'caseTube', via: [9, 0, 0] },
  { id: 'bezel' },

  { flip: 'D' },
  ...range('clamp', 2).map((id) => ({ id })),
  ...range('clampScrew', 2).map((id) => ({ id })),
  { release: true },
  { id: 'stem', via: [19.4, 0, 0] },
  { hold: true },
  { id: 'crownGasket', via: [6, 0, 0] },
  { id: 'crown', via: [6, 0, 0], turns: 3 },
  { id: 'rotorBearing' },
  { id: 'rotor' },
  { id: 'rotorScrew' },
  { id: 'casebackGasket' },
  { id: 'caseback', turns: 0.5 },
  { flip: 'E' },
];
/** Loosened to let the stem pass: the setting lever and what lies on it. */
const RELEASED = ['settingLever', 'jumper', 'jumperScrew'];
const RELEASE_LIFT = 0.27;
const PITCH = 0.45; // screw thread, mm per turn

const TIMING = {
  part: { dur: 1.75, lead: 1.12 },
  screw: { dur: 1.35, lead: 0.52 },
  sub: { dur: 1.3, lead: 0.4 },
  small: { dur: 1.05, lead: 0.16 },
  slide: { dur: 2.0, lead: 1.5 },
};

/** Work out when every journey starts and ends. Independent of the mat layout. */
export function schedule() {
  const journeys = [], flips = [], stages = [], releases = [];
  let t = 0.3, busy = 0, seat = 'A';
  const wait = (v) => { t = max(t, v); };
  for (const s of SEQUENCE) {
    if (s.stage) {
      if (stages.length) wait(busy);
      stages.push({ title: s.stage, t, wide: !!s.wide });
    } else if (s.flip) {
      wait(busy + 0.15);
      flips.push({ t0: t, t1: t + 1.9, from: seat, to: s.flip });
      seat = s.flip;
      t += 2.0;
      busy = t;
    } else if (s.release) {
      wait(busy);
      releases.push({ t0: t, t1: Infinity });
      t += 0.35;
    } else if (s.hold) {
      wait(busy);
      releases.at(-1).t1 = t + 0.35;
      t += 0.35;
      busy = t;
    } else {
      const def = PART[s.id];
      const kind = def.screw ? 'screw' : s.via && s.via[0] > 5 ? 'slide' : s.on ? (/Jewel|marker/.test(s.id) ? 'small' : 'sub') : 'part';
      const { dur, lead } = TIMING[kind];
      // Nothing may set off for a part that is itself still on its way, and the other way round.
      if (!s.on) for (const j of journeys) if (j.on === s.id) wait(j.t1);
      if (s.out || kind === 'slide') wait(busy);
      journeys.push({ ...s, def, kind, t0: t, t1: t + dur });
      busy = max(busy, t + dur);
      t += lead;
      if (s.out) wait(busy);
    }
  }
  return { journeys, flips, stages, releases, end: busy + 0.3 };
}

export class Assembly {
  /**
   * @param rest Map from restPoses()   @param layout from layoutMat()
   */
  constructor(rest, layout) {
    Object.assign(this, schedule());
    this.by = new Map();
    for (const j of this.journeys) {
      if (!this.by.has(j.id)) this.by.set(j.id, []);
      this.by.get(j.id).push(j);
    }
    this.holder = layout.holder;
    this.items = new Map();
    const v = new Vector3(), qi = new Quaternion();
    for (const [id, r] of rest) {
      const slot = layout.slots.get(id);
      const mid = r.box.getCenter(new Vector3());
      const size = r.box.getSize(v);
      // Centre of the part in its own (watch) coordinates.
      const centre = mid.clone().applyQuaternion(qi.copy(r.q).invert());
      const home = new Vector3(slot.x, slot.y, mid.z - r.foot + 0.004);
      this.items.set(id, { q: r.q, centre, home, radius: size.length() / 2, height: r.box.max.z - r.foot });
    }
    this.cache = new Map();
    this.time = NaN;
  }

  /** Hands and rotor lie straight on the mat, whatever angle they stopped at. `was` and `now` are poses. */
  straighten(was, now) {
    for (const id of ['hourHand', 'minuteHand', 'secondsHand', 'rotor']) {
      const { drive, home = [0, 0] } = PART[id], it = this.items.get(id);
      it.rest ??= { q: it.q.clone(), centre: it.centre.clone() };
      const d = now[drive] - was[drive], c = it.rest.centre, x = c.x - home[0], y = c.y - home[1];
      it.centre.set(home[0] + x * Math.cos(d) - y * Math.sin(d), home[1] + x * Math.sin(d) + y * Math.cos(d), c.z);
      it.q = it.rest.q.clone().multiply(new Quaternion().setFromAxisAngle(ZA, -d));
    }
    this.time = NaN;
  }

  /** Transform of the movement holder's load: watch coordinates → mat frame. */
  work(t, out = new Matrix4()) {
    let seat = 'A', turn = null;
    for (const f of this.flips) {
      if (t >= f.t1) seat = f.to;
      else if (t > f.t0) turn = f;
    }
    const zAt = (s) => HOLDER.top + 0.008 + (REST[s][1] === 'dial' ? -REST[s][0] : REST[s][0]);
    const aAt = (s) => (REST[s][1] === 'dial' ? 0 : PI);
    let z = zAt(seat), a = aAt(seat);
    if (turn) {
      const u = span(t, turn.t0, turn.t1);
      const k = smoother(span(u, 0.18, 0.82));
      const up = smoother(span(u, 0, 0.36)) * (1 - smoother(span(u, 0.64, 1)));
      z = zAt(turn.from) + (zAt(turn.to) - zAt(turn.from)) * k + 27 * up;
      const from = aAt(turn.from);
      a = from + PI * k; // always turns the same way
    }
    return out.compose(new Vector3(this.holder.x, this.holder.y, z), new Quaternion().setFromAxisAngle(Y, a), ONE);
  }

  /** Matrix of one part at time t. Call begin(t) first. */
  matrix(id) {
    const hit = this.cache.get(id);
    if (hit) return hit;
    const t = this.time;
    const m = new Matrix4();
    this.cache.set(id, m);
    const trips = this.by.get(id);
    let j = null, inPlace = false, moving = false;
    for (const q of trips) {
      if (t < q.t0) break;
      j = q;
      moving = t < q.t1;
      inPlace = !q.out;
    }
    if (moving) return this.#travel(id, j, m);
    if (inPlace) {
      m.copy(j.on ? this.matrix(j.on) : this.workNow);
      if (RELEASED.includes(id)) for (const r of this.releases) {
        const k = smooth(span(t, r.t0, r.t0 + 0.35)) * (1 - smooth(span(t, r.t1 - 0.35, r.t1)));
        if (k > 0) m.multiply(M1.makeTranslation(0, 0, RELEASE_LIFT * k));
      }
      return m;
    }
    const it = this.items.get(id);
    return compose(m, it.home, it.q, it.centre);
  }

  begin(t) {
    if (t === this.time) return;
    this.time = t;
    this.cache.clear();
    this.workNow = this.work(t, this.workNow);
  }

  #travel(id, j, m) {
    const it = this.items.get(id);
    const { def } = j;
    let u = span(this.time, j.t0, j.t1);
    if (j.out) u = 1 - u;
    const host = j.on ? this.matrix(j.on) : this.workNow;
    host.decompose(HP, HQ, HS);
    const isScrew = !!def.screw, slides = !!j.via;
    // Phases of the journey.
    const [d0, d1] = isScrew ? [0.5, 0.72] : slides ? [0.5, 0.72] : [0.52, 1];
    // End point of the free flight, in watch coordinates.
    const off = V1.set(0, 0, 0);
    let turn = 0;
    if (slides) {
      const k = 1 - smooth(span(u, 0.74, 1));
      off.set(j.via[0] * k, j.via[1] * k, j.via[2] * k);
      if (j.turns) turn = -k * j.turns * 2 * PI;
    }
    if (isScrew) {
      const len = this.#thread(def);
      const k = 1 - span(u, 0.74, 1) ** 0.85;
      off.set(0, 0, def.screw * len * k);
      turn = def.screw * ((len * k) / PITCH) * 2 * PI; // right-hand thread
    } else if (j.turns && !slides) {
      turn = -(1 - settle(span(u, d0, d1))) * j.turns * 2 * PI;
    }
    const target = V2.copy(it.centre).add(off).applyMatrix4(host);
    const cruise = max(it.home.z, (j.on ? 10 : 23.5) + it.radius);
    const up = smooth(span(u, 0, 0.4)), over = smoother(span(u, 0.16, 0.62)), down = settle(smooth(span(u, d0, d1)));
    const p = V3.copy(it.home).lerp(target, over);
    p.z = it.home.z + (cruise - it.home.z) * up;
    p.z += (target.z - p.z) * down;
    Q1.copy(it.q);
    if (Q1.dot(HQ) < 0) Q1.set(-Q1.x, -Q1.y, -Q1.z, -Q1.w);
    Q1.slerp(HQ, smooth(span(u, 0.2, 0.55)));
    if (turn) {
      if (def.axis === 'x') Q1.multiply(Q2.setFromAxisAngle(X, turn));
      else Q1.multiply(Q2.setFromAxisAngle(ZA, turn));
      // Spin about the part's own axis, not about the middle of its box.
      const axis = V4.set(def.axis === 'x' ? it.centre.x : (def.home?.[0] ?? 0), def.axis === 'x' ? 0 : (def.home?.[1] ?? 0), def.axis === 'x' ? -2.25 : it.centre.z);
      if (it.centre.distanceTo(axis) > 1e-3 && down > 0) {
        const d = V5.copy(it.centre).sub(axis);
        const straight = V6.copy(d).applyQuaternion(HQ);
        p.sub(straight).add(d.applyQuaternion(Q1));
      }
    }
    return compose(m, p, Q1, it.centre);
  }
  #thread(def) {
    const it = this.items.get(def.id);
    return it.height > 0 ? THREAD[def.id.replace(/\d+$/, '')] ?? 1.3 : 1.3;
  }

  /** Parts on their way at time t. */
  moving(t) {
    return this.journeys.filter((j) => t > j.t0 && t < j.t1);
  }
  stage(t) {
    return this.stages.findLast((s) => t >= s.t - 0.01) ?? this.stages[0];
  }
}
/** How deep each kind of screw goes. */
const THREAD = { crownWheelScrew: 0.8, ratchetScrew: 1.3, clickScrew: 0.9, rotorScrew: 1.0, coverScrew: 0.9, jumperScrew: 0.9, palletScrew: 1.0, clampScrew: 1.3 };

const Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), ZA = new Vector3(0, 0, 1), ONE = new Vector3(1, 1, 1);
const HP = new Vector3(), HQ = new Quaternion(), HS = new Vector3(), Q1 = new Quaternion(), Q2 = new Quaternion();
const V1 = new Vector3(), V2 = new Vector3(), V3 = new Vector3(), V4 = new Vector3(), V5 = new Vector3(), V6 = new Vector3(), M1 = new Matrix4();
/** Place a part so that its centre is at p, turned by q. */
function compose(m, p, q, centre) {
  const c = new Vector3().copy(centre).applyQuaternion(q);
  return m.compose(new Vector3(p.x - c.x, p.y - c.y, p.z - c.z), q, ONE);
}
