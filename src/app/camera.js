/** Orbit, zoom and pan by hand, plus smooth guided moves. */
import { MOUSE, TOUCH, Vector3, Spherical } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';
import { distanceFor } from './framing.js';

const { max, min, PI, abs } = Math;
const UP = new Vector3(0, 1, 0);
const COAST = 0.09; // share of a drag that is used up in 1/60 s

export class CameraRig {
  constructor(camera, dom, { reduced }) {
    this.camera = camera;
    this.reduced = reduced;
    this.view = { x: 0, y: 0, z: 0, dist: 120, az: 0, el: 0 }; // el: degrees above the horizon
    this.guide = null; // function returning a wanted view; follows it until the user takes over
    const c = (this.controls = new OrbitControls(camera, dom));
    c.enableDamping = true;
    c.rotateSpeed = 0.75;
    c.zoomSpeed = 0.9;
    c.addEventListener('start', () => { this.held = true; this.tween?.kill(); this.tween = null; if (this.guide) this.released = true; });
    c.addEventListener('end', () => { this.held = false; });
    this.free = { w: 1, h: 1 }; // share of the screen not covered by panels
    this.inset = { x: 0, y: 0 }; // shift of the picture for open panels, as a share of the screen
    this.insetNow = { x: 0, y: 0 };
    this.#write();
  }
  /** Distance at which a w × h rectangle fills the free part of the screen. */
  fit(w, h, shareW = 1, shareH = 1) {
    return distanceFor(w, h, shareW * this.free.w, shareH * this.free.h, this.camera.aspect, this.camera.fov);
  }
  #read() {
    const { camera, controls, view } = this;
    const s = new Spherical().setFromVector3(new Vector3().subVectors(camera.position, controls.target));
    Object.assign(view, { x: controls.target.x, y: controls.target.y, z: controls.target.z, dist: s.radius, az: (s.theta * 180) / PI, el: 90 - (s.phi * 180) / PI });
    return view;
  }
  #write() {
    const { camera, controls, view: v } = this;
    controls.target.set(v.x, v.y, v.z);
    const phi = ((90 - v.el) * PI) / 180;
    camera.position.setFromSpherical(new Spherical(v.dist, max(1e-3, phi), (v.az * PI) / 180)).add(controls.target);
    camera.up.copy(UP);
    camera.lookAt(controls.target);
  }
  /** Forget the swing that is left from a drag, or it would go on after a guided move. */
  #settle() {
    const { controls: c } = this;
    this.#read();
    c.enableDamping = false;
    c.update();
    c.enableDamping = true;
    this.#write();
    return this.view;
  }
  go(to, dur = 1.4, ease = 'power2.inOut') {
    this.tween?.kill();
    const v = this.#settle();
    this.controls.enabled = true;
    // Take the short way round.
    if (to.az !== undefined) while (to.az - v.az > 180) v.az += 360;
    if (to.az !== undefined) while (to.az - v.az < -180) v.az -= 360;
    return new Promise((done) => {
      this.tween = gsap.to(v, { ...to, duration: this.reduced ? min(dur, 0.4) : dur, ease, onUpdate: () => this.#write(), onComplete: () => { this.tween = null; done(); }, onInterrupt: done });
    });
  }
  jump(to) {
    this.tween?.kill();
    this.tween = null;
    this.jumped = true; // nobody moved the watch: the rotor should not feel it
    Object.assign(this.#settle(), to);
    this.#write();
    this.controls.update();
  }
  /** mode 'object' = turn around the watch, 'table' = slide over the mat. */
  mode(kind, { near, far, bounds }) {
    const c = this.controls, table = kind === 'table';
    c.minDistance = near;
    c.maxDistance = far;
    c.maxPolarAngle = table ? (74 * PI) / 180 : (172 * PI) / 180;
    c.minPolarAngle = table ? 0.02 : (8 * PI) / 180;
    c.screenSpacePanning = !table;
    c.zoomToCursor = table;
    c.mouseButtons = table ? { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE } : { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN };
    c.touches = table ? { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_ROTATE } : { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN };
    this.bounds = bounds;
  }
  update(dt) {
    const { controls: c, camera, bounds: b } = this;
    if (this.guide && !this.released && !this.tween) {
      const want = this.guide(), v = this.#read(), k = 1 - Math.exp(-dt * 2.6);
      for (const key in want) v[key] += (want[key] - v[key]) * k;
      this.#write();
    }
    if (!this.tween) {
      // Coasting after a drag lasts equally long at 60, 120 or 240 pictures a second.
      c.dampingFactor = 1 - (1 - COAST) ** (dt * 60);
      c.update(dt);
      if (b) {
        const t = c.target, x = min(b.x, max(-b.x, t.x)), y = min(b.y1 ?? b.y, max(b.y0 ?? -b.y, t.y)), z = min(b.z, max(-b.z, t.z));
        const d = new Vector3(x - t.x, y - t.y, z - t.z);
        if (d.lengthSq() > 1e-8) { t.add(d); camera.position.add(d); }
      }
    }
    const dist = camera.position.distanceTo(c.target);
    camera.near = max(0.4, dist * 0.04);
    camera.far = dist * 4 + 900;
    // Slide the picture out from under panels.
    const k = 1 - Math.exp(-dt * 7);
    this.insetNow.x += (this.inset.x - this.insetNow.x) * k;
    this.insetNow.y += (this.inset.y - this.insetNow.y) * k;
    const { width: w, height: h } = this.size;
    if (abs(this.insetNow.x) + abs(this.insetNow.y) > 1e-4) camera.setViewOffset(w, h, (this.insetNow.x * w) / 2, (this.insetNow.y * h) / 2, w, h);
    else if (camera.view) camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  resize(width, height) {
    this.size = { width, height };
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
}
