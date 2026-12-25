/**
 * Studio: soft boxes for reflections, one shadow-casting key light, backdrop.
 * The whole studio turns with the camera around the vertical axis, as if the
 * viewer turned the watch in the hand. So front and back are lit equally well.
 */
import {
  Scene, PerspectiveCamera, WebGLRenderer, PMREMGenerator, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, BackSide, Color,
  DirectionalLight, PCFShadowMap, ACESFilmicToneMapping, SRGBColorSpace, DoubleSide, ShaderMaterial, Vector3, BufferGeometry, BufferAttribute,
} from 'three';
import { FOV } from '../app/framing.js';

function softboxScene() {
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(80, 32, 24), new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 d; void main(){ float h = d.y;
      vec3 low = vec3(0.13,0.15,0.14), mid = vec3(0.20,0.205,0.21), high = vec3(0.46,0.48,0.52);
      vec3 c = mix(low, mid, smoothstep(-0.55, 0.0, h));
      c = mix(c, high, smoothstep(0.05, 0.9, h));
      c *= 0.75 + 0.5 * smoothstep(-0.6, 0.9, d.z);
      gl_FragColor = vec4(c,1.0); }`,
  })));
  // Panels fade towards their edges, like light through cloth.
  const panel = (w, h, pos, k, tint = '#ffffff', soft = 0.16) => {
    const c = new Color(tint).multiplyScalar(k);
    const m = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
      side: DoubleSide, transparent: true, uniforms: { c: { value: c }, s: { value: soft } },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec2 u; uniform vec3 c; uniform float s; void main(){ vec2 e = smoothstep(vec2(0.0), vec2(s), u) * smoothstep(vec2(0.0), vec2(s), 1.0 - u);
        gl_FragColor = vec4(c * (0.8 + 0.4 * u.y), e.x * e.y); }`,
    }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(36, 24, [-26, 28, 24], 7.5, '#fff4e4'); // key, upper left front
  panel(10, 46, [38, 8, 14], 6.0, '#e8f0ff'); // tall strip, right
  panel(44, 7, [0, 42, -10], 6.0); // overhead bar
  panel(10, 34, [-40, 0, -14], 4.5, '#e6eeff'); // left strip
  panel(30, 14, [20, 16, -36], 5.0, '#fff2e0'); // behind right
  panel(46, 12, [4, -24, 36], 1.5, '#f4f7f2', 0.4); // low front fill
  panel(3, 40, [16, 6, 42], 5.0); // thin front line for crisp highlights
  panel(26, 34, [-8, 4, 50], 1.15, '#ffffff', 0.45); // dim front cloth
  return s;
}

const BACKDROP = {
  vertexShader: 'varying vec2 u; void main(){ u = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }',
  fragmentShader: `varying vec2 u; uniform vec3 inner, outer; uniform float aspect;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ vec2 p = (u - vec2(-0.18, 0.22)) * vec2(aspect > 1.0 ? aspect : 1.0, aspect > 1.0 ? 1.0 : 1.0 / aspect);
      float d = length(p) / 1.9; vec3 c = mix(inner, outer, smoothstep(0.0, 1.0, d));
      gl_FragColor = vec4(c + (h(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
      #include <colorspace_fragment>
    }`,
};

export function createStudio(canvas, { quality }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const tri = new BufferGeometry();
  tri.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const backdrop = new Mesh(tri, new ShaderMaterial({ ...BACKDROP, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { inner: { value: new Color('#5a6f66') }, outer: { value: new Color('#202e29') }, aspect: { value: 1 } } }));
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -1000;
  scene.add(backdrop);

  const pmrem = new PMREMGenerator(renderer);
  const env = softboxScene();
  scene.environment = pmrem.fromScene(env, 0.008, 0.1, 120, { size: 512 }).texture;
  scene.environmentIntensity = 0.9;
  env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  pmrem.dispose();

  const camera = new PerspectiveCamera(FOV, 1, 2, 2500);

  const key = new DirectionalLight('#fff1de', 2.0);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(quality.shadow);
  key.shadow.radius = 2.6;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.05;
  scene.add(key, key.target);
  const rim = new DirectionalLight('#dfe9ff', 0.8);
  scene.add(rim, rim.target);

  const centre = new Vector3(), dir = new Vector3(), Y = new Vector3(0, 1, 0), KEY = new Vector3(-0.46, 0.72, 0.58).normalize(), RIM = new Vector3(0.75, 0.35, -0.55).normalize();
  let radius = 30, turn = 0;
  const right = new Vector3(), up = new Vector3();
  /** Fit the shadow camera to a sphere. */
  const fitShadow = (c, r) => {
    centre.copy(c);
    radius = r;
    const s = key.shadow.camera;
    s.left = s.bottom = -r;
    s.right = s.top = r;
    s.near = r * 0.4;
    s.far = r * 5;
    key.shadow.normalBias = 0.03 + (5 * r) / key.shadow.mapSize.x;
    s.updateProjectionMatrix();
  };
  /** Turn the studio with the camera. */
  const follow = (target = centre, share = 1) => {
    let want = Math.atan2(camera.position.x - target.x, camera.position.z - target.z) * share;
    // Turn the short way, a little behind the camera.
    want = turn + Math.atan2(Math.sin(want - turn), Math.cos(want - turn));
    const a = (turn = want);
    scene.environmentRotation.y = a;
    // Move the shadow map in whole pixels, so that edges do not shimmer.
    dir.copy(KEY).applyAxisAngle(Y, a);
    right.crossVectors(Y, dir).normalize();
    up.crossVectors(dir, right);
    const px = (2 * radius) / key.shadow.mapSize.x, u = centre.dot(right), v = centre.dot(up);
    key.target.position.copy(centre).addScaledVector(right, Math.round(u / px) * px - u).addScaledVector(up, Math.round(v / px) * px - v);
    key.position.copy(key.target.position).addScaledVector(dir, radius * 2.5);
    rim.target.position.copy(centre);
    rim.position.copy(centre).addScaledVector(dir.copy(RIM).applyAxisAngle(Y, a), radius * 2.5);
    backdrop.material.uniforms.aspect.value = camera.aspect;
  };
  return { renderer, scene, camera, key, rim, backdrop, fitShadow, follow };
}
