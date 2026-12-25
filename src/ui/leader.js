/** The thin line of a technical drawing: a ring on the part, a slanted line and a short shelf to its text. */
const NS = 'http://www.w3.org/2000/svg';
const node = (tag, cls) => { const n = document.createElementNS(NS, tag); n.setAttribute('class', cls); return n; };

export class Leader {
  constructor() {
    this.svg = node('svg', '');
    this.svg.id = 'leader';
    this.svg.setAttribute('aria-hidden', 'true');
    // Each line twice: dark and wide below, light and thin on top, so it reads on steel and on the mat.
    this.lines = ['under', 'over'].map((c) => { const p = node('path', c); p.setAttribute('pathLength', '1'); return p; });
    this.rings = ['under', 'over'].map((c) => { const r = node('circle', c); r.setAttribute('r', '5'); return r; });
    this.dot = node('circle', 'dot');
    this.dot.setAttribute('r', '1.6');
    this.svg.append(...this.lines, ...this.rings, this.dot);
    document.body.append(this.svg);
    this.show(null);
  }
  /**
   * @param line { at: { x, y }, pts } or null
   * @param key  a new key draws the line afresh from the part to the text
   */
  show(line, key) {
    const d = line ? `M${line.pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}` : '';
    if (d !== this.d) {
      this.d = d;
      this.svg.style.visibility = line ? 'visible' : 'hidden';
      if (line) {
        for (const p of this.lines) p.setAttribute('d', d);
        for (const c of [...this.rings, this.dot]) { c.setAttribute('cx', line.at.x.toFixed(1)); c.setAttribute('cy', line.at.y.toFixed(1)); }
      }
    }
    if (line && key !== this.key) {
      this.svg.classList.remove('draw');
      void this.svg.getBoundingClientRect();
      this.svg.classList.add('draw');
    }
    this.key = line ? key : null;
  }
}
