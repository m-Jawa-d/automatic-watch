/** Studio: soft boxes for reflections, one shadow-casting key light, backdrop. */
import {
  Scene, PerspectiveCamera, WebGLRenderer, PMREMGenerator, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, BackSide, Color,
  DirectionalLight, PCFShadowMap, ACESFilmicToneMapping, SRGBColorSpace, DoubleSide, ShaderMaterial, Vector3,
} from 'three';

function softboxScene() {
  const s = new Scene();
  const dome = new Mesh(new SphereGeometry(60, 32, 24), new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 d; void main(){ float h = d.y*0.5+0.5;
      vec3 c = mix(vec3(0.045,0.047,0.052), vec3(0.42,0.45,0.50), smoothstep(0.25,0.95,h));
      c += vec3(0.16,0.14,0.12) * smoothstep(0.5,0.0,abs(h-0.42)*4.0) * 0.6;
      gl_FragColor = vec4(c,1.0); }`,
  }));
  s.add(dome);
  const panel = (w, h, pos, k, tint = '#ffffff') => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(34, 20, [-22, 26, 24], 7.5, '#fff6ea'); // key, upper left front
  panel(12, 40, [36, 6, 16], 5.0, '#eaf1ff'); // tall strip, right
  panel(40, 7, [0, 38, -12], 6.5); // overhead bar
  panel(10, 26, [-34, 0, -22], 4.0, '#e9f0ff'); // rear left
  panel(26, 12, [18, 14, -34], 5.0, '#fff4e6'); // rear right
  panel(50, 5, [0, -20, 34], 0.9, '#ffffff'); // low front fill
  panel(2.2, 46, [14, 10, 42], 4.0); // thin front line for crisp highlights
  return s;
}

export function createStudio(canvas, { quality }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color('#b9bdc3');
  const pmrem = new PMREMGenerator(renderer);
  const env = softboxScene();
  scene.environment = pmrem.fromScene(env, 0.012, 0.1, 100).texture;
  scene.environmentIntensity = 0.95;
  env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  pmrem.dispose();

  const camera = new PerspectiveCamera(26, 1, 2, 2500);

  const key = new DirectionalLight('#fff3e2', 2.3);
  key.position.set(-60, 110, 90);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(quality.shadow);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.05;
  scene.add(key, key.target);
  const rim = new DirectionalLight('#dfe9ff', 0.9);
  rim.position.set(70, 40, -60);
  scene.add(rim);

  /** Fit the shadow camera to a sphere. */
  const fitShadow = (centre, r) => {
    const c = key.shadow.camera;
    const dir = new Vector3(-0.42, 0.78, 0.5).normalize();
    key.target.position.copy(centre);
    key.position.copy(centre).addScaledVector(dir, r * 2.5);
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = r * 0.4;
    c.far = r * 5;
    c.updateProjectionMatrix();
    key.target.updateMatrixWorld();
  };
  return { renderer, scene, camera, key, rim, fitShadow };
}
