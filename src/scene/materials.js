/**
 * Surface finishes. Decorative patterns are computed in the shader from the
 * part's own coordinates in mm, so they stay sharp at any zoom and need no
 * image files. Patterns finer than a pixel fade out instead of flickering.
 */
import { MeshPhysicalMaterial, MeshStandardMaterial, Color, DoubleSide, FrontSide } from 'three';

const PATTERN = { geneva: 1, perlage: 2, sun: 3, circular: 4, snail: 5, linear: 6, round: 7, frost: 8, mat: 9 };

const COMMON = /* glsl */ `
varying vec3 vMm;
varying vec3 vFace;
uniform mat3 normalMatrix;
float hash1(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash1(i), hash1(i + 1.0), f); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
/* Streaks at two scales; px = size of a pixel in mm. */
float grain(float u, float freq, float px) {
  float a = 1.0 - smoothstep(0.3, 1.1, freq * px), b = 1.0 - smoothstep(0.3, 1.1, freq * 0.27 * px);
  return (noise1(u * freq) - 0.5) * a + (noise1(u * freq * 0.27 + 17.0) - 0.5) * 0.7 * b;
}
/* tilt: slope of the surface in local axes. across: local direction in which the micro-grooves vary. */
void finish(out vec3 tilt, out vec3 across, inout float rough, out float fade) {
  tilt = vec3(0.0); across = vec3(1.0, 0.0, 0.0); fade = 1.0;
  vec2 p = vMm.xy;
  float px = max(length(fwidth(vMm)) * 0.75, 1e-5);
#if FINISH == 1
  vec2 n = vec2(GRAIN_COS, GRAIN_SIN), d = vec2(-n.y, n.x);
  float w = 1.75, u = dot(p, n) / w, s = fract(u) - 0.5;
  float k = 1.0 - smoothstep(0.25, 0.8, px / w);
  float along = dot(p, d) + s * s * 1.1 + floor(u) * 13.7;
  float g = grain(along, 34.0, px);
  tilt = vec3(n * (s * 0.14 * k) + d * (g * 0.09), 0.0);
  across = vec3(d, 0.0);
  rough += smoothstep(0.44, 0.49, abs(s)) * 0.14 * k;
#elif FINISH == 2
  float pitch = 1.02, r = 0.74, best = -1e9; vec2 c = vec2(0.0);
  float row = floor(p.y / (pitch * 0.8));
  for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) {
    float rr = row + float(j), off = mod(rr, 2.0) * 0.5;
    float col = floor(p.x / pitch - off) + float(i);
    vec2 q = vec2((col + off) * pitch, rr * pitch * 0.8);
    float o = rr * 512.0 + col;
    if (length(p - q) < r && o > best) { best = o; c = q; }
  }
  vec2 v = p - c; float l = length(v) + 1e-4; vec2 e = v / l;
  float k = 1.0 - smoothstep(0.035, 0.2, px / pitch);
  fade = mix(0.25, 1.0, k);
  tilt = vec3(e * ((l / r - 0.5) * 0.02 + grain(l, 26.0, px) * 0.15) * k, 0.0);
  across = vec3(e, 0.0);
  rough += mix(0.10, smoothstep(0.86, 1.0, l / r) * 0.10, k);
#elif FINISH == 3
  float l = length(p) + 1e-4; vec2 e = p / l, t = vec2(-e.y, e.x);
  float a = atan(p.y, p.x);
  tilt = vec3(t * grain(a * 57.0, 3.2, px * 57.0 / l) * 0.12, 0.0);
  across = vec3(t, 0.0);
#elif FINISH == 4
  float l = length(p) + 1e-4; vec2 e = p / l;
  tilt = vec3(e * grain(l, 26.0, px) * 0.13, 0.0);
  across = vec3(e, 0.0);
#elif FINISH == 5
  float l = length(p) + 1e-4; vec2 e = p / l, t = vec2(-e.y, e.x);
  float a = atan(p.y, p.x);
  float side = step(SNAIL_R, l) * 2.0 - 1.0;
  float u = a * 57.0 + side * l * 26.0;
  vec2 gdir = normalize(t + e * side * 0.55);
  tilt = vec3(gdir * grain(u, 1.6, px * 57.0 / l) * 0.13, 0.0);
  across = vec3(gdir, 0.0);
  rough += smoothstep(0.05, 0.0, abs(l - SNAIL_R)) * 0.2;
#elif FINISH == 6
  tilt = vec3(0.0, grain(p.y + noise1(p.x * 0.35) * 0.05, 30.0, px) * 0.13, 0.0);
  across = vec3(0.0, 1.0, 0.0);
#elif FINISH == 7
  tilt = vec3(0.0, 0.0, grain(vMm.z + noise1(atan(p.y, p.x) * 5.0) * 0.03, 22.0, px) * 0.14);
  across = vec3(0.0, 0.0, 1.0);
#elif FINISH == 8
  float k = 1.0 - smoothstep(0.02, 0.09, px);
  tilt = vec3((noise2(p * 26.0) - 0.5), (noise2(p * 26.0 + 41.0) - 0.5), 0.0) * 0.10 * k;
#elif FINISH == 9
  float k = 1.0 - smoothstep(0.03, 0.14, px);
  tilt = vec3((noise2(p * 9.0) - 0.5), (noise2(p * 9.0 + 41.0) - 0.5), 0.0) * 0.12 * k;
#endif
}
#if FINISH == 9
/* Printed lines: every 5 mm, stronger every 50 mm. */
float lines(vec2 p, float step, float w) {
  vec2 px = fwidth(p) * 0.75 + 1e-6, d = abs(fract(p / step - 0.5) - 0.5) * step;
  vec2 a = (1.0 - smoothstep(vec2(w) - px, vec2(w) + px, d)) * min(vec2(1.0), w / px);
  return max(a.x, a.y);
}
#endif
`;

function decorate(m, pattern, { angle = 0, snail = 2.6, anisotropy = 0 } = {}) {
  const code = PATTERN[pattern];
  m.defines = { ...m.defines, FINISH: code, GRAIN_COS: Math.cos(angle).toFixed(5), GRAIN_SIN: Math.sin(angle).toFixed(5), SNAIL_R: snail.toFixed(3) };
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMm;\nvarying vec3 vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMm = position;\nvFace = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        #if FINISH == 9
          diffuseColor.rgb *= 0.94 + 0.12 * noise2(vMm.xy * 0.13);
          if (vFace.z > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.50, 0.44), max(lines(vMm.xy, 5.0, 0.03) * 0.13, lines(vMm.xy, 50.0, 0.06) * 0.24));
        #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec3 fTilt, fAcross; float fFade; finish(fTilt, fAcross, roughnessFactor, fFade);
        #if FINISH != 7
          // These patterns belong to flat faces, not to the walls between them.
          fTilt *= smoothstep(0.3, 0.7, abs(vFace.z));
          // Walls are turned or milled: their grooves run around the part.
          if (abs(vFace.z) < 0.5) fAcross = vec3(0.0, 0.0, 1.0);
        #endif`)
      .replace('#include <normal_fragment_begin>', `
        float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
        vec3 normal = normalize(vNormal);
        #ifdef DOUBLE_SIDED
          normal *= faceDirection;
        #endif
        vec3 nonPerturbedNormal = normal;
        vec3 localN = normalize(vFace);
        vec3 localT = fAcross - localN * dot(fAcross, localN);
        localT = length(localT) > 1e-3 ? normalize(localT) : normalize(cross(localN, vec3(0.31, 0.57, 0.76)));
        vec3 gT = normalize(normalMatrix * localT);
        normal = normalize(normal - normalMatrix * (fTilt - localN * dot(fTilt, localN)));
        gT = normalize(gT - normal * dot(gT, normal));
        mat3 tbn = mat3(gT, cross(normal, gT), normal);`)
      .replace('#include <normal_fragment_maps>', '');
    if (anisotropy) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.anisotropyT = tbn[0];
        material.anisotropyB = tbn[1];
        material.anisotropy *= fFade;
        material.alphaT = mix(pow2(material.roughness), 1.0, pow2(material.anisotropy));`);
  };
  m.customProgramCacheKey = () => `${pattern}|${angle}|${snail}|${anisotropy}`;
  return m;
}

const metal = (color, roughness, extra = {}) => ({ color, roughness, metalness: 1, ...extra });
const STEEL = '#cfd2d8', RHODIUM = '#d6d8dd', GOLD = '#eebb62', BRASS = '#e3b565';

/** Finish name → recipe. `p` pattern, `a` anisotropy, others are material settings. */
const RECIPES = {
  plate: { ...metal('#b4b7bd', 0.37), p: 'perlage', a: 0.58 },
  plateSide: metal('#8f9197', 0.42),
  plateBevel: metal(RHODIUM, 0.12),
  geneva: { ...metal(RHODIUM, 0.3), p: 'geneva', a: 0.5, angle: Math.PI / 4 },
  bridgeUnder: { ...metal('#b9bcc2', 0.34), p: 'linear', a: 0.5 },
  bridgeSide: metal('#a5a8ae', 0.36),
  bevel: metal('#eceef2', 0.07),
  steelPolished: metal(STEEL, 0.13),
  steelBrushed: { ...metal(STEEL, 0.26), p: 'linear', a: 0.6 },
  steelSun: { ...metal(STEEL, 0.24), p: 'sun', a: 0.6 },
  steelSnail: { ...metal(STEEL, 0.24), p: 'snail', a: 0.7 },
  springSteel: metal('#b9bfca', 0.2),
  hairspring: metal('#8fa6d8', 0.22),
  mainspring: metal('#aeb4bd', 0.2),
  brass: { ...metal(BRASS, 0.26), p: 'circular', a: 0.55 },
  goldPolished: metal(GOLD, 0.11),
  blueSteel: metal('#2a4fc4', 0.2),
  slotFloor: metal('#101c46', 0.5),
  engraving: { color: '#2b2d31', roughness: 0.65, metalness: 0.4 },
  ruby: { color: '#a30a2c', roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, emissive: '#260008', physical: true },
  rotor: { ...metal('#c2c5cb', 0.26), p: 'circular', a: 0.6 },
  tungsten: { ...metal('#8a8d94', 0.3), p: 'circular', a: 0.5 },
  dial: { ...metal('#e9eaec', 0.5, { metalness: 0.55 }), p: 'frost' },
  dialEdge: metal('#f0f1f3', 0.16),
  ink: { color: '#14203f', roughness: 0.5, metalness: 0.1 },
  lume: { color: '#eef2e4', roughness: 0.75, metalness: 0, emissive: '#1a1f16' },
  casePolished: metal('#d3d5da', 0.08),
  caseBrushed: { ...metal('#c4c7cc', 0.28), p: 'round', a: 0.65 },
  caseBrushedTop: { ...metal('#c4c7cc', 0.28), p: 'linear', a: 0.6 },
  caseSun: { ...metal('#c4c7cc', 0.27), p: 'circular', a: 0.65 },
  caseInner: metal('#9a9da3', 0.4),
  rehaut: { ...metal('#c9ccd2', 0.24), p: 'round', a: 0.5 },
  gasket: { color: '#17181a', roughness: 0.75, metalness: 0 },
  mat: { color: '#2c4037', roughness: 0.86, metalness: 0, p: 'mat' },
  matSide: { color: '#22332c', roughness: 0.9, metalness: 0 },
  holder: { ...metal('#777b80', 0.34), p: 'round', a: 0.5 },
  crystal: { color: '#ffffff', roughness: 0.02, metalness: 0, glass: true },
};

export const PATTERNED = new Set(Object.keys(RECIPES).filter((k) => RECIPES[k].p));

export class Materials {
  #cache = new Map();
  /** @param opts.lite skips anisotropic shading on weak devices */
  constructor({ lite = false } = {}) {
    this.lite = lite;
    this.get = (name) => {
      let m = this.#cache.get(name);
      if (!m) this.#cache.set(name, (m = this.#make(name)));
      return m;
    };
  }
  #make(name) {
    const r = RECIPES[name];
    if (!r) throw new Error(`Unknown finish: ${name}`);
    const { p, a = 0, angle, glass, physical, ...base } = r;
    const aniso = this.lite ? 0 : a;
    if (glass) {
      const m = new MeshPhysicalMaterial({ ...base, transparent: true, opacity: 0.055, envMapIntensity: 1.1, depthWrite: false, side: FrontSide, ior: 1.77, specularIntensity: 1 });
      m.name = name;
      return m;
    }
    const m = physical && !this.lite ? new MeshPhysicalMaterial(base) : aniso ? new MeshPhysicalMaterial({ ...base, anisotropy: aniso }) : new MeshStandardMaterial(stripPhysical(base));
    m.name = name;
    if (p) decorate(m, p, { angle, anisotropy: aniso });
    return m;
  }
  all() {
    return [...this.#cache.values()];
  }
}
function stripPhysical({ clearcoat, clearcoatRoughness, ...rest }) {
  return rest;
}
export { Color, DoubleSide };
