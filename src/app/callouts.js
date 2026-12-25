/**
 * Texts that belong to a part: the label of the chosen part, the crown panel, the part
 * that is being fitted, and the hints. Each is joined to the real part by one thin line.
 */
import { Vector3, Vector2, Raycaster, Plane } from 'three';
import { PARTS } from '../parts/index.js';
import { Leader } from '../ui/leader.js';
import { placeLabel, leader, visible, freeSpot, reach, cuts } from '../ui/place.js';

const { exp, hypot } = Math;
const ray = new Raycaster(), plane = new Plane(), P = new Vector3(), Q = new Vector3(), N = new Vector3();
/** A set of equal parts counts as much as one part. */
const SHARE = new Map(PARTS.map((p) => [p.id, 1 / (p.set ? PARTS.filter((q) => q.set === p.set).length : 1)]));
const FAR = 700; // px: a longer line than this and the label comes closer

export class Callouts {
  /** @param docked () => true when labels take the place of the panel, on small screens */
  constructor({ world, cam, ui, docked }) {
    Object.assign(this, { world, cam, ui, docked });
    this.line = new Leader();
    this.rects = new Map();
    this.slip = { x: 0, y: 0 };
    const seen = new ResizeObserver(() => this.rects.clear());
    for (const k of ['state', 'reserve', 'panel', 'note', 'tip', 'modes']) seen.observe(ui[k]);
    addEventListener('resize', () => { this.moved(); this.stale = true; });
  }
  /** Boxes were moved or the screen changed. */
  moved() {
    this.rects.clear();
  }
  get screen() {
    return { w: innerWidth, h: innerHeight };
  }
  box(name) {
    let b = this.rects.get(name);
    if (!b) {
      const r = this.ui[name].getBoundingClientRect(), gone = !r.width || (name === 'reserve' && (this.ui.reserve.classList.contains('off') || getComputedStyle(this.ui.reserve).visibility === 'hidden'));
      this.rects.set(name, (b = gone ? { none: true } : { x: r.left, y: r.top, w: r.width, h: r.height }));
    }
    return b.none ? null : b;
  }
  #boxes(...names) {
    return names.map((n) => this.box(n)).filter(Boolean);
  }
  /** A point of the watch on the screen, in pixels. */
  project(v, out = {}) {
    const { w, h } = this.screen;
    P.copy(v).project(this.world.studio.camera);
    out.x = ((P.x + 1) / 2) * w;
    out.y = ((1 - P.y) / 2) * h;
    out.off = P.z > 1;
    return out;
  }

  // --- The label of the chosen part ---------------------------------------------------
  /**
   * @param point where it was clicked, or nothing when it was chosen by name
   */
  choose(id, point) {
    const old = this.id ? this.box('note') : null;
    this.id = id;
    this.ui.part(id, id && this.world.about(id));
    this.moved();
    if (!id) return;
    this.grip = this.world.grip(id, point);
    this.#lay(old);
  }
  #lay(old) {
    if (this.docked()) { this.ui.note.style.left = this.ui.note.style.top = ''; this.moved(); } else this.#settle(old);
    this.#reveal();
  }
  /** Stay where the last label was if that still works, so that one can click from part to part. */
  #settle(old) {
    const at = this.project(this.world.at(this.grip, Q)), n = this.ui.note, { w, h } = this.screen;
    const size = { w: n.offsetWidth, h: n.offsetHeight };
    const avoid = this.#boxes('state', 'reserve', 'panel', 'modes');
    let spot = null;
    if (old) {
      const b = { x: old.x, y: Math.min(old.y, h - 16 - size.h), ...size }, d = reach(b, at);
      if (b.y >= 16 && d > 26 && d < FAR && !avoid.some((a) => cuts(a, b, 8))) spot = b;
    }
    this.#put(n, spot ?? placeLabel({ screen: { w, h }, size, anchor: at, avoid, dots: this.#dots() }));
  }
  #put(n, { x, y }) {
    n.style.left = `${x}px`;
    n.style.top = `${y}px`;
    this.rects.clear();
  }
  /** Where the parts are on the screen, so that a label covers few of them. */
  #dots(share = 0.7) {
    const { world } = this, right = N.setFromMatrixColumn(world.studio.camera.matrixWorld, 0).clone();
    return [...world.rig.parts.keys()].map((id) => {
      const c = world.centreOf(id, new Vector3()), a = this.project(c), b = this.project(Q.copy(c).addScaledVector(right, world.reachOf(id) * share));
      return { x: a.x, y: a.y, r: hypot(a.x - b.x, a.y - b.y), k: SHARE.get(id) };
    });
  }
  /** Bring the part into the free space if a box covers it or it is off the screen. */
  #reveal() {
    const { cam, world } = this, camera = world.studio.camera;
    const avoid = this.docked() ? this.#boxes('state', 'reserve', 'note', 'modes') : this.#boxes('state', 'reserve', 'panel', 'modes');
    const v = world.at(this.grip, new Vector3()), at = this.project(v), screen = this.screen;
    if (cam.tween || visible(at, screen, avoid)) return;
    const to = freeSpot(screen, avoid);
    ray.setFromCamera(new Vector2((to.x / screen.w) * 2 - 1, 1 - (to.y / screen.h) * 2), camera);
    // Slide over the mat, or across the picture when the watch is in the air.
    plane.setFromNormalAndCoplanarPoint(world.onMat ? N.set(0, 1, 0) : camera.getWorldDirection(N), v);
    if (!ray.ray.intersectPlane(plane, P)) return;
    const d = v.sub(P), t = cam.controls.target;
    cam.go({ x: t.x + d.x, y: t.y + d.y, z: t.z + d.z }, 0.8);
  }

  // --- Hints ---------------------------------------------------------------------------------
  /** @param hint { key, text, at: world point } or null */
  hint(hint) {
    if (hint?.key !== this.hintKey) {
      this.hintKey = hint?.key;
      this.ui.hint(hint?.text ?? null);
      this.moved();
      if (hint) this.#putHint(hint);
    }
    this.hinted = hint;
  }
  #putHint(hint) {
    const t = this.ui.tip, anchor = this.project(hint.at);
    this.#put(t, placeLabel({ screen: this.screen, size: { w: t.offsetWidth, h: t.offsetHeight }, anchor, avoid: this.#boxes('state', 'reserve', 'panel', 'modes'), dots: this.#dots(1.2), want: 60 }));
  }

  /**
   * Every frame, after the picture is drawn.
   * @param crown world point of the crown while its panel is open
   * @param part  id of the part that is being fitted
   */
  update(dt, { crown, part }) {
    if (this.stale) {
      // The screen has another shape now, and the picture has already been drawn for it.
      this.stale = false;
      if (this.id) this.#lay(null);
      if (this.hinted) this.#putHint(this.hinted);
    }
    let at = null, name = null, key = null;
    if (this.id) {
      at = this.project(this.world.at(this.grip, Q));
      name = 'note';
      key = this.id;
      // Turned under its own label: the label steps aside.
      const b = this.box('note');
      if (b && !this.docked() && reach(b, at) < 6 && !this.cam.tween && at.x > 0 && at.x < innerWidth) this.#settle(null);
    } else if (crown) {
      at = this.project(crown);
      name = 'panel';
      key = 'crown';
    } else if (part) {
      at = this.project(this.world.at(this.world.grip(part), Q));
      name = 'panel';
      key = 'fitting';
      // Glide from part to part instead of jumping.
      if (this.fitted && part !== this.fitted) Object.assign(this.slip, { x: this.last.x - at.x, y: this.last.y - at.y });
      const k = exp(-dt * 9);
      this.slip.x *= k;
      this.slip.y *= k;
      at.x += this.slip.x;
      at.y += this.slip.y;
      this.last = at;
    } else if (this.hinted) {
      at = this.project(this.hinted.at);
      name = 'tip';
      key = this.hinted.key;
      if (reach(this.box('tip') ?? { x: -1e4, y: 0, w: 0, h: 0 }, at) < 6) this.#putHint(this.hinted);
    }
    this.fitted = !this.id && !crown ? part : null;
    if (!this.fitted) this.slip = { x: 0, y: 0 };
    const b = name && this.box(name);
    const { w, h } = this.screen, m = 60;
    const seen = at && b && !at.off && at.x > -m && at.y > -m && at.x < w + m && at.y < h + m;
    const pts = seen ? leader(at, b, { shelf: name === 'tip' ? 22 : 30 }) : null;
    this.line.show(pts && { at, pts }, key);
  }
}
