/** Where the finished watch stands on the screen. The loading drawing and the 3D view both use this, so one turns into the other. */
const { tan, max, PI } = Math;
export const FOV = 26;

/** Distance at which a w × h rectangle (mm) fills the given shares of the screen. */
export const distanceFor = (w, h, shareW, shareH, aspect, fov = FOV) => {
  const t = tan((fov * PI) / 360);
  return max(h / (2 * t * shareH), w / (2 * t * aspect * shareW));
};
export const isNarrow = (w, h) => w / h < 0.8;
/** Phones held upright: panels sit below the watch. */
export const isSmall = (w, h) => w <= 820 && h > 520;
export const watchSize = (w, h) => [isNarrow(w, h) ? 47 : 54, 50, 0.94, isSmall(w, h) ? 0.92 : 0.8];
/** How far the picture is moved up, as a share of the screen. */
export const lift = (w, h) => (isSmall(w, h) ? 0.02 : 0.05);

/** For a w × h screen: maps a point of the watch, seen straight from the front, to pixels. */
export function frontView(w, h) {
  const dist = distanceFor(...watchSize(w, h), w / h), f = h / 2 / tan((FOV * PI) / 360);
  const cx = w / 2, cy = h / 2 - (lift(w, h) * h) / 2;
  return { dist, cx, cy, scale: f / dist, at: (x, y, z) => { const s = f / (dist - z); return [cx + x * s, cy - y * s]; } };
}
