/**
 * How each part rests on the watchmaker's mat.
 *
 * up: which way of the watch points up while the part lies there:
 *     'dial' (+z), 'back' (-z) or 'crown' (+x, for round parts of the stem line).
 * sink: height (in watch z) of the face that rests on the mat. Everything beyond
 *     it, such as an arbor or a screw thread, stands in a hole in the mat.
 */
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';

const { PI, max, hypot } = Math;
const BACK = {
  trainBridge: 0, barrelBridge: 0, balanceCock: 0, palletBridge: 0, autoLower: 0, autoUpper: 0,
  centerWheel: -1.08, escapeWheel: -1.15, palletFork: -1.1, hairspring: 0, upperShock: 0, regulator: 0, studCarrier: 0,
  barrel: 0, barrelCover: 0, barrelArbor: 0, mainspring: 0, ratchetWheel: 0, click: 0, clickSpring: 0, crownWheel: 0,
  rotor: 0, rotorBearing: 0, settingLever: 0, yoke: 0, clamp1: 0, clamp2: 0, caseback: 0, casebackCrystal: 0,
};
const DIAL = { thirdWheel: -2.25, fourthWheel: -2.85, balanceWheel: -2.95, drivingWheel: -5.21, reductionWheel: -5.53, reverserA: -5.87, reverserB: -5.87 };
const CROWN = ['windingPinion', 'slidingPinion', 'crown', 'crownGasket', 'caseTube'];
const STRAIGHT = new Set(['hourHand', 'minuteHand', 'secondsHand']);
const JEWEL_BACK = /^(trainJewel|barrelBridgeJewel|autoUpperJewel|palletJewel)/;

export function restOf(def) {
  const id = def.id;
  if (def.screw) return { up: def.screw > 0 ? 'dial' : 'back', sink: 'head' };
  if (CROWN.includes(id)) return { up: 'crown' };
  if (JEWEL_BACK.test(id)) return { up: 'back' };
  if (id in BACK) return { up: 'back', sink: BACK[id] || undefined };
  return { up: 'dial', sink: DIAL[id] };
}

const UP = {
  dial: new Quaternion(),
  back: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), PI),
  crown: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -PI / 2),
};
const Z = new Vector3(0, 0, 1);

/**
 * Work out the resting pose of every part from its real geometry.
 * @returns Map id → { q, box, foot, holes } where `box` is measured after turning by q,
 *   `foot` is the height that touches the mat, and holes are {x, y, r} in the turned frame.
 */
export function restPoses(rig, pose) {
  const out = new Map();
  const v = new Vector3(), m = new Matrix4();
  rig.root.updateMatrixWorld(true);
  const rootInv = new Matrix4().copy(rig.root.matrixWorld).invert();
  for (const [id, part] of rig.parts) {
    const { def } = part;
    const rest = restOf(def);
    const spin = new Quaternion();
    if (STRAIGHT.has(id)) spin.setFromAxisAngle(Z, -pose[def.drive]);
    if (def.turn !== undefined) spin.setFromAxisAngle(Z, PI / 2 - def.turn);
    const q = UP[rest.up].clone().multiply(spin);
    const box = new Box3();
    const pts = [];
    const nodeInv = new Matrix4().copy(part.node.matrixWorld).invert();
    part.node.traverse((o) => {
      if (!o.isMesh) return;
      m.multiplyMatrices(nodeInv, o.matrixWorld);
      const p = o.geometry.attributes.position;
      const n = o.geometry.index && o.geometry.userData.ribbon ? p.count : p.count;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m).applyQuaternion(q);
        box.expandByPoint(v);
        if (rest.sink !== undefined) pts.push(v.x, v.y, v.z);
      }
    });
    let foot = box.min.z;
    const holes = [];
    if (rest.sink !== undefined) {
      foot = rest.sink === 'head' ? headFoot(pts, box) : rest.up === 'back' ? -rest.sink : rest.sink;
      // Everything below the resting face goes in one round hole.
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      const low = [];
      for (let i = 0; i < pts.length; i += 3) if (pts[i + 2] < foot - 0.02) {
        low.push(i);
        x0 = Math.min(x0, pts[i]); x1 = max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = max(y1, pts[i + 1]);
      }
      if (low.length) {
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        const r = low.reduce((s, i) => max(s, hypot(pts[i] - cx, pts[i + 1] - cy)), 0);
        holes.push({ x: cx, y: cy, r: r + 0.14 });
      }
    }
    out.set(id, { q, box, foot, holes });
  }
  void rootInv;
  return out;
}
/** Underside of a screw head: the lowest height at which the screw is still wide. */
function headFoot(pts, box) {
  const cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2, R = (box.max.x - box.min.x) / 2;
  let z = box.max.z;
  for (let i = 0; i < pts.length; i += 3) if (hypot(pts[i] - cx, pts[i + 1] - cy) > R * 0.9 && pts[i + 2] < z) z = pts[i + 2];
  return z;
}
