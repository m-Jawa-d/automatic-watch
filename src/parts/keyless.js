/** Winding stem, hand-setting levers and the motion works under the dial. */
import * as Y from './layout.js';
import { screw, wheel, pinion } from './common.js';
import { MESH, FACE_MESH, TAU } from '../spec.js';
import { gear, wheelOf, pinionOf } from '../core/gears.js';
import { RibbonGeometry } from '../core/springs.js';
import { ONE_WAY_TEETH } from '../mech/movement.js';
import { bezier } from './movement.js';
import { leverAngle, yokeAngle, leverShift, armAngle, leverShape, yokeShape, armShape, ARM_ROOT, DETENT, DETENT_R, LEVER_STUD, YOKE_FINGER } from '../mech/levers.js';

const { C, S, M, K, circle, rect, capsule, union, poly, Z, KEYLESS: Q, STEM_Z, hypot } = Y;
const { cos, sin, atan2 } = Math;
const steel = 'steelPolished';

/** Shift of the sliding pinion: pushed in by the yoke when the crown is out, nudged by the sloped teeth when winding. */
export const slidingShift = (pull, saw) => Math.max(leverShift(pull), saw * Q.saw.h);
const lz = [-0.42, -0.2];

export const keyless = [
  {
    id: 'stem', name: 'Winding stem', group: 'Winding and setting', home: [0, 0], axis: 'x', drive: 'stem', slide: (p) => p.stemPull * Q.pull,
    info: 'The shaft between the crown and the movement. Its square section turns the sliding pinion. Pulling it out switches from winding to setting.',
    build(b) {
      b.axial((q) => {
        q.shaft(5.55, [[0.235, 6.42], [0.3, 6.5]], steel, { c: 0.05 });
        q.prism(rect(-0.29, -0.29, 0.29, 0.29).round(0.05, 0), 6.48, 8.95, { mat: steel });
        q.lathe([[0, 8.93], [0.46, 8.93], [0.46, 10.35], [0.5, 10.4], [0.5, 11.12], [0.28, 11.12], [0.28, 11.68], [0.5, 11.68], [0.5, 19.6], [0.4, 19.75], [0.4, 23.0], [0.34, 23.06], [0, 23.06]], { mat: steel });
      });
    },
  },
  {
    id: 'windingPinion', name: 'Winding pinion', group: 'Winding and setting', axis: 'x', drive: 'windingPinion',
    info: 'Runs free on the round part of the stem. Its sloped teeth are gripped by the sliding pinion when you wind, and it drives the crown wheel.',
    build(b) {
      b.axial((q) => {
        const g = gear({ z: FACE_MESH.windingCrown.pinion, m: FACE_MESH.windingCrown.m, ha: 0.72, hf: 1.25, slack: 0.16 });
        q.prism(g.diff(circle(0, 0, 0.475)), Q.winding[0], Q.winding[1], { mat: steel, bt: 0.04, bb: 0.04 });
        q.sawTeeth(steel, { n: ONE_WAY_TEETH, r0: Q.saw.r0, r1: Q.saw.r1, z: Q.saw.base, h: Q.saw.h, solid: Q.winding[0] + 0.02, side: -1, gap: 0.012 });
        q.lathe([[0.475, Q.winding[1] - 0.02], [0.8, Q.winding[1] - 0.02], [0.8, 10.0], [0.76, 10.04], [0.475, 10.04]], { mat: steel });
      });
    },
  },
  {
    id: 'slidingPinion', name: 'Sliding pinion', group: 'Winding and setting', axis: 'x', drive: 'stem', slide: (p) => -slidingShift(p.stemPull, p.saw),
    info: 'Slides on the square of the stem. One end winds through sloped one-way teeth. The other end meets the setting wheel when the crown is pulled out.',
    build(b) {
      b.axial((q) => {
        const bore = rect(-0.302, -0.302, 0.302, 0.302);
        const s = Q.saw;
        const body = (r) => circle(0, 0, r).diff(bore);
        q.prism(body(1.0), 7.56, 7.84, { mat: steel, bt: 0.03 });
        q.prism(body(0.6), 7.83, 8.27, { mat: steel });
        q.prism(body(1.0), 8.26, s.base + 0.005, { mat: steel, bb: 0.03 });
        q.sawTeeth(steel, { n: ONE_WAY_TEETH, r0: s.r0, r1: s.r1, z: s.base, h: s.h, solid: s.base - 0.02, side: 1 });
        const g = FACE_MESH.slidingSetting;
        q.faceTeeth(steel, { n: g.pinion, r0: 0.72, r1: 0.99, zBase: 7.57, zTip: Q.sliding[0] + 0.09, base: 0.125, tip: 0.055 });
      });
    },
  },
  {
    id: 'settingLever', name: 'Setting lever', group: 'Winding and setting', home: Q.leverPivot, drive: (p) => leverAngle(p.stemPull),
    info: 'Its stud sits in the groove of the stem. When the crown is pulled, it swings and pushes the yoke.',
    build(b) {
      const stud = LEVER_STUD;
      b.prism(leverShape, lz[0], lz[1], { mat: 'steelBrushed', side: steel, bevel: steel, bt: 0.03, bb: 0.02 });
      b.at(stud[0], stud[1], 0, (q) => q.shaft(-1.93, [[0.19, -0.41]], steel, { c: 0.03 }));
      b.at(DETENT[0], DETENT[1], 0, (q) => q.shaft(-0.21, [[DETENT_R, 0.17]], steel, { c: 0.02 }));
    },
  },
  {
    id: 'yoke', name: 'Yoke', group: 'Winding and setting', home: Q.yokePivot, drive: (p) => yokeAngle(slidingShift(p.stemPull, p.saw)),
    info: 'A lever whose finger sits in the groove of the sliding pinion and moves it along the stem.',
    build(b) {
      const f = YOKE_FINGER;
      b.prism(yokeShape, lz[0], lz[1], { mat: 'steelBrushed', side: steel, bevel: steel, bt: 0.03, bb: 0.02 });
      b.at(f[0], f[1], 0, (q) => q.shaft(-1.56, [[0.15, -0.41]], steel, { c: 0.03 }));
    },
  },
  {
    id: 'yokeSpring', name: 'Yoke spring', group: 'Winding and setting',
    info: 'Presses the yoke so that the sliding pinion returns to the winding pinion when the crown is pushed in.',
    build(b) {
      b.prism(circle(9.75, 5.85, 0.48).union(capsule([9.75, 5.85], [9.2, 5.95], 0.3, 0.14)).diff(circle(9.75, 5.85, 0.235)), -0.4, -0.2, { mat: steel, bt: 0.02 });
    },
    children: [{
      key: 'wire', mat: 'springSteel',
      dynamic: {
        make: () => new RibbonGeometry(yokeSpringPath(0), 0.05, -0.385, -0.215),
        path: (p) => yokeSpringPath(yokeAngle(slidingShift(p.stemPull, p.saw))), key: (p) => slidingShift(p.stemPull, p.saw), eps: 1e-3,
      },
    }],
  },
  {
    id: 'jumper', name: 'Setting-lever jumper', group: 'Winding and setting',
    info: 'A spring plate. A notch in its long arm clicks onto the setting lever and holds the crown in or out.',
    build(b) {
      const [sx, sy] = Q.jumperScrew;
      const plate = union(capsule(Q.jumperScrew, Q.yokePivot, 0.8, 0.62), capsule(Q.jumperScrew, Q.leverPivot, 0.8, 0.62), capsule(Q.jumperScrew, ARM_ROOT, 0.75, 0.3)).round(0, 0.6).diff(circle(sx, sy, 0.26));
      b.prism(plate, 0.02, 0.18, { mat: 'steelBrushed', side: steel, bevel: steel, bt: 0.04, bb: 0.01 });
    },
    children: [{
      key: 'arm', drive: (p) => armAngle(p.stemPull), home: ARM_ROOT,
      build: (b) => b.prism(armShape, 0.03, 0.17, { mat: steel, bt: 0.015, bb: 0.01 }),
    }],
  },
  { id: 'jumperScrew', name: 'Setting-lever jumper screw', group: 'Screws', home: Q.jumperScrew, screw: 1, info: 'Blued steel screw. It holds the jumper over the levers.', build: (b) => screw(b, { r: 0.52, h: 0.24, s: 0.225, len: 1.0, seat: 0.19, up: 1, slotAngle: 0.4 }) },
  {
    id: 'settingWheel', name: 'Setting wheel', group: 'Winding and setting', home: S, drive: 'setting',
    info: 'Joins the sliding pinion to the minute wheel, so the crown can move the hands.',
    build(b) {
      b.prism(gear(pinionOf(MESH.settingMinute)).diff(circle(0, 0, 0.315)), -1.45, 0.4, { mat: steel, bt: 0.03, bb: 0.03 });
    },
  },
];
export function yokeSpringPath(angle) {
  // The free end rests on the left edge of the yoke's long arm.
  const rel = [-0.335, -1.75 ];
  const c = cos(angle), s = sin(angle);
  const e = [Q.yokePivot[0] + rel[0] * c - rel[1] * s - 0.055, Q.yokePivot[1] + rel[0] * s + rel[1] * c];
  return bezier([9.3, 5.98], [7.4, 6.35], [6.35, 4.6], e, 44);
}

// --- Motion works ---------------------------------------------------------------
export const motionWorks = [
  {
    id: 'cannonPinion', name: 'Cannon pinion', group: 'Hand drive', home: C, drive: 'cannon',
    info: 'A tube held on the center arbor by friction. It carries the minute hand, and slips when you set the time.',
    build(b) {
      const g = gear(pinionOf(MESH.minuteCannon));
      b.prism(g.diff(circle(0, 0, 0.35)), Z.cannonTeeth[0], Z.cannonTeeth[1], { mat: steel, bt: 0.02, bb: 0.02 });
      b.lathe([[0.35, 0.13], [0.6, 0.13], [0.6, 0.535], [0.54, 0.56], [0.54, 2.7], [0.44, 2.76], [0.44, 3.12], [0.4, 3.15], [0.35, 3.15]], { mat: steel });
    },
  },
  {
    id: 'minuteWheel', name: 'Minute wheel and pinion', group: 'Hand drive', home: M, drive: 'minute',
    info: 'Slows the cannon pinion so that the hour hand turns 12 times slower than the minute hand.',
    build(b) {
      wheel(b, wheelOf(MESH.minuteCannon), Z.minuteWheel, { mat: 'brass', n: 4, hub: 0.75, rim: 0.36, width: 0.36, bore: 0.275 });
      pinion(b, pinionOf(MESH.hourMinute), Z.minutePinion, { bore: 0.275 });
    },
  },
  {
    id: 'hourWheel', name: 'Hour wheel', group: 'Hand drive', home: C, drive: 'hourWheel',
    info: 'Turns freely around the cannon pinion, once in 12 hours. Its tube carries the hour hand.',
    build(b) {
      wheel(b, wheelOf(MESH.hourMinute), Z.hourWheel, { mat: 'brass', n: 5, hub: 1.05, rim: 0.36, width: 0.36, bore: 0.56 });
      b.lathe([[0.555, 0.6], [0.9, 0.6], [0.9, 0.86], [0.76, 0.9], [0.76, 2.3], [0.68, 2.34], [0.68, 2.64], [0.555, 2.64]], { mat: 'brass' });
    },
  },
];
export { TAU, atan2, K };
