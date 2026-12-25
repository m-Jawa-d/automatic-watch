/** Keeps the picture fluid: lowers the resolution when frames take too long, raises it when there is room. */
const KEY = 'automatic-watch-quality';

export class Quality {
  constructor(renderer, { lite }) {
    this.renderer = renderer;
    const top = Math.min(window.devicePixelRatio || 1, 2);
    this.steps = [...new Set([top, 1.6, 1.3, 1, 0.8].filter((v) => v <= top))];
    this.i = lite && this.steps.length > 1 ? 1 : 0;
    this.shadowEvery = 1;
    // Start where this device settled last time.
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s?.top === top) { this.i = Math.min(s.i, this.steps.length - 1); this.shadowEvery = s.shadowEvery; }
    } catch { /* storage is off */ }
    this.top = top;
    this.frame = 0;
    this.reset();
    this.calm = 0;
    this.fails = 0;
  }
  get ratio() {
    return this.steps[this.i];
  }
  reset() {
    this.acc = this.n = 0;
  }
  #save() {
    try { localStorage.setItem(KEY, JSON.stringify({ top: this.top, i: this.i, shadowEvery: this.shadowEvery })); } catch { /* storage is off */ }
  }
  /** @returns true if the resolution changed */
  tick(dt) {
    this.frame++;
    if (dt > 0.25) return false; // a pause, not a slow frame
    this.acc += dt;
    this.n++;
    // Decide quickly while it is clearly too slow.
    if (this.n < 45 && !(this.n >= 15 && this.acc / this.n > 0.026)) return false;
    const ms = (this.acc / this.n) * 1000;
    this.ms = ms;
    this.reset();
    let changed = false;
    if (ms > 21) {
      this.calm = 0;
      if (this.shadowEvery < 3 && ms < 27) this.shadowEvery++;
      else if (this.i < this.steps.length - 1) {
        this.i = Math.min(this.steps.length - 1, this.i + (ms > 30 ? 2 : 1));
        this.fails++;
        changed = true;
      } else this.shadowEvery = 3;
      this.#save();
    } else if (ms < 17.6 && ++this.calm > 6 + this.fails * 8) {
      this.calm = 0;
      if (this.shadowEvery > 1) this.shadowEvery--;
      else if (this.i > 0) { this.i--; changed = true; }
      this.#save();
    }
    return changed;
  }
}
