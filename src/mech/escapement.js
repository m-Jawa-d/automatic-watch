/**
 * Swiss lever escapement, solved from its geometry.
 *
 * Working frame: escape wheel at the origin, pallet centre on +X. The fork
 * frame has its origin at the pallet centre; +X points at the balance.
 * Wheel angle `psi` grows in the running direction (counter-clockwise from the
 * dial). Fork angle `phi` = -bank: entry stone holds; +bank: exit stone holds.
 */
import { LEVER as L, DEG, TAU, BEAT } from '../spec.js';

const { cos, sin, atan2, floor, PI, abs, min, max } = Math;
export const PITCH = TAU / BEAT.escapeTeeth;
const lever = L.centers * sin(L.halfSpan); // pallet centre to locking corner
export const HEEL_R = L.R + L.toothLift * lever;
export const RIM_R = L.R - 0.66;

const rot = ([x, y], t) => [x * cos(t) - y * sin(t), x * sin(t) + y * cos(t)];
const pol = (r, a) => [r * cos(a), r * sin(a)];
/** Escape frame to fork frame for a fork turned to phi. */
const toFork = ([x, y], phi) => rot([x - L.centers, y], -phi);
const toWheel = (p, phi) => {
  const q = rot(p, phi);
  return [q[0] + L.centers, q[1]];
};

/** Pallet stones as quads in the fork frame: [locking corner, exit corner, back, back]. */
function stone(side) {
  const a = side * L.halfSpan;
  const unlock = side * (L.bank - L.lock);
  const release = -side * (L.bank - L.run);
  const c1 = toFork(pol(L.R, a), unlock);
  const c2 = toFork(pol(HEEL_R, a + L.palletWidth), release);
  const d = pol(1, a + L.draw - side * L.bank); // locking face, tilted for draw when locked
  const len = 0.92;
  return [c1, c2, [c2[0] + d[0] * len, c2[1] + d[1] * len], [c1[0] + d[0] * len, c1[1] + d[1] * len]];
}
export const STONES = { entry: stone(-1), exit: stone(1) };

/** One club tooth: toe at angle 0, heel trailing. Listed from front root to back root. */
export const TOOTH = (() => {
  const depth = L.R - RIM_R;
  const front = (d) => pol(L.R - d, (-d * Math.tan(L.undercut)) / (L.R - d));
  const w = L.toothWidth;
  return [
    front(depth), front(depth * 0.5), [L.R, 0], pol(HEEL_R, -w),
    pol(HEEL_R - 0.1, -w - 0.4 * DEG), pol(L.R - 0.3, -w - 2.2 * DEG), pol(L.R - 0.5, -w - 5 * DEG), pol(RIM_R, -w - 8.6 * DEG),
  ];
})();
export function escapeOutline() {
  const pts = [];
  for (let k = 0; k < BEAT.escapeTeeth; k++) {
    const a = k * PITCH;
    for (let i = TOOTH.length - 1; i >= 0; i--) pts.push(rot(TOOTH[i], a));
  }
  return pts;
}

/** Fork angle set by the roller jewel for a balance angle. */
export function forkAngle(theta) {
  const h = L.liftAngle / 2;
  if (theta >= h) return L.bank;
  if (theta <= -h) return -L.bank;
  return atan2(L.jewelRadius * sin(theta), L.forkToBalance - L.jewelRadius * cos(theta));
}

// --- Contact ---------------------------------------------------------------
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const segHit = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
const inside = (p, quad) => {
  let s = 0;
  for (let i = 0; i < 4; i++) {
    const v = cross(quad[i], quad[(i + 1) % 4], p);
    if (abs(v) < 1e-12) continue;
    if (s && Math.sign(v) !== s) return false;
    s = Math.sign(v);
  }
  return true;
};
function touching(quads, psi) {
  for (const { q, a } of quads) {
    const k0 = Math.round((a - psi) / PITCH);
    for (let k = k0 - 1; k <= k0 + 1; k++) {
      const t = TOOTH.map((p) => rot(p, psi + k * PITCH));
      if (inside(t[2], q) || inside(t[3], q)) return true;
      for (let i = 0; i < t.length - 1; i++) for (let j = 0; j < 4; j++) if (segHit(t[i], t[i + 1], q[j], q[(j + 1) % 4])) return true;
    }
  }
  return false;
}
const stonesAt = (phi) => [
  { q: STONES.entry.map((p) => toWheel(p, phi)), a: -L.halfSpan },
  { q: STONES.exit.map((p) => toWheel(p, phi)), a: L.halfSpan },
];

// --- Solve one full cycle ---------------------------------------------------
const RANGE = 32 * DEG;
const N = 640;
const DROP_RATE = 0.55; // wheel travel per unit of balance travel while falling free
export const TABLE = solve();

function solve() {
  const dTheta = (2 * RANGE) / N;
  const stepMax = DROP_RATE * dTheta;
  let psi = -L.halfSpan - 0.4 * DEG;
  const pass = (dir) => {
    const out = new Float64Array(N + 1);
    for (let i = 0; i <= N; i++) {
      const theta = dir * (-RANGE + i * dTheta);
      const quads = stonesAt(forkAngle(theta));
      if (touching(quads, psi)) {
        // Unlocking: the sloped locking face pushes the wheel back a little (draw).
        let lo = 0, hi = 1.5 * DEG;
        for (let n = 0; n < 22; n++) {
          const mid = (lo + hi) / 2;
          if (touching(quads, psi - mid)) lo = mid;
          else hi = mid;
        }
        psi -= hi;
      } else {
        const sub = 8;
        let free = 0, hit = 0;
        for (let n = 1; n <= sub; n++) {
          if (touching(quads, psi + (stepMax * n) / sub)) { hit = (stepMax * n) / sub; break; }
          free = (stepMax * n) / sub;
        }
        if (hit) for (let n = 0; n < 16; n++) {
          const mid = (free + hit) / 2;
          if (touching(quads, psi + mid)) hit = mid;
          else free = mid;
        }
        psi += free;
      }
      out[dir > 0 ? i : N - i] = psi;
    }
    return out;
  };
  pass(1); pass(-1); pass(1); pass(-1); // settle
  const up = pass(1), down = pass(-1);
  const base = up[0];
  return { up: up.map((v) => v - base), down: down.map((v) => v - base), base: ((base % PITCH) + PITCH) % PITCH, advance: psi - base };
}

const look = (t, theta) => {
  const u = ((min(RANGE, max(-RANGE, theta)) + RANGE) / (2 * RANGE)) * N;
  const i = min(N - 1, floor(u));
  return t[i] + (t[i + 1] - t[i]) * (u - i);
};

/**
 * Pose for a time measured in vibrations. The balance crosses its rest position
 * at every whole number; even = turning counter-clockwise.
 * @returns balance, fork and escape-wheel angles in the working frame
 */
export function escapementAt(vib, amplitude = L.amplitude) {
  const n = floor((vib + 0.5) / 2);
  const local = vib - 2 * n; // -0.5 … 1.5
  const theta = amplitude * sin(PI * local);
  const psi = look(local < 0.5 ? TABLE.up : TABLE.down, theta);
  // Balance and fork are in contact like two gears, so they turn opposite ways.
  return { balance: -theta, fork: forkAngle(theta), wheel: TABLE.base + n * PITCH + psi };
}

/** Path of the roller jewel seen from the fork, used to cut the notch and horns. */
export function jewelPath(from = -70 * DEG, to = 70 * DEG, n = 90) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / n;
    const p = [L.forkToBalance - L.jewelRadius * cos(t), L.jewelRadius * sin(t)];
    return rot(p, -forkAngle(t));
  });
}
