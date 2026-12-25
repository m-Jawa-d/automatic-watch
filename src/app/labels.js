/** Text printed on the mat: all labels share one texture and one mesh. */
import { BufferGeometry, BufferAttribute, CanvasTexture, Mesh, MeshBasicMaterial, SRGBColorSpace, LinearMipmapLinearFilter } from 'three';

const FONT = (px, heading) => `${heading ? 600 : 500} ${px}px "Barlow Semi Condensed", "Arial Narrow", sans-serif`;
const ctx0 = document.createElement('canvas').getContext('2d');
/** Text width in mm for a text height of `size` mm. */
export const measurer = (size) => (s) => {
  ctx0.font = FONT(100, false);
  return (ctx0.measureText(s).width / 100) * size * 1.36;
};
const EM = 1.36; // font size for a given text height

export function makeLabels(layout, maxAnisotropy) {
  const px = 46, pad = 8, W = 2048, rowH = Math.ceil(px * 1.36) + pad;
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d');
  let x = pad, y = 0;
  const cells = layout.labels.map((l) => {
    c.font = FONT(px, l.heading);
    const w = Math.ceil(c.measureText(l.text).width) + pad;
    if (x + w > W) { x = pad; y += rowH; }
    const cell = { l, x, y, w };
    x += w + pad;
    return cell;
  });
  canvas.width = W;
  canvas.height = 2 ** Math.ceil(Math.log2(y + rowH));
  c.textBaseline = 'middle';
  for (const { l, x: cx, y: cy } of cells) {
    c.font = FONT(px, l.heading);
    c.fillStyle = l.heading ? '#e6bd74' : '#ece7da';
    c.fillText(l.text, cx + pad / 2, cy + rowH / 2);
  }
  const pos = [], uv = [], idx = [];
  for (const { l, x: cx, y: cy, w } of cells) {
    const mm = (l.size * EM) / px, qw = w * mm, qh = rowH * mm;
    const x0 = l.align === 'left' ? l.x - (pad / 2) * mm : l.x - qw / 2, y0 = l.y - qh / 2, n = pos.length / 3;
    pos.push(x0, y0, 0, x0 + qw, y0, 0, x0 + qw, y0 + qh, 0, x0, y0 + qh, 0);
    const u0 = cx / W, u1 = (cx + w) / W, v0 = 1 - (cy + rowH) / canvas.height, v1 = 1 - cy / canvas.height;
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = Math.min(8, maxAnisotropy);
  const m = new Mesh(g, new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.position.z = 0.02;
  m.renderOrder = 2;
  return m;
}
