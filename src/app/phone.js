/**
 * The motion sensor of a phone or tablet: which way is down, and every shake.
 * Browsers only give it to pages opened over https (or on this computer itself),
 * and iPhones ask the user first.
 */
const G = 9.81;
const SILENT = 2500; // ms without a reading before the sensor counts as gone. Short gaps must not make “down” jump.

/** Straight up, seen from the device: x to its right, y to its top, z out of the screen. */
export const upOf = (beta, gamma) => {
  const b = (beta * Math.PI) / 180, g = (gamma * Math.PI) / 180;
  return { x: -Math.cos(b) * Math.sin(g), y: Math.sin(b), z: Math.cos(b) * Math.cos(g) };
};
/** From the axes of the device to those of the picture, which turns when the device is held sideways. */
export const toScreen = ({ x, y, z }, degrees) => {
  const a = (degrees * Math.PI) / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
  return { x: c * x - s * y, y: s * x + c * y, z };
};

export class Phone {
  #last = null;
  #time = -Infinity;
  #vote = 0;
  #up = null;

  constructor(win = window) {
    this.win = win;
    this.on = false;
  }
  /** @returns 'on', 'ask' (needs a tap first) or 'none' */
  async begin() {
    const { win } = this, E = win.DeviceMotionEvent;
    if (!E || !win.isSecureContext) return 'none';
    if (typeof E.requestPermission !== 'function') return this.#listen();
    // Works without a tap only if the user agreed earlier in this session.
    return (await this.ask()) === 'on' ? 'on' : 'ask';
  }
  async ask() {
    const kinds = [this.win.DeviceMotionEvent, this.win.DeviceOrientationEvent];
    try {
      const said = await Promise.all(kinds.map((K) => K?.requestPermission?.() ?? 'granted'));
      return said.every((v) => v === 'granted') ? this.#listen() : 'none';
    } catch {
      return 'none';
    }
  }
  #listen() {
    if (!this.on) {
      this.win.addEventListener('devicemotion', (e) => this.#motion(e));
      this.win.addEventListener('deviceorientation', (e) => { this.#up = Number.isFinite(e.beta) && Number.isFinite(e.gamma) ? upOf(e.beta, e.gamma) : null; });
    }
    this.on = true;
    return 'on';
  }
  #motion({ accelerationIncludingGravity: a }) {
    if (!a || ![a.x, a.y, a.z].every(Number.isFinite)) return;
    // Phones disagree on the sign. The tilt reading, which they agree on, shows which one this is.
    if (this.#up) {
      const same = (a.x * this.#up.x + a.y * this.#up.y + a.z * this.#up.z) / G;
      this.#vote = Math.max(-20, Math.min(20, this.#vote + Math.max(-1, Math.min(1, same))));
    }
    this.#last = { x: a.x, y: a.y, z: a.z };
    this.#time = this.win.performance.now();
  }
  /** What a loose weight in the phone is pulled by, in g and in screen directions. Null without a sensor. */
  get felt() {
    if (!this.#last || Math.abs(this.#vote) < 3 || this.win.performance.now() - this.#time > SILENT) return null;
    const k = -Math.sign(this.#vote) / G, a = this.#last;
    return toScreen({ x: k * a.x, y: k * a.y, z: k * a.z }, this.win.screen?.orientation?.angle ?? this.win.orientation ?? 0);
  }
}
