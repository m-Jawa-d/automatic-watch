/** Shapes of the two spiral springs for any state of the watch. */
import { BufferGeometry, BufferAttribute } from 'three';
import { SIZE, Z, TAU } from '../spec.js';
import { writeRibbon } from './geom3d.js';

const { cos, sin, PI, sqrt, min, max } = Math;

// --- Hairspring -------------------------------------------------------------
export const HAIR = { turns: 11, half: 0.022, r0: SIZE.hairspringInner, r1: SIZE.hairspringOuter, steps: 560, studAngle: 0.9 };
const L0 = ((HAIR.r0 + HAIR.r1) / 2) * HAIR.turns * TAU;
/**
 * Centre line of the hairspring for a balance angle. The inner end turns with
 * the collet, the outer end is held by the stud. The strip keeps its length, so
 * the coils close up when wound and open when unwound.
 */
export function hairspringPath(balance) {
  const { turns, r0, r1, steps, studAngle } = HAIR;
  const total = turns * TAU - balance;
  const bulge = 1.5 * (L0 / total - (r0 + r1) / 2);
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const a = studAngle - total * (1 - s);
    // The last coil lifts away towards the regulator pins and stud.
    const lift = 0.16 * max(0, (s - 0.965) / 0.035) ** 2;
    const r = r0 + (r1 - r0) * s + bulge * 4 * s * (1 - s) * 0.98 + lift;
    pts.push([r * cos(a), r * sin(a)]);
  }
  return pts;
}

// --- Mainspring ---------------------------------------------------------------
export const MAIN = { t: 0.155, rWall: SIZE.drumInner - 0.03, rArbor: SIZE.arbor + 0.02, z: [-2.68, -1.93], steps: 900 };
const PACK = 1.05; // packed coils sit slightly wider than the strip is thick
MAIN.rWall -= MAIN.t / 2;
MAIN.rArbor += MAIN.t / 2;
MAIN.length = (0.5 * PI * (MAIN.rWall ** 2 - MAIN.rArbor ** 2)) / (MAIN.t * PACK);
const K = (MAIN.length * MAIN.t * PACK) / PI;
const rLoose = (s) => sqrt(MAIN.rWall ** 2 - K * (1 - s)); // coils lying against the wall
const rTight = (s) => sqrt(MAIN.rArbor ** 2 + K * s); // coils packed on the arbor
const FRONT = 0.055; // half length of the stretch that crosses from arbor to wall
const step01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Coil radius along the strip when the first `c` of its length is wound on the arbor. */
const coil = (c, s) => {
  const centre = -FRONT * 0.2 + c * (1 + FRONT * 0.4);
  let k = step01((s - centre + FRONT) / (2 * FRONT));
  // Both ends stay attached whatever the state.
  k *= step01(s / (FRONT * 1.6));
  k = 1 - step01((1 - s) / (FRONT * 1.6)) * (1 - k);
  return (1 - k) * rTight(s) + k * rLoose(s);
};
const coilAngle = (c) => {
  let a = 0;
  const N = 400;
  for (let i = 0; i < N; i++) a += MAIN.length / N / coil(c, (i + 0.5) / N);
  return a;
};
const TABLE = Array.from({ length: 65 }, (_, i) => coilAngle(i / 64));
export const MAIN_TURNS = (TABLE[64] - TABLE[0]) / TAU;
/** How much of the strip is on the arbor (0…1) for a number of stored turns. A little preload is always left. */
const PRELOAD = 0.15;
export function windState(turns) {
  const want = TABLE[0] + (turns + PRELOAD) * TAU;
  let i = 0;
  while (i < 63 && TABLE[i + 1] < want) i++;
  return min(1, max(0, (i + (want - TABLE[i]) / (TABLE[i + 1] - TABLE[i])) / 64));
}
/** Centre line of the mainspring: inner end at the arbor hook angle `hook`. */
export function mainspringPath(turns, hook = 0) {
  const c = windState(turns);
  const N = MAIN.steps;
  const pts = [];
  let a = hook;
  for (let i = 0; i <= N; i++) {
    const s = i / N, r = coil(c, s);
    // Winding the arbor counter-clockwise lays the coils on clockwise from the hook.
    pts.push([r * cos(a), r * sin(a)]);
    a -= MAIN.length / N / coil(c, min(1, s + 0.5 / N));
  }
  return pts;
}

/** A strip whose path can be rewritten in place. */
export class RibbonGeometry extends BufferGeometry {
  constructor(path, half, z0, z1) {
    super();
    const n = path.length;
    this.half = half;
    this.z = [z0, z1];
    this.setAttribute('position', new BufferAttribute(new Float32Array(n * 24), 3));
    this.setAttribute('normal', new BufferAttribute(new Float32Array(n * 24), 3));
    const idx = [];
    this.write(path, idx);
    this.setIndex(idx);
  }
  write(path, idx) {
    const P = this.attributes.position.array, N = this.attributes.normal.array;
    let i = 0;
    writeRibbon(
      path, this.half, this.z[0], this.z[1],
      (x, y, z, a, b, c) => {
        const o = i * 3;
        P[o] = x; P[o + 1] = y; P[o + 2] = z;
        N[o] = a; N[o + 1] = b; N[o + 2] = c;
        return i++;
      },
      idx ? (a, b, c) => idx.push(a, b, c) : () => {},
    );
    this.attributes.position.needsUpdate = true;
    this.attributes.normal.needsUpdate = true;
  }
}
export { Z };
