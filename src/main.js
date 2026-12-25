import { Vector3, Group } from 'three';
import { createStudio } from './scene/studio.js';
import { Materials } from './scene/materials.js';
import { Rig } from './scene/rig.js';
import { Movement } from './mech/movement.js';

const studio = createStudio(document.getElementById('view'), { quality: { shadow: 2048 } });
const mats = new Materials();
const rig = new Rig(mats.get);
const m = new Movement({ now: 36576.3 });
const stage = new Group();
stage.add(rig.root);
studio.scene.add(stage);
rig.root.traverse((o) => { if (o.isMesh) { const g = o.userData.finish === 'crystal'; o.castShadow = !g; o.receiveShadow = !g; } });
studio.fitShadow(new Vector3(), 30);
window.__dev = {
  shot({ eye = [0, 0, 80], at = [0, 0, 0], up = [0, 1, 0], hide = [], show = null, now, fov = 26, pull = 0 }) {
    if (now !== undefined) m.now = now;
    m.stemPull = pull;
    rig.apply(m.pose());
    for (const [id, p] of rig.parts) p.node.visible = show ? show.includes(id) : !hide.some((h) => id === h || p.def.group === h);
    const r = studio.renderer, c = studio.camera;
    r.setPixelRatio(1);
    r.setSize(innerWidth, innerHeight, false);
    c.fov = fov; c.aspect = innerWidth / innerHeight; c.up.set(...up); c.position.set(...eye); c.lookAt(...at); c.updateProjectionMatrix();
    studio.follow(new Vector3(...at));
    r.render(studio.scene, c);
    return r.info.render;
  },
};
window.__ready = true;
