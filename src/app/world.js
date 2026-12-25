/**
 * Everything in the 3D scene and its three arrangements: the finished watch
 * (optionally exploded), the parts on the mat, and any moment of the assembly.
 */
import { Group, Mesh, Matrix4, Quaternion, Vector3, Vector2, Raycaster, BufferGeometry, BufferAttribute, ShaderMaterial, Color, AdditiveBlending, GreaterDepth } from 'three';
import { createStudio } from '../scene/studio.js';
import { Materials, PATTERNED } from '../scene/materials.js';
import { Rig } from '../scene/rig.js';
import { makeBenchMeshes } from '../scene/bench.js';
import { restPoses } from '../modes/lay.js';
import { layoutMat } from '../modes/layout.js';
import { Assembly } from '../modes/assembly.js';
import { explodeOffset, DEPTH } from '../modes/explode.js';
import { Movement } from '../mech/movement.js';
import { PARTS, PART } from '../parts/index.js';
import { weigh } from '../core/weigh.js';
import { densityOf } from '../parts/facts.js';
import { makeLabels, measurer } from './labels.js';

const NO_SHADOW = new Set(['crystal', 'ink', 'lume', 'engraving', 'slotFloor', 'ruby', 'gasket', 'mainspring']);
/** Fully enclosed in the finished watch, so not worth drawing there. */
const ENCLOSED = ['mainspring', 'casebackGasket', 'crownGasket'];
/** Slow or wide swinging parts: a line to them follows the spot that was clicked. */
const FOLLOWED = /^(rotor|hourHand|minuteHand|secondsHand)$/;
const FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const ONE = new Vector3(1, 1, 1);
const smooth = (t) => t * t * (3 - 2 * t);

export class World {
  static async create(canvas, { lite, pose, onPart }) {
    const w = new World();
    w.lite = lite;
    w.studio = createStudio(canvas, { quality: { shadow: lite ? 1024 : 2048 } });
    w.materials = new Materials({ lite });
    w.rig = await Rig.load(w.materials.get, pose, onPart);
    w.studio.scene.add(w.rig.root);
    w.rig.root.matrixAutoUpdate = false;
    for (const p of w.rig.parts.values()) p.node.matrixAutoUpdate = false;
    w.rig.root.traverse((o) => { if (o.isMesh) shade(o); });
    w.table = new Group();
    w.table.visible = false;
    w.studio.scene.add(w.table);
    // State: bench 0 = watch in the air, 1 = on the mat; explode 0…1; t = assembly time.
    w.bench = 0;
    w.explode = 0;
    w.lean = 0; // 1 = the exploded stack stands upright (tall screens)
    w.onMat = false;
    w.t = 0;
    w.fused = null;
    w.#fuse();
    return w;
  }

  /** Lay the parts out again for a screen shape. */
  arrange({ aspect, text, maxWidth }) {
    const key = `${maxWidth ?? aspect.toFixed(1)}|${text}`;
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    if (!this.rest) {
      const pose = new Movement({ now: 36576, reserve: 0 }).pose();
      this.rig.apply(pose);
      this.rig.root.matrix.identity();
      for (const p of this.rig.parts.values()) p.node.matrix.identity();
      this.rest = restPoses(this.rig, (this.restPose = pose));
      this.sizes = new Map([...this.rest].map(([id, r]) => [id, { w: r.box.max.x - r.box.min.x, h: r.box.max.y - r.box.min.y }]));
    }
    this.layout = layoutMat({ defs: PARTS, sizes: this.sizes, text, aspect, maxWidth, measure: measurer(text) });
    this.assembly = new Assembly(this.rest, this.layout);
    if (this.handPose) this.assembly.straighten(this.restPose, this.handPose);
    for (const c of [...this.table.children]) { this.table.remove(c); c.traverse((o) => o.geometry?.dispose()); }
    const { mat, holder } = makeBenchMeshes(this.layout, this.rest, this.materials.get);
    mat.traverse((o) => { o.receiveShadow = true; });
    holder.traverse((o) => { o.receiveShadow = true; o.castShadow = !!o.isMesh; });
    this.labels = makeLabels(this.layout, this.studio.renderer.capabilities.getMaxAnisotropy());
    this.table.add(mat, holder, this.labels);
  }

  /** Put every part where it belongs for the current state. */
  place() {
    const { rig, table } = this;
    const k = smooth(this.bench);
    table.visible = this.bench > 0;
    table.quaternion.copy(FLAT);
    table.position.set(0, -170 * (1 - k) ** 1.5, 0);
    const together = !this.onMat && this.explode === 0;
    this.#showFused(together && !this.pieces);
    if (this.onMat) {
      table.updateMatrix();
      rig.root.matrix.copy(table.matrix);
      this.assembly.begin(this.t);
      for (const [id, p] of rig.parts) p.node.matrix.copy(this.assembly.matrix(id));
    } else {
      // Between standing free and lying on the holder.
      const end = this.assembly ? P.setFromMatrixPosition(this.assembly.work(this.assembly.end, M)) : P.set(0, 0, 0);
      const lean = this.lean * smooth(this.explode);
      Q.identity().slerp(FLAT, Math.max(k, lean));
      const shift = this.explode ? -((DEPTH.front + DEPTH.back) / 2) * smooth(this.explode) : 0;
      const at = V.set(end.x, end.z, -end.y).multiplyScalar(k).add(new Vector3(0, 0, shift).applyQuaternion(Q));
      at.y += Math.sin(Math.PI * k) * 10;
      rig.root.matrix.compose(at, Q, ONE);
      for (const [id, p] of rig.parts) {
        const o = explodeOffset(id, this.explode, OUT);
        p.node.matrix.makeTranslation(o.x, 0, o.z);
      }
    }
    rig.root.matrixWorldNeedsUpdate = true;
    for (const p of rig.parts.values()) p.node.matrixWorldNeedsUpdate = true;
  }

  pose(p) {
    this.rig.apply(p);
  }
  /** Call when the watch has stopped and before it is taken apart. */
  layHands(pose) {
    this.handPose = pose;
    this.assembly.straighten(this.restPose, pose);
  }

  // --- Fixed parts of the finished watch are drawn as one mesh per finish -------
  #fuse() {
    this.rig.apply(new Movement({ now: 36576 }).pose());
    const bins = new Map();
    this.fixed = [];
    for (const p of this.rig.parts.values()) {
      const { def, body, kids } = p;
      if (def.drive || def.slide || kids.length) continue;
      body.updateMatrix();
      const turned = body.position.lengthSq() + body.rotation.z ** 2 + body.rotation.x ** 2 > 1e-9;
      if (turned && body.children.some((m) => PATTERNED.has(m.userData.finish))) continue;
      this.fixed.push(p);
      for (const m of body.children) {
        const f = m.userData.finish;
        if (!bins.has(f)) bins.set(f, []);
        bins.get(f).push({ g: m.geometry, matrix: turned ? body.matrix.clone() : null });
      }
    }
    this.fused = new Group();
    for (const [f, list] of bins) {
      const m = new Mesh(merge(list), this.materials.get(f));
      m.userData.finish = f;
      shade(m);
      this.fused.add(m);
    }
    this.fused.visible = false;
    this.rig.root.add(this.fused);
  }
  #showFused(on) {
    if (this.fused.visible === on) return;
    this.fused.visible = on;
    for (const p of this.fixed) p.node.visible = !on;
    for (const id of ENCLOSED) this.rig.parts.get(id).node.visible = !on;
  }

  // --- Picking and highlight ----------------------------------------------------
  /** What lies under a screen point: { def, point }, or null. */
  pick(x, y, only) {
    const r = this.studio.renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.studio.camera);
    const nodes = [...this.rig.parts.values()].filter((p) => (only ? only.includes(p.def.id) : p.node.visible)).map((p) => p.node);
    this.rig.root.updateMatrixWorld();
    let glass = null;
    for (const h of ray.intersectObjects(nodes, true)) {
      let o = h.object;
      if (o.userData.glow) continue;
      const clear = o.userData.finish === 'crystal';
      while (o && !o.userData.part) o = o.parent;
      if (!o) continue;
      const hit = { def: PART[o.userData.part], point: h.point };
      if (!clear) return hit;
      glass ??= hit;
    }
    return glass;
  }
  highlight(id) {
    if (this.lit === id) return;
    this.lit = id;
    for (const g of this.glows ?? []) g.removeFromParent();
    this.glows = [];
    if (!id) return;
    const add = [];
    this.rig.parts.get(id).node.traverse((o) => o.isMesh && add.push(o));
    for (const o of add) {
      for (const material of [glow, behind]) {
        const g = new Mesh(o.geometry, material);
        g.userData.glow = true;
        g.frustumCulled = false;
        g.renderOrder = 5;
        o.parent.add(g);
        this.glows.push(g);
      }
    }
  }
  /** Centre of a part in world coordinates. */
  centreOf(id, out = new Vector3()) {
    const p = this.rig.parts.get(id), r = this.rest?.get(id);
    this.rig.root.updateMatrixWorld();
    if (!r) return out.setFromMatrixPosition(p.node.matrixWorld);
    return r.box.getCenter(out).applyQuaternion(Q.copy(r.q).invert()).applyMatrix4(p.node.matrixWorld);
  }

  /** Half the size of a part, in mm. */
  reachOf(id) {
    const { w, h } = this.sizes.get(id);
    return Math.min(w, h) / 2;
  }
  /** Size and weight of a part, for its label. */
  about(id) {
    this.known ??= new Map();
    if (!this.known.has(id)) {
      const { body, kids } = this.rig.parts.get(id), solids = [body, ...kids.map((k) => k.g)].flatMap((g) => g.children.filter((o) => o.isMesh && !o.userData.glow));
      this.known.set(id, { size: this.rest.get(id).box.getSize(new Vector3()), mass: weigh(solids, densityOf(id)).mass });
    }
    return this.known.get(id);
  }
  /**
   * A spot on a part that stays on it wherever the part goes. Read it with at().
   * @param point a point on the part, or nothing for the spot nearest to its middle
   */
  grip(id, point) {
    const { node, body } = this.rig.parts.get(id), frame = FOLLOWED.test(id) ? body : node;
    if (point) {
      this.rig.root.updateMatrixWorld();
      return { frame, spot: frame.worldToLocal(point.clone()) };
    }
    this.grips ??= new Map();
    if (!this.grips.has(id)) {
      this.rig.root.updateMatrixWorld();
      // Many parts are hollow in the middle, so look for the nearest place where there is metal.
      const mid = this.centreOf(id), v = new Vector3(), best = new Vector3();
      let least = Infinity;
      node.traverse((o) => {
        const p = o.isMesh && !o.userData.glow && o.geometry.attributes.position;
        for (let i = 0; p && i < p.count; i++) {
          const d = v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).distanceToSquared(mid);
          if (d < least) { least = d; best.copy(v); }
        }
      });
      this.grips.set(id, { frame, spot: frame.worldToLocal(best) });
    }
    return this.grips.get(id);
  }
  /** World position of a grip. */
  at({ frame, spot }, out = new Vector3()) {
    return out.copy(spot).applyMatrix4(frame.matrixWorld);
  }

  render() {
    this.studio.renderer.render(this.studio.scene, this.studio.camera);
  }
}

function shade(m) {
  const f = m.userData.finish;
  m.castShadow = !NO_SHADOW.has(f);
  m.receiveShadow = f !== 'crystal';
  if (f === 'crystal') m.renderOrder = 3;
}
function merge(list) {
  const nv = list.reduce((s, { g }) => s + g.attributes.position.count, 0), ni = list.reduce((s, { g }) => s + g.index.count, 0);
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let v = 0, i = 0;
  for (const { g, matrix } of list) {
    let P0 = g.attributes.position, N0 = g.attributes.normal;
    if (matrix) { P0 = P0.clone().applyMatrix4(matrix); N0 = N0.clone().transformDirection(matrix); }
    pos.set(P0.array, v * 3);
    nor.set(N0.array, v * 3);
    const a = g.index.array;
    for (let k = 0; k < a.length; k++) idx[i + k] = a[k] + v;
    v += P0.count;
    i += a.length;
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(pos, 3));
  out.setAttribute('normal', new BufferAttribute(nor, 3));
  out.setIndex(new BufferAttribute(idx, 1));
  return out;
}

const M = new Matrix4(), P = new Vector3(), Q = new Quaternion(), V = new Vector3(), OUT = { x: 0, z: 0 };
const ray = new Raycaster();
/** Warm light along the edges of the chosen part. */
const glow = new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  uniforms: { c: { value: new Color('#ffb648') }, k: { value: 1 } },
  vertexShader: 'varying vec3 n, e; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -p.xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'varying vec3 n, e; uniform vec3 c; uniform float k; void main(){ float f = 1.0 - abs(dot(normalize(n), normalize(e))); gl_FragColor = vec4(c * (0.16 + 0.85 * f * f) * k, 1.0); }',
});
/** The same light, faint, where other parts stand in front of it. */
const behind = glow.clone();
behind.depthFunc = GreaterDepth;
behind.uniforms.k.value = 0.7;
