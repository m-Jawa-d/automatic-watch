/** Keeps the picture fluid: lowers the resolution when frames take too long, raises it when there is room. */
export class Quality {
  constructor(renderer, { lite }) {
    this.renderer = renderer;
    const top = Math.min(window.devicePixelRatio || 1, 2);
    this.steps = [...new Set([top, 1.6, 1.3, 1, 0.8].filter((v) => v <= top))];
    if (this.steps.length === 0) this.steps = [1];
    this.i = lite && this.steps.length > 1 ? 1 : 0;
    this.shadowEvery = 1;
    this.frame = 0;
    this.acc = 0;
    this.n = 0;
    this.calm = 0;
    this.fails = 0;
  }
  get ratio() {
    return this.steps[this.i];
  }
  /** @returns true if the resolution changed */
  tick(dt) {
    this.frame++;
    if (dt > 0.25) return false; // a pause, not a slow frame
    this.acc += dt;
    if (++this.n < 45) return false;
    const ms = (this.acc / this.n) * 1000;
    this.ms = ms;
    this.acc = this.n = 0;
    if (ms > 21) {
      this.calm = 0;
      if (this.shadowEvery < 3 && ms < 27) { this.shadowEvery++; return false; }
      if (this.i < this.steps.length - 1) { this.i++; this.fails++; return true; }
      this.shadowEvery = 3;
    } else if (ms < 17.6 && ++this.calm > 6 + this.fails * 8) {
      this.calm = 0;
      if (this.shadowEvery > 1) this.shadowEvery--;
      else if (this.i > 0) { this.i--; return true; }
    }
    return false;
  }
}
