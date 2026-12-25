/**
 * Keeps the picture as fluid as the display allows: 60, 90, 120, 144 pictures a second or
 * more. The browser asks for each picture when the display is ready, so nothing here sets
 * a rate. This only lowers the resolution when pictures come too late, and raises it when
 * there is room.
 */
const KEY = 'automatic-watch-quality';
const { min, max, round } = Math;
const SMOOTH = 1 / 56; // s: slower than this looks jerky on any display
const SHARP = 1.3; // above that, extra speed is not worth a softer picture

/** Time between two pictures on this display (s), from a list of measured times: the shortest ones that repeat. */
export function paceOf(times, fallback = 1 / 60) {
  const t = times.filter((v) => v > 0.002 && v < 0.25).sort((a, b) => a - b);
  return t.length < 8 ? fallback : t[Math.floor(t.length * 0.1)];
}

export class Quality {
  /** @param pace seconds between two pictures, as measured while loading */
  constructor({ lite = false, pace = 1 / 60, dpr = globalThis.devicePixelRatio || 1, store = safeStore() } = {}) {
    this.top = min(dpr, 2);
    this.steps = [...new Set([this.top, 1.6, 1.3, 1, 0.8].filter((v) => v <= this.top))];
    this.pace = pace;
    this.i = lite && this.steps.length > 1 ? 1 : 0;
    this.shadowEvery = 1;
    this.store = store;
    // Start where this device settled last time, on a display of the same speed.
    const s = store.read();
    if (s?.top === this.top && s.hz === this.hz) { this.i = min(s.i, this.steps.length - 1); this.shadowEvery = s.shadowEvery; }
    this.frame = 0;
    this.calm = 0;
    this.fails = 0;
    this.trial = null;
    this.reset();
  }
  get ratio() {
    return this.steps[this.i];
  }
  /** Rate of the display, rounded to tens so that small errors do not matter. */
  get hz() {
    return round(0.1 / this.pace) * 10;
  }
  reset() {
    this.times = [];
    this.acc = 0;
  }
  #save() {
    this.store.write({ top: this.top, hz: this.hz, i: this.i, shadowEvery: this.shadowEvery });
  }
  /** The last step that may be taken when a picture takes `t` seconds. */
  #floor(t) {
    if (t > SMOOTH) return this.steps.length - 1;
    const k = this.steps.findLastIndex((v) => v >= min(SHARP, this.top));
    return max(k, 0);
  }
  /** Call with the time since the last picture. @returns true if the resolution changed */
  tick(dt) {
    this.frame++;
    if (dt > 0.25) return false; // a pause, not a slow picture
    this.times.push(dt);
    this.acc += dt;
    const n = this.times.length, mean = this.acc / n;
    // Decide quickly while it is clearly too slow.
    if (this.acc < 0.75 && !(n >= 12 && this.acc > 0.25 && mean > this.pace * 1.56)) return false;
    const seen = paceOf(this.times, this.pace), before = this.i;
    this.ms = mean * 1000;
    this.reset();
    if (seen < this.pace * 0.85) this.pace = seen; // the display is faster than we knew
    if (mean > this.pace * 1.15) this.#slower(mean, seen);
    else if (mean < this.pace * 1.06) this.#faster();
    return this.i !== before;
  }
  #slower(mean, seen) {
    this.calm = 0;
    this.trial ??= { mean, i: this.i, shadowEvery: this.shadowEvery };
    const last = this.#floor(mean);
    if (this.shadowEvery < 3 && mean < this.pace * 1.62) this.shadowEvery++;
    else if (this.i < last) {
      this.i = min(last, this.i + (mean > this.pace * 1.8 ? 2 : 1));
      this.fails++;
    } else if (this.shadowEvery < 3) this.shadowEvery = 3;
    else {
      // Nothing left to lower. If it did not help at all, the picture was never the reason: the
      // display itself is slower now (another monitor, battery saver). Follow it, and be sharp again.
      const { trial } = this;
      if (mean > trial.mean * 0.93 && seen > this.pace * 1.3) {
        this.pace = seen;
        this.i = trial.i;
        this.shadowEvery = trial.shadowEvery;
        this.fails = 0;
      }
      this.trial = null;
    }
    this.#save();
  }
  #faster() {
    this.trial = null;
    if (++this.calm <= 6 + this.fails * 8) return;
    this.calm = 0;
    if (this.shadowEvery > 1) this.shadowEvery--;
    else if (this.i > 0) this.i--;
    else return;
    this.#save();
  }
}

function safeStore() {
  return {
    read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
    write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage is off */ } },
  };
}
