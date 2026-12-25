/**
 * Turns the camera into a hand. When you drag, the picture shows the watch turning in
 * front of you, so the rotor should feel exactly that: gravity towards the bottom of
 * the screen, and the pull of every start and stop.
 */
import { Quaternion, Vector3 } from 'three';
import { HOLD } from '../spec.js';
import { GRAVITY } from '../mech/rotor.js';

const DOWN = new Vector3(0, -1, 0);
const SMOOTH = 0.03; // s: evens out the uneven steps of a mouse or finger
const FASTEST = 1500; // mm/s

const cam = new Quaternion(), step = new Quaternion(), back = new Quaternion(), at = new Vector3(), turn = new Vector3(), v = new Vector3(), scale = new Vector3();

export class Hand {
  constructor() {
    this.held = new Quaternion(); // the watch as seen by the viewer
    this.at = new Vector3();
    this.speed = new Vector3(); // mm/s, x to the right and y up on the screen
    this.spin = 0; // rad/s about the axis of the rotor
    this.fresh = true;
  }
  /**
   * @param camera with an up-to-date world matrix
   * @param root   matrix that places the watch in the world
   * @param dt     seconds since the last call
   * @param quiet  true when the picture jumped or nobody is moving it
   * @param felt   what a phone feels, in g and in screen directions, or null
   */
  update(camera, root, dt, { quiet = false, felt = null } = {}) {
    camera.matrixWorld.decompose(at, cam, scale);
    cam.invert();
    const now = new Quaternion(), pos = new Vector3();
    root.decompose(pos, now, scale);
    now.premultiply(cam);
    pos.sub(at).applyQuaternion(cam);
    back.copy(now).invert();

    let jolt = { x: 0, y: 0 }, spin = 0;
    if (quiet || this.fresh) {
      this.speed.set(0, 0, 0);
      this.spin = 0;
      this.fresh = false;
    } else if (dt > 0) {
      step.copy(this.held).invert().premultiply(now);
      if (step.w < 0) step.set(-step.x, -step.y, -step.z, -step.w);
      turn.set(step.x, step.y, step.z);
      const s = turn.length();
      turn.multiplyScalar(s > 1e-9 ? (2 * Math.atan2(s, step.w)) / s / dt : 0);
      // Held a little in front of the point it turns about, so turning also carries it along.
      v.set((pos.x - this.at.x) / dt + turn.y * HOLD.arm, (pos.y - this.at.y) / dt - turn.x * HOLD.arm, 0).clampLength(0, FASTEST);
      const k = 1 - Math.exp(-dt / SMOOTH);
      v.sub(this.speed).multiplyScalar(k);
      this.speed.add(v);
      v.applyQuaternion(back);
      jolt = { x: v.x, y: v.y };
      spin = (turn.applyQuaternion(back).z - this.spin) * k;
      this.spin += spin;
    }
    this.held.copy(now);
    this.at.copy(pos);

    v.copy(felt ?? DOWN).multiplyScalar(GRAVITY).applyQuaternion(back);
    return { pull: { x: v.x, y: v.y }, jolt, spin };
  }
}
