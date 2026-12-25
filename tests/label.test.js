import { describe, it, expect } from 'vitest';
import { placeLabel, leader, cuts, reach, visible, freeSpot } from '../src/ui/place.js';

const screens = [[1440, 900], [1024, 768], [821, 900], [1920, 1080]];
/** The boxes that are always there: clock, gauge, panel and the row of buttons. */
const boxes = (w, h) => [{ x: 16, y: 16, w: 240, h: 74 }, { x: 16, y: h - 150, w: 164, h: 134 }, { x: w - 334, y: 16, w: 318, h: 400 }, { x: w / 2 - 210, y: h - 76, w: 420, h: 60 }];

describe('labels', () => {
  it('stay on the screen, off the boxes and off their own part', () => {
    for (const [w, h] of screens) for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) {
      const anchor = { x: (w * i) / 8, y: (h * j) / 8 }, avoid = boxes(w, h), size = { w: 312, h: 330 };
      const p = placeLabel({ screen: { w, h }, size, anchor, avoid }), b = { ...p, ...size };
      expect(b.x >= 16 && b.y >= 16 && b.x + b.w <= w - 16 && b.y + b.h <= h - 16, `${w} ${anchor.x} ${anchor.y}`).toBe(true);
      for (const a of avoid) expect(cuts(a, b, 11), `${w} × ${h}, part at ${anchor.x}, ${anchor.y}`).toBe(false);
      if (reach(b, anchor) === 0) throw new Error(`covers its part at ${w} × ${h}: ${anchor.x}, ${anchor.y}`);
    }
  });
  it('leave the model free when there is room beside it', () => {
    const dots = Array.from({ length: 200 }, (_, i) => ({ x: 300 + (i % 20) * 25, y: 350 + Math.floor(i / 20) * 20, r: 4 }));
    const p = placeLabel({ screen: { w: 1440, h: 900 }, size: { w: 312, h: 260 }, anchor: { x: 500, y: 400 }, avoid: boxes(1440, 900), dots });
    const covered = dots.filter((d) => d.x > p.x && d.x < p.x + 312 && d.y > p.y && d.y < p.y + 260).length;
    expect(covered).toBe(0);
  });
  it('still find a place when everything is taken', () => {
    const p = placeLabel({ screen: { w: 300, h: 300 }, size: { w: 260, h: 260 }, anchor: { x: 150, y: 150 }, avoid: [{ x: 0, y: 0, w: 300, h: 300 }] });
    expect(Number.isFinite(p.x + p.y)).toBe(true);
  });
});

describe('the line from a part to its label', () => {
  const box = { x: 400, y: 300, w: 300, h: 200 };
  it('ends on the edge of the box from every side and never runs through it', () => {
    for (let a = 0; a < 360; a += 7) for (const d of [30, 90, 240, 600]) {
      const cx = 550, cy = 400, c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180), k = Math.min(150 / Math.abs(c), 100 / Math.abs(s));
      const anchor = { x: cx + c * (k + d), y: cy + s * (k + d) }, line = leader(anchor, box);
      expect(line, `${a}° ${d}`).toBeTruthy();
      const [x, y] = line.at(-1);
      expect(Math.min(Math.abs(x - 400), Math.abs(x - 700), Math.abs(y - 300), Math.abs(y - 500))).toBeLessThan(1e-6);
      for (let i = 1; i < line.length; i++) for (let t = 0; t <= 1; t += 0.05) {
        const px = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, py = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t;
        expect(px > 400.01 && px < 699.99 && py > 300.01 && py < 499.99, `${a}° ${d}: ${px}, ${py}`).toBe(false);
      }
    }
  });
  it('meets a box at the side at the height of its heading', () => {
    expect(leader({ x: 100, y: 600 }, box).at(-1)).toEqual([400, 330]);
    expect(leader({ x: 900, y: 100 }, box).at(-1)).toEqual([700, 330]);
    expect(leader({ x: 550, y: 100 }, box).at(-1)).toEqual([550, 300]);
  });
  it('is gone when the box covers the part', () => {
    expect(leader({ x: 500, y: 400 }, box)).toBe(null);
  });
  it('knows which parts are hidden, and where there is room for them', () => {
    const phone = { w: 390, h: 844 }, note = { x: 12, y: 400, w: 366, h: 360 }, nav = { x: 12, y: 772, w: 366, h: 60 };
    expect(visible({ x: 200, y: 500 }, phone, [note, nav])).toBe(false);
    expect(visible({ x: 200, y: 200 }, phone, [note, nav])).toBe(true);
    const spot = freeSpot(phone, [note, nav]);
    expect(spot.x).toBeCloseTo(195, 0);
    expect(spot.y).toBeGreaterThan(150);
    expect(spot.y).toBeLessThan(260);
  });
});
