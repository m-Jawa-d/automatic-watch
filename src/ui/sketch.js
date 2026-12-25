/**
 * The loading screen: a technical drawing of the watch. Every part that is cut draws
 * its own outline, in its true place and size, with the hands at the present time.
 * When all is ready, the drawing turns into the watch.
 */
import { frontView } from '../app/framing.js';

const { min, max, floor, exp, sin, cos, PI } = Math;
const PEN = 0.34; // s to draw one part
const PACE = 0.0095; // s between two parts, if they are cut faster than that
const INK = [
  [/^(brass|gold|dialEdge)/, '240 194 112'], [/^blueSteel/, '132 164 255'], [/^ruby/, '255 96 124'], [/^(lume|dial|ink)/, '246 241 228'], [/./, '206 220 211'],
];
const HIDDEN = /^(engraving|slotFloor|gasket)/;
const inkOf = (finish) => INK.find(([re]) => re.test(finish))[1];

export class Sketch {
  constructor(root, { reduced = false } = {}) {
    this.root = root;
    this.reduced = reduced;
    this.name = root.querySelector('.name');
    this.count = root.querySelector('.count');
    this.bar = root.querySelector('[role="progressbar"]');
    [this.ink, this.glow] = [...root.querySelectorAll('canvas')].map((c) => c.getContext('2d'));
    this.waiting = []; // cut, not drawn yet
    this.active = []; // being drawn
    this.drawn = [];
    this.debt = 0;
    this.times = []; // between two pictures: tells how fast this display is
    this.fit = () => this.#fit();
    addEventListener('resize', this.fit);
    this.#fit();
    this.last = performance.now();
    this.#frame(this.last);
  }
  #fit() {
    const w = innerWidth, h = innerHeight, k = min(devicePixelRatio || 1, 2);
    this.view = frontView(w, h);
    for (const c of [this.ink, this.glow]) {
      c.canvas.width = w * k;
      c.canvas.height = h * k;
      c.setTransform(k, 0, 0, k, 0, 0);
      c.lineJoin = 'round';
    }
    const { cx, cy, scale } = this.view, s = this.root.style;
    s.setProperty('--cx', `${cx}px`);
    s.setProperty('--cy', `${cy}px`);
    s.setProperty('--mm', `${scale}px`);
    this.#guides();
    this.glow.lineWidth = 1.8;
    this.glow.strokeStyle = 'rgb(255 236 196 / 0.95)';
    for (const p of this.drawn) this.#stroke(p, 0, 1);
    for (const p of this.active) this.#stroke(p, 0, p.k);
  }
  /** Centre lines and the circles a draughtsman starts with. */
  #guides() {
    const { ink: c, view } = this, { cx, cy, scale } = view;
    c.lineWidth = 1;
    c.strokeStyle = 'rgb(236 231 218 / 0.2)';
    const line = (dash, ...p) => { c.setLineDash(dash); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[2], p[3]); c.stroke(); };
    const R = 27.5 * scale;
    line([18, 4, 3, 4], cx - R, cy, cx + R, cy);
    line([18, 4, 3, 4], cx, cy - R, cx, cy + R);
    c.strokeStyle = 'rgb(236 231 218 / 0.09)';
    for (let i = 1; i < 6; i++) if (i !== 3) { const a = (i * PI) / 6; line([], cx - R * cos(a), cy - R * sin(a), cx + R * cos(a), cy + R * sin(a)); }
    c.setLineDash([]);
    for (const r of [5.8, 11.35, 15.1, 20]) { c.beginPath(); c.arc(cx, cy, r * scale, 0, 2 * PI); c.stroke(); }
  }

  /** A part has been cut. `lines` are its edges in the finished watch, in mm. */
  part({ name, lines, index, total }) {
    this.total = total;
    this.waiting.push({ name, index, lines: lines.filter((l) => !HIDDEN.test(l.finish)) });
  }
  /** Resolves when the last line has been drawn. */
  finish() {
    this.hurry = true;
    return new Promise((done) => { this.done = done; });
  }
  /** Fades away over the watch, which now stands in the same place. */
  dissolve() {
    this.root.classList.add('done');
    removeEventListener('resize', this.fit);
    setTimeout(() => { this.gone = true; this.root.remove(); }, 1500);
  }
  fail(text) {
    this.root.classList.add('failed');
    this.name.textContent = text;
    this.gone = true;
  }

  #frame(now) {
    if (this.gone) return;
    const dt = max(0, now - this.last) / 1000;
    this.last = now;
    this.times.push(dt);
    // Start new parts at an even pace, faster when everything is waiting for the drawing.
    this.debt = this.waiting.length ? this.debt + dt / (this.hurry ? min(PACE, 0.45 / this.waiting.length) : PACE) : 0;
    let n = this.reduced ? this.waiting.length : min(this.waiting.length, floor(this.debt));
    this.debt -= min(n, this.debt);
    for (; n > 0; n--) {
      const p = this.waiting.shift();
      p.k = 0;
      this.active.push(p);
      this.#say(p);
    }
    // The fresh line glows, then cools down.
    const g = this.glow;
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = `rgb(0 0 0 / ${1 - exp(-min(dt, 0.1) / 0.16)})`;
    g.fillRect(0, 0, innerWidth, innerHeight);
    g.globalCompositeOperation = 'source-over';
    for (const p of this.active) {
      const k = min(1, p.k + min(dt, 0.12) / PEN);
      this.#stroke(p, p.k, k, !this.reduced);
      if ((p.k = k) === 1) this.drawn.push(p);
    }
    this.active = this.active.filter((p) => p.k < 1);
    if (this.done && !this.waiting.length && !this.active.length) { this.done(); this.done = null; }
    requestAnimationFrame((t) => this.#frame(t));
  }
  #say({ name, index }) {
    this.bar.style.setProperty('--done', (index / this.total).toFixed(4));
    this.bar.setAttribute('aria-valuenow', Math.round((100 * index) / this.total));
    this.count.textContent = `${index} of ${this.total}`;
    // Names change slower than parts are cut, so that they can be read.
    const now = performance.now();
    if (index === this.total) this.name.textContent = 'Polishing the steel';
    else if (!(now - this.said < 260)) { this.name.textContent = name; this.said = now; }
  }
  /** Edges of a part in pixels, one group per pen. Points closer than a pixel are left out. */
  #plot(part) {
    const { cx, cy, dist, scale } = this.view, f = scale * dist, pens = new Map();
    for (const { finish, pts } of part.lines) {
      const near = min(1, max(0, (pts[2] + 7) / 9)); // 0 behind, 1 at the dial
      const ink = inkOf(finish), key = `${ink}|${near.toFixed(1)}`, n = pts.length, out = [];
      let px = Infinity, py = 0;
      for (let i = 0; i < n; i += 3) {
        const m = f / (dist - pts[i + 2]), x = cx + pts[i] * m, y = cy - pts[i + 1] * m;
        if (i && i < n - 3 && (x - px) ** 2 + (y - py) ** 2 < 1) continue;
        out.push((px = x), (py = y));
      }
      if (!pens.has(key)) pens.set(key, { ink, near, list: [] });
      pens.get(key).list.push(out);
    }
    part.view = this.view;
    part.pens = [...pens.values()];
  }
  /** Draw the stretch k0…k1 of every edge of a part, with the pen and with a glow. */
  #stroke(part, k0, k1, glow) {
    if (part.view !== this.view) this.#plot(part);
    const last = k1 === 1, { ink: c, glow: g } = this;
    const hot = glow ? new Path2D() : null;
    for (const { ink, near, list } of part.pens) {
      const path = new Path2D();
      for (const p of list) {
        const n = p.length / 2 - 1, a = floor(k0 * n), b = last ? n : floor(k1 * n);
        if (b <= a) continue;
        path.moveTo(p[2 * a], p[2 * a + 1]);
        for (let i = a + 1; i <= b; i++) path.lineTo(p[2 * i], p[2 * i + 1]);
      }
      c.lineWidth = 0.85 + 0.45 * near;
      c.strokeStyle = `rgb(${ink} / ${(0.2 + 0.75 * near ** 1.5).toFixed(3)})`;
      c.stroke(path);
      hot?.addPath(path);
    }
    if (hot) g.stroke(hot);
  }
}
