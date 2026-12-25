/**
 * Lays all parts out on the mat in labelled blocks. Pure function of the part
 * sizes, the text size and the shape of the screen.
 */
const { max, min, ceil, floor } = Math;

export const BLOCKS = [
  { title: 'Structure', groups: ['Structure'] },
  { title: 'Jewels', groups: ['Jewels'] },
  { title: 'Gear train and escapement', groups: ['Gear train', 'Escapement'] },
  { title: 'Regulator', groups: ['Regulator'] },
  { title: 'Power', groups: ['Power'] },
  { holder: true },
  { title: 'Winding and setting', groups: ['Winding and setting', 'Hand drive'] },
  { title: 'Automatic winding', groups: ['Automatic winding'] },
  { title: 'Screws', groups: ['Screws'] },
  { title: 'Dial and hands', groups: ['Display'] },
  { title: 'Case', groups: ['Case'] },
];
export const HOLDER = { size: 58 };
const GAP = 2.2;

/** Split a label over two lines if it is much wider than its part. */
export function wrap(text, room, measure) {
  if (measure(text) <= room) return [text];
  const words = text.split(' ');
  let best = [text], w = measure(text);
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const lw = max(...lines.map(measure));
    if (lw < w) { w = lw; best = lines; }
  }
  return best;
}

/** Equal parts (`set`) share one cell, in a neat grid. */
function cells(defs, sizes, text, measure) {
  const bySet = new Map();
  for (const d of defs) {
    const k = d.set ?? d.id;
    if (!bySet.has(k)) bySet.set(k, []);
    bySet.get(k).push(d);
  }
  return [...bySet.values()].map((list) => {
    const w = max(...list.map((d) => sizes.get(d.id).w)), h = max(...list.map((d) => sizes.get(d.id).h));
    const gap = max(0.9, min(w, h) * 0.35);
    const n = list.length;
    const cols = n <= 6 ? n : ceil(n / 2);
    const rows = ceil(n / cols);
    const gw = cols * w + (cols - 1) * gap, gh = rows * h + (rows - 1) * gap;
    const label = list[0].set ? (n > 1 ? `${list[0].set} ×${n}` : list[0].name) : list[0].name;
    const lines = wrap(label, max(gw, text * 7), measure);
    const lw = max(...lines.map(measure));
    return { list, w: max(gw, lw), h: gh + text * (0.75 + 1.18 * lines.length), gw, gh, cols, pw: w, ph: h, gap, lines };
  });
}
/** Fill columns from top to bottom, as on a printed page. */
function fill(cs, height) {
  const columns = [];
  let col = null;
  for (const c of cs) {
    if (!col || col.h + GAP + c.h > height + 1e-6) columns.push((col = { items: [], h: -GAP, w: 0 }));
    col.items.push({ c, y: col.h + GAP });
    col.h += GAP + c.h;
    col.w = max(col.w, c.w);
  }
  return { columns, w: columns.reduce((s, c) => s + c.w, 0) + (columns.length - 1) * GAP * 1.4, h: max(...columns.map((c) => c.h)) };
}

/**
 * @param defs part definitions   @param sizes Map id → {w, h} in mm
 * @param text text height in mm   @param measure text → width in mm
 * @param aspect width / height of the space on screen
 */
export function layoutMat({ defs, sizes, text = 1.9, measure = (s) => s.length * text * 0.5, aspect = 1.6, maxWidth }) {
  const head = text * 2.5, between = GAP * 3, margin = 7;
  const blocks = BLOCKS.map((b) => {
    if (b.holder) return { ...b, fits: () => ({ w: HOLDER.size, h: HOLDER.size - head, columns: null }), low: HOLDER.size - head };
    const cs = cells(defs.filter((d) => b.groups.includes(d.group)), sizes, text, measure).sort((p, q) => q.h * q.w - p.h * p.w);
    const low = max(...cs.map((c) => c.h)), title = measure(b.title) * 1.35 + 1;
    const memo = new Map();
    return { ...b, cs, low, fits: (h) => { if (!memo.has(h)) { const f = fill(cs, h); memo.set(h, { ...f, w: max(f.w, title) }); } return memo.get(h); } };
  });
  // Try every way to break the blocks into rows, for a range of widths.
  const n = blocks.length;
  const rowCache = new Map();
  const rowFor = (i, j, W) => {
    const key = `${i},${j},${W}`;
    if (rowCache.has(key)) return rowCache.get(key);
    const row = blocks.slice(i, j);
    const low = max(...row.map((b) => b.low));
    let out = null;
    for (let k = 0; k <= 22 && !out; k++) {
      const h = low * (1 + k * 0.05 + k * k * 0.008);
      const f = row.map((b) => b.fits(h));
      const w = f.reduce((s, x) => s + x.w, 0) + (row.length - 1) * between;
      if (w <= W) out = { i, j, f, w, h: max(...f.map((x) => x.h)) };
    }
    rowCache.set(key, out);
    return out;
  };
  let best = null;
  for (let W = 60; W <= 420; W += 6) {
    // Lowest total height for blocks 0…j, by dynamic programming.
    const top = [{ h: 0, rows: [] }];
    for (let j = 1; j <= n; j++) for (let i = 0; i < j; i++) {
      const r = top[i] && rowFor(i, j, W);
      if (!r) continue;
      const h = top[i].h + r.h + head + between;
      if (!top[j] || h < top[j].h) top[j] = { h, rows: [...top[i].rows, r] };
    }
    if (!top[n]) continue;
    const w = max(...top[n].rows.map((r) => r.w)) + 2 * margin, h = top[n].h - between + 2 * margin;
    if (maxWidth && w > maxWidth && best) break;
    const scale = maxWidth ? 1 / h : min(aspect / w, 1 / h);
    if (!best || scale > best.scale) best = { scale, w, h, rows: top[n].rows };
  }

  const { w: width, h: height, rows } = best;
  const slots = new Map(), labels = [];
  let holder = null;
  let y = height / 2 - margin;
  for (const r of rows) {
    const row = blocks.slice(r.i, r.j);
    const spare = (width - 2 * margin - r.w) / max(1, row.length);
    let x = -width / 2 + margin + (row.length === 1 ? spare / 2 : 0);
    row.forEach((b, k) => {
      const f = r.f[k];
      if (b.holder) {
        holder = { x: x + f.w / 2 + spare / 2, y: y - (r.h + head) / 2 };
      } else {
        labels.push({ text: b.title, x, y: y - text * 0.8, size: text * 1.35, align: 'left', heading: true });
        let cx = x;
        for (const col of f.columns) {
          for (const { c, y: dy } of col.items) {
            const top = y - head - dy, mid = cx + col.w / 2;
            c.list.forEach((d, i) => {
              const a = i % c.cols, bR = floor(i / c.cols);
              const inRow = min(c.cols, c.list.length - bR * c.cols);
              const rowW = inRow * c.pw + (inRow - 1) * c.gap;
              slots.set(d.id, { x: mid - rowW / 2 + a * (c.pw + c.gap) + c.pw / 2, y: top - bR * (c.ph + c.gap) - c.ph / 2 });
            });
            c.lines.forEach((t, i) => labels.push({ text: t, x: mid, y: top - c.gh - text * (1.05 + 1.18 * i), size: text, align: 'center', ids: c.list.map((d) => d.id) }));
          }
          cx += col.w + GAP * 1.4;
        }
      }
      x += f.w + between + (row.length > 1 ? (spare * row.length) / (row.length - 1) : 0);
    });
    y -= r.h + head + between;
  }
  return { width, height, slots, labels, holder, text };
}
