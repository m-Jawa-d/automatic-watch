/** Builds the 3D objects of the watch and moves them to a pose. No DOM needed, so tests use it too. */
import { Group, Mesh, Vector3 } from 'three';
import { Builder } from '../core/geom3d.js';
import { PARTS } from '../parts/index.js';
import { STEM_Z } from '../spec.js';
import { sawLift } from '../mech/movement.js';

const { cos, sin } = Math;

function meshes(build, group, material) {
  const b = new Builder();
  build(b);
  for (const [mat, geo] of Object.entries(b.build())) {
    const m = new Mesh(geo, material(mat));
    m.userData.finish = mat;
    group.add(m);
  }
  if (b.lines) group.userData.lines = b.lines.filter((l) => !l.side);
}

export class Rig {
  /** @param material finish name → three material */
  constructor(material, { only, defer = false } = {}) {
    this.root = new Group();
    this.root.name = 'watch';
    this.parts = new Map();
    this.dynamic = [];
    this.material = material;
    if (!defer) for (const def of PARTS) if (!only || only(def)) this.parts.set(def.id, this.#make(def, material));
  }
  /** Build in small steps, so that the page can draw each part that is ready, in the given pose. */
  static async load(material, pose, onPart) {
    const rig = new Rig(material, { defer: true });
    let last = performance.now();
    for (let i = 0; i < PARTS.length; i++) {
      Builder.trace = true;
      const p = rig.#make(PARTS[i], material);
      Builder.trace = false;
      rig.parts.set(PARTS[i].id, p);
      onPart({ name: PARTS[i].name, lines: edges(p, pose), index: i + 1, total: PARTS.length });
      if (performance.now() - last > 32) {
        await new Promise((r) => setTimeout(r));
        last = performance.now();
      }
    }
    return rig;
  }

  #make(def, material) {
    const node = new Group(); // moved by assembly and exploded view
    node.name = def.id;
    node.userData.part = def.id;
    const body = new Group(); // moved by the mechanism
    if (def.build) meshes(def.build, body, material);
    node.add(body);
    const kids = (def.children ?? []).map((c) => {
      const g = new Group();
      g.name = `${def.id}.${c.key}`;
      if (c.build) meshes(c.build, g, material);
      if (c.dynamic) {
        const geo = c.dynamic.make();
        const m = new Mesh(geo, material(c.mat));
        m.userData.finish = c.mat;
        m.frustumCulled = false;
        g.add(m);
        this.dynamic.push({ ...c.dynamic, geo, last: NaN });
      }
      node.add(g);
      return { def: { home: def.home, ...c }, g };
    });
    this.root.add(node);
    return { def, node, body, kids };
  }

  /** Move every part to the pose given by Movement.pose(). */
  apply(pose, only) {
    pose.saw = sawLift(pose.windingPinion, pose.stem);
    for (const { def, body, kids } of this.parts.values()) {
      if (only && !only.has(def.id)) continue;
      place(body, def, pose);
      for (const k of kids) place(k.g, k.def, pose);
    }
    for (const d of this.dynamic) {
      const k = d.key(pose);
      if (Math.abs(k - d.last) < d.eps) continue;
      d.last = k;
      d.geo.write(d.path(pose));
    }
  }
}

/** Edges of a part where it stands in the finished watch, and forgets them. */
function edges({ def, body, kids }, pose) {
  const out = [], v = new Vector3();
  pose.saw ??= sawLift(pose.windingPinion, pose.stem);
  const take = (g, d) => {
    place(g, d, pose);
    g.updateMatrix();
    const own = g.userData.lines ?? [];
    delete g.userData.lines;
    if (d.dynamic) own.push({ finish: d.mat, pts: Float32Array.from(d.dynamic.path(pose).flatMap((p) => [p[0], p[1], 0])) });
    for (const { finish, pts } of own) {
      for (let i = 0; i < pts.length; i += 3) v.fromArray(pts, i).applyMatrix4(g.matrix).toArray(pts, i);
      out.push({ finish, pts });
    }
  };
  take(body, def);
  for (const k of kids) take(k.g, k.def);
  return out;
}

function place(obj, def, pose) {
  const d = def.drive;
  if (def.pivot) {
    const { at, turn, carrier, own } = def.pivot;
    const a = pose[carrier] + turn;
    obj.position.set(def.home[0] + at[0] * cos(a) - at[1] * sin(a), def.home[1] + at[0] * sin(a) + at[1] * cos(a), 0);
    obj.rotation.z = a + own(pose);
    return;
  }
  const angle = (d ? (typeof d === 'string' ? pose[d] : d(pose)) : 0) + (def.offset ?? 0);
  if (def.axis === 'x') {
    obj.position.set(def.slide ? def.slide(pose) : 0, 0, STEM_Z);
    obj.rotation.x = angle;
  } else {
    if (def.home) obj.position.set(def.home[0], def.home[1], 0);
    obj.rotation.z = angle;
  }
}
