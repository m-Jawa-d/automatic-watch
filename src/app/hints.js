/**
 * The first visit: three short hints, one at a time, each gone for good as soon as the
 * thing has been done, also when it is done before the hint appears.
 */
const KEY = 'automatic-watch-hints';
export const HINTS = ['wind', 'turn', 'swing'];
const CALM = 1.1; // s of quiet before the next hint
const FIRST = 0.4; // s before the very first one: the watch stands still until it is wound
const READ = 0.9; // s a hint stays at least, so that it can be read

const memory = {
  load: () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; } },
  save: (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* it will be shown again next time */ } },
};

export class Hints {
  constructor(store = memory) {
    this.store = store;
    const known = store.load();
    this.done = new Set(Array.isArray(known) ? known : []);
    this.now = null;
    this.last = null; // the one that was shown last, even if its place is out of sight again
    this.wait = FIRST;
    this.age = 0;
  }
  #tick(name) {
    if (this.done.has(name)) return;
    this.done.add(name);
    this.store.save([...this.done]);
  }
  /** The visitor did it. */
  did(name) {
    this.#tick(name);
  }
  skip() {
    for (const h of HINTS) this.#tick(h);
    this.now = null;
  }
  /**
   * @param free  false while something else needs the attention
   * @param ready name → whether its place can be seen now
   * @returns the name of the hint to show, or null
   */
  update(dt, free, ready) {
    if (this.done.size >= HINTS.length && !this.now) return null;
    const calm = this.last ? CALM : FIRST;
    if (!free) {
      this.now = null;
      this.wait = calm;
      return null;
    }
    if (this.now) {
      this.age += dt;
      if (this.done.has(this.now) ? this.age > READ : !ready[this.now]) { this.now = null; this.wait = CALM; }
      return this.now;
    }
    const next = HINTS.find((h) => !this.done.has(h) && ready[h]);
    if (!next) { this.wait = calm; return null; }
    if ((this.wait -= dt) > 0) return null;
    this.age = 0;
    return (this.now = this.last = next);
  }
}
