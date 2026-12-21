/**
 * =====================================================================
 * VELOZAAR · terrain.js
 * Ground (with valley rows for aqueducts), road, water shader, overlay grids,
 * parallax skylines and the scrolling edge dressings (balustrades, neon rails).
 * =====================================================================
 */
import { buildBundle, box, cyl, cone, ball, loft } from './geo-kit.js';
import { rngFrom } from './textures.js';
import { EDGE_TILE, edgeTile } from './props.js';
import { aqueductProfile, AQ_DEPTH, AQ_HALF, AQ_RAMP, AQ_TROUGH, RIVER_HALF } from './structures.js';
const THREE = window.THREE;

/* ---------------------------- REALISTIC 3D RIVER / WATER SHADER ---------------------------- */
const _gf = n => (Number.isInteger(n) ? `${n}.0` : String(n));
export const WATER_VERT = `
uniform float uTime; uniform float uScroll; uniform float uHalfW; uniform float uAq0; uniform float uAq1; uniform float uDetail;
varying vec3 vWorld; varying float vDepth; varying float vWaveH;
#define AQ_HALF ${_gf(AQ_HALF)}
#define AQ_RAMP ${_gf(AQ_RAMP)}
#define AQ_TROUGH ${_gf(AQ_TROUGH)}
float aqP(float zr) { float a = abs(zr); if (a >= AQ_HALF) return 0.0; if (a <= AQ_HALF - AQ_RAMP) return 1.0; float t = (AQ_HALF - a) / AQ_RAMP; return t * t * (3.0 - 2.0 * t); }
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float p = max(aqP(wp.z - uAq0), aqP(wp.z - uAq1));
  float lim = mix(uHalfW, AQ_TROUGH, p);
  float shoreDist = max(0.0, lim - abs(wp.x));
  float calm = smoothstep(0.0, 9.0, shoreDist) * (1.0 - p * 0.65);
  vec2 q = vec2(wp.x, wp.z - uScroll);
  float w = 0.0;
  w += sin(dot(q, vec2(0.16, 0.34)) - uTime * 2.1) * 0.16;
  w += sin(dot(q, vec2(-0.26, 0.22)) - uTime * 2.75) * 0.11;
  if (uDetail > 0.5) {
    w += sin(dot(q, vec2(0.42, -0.18)) - uTime * 3.4) * 0.06;
    w += cos(dot(q, vec2(-0.12, 0.58)) - uTime * 1.65) * 0.07;
  }
  // Gently upward-biased swells so the river always looks full and high
  float h = (w + 0.06) * calm;
  wp.y += h;
  vWorld = wp.xyz;
  vWaveH = h;
  vec4 mv = viewMatrix * wp;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

export const WATER_FRAG = `
uniform float uTime; uniform float uScroll; uniform float uDetail; uniform float uHalfW; uniform float uFogD; uniform float uSunI;
uniform float uAq0; uniform float uAq1; uniform float uWet; uniform float uNight; uniform float uPlayerX; uniform float uWake; uniform float uSpeed;
uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uFogCol; uniform vec3 uAccent;
varying vec3 vWorld; varying float vDepth; varying float vWaveH;
#define AQ_HALF ${_gf(AQ_HALF)}
#define AQ_RAMP ${_gf(AQ_RAMP)}
#define AQ_TROUGH ${_gf(AQ_TROUGH)}

float aqP(float zr) {
  float a = abs(zr);
  if (a >= AQ_HALF) return 0.0;
  if (a <= AQ_HALF - AQ_RAMP) return 1.0;
  float t = (AQ_HALF - a) / AQ_RAMP;
  return t * t * (3.0 - 2.0 * t);
}
float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(13.1, 7.7);
    a *= 0.5;
  }
  return v;
}

/* Layered multi-scale flowing river normals (distance-attenuated to avoid horizon sparkle aliasing) */
vec3 waterNormal(vec2 q, float t, float distFade) {
  vec2 g = vec2(0.0);
  // Primary downstream swells
  { vec2 d = normalize(vec2(0.22, 0.97)); float k = 0.36; float a = 0.24; g += d * (k * a * cos(dot(d, q) * k - t * 2.05)); }
  { vec2 d = normalize(vec2(-0.55, 0.83)); float k = 0.62; float a = 0.16; g += d * (k * a * cos(dot(d, q) * k - t * 2.65)); }
  // Mid-scale cross-chop
  if (uDetail > 0.5) {
    { vec2 d = normalize(vec2(0.84, 0.54)); float k = 1.25; float a = 0.075; g += d * (k * a * cos(dot(d, q) * k - t * 3.1)) * distFade; }
    { vec2 d = normalize(vec2(-0.34, -0.94)); float k = 1.95; float a = 0.048; g += d * (k * a * cos(dot(d, q) * k - t * 3.8)) * distFade; }
  }
  // Fine capillary shimmer ripples (dual scrolling noise gradient)
  if (uDetail > 1.0) {
    vec2 p1 = q * 0.52 + vec2(t * 0.38, -t * 0.62);
    vec2 p2 = q * 0.95 + vec2(-t * 0.52, -t * 0.88);
    float n1 = noise(p1), n2 = noise(p2);
    float n1x = noise(p1 + vec2(0.18, 0.0)) - n1;
    float n1y = noise(p1 + vec2(0.0, 0.18)) - n1;
    float n2x = noise(p2 + vec2(0.14, 0.0)) - n2;
    float n2y = noise(p2 + vec2(0.0, 0.14)) - n2;
    g += (vec2(n1x, n1y) * 0.72 + vec2(n2x, n2y) * 0.45) * distFade;
  }
  return normalize(vec3(-g.x, 1.0, -g.y));
}

/* Underwater sunlit caustics pattern */
float caustics(vec2 q, float t) {
  vec2 p1 = q * 0.24 + vec2(t * 0.16, -t * 0.28);
  vec2 p2 = q * 0.31 + vec2(-t * 0.21, -t * 0.19);
  float c1 = abs(noise(p1) * 2.0 - 1.0);
  float c2 = abs(noise(p2) * 2.0 - 1.0);
  return pow(1.0 - min(c1, c2), 3.2);
}

void main() {
  float p = max(aqP(vWorld.z - uAq0), aqP(vWorld.z - uAq1));
  float baseLim = mix(uHalfW, AQ_TROUGH, p);
  // Subtle organic meandering shoreline outside stone aqueduct walls
  vec2 qFlow = vec2(vWorld.x, vWorld.z - uScroll);
  float shoreWobble = (1.0 - p) * smoothstep(20.0, 60.0, uHalfW) * (noise(vec2(qFlow.y * 0.025, 1.7)) - 0.5) * 3.8;
  float lim = baseLim + shoreWobble;
  float ax = abs(vWorld.x);
  if (ax > lim + 0.35) discard;

  float shoreDist = max(0.0, lim - ax);
  float distFade = exp(-vDepth * 0.0042);

  // Flowing river coordinate (downstream current slightly faster in mid-channel than at banks)
  float channelFlow = 0.65 + 0.35 * smoothstep(0.0, 18.0, shoreDist);
  vec2 q = vec2(vWorld.x, vWorld.z - uScroll * 1.0 - uTime * 2.2 * channelFlow);

  vec3 N = waterNormal(q, uTime, distFade);

  // Raindrop impact rings across the water surface when raining
  float rainRing = 0.0;
  if (uWet > 0.05 && uDetail > 0.5) {
    vec2 rcell = floor(qFlow * 0.38);
    vec2 rf = fract(qFlow * 0.38) - 0.5;
    float rph = fract(uTime * 1.6 + hash21(rcell));
    float rrad = rph * 0.44;
    rainRing = smoothstep(0.06, 0.0, abs(length(rf) - rrad)) * (1.0 - rph) * uWet * distFade;
    N = normalize(N + vec3(rf.x, 0.0, rf.y) * rainRing * 1.4);
  }

  // Player boat Kelvin V-wake + turbulent churned prop-wash trail
  float wakeFoam = 0.0;
  if (uWake > 0.02 && vWorld.z > -3.5 && vWorld.z < 75.0) {
    float dz = vWorld.z + 2.2;
    float dx = abs(vWorld.x - uPlayerX);
    float spK = clamp(uSpeed / 55.0, 0.25, 1.35);
    float armX = 0.95 + dz * 0.26;
    float armBand = exp(-pow((dx - armX) / (0.65 + dz * 0.045), 2.0));
    float wakeNoise = 0.55 + 0.45 * noise(vec2(dx * 1.2, qFlow.y * 0.42 - uTime * 3.5));
    float armFade = smoothstep(0.0, 2.2, dz) * exp(-dz * 0.048);
    // Center white aerated prop-wash jet
    float propWash = exp(-pow(dx / (0.85 + dz * 0.032), 2.0)) * exp(-dz * 0.085) * (0.45 + 0.55 * noise(vec2(vWorld.x * 1.8, qFlow.y * 0.75)));
    // Perturb normals along wake arms for realistic glossy V-ripple reflection
    float armSlope = sign(vWorld.x - uPlayerX) * armBand * armFade * uWake * spK * 0.55;
    N = normalize(N + vec3(armSlope, 0.0, armBand * armFade * 0.22));
    wakeFoam = clamp((armBand * 0.62 * wakeNoise + propWash * 0.72) * armFade * uWake * spK, 0.0, 0.92);
  }

  vec3 V = normalize(cameraPosition - vWorld);
  float ndotv = max(dot(N, V), 0.001);
  // Physical Schlick Fresnel (water IOR ~1.333 => F0 = 0.02)
  float fres = 0.02 + 0.98 * pow(1.0 - ndotv, 4.6);

  // Depth-based Beer-Lambert water absorption (translucent sunlit shallows -> deep rich channel)
  float depthK = smoothstep(0.0, 15.0, shoreDist);
  float bedVar = fbm(q * 0.055);
  vec3 waterBody = mix(uShallow * 1.12, uDeep * 0.88, clamp(depthK * 0.82 + bedVar * 0.24 - 0.12, 0.0, 1.0));

  // Underwater caustics shining through shallow river edges
  float caust = caustics(q, uTime) * (1.0 - depthK * 0.72) * (0.22 + 0.78 * (1.0 - uNight)) * distFade;
  waterBody += mix(uShallow, vec3(0.85, 0.98, 1.0), 0.45) * caust * 0.36;

  // Subsurface scattering (translucent emerald/aqua wave crests catching light)
  vec3 L = normalize(uSunDir);
  float sss = pow(clamp(dot(V, -L + N * 0.65), 0.0, 1.0), 3.0) * smoothstep(-0.08, 0.32, vWaveH) * (0.45 + 0.55 * uSunI);
  waterBody += mix(uShallow, vec3(0.22, 0.92, 0.86), 0.55) * sss * 0.38;

  // Sky & horizon reflection with curved zenith gradient + subtle cloud bands
  vec3 R = reflect(-V, N);
  float rUp = clamp(R.y, 0.0, 1.0);
  vec3 skyRefl = mix(uHor * 1.06, uTop * 0.96, pow(rUp, 0.65));
  float reflCloud = smoothstep(0.54, 0.82, fbm(R.xz / (rUp + 0.22) * 0.9 + vec2(0.0, uTime * 0.015)));
  skyRefl = mix(skyRefl, mix(uHor, vec3(1.0), 0.35), reflCloud * 0.16 * (1.0 - uNight * 0.6));

  // Subtle bankside / neon ambient shimmer reflected near edges at night
  float bankGlow = exp(-shoreDist * 0.12) * (0.18 + 0.45 * uNight) * (0.65 + 0.35 * sin(qFlow.y * 0.09));
  skyRefl += uAccent * bankGlow * 0.38;

  vec3 col = mix(waterBody, skyRefl, clamp(fres * 0.88 + 0.06, 0.0, 0.94));

  // Dual-lobe sun/moon specular glitter path (broad glossy sheen + sparkling wave-facet highlights)
  vec3 H = normalize(L + V);
  float ndoth = max(dot(N, H), 0.0);
  float specBroad = pow(ndoth, 28.0) * 0.22;
  float specSharp = pow(ndoth, 220.0) * 1.45;
  col += uSunCol * (specBroad + specSharp) * uSunI * (0.65 + 0.35 * distFade);

  // Raindrop ring highlight
  col += mix(uHor, vec3(0.92, 0.97, 1.0), 0.5) * rainRing * 0.28;

  // Organic multi-octave shoreline surf foam + gentle wave-crest whitecaps + boat V-wake foam
  float foamTex = fbm(vec2(q.x * 0.48, q.y * 0.26 + uTime * 0.18));
  float shoreWave = 0.5 + 0.5 * sin(uTime * 2.2 - shoreDist * 1.3 + foamTex * 4.5);
  float shoreFoam = smoothstep(3.4, 0.15, shoreDist) * smoothstep(0.32, 0.72, foamTex * 0.75 + shoreWave * 0.35) * 0.72;
  // Crisp thin foam kiss right at the waterline
  shoreFoam = max(shoreFoam, smoothstep(0.85, 0.05, shoreDist) * (0.45 + 0.45 * foamTex));
  // Subtle natural foam streaks in fast center current & wave peaks
  float crestFoam = smoothstep(0.24, 0.46, vWaveH + foamTex * 0.16) * smoothstep(0.62, 0.88, foamTex) * 0.26 * distFade;
  float totalFoam = clamp(shoreFoam + crestFoam + wakeFoam, 0.0, 0.94);
  vec3 foamCol = mix(uHor * 0.85 + vec3(0.25), vec3(0.96, 0.99, 1.0), 0.62 - uNight * 0.25);
  col = mix(col, foamCol, totalFoam);

  // Soft-knee highlight compression so glare stays cinematic
  col = col / (1.0 + col * 0.22);

  // Distance atmospheric fog
  float fogF = 1.0 - exp(-uFogD * uFogD * vDepth * vDepth);
  col = mix(col, uFogCol, clamp(fogF, 0.0, 1.0));

  // Soft shoreline alpha feathering (seamless blend into wet pebbled riverbanks; crisp inside stone aqueducts)
  float edgeAlpha = mix(smoothstep(0.0, 1.35, lim - ax + 0.35), 1.0, p);
  gl_FragColor = vec4(col, clamp(edgeAlpha, 0.0, 1.0));
}`;

/* ---------------------------- WET-ROAD REFLECTION SHADER ---------------------------- */
const WET_ROAD_VERT = `
varying vec3 vWorld; varying vec2 vUv; varying float vDepth;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const WET_ROAD_FRAG = `
uniform float uTime; uniform float uScroll; uniform float uWet; uniform float uNight; uniform float uFogD; uniform float uPlayerX; uniform float uHighBeam;
uniform vec3 uAccent; uniform vec3 uSkyCol; uniform vec3 uFogCol;
varying vec3 vWorld; varying vec2 vUv; varying float vDepth;
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash21(i), hash21(i+vec2(1.,0.)), f.x), mix(hash21(i+vec2(0.,1.)), hash21(i+vec2(1.,1.)), f.x), f.y); }
void main() {
  if (uWet < 0.02) discard;
  vec2 q = vec2(vWorld.x, vWorld.z - uScroll);
  /* Concrete/asphalt groove roughness + puddle mask */
  float groove = 0.5 + 0.5 * sin(q.x * 16.0);
  float puddle = smoothstep(0.28, 0.72, noise2(vec2(q.x * 0.14, q.y * 0.045)) + uWet * 0.32);
  /* Animated circular raindrop ripples on wet asphalt */
  vec2 cell = floor(q * 0.42);
  vec2 f = fract(q * 0.42) - 0.5;
  float ph = fract(uTime * 1.45 + hash21(cell));
  float rad = ph * 0.45;
  float ripple = smoothstep(0.055, 0.0, abs(length(f) - rad)) * (1.0 - ph) * 0.45;
  /* Vertical shimmer reflections: left/right streetlights & neon rails */
  float edgeRefl = (exp(-pow((abs(vWorld.x) - 21.8) * 0.24, 2.0)) * (0.55 + 0.45 * sin(q.y * 0.14))) * (0.45 + 0.55 * uNight);
  /* Smooth, symmetrical twin headlight reflection tracks ahead + subtle red tail reflection */
  float dx = vWorld.x - uPlayerX;
  float ahead = smoothstep(0.5, -5.0, vWorld.z) * exp(-max(0.0, -vWorld.z) * (0.032 - uHighBeam * 0.01));
  float twinTrack = exp(-pow((dx - 0.92) * 0.55, 2.0)) + exp(-pow((dx + 0.92) * 0.55, 2.0));
  float headRefl = min(1.0, twinTrack * 0.65) * ahead * (0.24 + 0.26 * uNight + uHighBeam * 0.16);
  float behind = smoothstep(-1.0, 2.5, vWorld.z) * exp(-max(0.0, vWorld.z) * 0.16);
  float tailRefl = exp(-dx * dx * 0.26) * behind * 0.42;
  /* Even overhead streetlamp / tunnel reflection bands */
  float lampWave = pow(max(0.0, sin(q.y * 0.085)), 4.0);
  float centerShimmer = exp(-vWorld.x * vWorld.x * 0.0022) * lampWave * (0.16 + 0.22 * uNight);

  vec3 col = uSkyCol * (0.18 * puddle + ripple * 0.4);
  col += uAccent * (edgeRefl * 0.58 + centerShimmer * 0.36) * (0.7 + 0.3 * groove);
  col += vec3(1.0, 0.95, 0.84) * headRefl * (0.72 + 0.28 * groove);
  col += vec3(1.0, 0.2, 0.28) * tailRefl;
  col += vec3(0.85, 0.94, 1.0) * ripple * uWet * 0.24;
  /* Soft-knee compression prevents additive specular blowout */
  col = col / (1.0 + col * 0.78);

  float fogF = exp(-uFogD * uFogD * vDepth * vDepth);
  float alpha = clamp((puddle * 0.22 + edgeRefl * 0.36 + headRefl * 0.32 + tailRefl * 0.32 + centerShimmer * 0.22 + ripple * 0.22) * uWet * fogF, 0.0, 0.46);
  gl_FragColor = vec4(col, alpha);
}`;

const GROUND_ROWS = 70, GROUND_SIZE = 1400;
const rowZ = r => (r / GROUND_ROWS - 0.5) * GROUND_SIZE;

export class Terrain {
  /** @param {THREE.Group} parent @param {Object} perf @param {(n:string)=>THREE.Texture} tex @param {Object} ctx {envMap} */
  constructor(parent, perf, tex, ctx) {
    this.parent = parent; this.perf = perf; this.tex = tex; this.mode = 'car'; this.groundKind = 'grass';
    this.group = new THREE.Group(); parent.add(this.group);

    // ---- ground (6 X-columns x GROUND_ROWS so rivers carve a real submerged riverbed & aqueducts carve a valley) ----
    const gt = tex('groundNoise'); gt.repeat.set(GROUND_SIZE / 70, GROUND_SIZE / 70);
    this.groundMat = new THREE.MeshLambertMaterial({ color: 0x2f6b4f, map: gt });
    this.groundCols = 6;
    const gg = new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE, this.groundCols, GROUND_ROWS); this.groundGeo = gg;
    this._groundBaseY = new Float32Array(this.groundCols + 1);
    this.ground = new THREE.Mesh(gg, this.groundMat); this.ground.rotation.x = -Math.PI / 2; this.ground.receiveShadow = true; this.group.add(this.ground);
    this.valleyOn = false;

    // ---- overlays that cross-fade between worlds ----
    this.overlays = {};
    [['grid', 'synthGrid', 24], ['deck', 'deckPanels', 20], ['cobble', 'cobbles', 14]].forEach(([k, texName, tile]) => {
      const t = tex(texName); t.repeat.set(GROUND_SIZE / tile, GROUND_SIZE / tile);
      const m = new THREE.MeshBasicMaterial({ map: t, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE), m); mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.03; mesh.visible = false; mesh.renderOrder = 1; this.group.add(mesh);
      this.overlays[k] = { mesh, mat: m, tex: t, tile, op: 0 };
    });

    // ---- road ----
    this.roadGroup = new THREE.Group(); this.group.add(this.roadGroup);
    const at = tex('asphalt'); at.repeat.set(1, 800 / 16);
    this.roadMat = new THREE.MeshPhongMaterial({ map: at, color: 0x3b4252, specular: 0x333a46, shininess: 24, envMap: ctx.envMap || null, combine: THREE.MixOperation, reflectivity: 0.04 });
    this.road = new THREE.Mesh(new THREE.PlaneGeometry(46, 800), this.roadMat); this.road.rotation.x = -Math.PI / 2; this.road.position.set(0, 0.09, -300); this.road.receiveShadow = true; this.roadGroup.add(this.road);
    const dt = tex('dashes'); dt.repeat.set(1, 800 / 16);
    const dt2 = tex('dashesTwoWay'); dt2.repeat.set(1, 800 / 16);
    this.dashTexOne = dt; this.dashTexTwo = dt2; this.twoWay = false;
    this.dashMat = new THREE.MeshLambertMaterial({ map: dt, color: 0xfacc15, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.dashes = new THREE.Mesh(new THREE.PlaneGeometry(46, 800), this.dashMat); this.dashes.rotation.x = -Math.PI / 2; this.dashes.position.set(0, 0.11, -300); this.dashes.renderOrder = 1; this.roadGroup.add(this.dashes);
    // Double solid amber median line for 2-Way Traffic Mode (left: same-way · right: oncoming)
    this.twoWayMat = new THREE.MeshBasicMaterial({ color: 0xffb82e });
    this.twoWayDivider = new THREE.Group();
    [-0.36, 0.36].forEach(ox => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 800), this.twoWayMat);
      m.rotation.x = -Math.PI / 2; m.position.set(ox, 0.125, -300); m.renderOrder = 2;
      this.twoWayDivider.add(m);
    });
    this.twoWayDivider.visible = false;
    this.roadGroup.add(this.twoWayDivider);
    this.edgeMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
    this.shoulderMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    this.railMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
    [-1, 1].forEach(s => {
      const e = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 800), this.edgeMat); e.rotation.x = -Math.PI / 2; e.position.set(s * 22.1, 0.12, -300); this.roadGroup.add(e);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 800), this.shoulderMat); sh.rotation.x = -Math.PI / 2; sh.position.set(s * 24.9, 0.05, -300); sh.receiveShadow = true; this.roadGroup.add(sh);
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.75, 800), this.railMat); r.position.set(s * 23.9, 0.4, -300); this.roadGroup.add(r);
    });
    this.roadOffset = 0;
    this.wetRoadU = {
      uTime: { value: 0 }, uScroll: { value: 0 }, uWet: { value: 0 }, uNight: { value: 1 }, uFogD: { value: 0.0034 },
      uPlayerX: { value: 0 }, uHighBeam: { value: 0 },
      uAccent: { value: new THREE.Color(0x39d7ff) }, uSkyCol: { value: new THREE.Color(0x24366a) }, uFogCol: { value: new THREE.Color(0x101a42) }
    };
    this.wetRoadMat = new THREE.ShaderMaterial({
      uniforms: this.wetRoadU, vertexShader: WET_ROAD_VERT, fragmentShader: WET_ROAD_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    this.wetRoad = new THREE.Mesh(new THREE.PlaneGeometry(46, 800), this.wetRoadMat);
    this.wetRoad.rotation.x = -Math.PI / 2; this.wetRoad.position.set(0, 0.105, -300);
    this.wetRoad.renderOrder = 2; this.wetRoad.visible = false;
    this.roadGroup.add(this.wetRoad);

    // ---- realistic 3D river / water surface ----
    this.waterU = {
      uTime: { value: 0 }, uScroll: { value: 0 }, uDetail: { value: perf.waterDetail }, uHalfW: { value: 58 }, uFogD: { value: 0.0034 }, uSunI: { value: 0.5 }, uAq0: { value: 1e5 }, uAq1: { value: 1e5 },
      uWet: { value: 0 }, uNight: { value: 1 }, uPlayerX: { value: 0 }, uWake: { value: 0 }, uSpeed: { value: 45 },
      uDeep: { value: new THREE.Color(0x0a4a70) }, uShallow: { value: new THREE.Color(0x1a8ab0) }, uTop: { value: new THREE.Color(0x5aa6f5) }, uHor: { value: new THREE.Color(0xdde8f0) },
      uSunDir: { value: new THREE.Vector3(0.2, 0.5, -0.8) }, uSunCol: { value: new THREE.Color(0xffffff) }, uFogCol: { value: new THREE.Color(0xdde8f0) }, uAccent: { value: new THREE.Color(0x39d7ff) }
    };
    this.waterMat = new THREE.ShaderMaterial({
      uniforms: this.waterU, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG,
      transparent: true, depthWrite: true, fog: false
    });
    const wSegX = perf.key === 'ld' ? 18 : 36, wSegZ = perf.key === 'ld' ? 56 : 112;
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1400, wSegX, wSegZ), this.waterMat);
    this.water.rotation.x = -Math.PI / 2; this.water.position.set(0, 0.0, -300); this.water.visible = false; this.water.renderOrder = 1;
    this.group.add(this.water);

    // ---- sculpted sloped riverbanks (textured wet-pebble shore -> elevated berm -> ground blend) ----
    const bt = tex('riverBank'); bt.repeat.set(1, GROUND_SIZE / 28);
    this.bankTex = bt;
    this.bankMat = new THREE.MeshLambertMaterial({ color: 0xd6ccc2, map: bt });
    this.bankGeos = [];
    const BANK_W = 14, BANK_COLS = 6;
    // Cross-section elevation profile across u = 0 (submerged riverbed edge) -> u = 1 (outer ground edge)
    const bankProfile = u => {
      if (u < 0.28) return -1.35 + (u / 0.28) * 1.95;       // rises smoothly from underwater through +0.35 waterline to +0.60
      if (u < 0.60) return 0.60 + Math.sin(((u - 0.28) / 0.32) * Math.PI * 0.5) * 0.72; // sculpted embankment berm (+1.32)
      return 1.32 - ((u - 0.60) / 0.40) * 1.32;             // blends cleanly down into y=0 terrain ground
    };
    this.banks = [-1, 1].map(side => {
      const geo = new THREE.PlaneGeometry(BANK_W, GROUND_SIZE, BANK_COLS, GROUND_ROWS);
      const pos = geo.attributes.position, uv = geo.attributes.uv;
      const baseH = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        // PlaneGeometry lies in XY before rotation.x = -PI/2 (after rotation, local Z becomes world +Y, local Y becomes world -Z)
        const lx = pos.getX(i); // -BANK_W/2 .. +BANK_W/2
        const u = side > 0 ? (lx + BANK_W / 2) / BANK_W : (BANK_W / 2 - lx) / BANK_W;
        const h = bankProfile(Math.max(0, Math.min(1, u)));
        baseH[i] = h;
        pos.setZ(i, h);
        uv.setX(i, u);
      }
      geo.computeVertexNormals();
      geo.userData.baseH = baseH;
      this.bankGeos.push(geo);
      const m = new THREE.Mesh(geo, this.bankMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(side * (58 + BANK_W * 0.5 - 2.6), 0, -300);
      m.receiveShadow = true;
      m.visible = false;
      this.group.add(m);
      return m;
    });

    // ---- skyline + edge dressing placeholders ----
    this.skyMats = [0, 1, 2].map(() => new THREE.MeshLambertMaterial({ color: 0x8aa4d6 }));
    this.skyChunks = []; this.skyType = null;
    this.edge = { type: null, meshes: [], bundle: null, off: 0 };
    this.edgeMat2 = null;
  }

  /* ---------------------------- layout per mode / world ---------------------------- */
  /** mode: car | balloon | boat · kind: biome.ground */
  setLayout(mode, kind) {
    this.mode = mode; this.groundKind = kind;
    const waterWorld = kind === 'water';
    this.roadGroup.visible = mode === 'car';
    // In open water worlds (Pastel Lagoon, Abyssal Reef), hide the flat ground sheet in ALL modes so it never pokes through
    this.ground.visible = !waterWorld;
    this.ground.position.y = 0;
    this.water.visible = mode === 'boat' || mode === 'balloon' || waterWorld;
    if (waterWorld) {
      this.water.scale.x = 1400; this.waterU.uHalfW.value = 700;
      this.water.position.y = mode === 'car' ? -0.35 : mode === 'boat' ? 0.35 : 0.25;
    } else if (mode === 'boat') {
      this.water.scale.x = RIVER_HALF * 2 + 12; this.waterU.uHalfW.value = RIVER_HALF; this.water.position.y = 0.35;
    } else if (mode === 'balloon') {
      this.water.scale.x = 42; this.waterU.uHalfW.value = 17; this.water.position.y = 0.26;
    }
    this._carveRiverbed(mode, waterWorld);
    const showBanks = (mode === 'boat' || mode === 'balloon') && !waterWorld;
    const shoreX = mode === 'boat' ? RIVER_HALF : 17;
    this.banks.forEach((b, idx) => {
      const side = idx === 0 ? -1 : 1;
      b.visible = showBanks;
      b.position.x = side * (shoreX + 7 - 3.6);
      b.position.y = 0.0;
    });
    // overlays only on land (and never over boat river channel)
    const land = !waterWorld && mode !== 'boat';
    Object.values(this.overlays).forEach(o => { o.land = land; });
  }

  /** Carve a deep submerged riverbed trough directly into groundGeo so terrain can NEVER poke through waves. */
  _carveRiverbed(mode, waterWorld) {
    const H = GROUND_SIZE / 2;
    let xs, ys;
    if (!waterWorld && mode === 'boat') {
      xs = [-H, -(RIVER_HALF + 6), -(RIVER_HALF - 3), 0, RIVER_HALF - 3, RIVER_HALF + 6, H];
      ys = [0, 0, -5.5, -6.5, -5.5, 0, 0];
    } else if (!waterWorld && mode === 'balloon') {
      xs = [-H, -22, -14.5, 0, 14.5, 22, H];
      ys = [0, 0, -4.5, -5.2, -4.5, 0, 0];
    } else {
      xs = [-H, -260, -70, 0, 70, 260, H];
      ys = [0, 0, 0, 0, 0, 0, 0];
    }
    for (let c = 0; c <= this.groundCols; c++) this._groundBaseY[c] = ys[c];
    const pos = this.groundGeo.attributes.position, uv = this.groundGeo.attributes.uv;
    const stride = this.groundCols + 1;
    for (let r = 0; r <= GROUND_ROWS; r++) {
      const vh = this.valleyOn ? this.groundHeight(rowZ(r)) : 0;
      for (let c = 0; c < stride; c++) {
        const idx = r * stride + c;
        pos.setX(idx, xs[c]);
        pos.setZ(idx, ys[c] + vh);
        uv.setX(idx, xs[c] / GROUND_SIZE + 0.5);
      }
    }
    pos.needsUpdate = true; uv.needsUpdate = true;
    this.groundGeo.computeVertexNormals();
  }

  /** Toggle 2-Way Traffic road markings (double amber centre line + outer lane dashes). */
  setTwoWay(on) {
    this.twoWay = !!on;
    if (this.dashMat) {
      this.dashMat.map = this.twoWay ? this.dashTexTwo : this.dashTexOne;
      this.dashMat.needsUpdate = true;
    }
    if (this.twoWayDivider) this.twoWayDivider.visible = this.twoWay;
  }

  /** Aqueduct centres (z) feed the water cut-out and the valley rows. */
  setAqueducts(z0, z1) { this.waterU.uAq0.value = z0 === undefined ? 1e5 : z0; this.waterU.uAq1.value = z1 === undefined ? 1e5 : z1; this.aq = [z0, z1]; }

  /** World height of the ground at world z (valley dips under aqueducts). */
  groundHeight(z) {
    if (!this.valleyOn || !this.aq) return 0;
    let p = 0; for (let i = 0; i < 2; i++) { const c = this.aq[i]; if (c !== undefined && c < 1e4) p = Math.max(p, aqueductProfile(z - c)); }
    return -AQ_DEPTH * p;
  }
  _updateValley() {
    const pos = this.groundGeo.attributes.position, stride = this.groundCols + 1; let any = false;
    for (let r = 0; r <= GROUND_ROWS; r++) {
      const h = this.groundHeight(rowZ(r));
      if (h !== 0) any = true;
      for (let c = 0; c < stride; c++) {
        pos.setZ(r * stride + c, this._groundBaseY[c] + h);
      }
    }
    pos.needsUpdate = true;
    // Dip sculpted riverbanks cleanly into the aqueduct valley so they never poke through stone aqueduct walls
    const bankStride = 7; // BANK_COLS + 1
    this.bankGeos.forEach(geo => {
      const bp = geo.attributes.position, baseH = geo.userData.baseH;
      for (let r = 0; r <= GROUND_ROWS; r++) {
        // Bank plane is centered at world z = -300, PlaneGeometry Y goes from +700 (row 0 -> world z = -1000) to -700 (row GROUND_ROWS -> world z = +400)
        const wz = -300 - bp.getY(r * bankStride);
        const vh = this.groundHeight(wz);
        for (let c = 0; c < bankStride; c++) {
          const idx = r * bankStride + c;
          bp.setZ(idx, baseH[idx] + vh);
        }
      }
      bp.needsUpdate = true;
    });
    this._valleyDirty = any;
  }

  /**
   * env palette Colors: ground road shoulder line rail bank water shallow zenith horizon fog mid
   * st: { overlay:'grid'|'deck'|'cobble'|null, neon:Color, wet, night, daylight, light:{dir[3],I,col}, fogD, scroll, dt, time }
   */
  update(dt, scroll, env, st) {
    const tile16 = scroll * dt / 16;
    this.roadOffset = (this.roadOffset + tile16) % 1;
    this.roadMat.map.offset.y = this.roadOffset;
    if (this.dashTexOne) this.dashTexOne.offset.y = this.roadOffset;
    if (this.dashTexTwo) this.dashTexTwo.offset.y = this.roadOffset;
    this.groundMat.map.offset.y = (this.groundMat.map.offset.y + scroll * dt / 70) % 1;
    this.groundMat.color.copy(env.ground);
    this.roadMat.color.copy(env.road); this.dashMat.color.copy(env.line); this.railMat.color.copy(env.rail); this.shoulderMat.color.copy(env.shoulder); this.bankMat.color.copy(env.bank);
    this.edgeMat.color.setHex(0xf1f5f9).multiplyScalar(0.35 + 0.65 * st.daylight);
    // wet road: smooth balanced specular sheen without harsh blowout hotspots
    this.roadMat.shininess = 22 + st.wet * 42; this.roadMat.reflectivity = 0.04 + st.wet * 0.16 * (0.4 + 0.6 * st.daylight);
    this.roadMat.specular.setRGB(0.14 + st.wet * 0.16, 0.16 + st.wet * 0.18, 0.2 + st.wet * 0.21);
    if (this.wetRoad) {
      const wAmt = this.mode === 'car' && this.perf.reflections !== false ? Math.min(1, st.wet * 1.15) : 0;
      this.wetRoad.visible = wAmt > 0.03;
      if (this.wetRoad.visible) {
        const W = this.wetRoadU;
        W.uTime.value = st.time; W.uScroll.value = (W.uScroll.value + scroll * dt) % 4000;
        W.uWet.value = wAmt; W.uNight.value = st.night; W.uFogD.value = st.fogD;
        W.uPlayerX.value = st.px || 0; W.uHighBeam.value = st.highBeam || 0;
        W.uAccent.value.copy(st.neon); W.uSkyCol.value.copy(env.horizon); W.uFogCol.value.copy(env.fog);
      }
    }
    // overlays
    Object.keys(this.overlays).forEach(k => {
      const o = this.overlays[k], want = (st.overlay === k && o.land) ? 1 : 0;
      o.op += (want - o.op) * Math.min(1, dt * 2.2);
      o.mesh.visible = o.op > 0.01; o.mat.opacity = o.op * (k === 'grid' ? 0.85 : k === 'deck' ? 0.55 : 0.32) * (k === 'cobble' ? 1 : (0.45 + 0.55 * st.night));
      o.mat.color.copy(k === 'cobble' ? env.ground : st.neon).multiplyScalar(k === 'cobble' ? 1.5 : 1);
      o.tex.offset.y = (o.tex.offset.y + scroll * dt / o.tile) % 1;
    });
    // riverbanks scroll
    if (this.bankTex) this.bankTex.offset.y = (this.bankTex.offset.y + scroll * dt / 28) % 1;
    // water
    if (this.water.visible) {
      const U = this.waterU;
      U.uTime.value = st.time; U.uScroll.value = (U.uScroll.value + scroll * dt) % 4000;
      U.uDeep.value.copy(env.water); U.uShallow.value.copy(env.shallow);
      U.uTop.value.copy(env.zenith); U.uHor.value.copy(env.horizon); U.uFogCol.value.copy(env.fog); U.uFogD.value = st.fogD;
      U.uSunDir.value.set(st.light.dir[0], Math.max(0.14, st.light.dir[1]), st.light.dir[2]).normalize();
      U.uSunCol.value.copy(st.light.col); U.uSunI.value = Math.min(1.25, 0.28 + st.light.I);
      U.uWet.value = st.wet || 0; U.uNight.value = st.night || 0;
      U.uPlayerX.value = st.px || 0; U.uWake.value = this.mode === 'boat' ? 1 : 0; U.uSpeed.value = scroll;
      if (st.neon) U.uAccent.value.copy(st.neon);
    }
    // valley rows
    const need = this.mode === 'boat' && this.aq && (this.aq[0] < 1e4 || this.aq[1] < 1e4);
    this.valleyOn = !!need;
    if (need || this._valleyDirty) this._updateValley();
  }

  /* ---------------------------- skyline (parallax) ---------------------------- */
  /** type: cones | peaks | towers | spires | hills | dunes | clouds */
  buildSkyline(type, snowy) {
    this.skyChunks.forEach(c => { this.group.remove(c.mesh); c.bundleList.forEach(b => b.dispose()); this.parent.remove(c.group); });
    this.skyChunks = []; this.skyType = type;
    const per = Math.max(6, Math.floor(this.perf.mountains / 2));
    [0, 1].forEach(ci => {
      const R = rngFrom(100 + ci * 7 + type.length), parts = [];
      for (let i = 0; i < per; i++) {
        const side = R() > 0.5 ? 1 : -1, minSkyX = this.mode === 'boat' ? 148 : 96, x = side * (minSkyX + R() * 180), z = -R() * 440 + 6, s = R(), slot = 'm' + ((R() * 3) | 0);
        const bk = { bk: slot };
        if (type === 'cones' || type === 'peaks') { const h = 30 + R() * 70, r = 18 + R() * 30; parts.push(cone(x, h / 2, z, r, h, 0x888888, { ...bk, seg: 5 + ((R() * 3) | 0) })); if (type === 'peaks' || snowy) parts.push(cone(x, h * 0.82, z, r * 0.36, h * 0.36, 0xf7fbff, { seg: 6 })); }
        else if (type === 'hills' || type === 'dunes') { const w = 40 + R() * 60; parts.push(ball(x, 0, z, 1, 0x888888, { ...bk, sc: [w, type === 'dunes' ? 9 + R() * 7 : 14 + R() * 18, w * 0.7], seg: 9 })); }
        else if (type === 'towers') { const w = 8 + R() * 14, h = 40 + R() * 120; parts.push(box(x, h / 2, z, w, h, w * (0.8 + R() * 0.5), 0x2a3552, { tx: 'win', uvs: [w / 5, h / 7] })); if (R() > 0.6) parts.push(box(x, h + 4, z, w * 0.2, 8, w * 0.2, 0x888888, { ...bk })); }
        else if (type === 'spires') { const w = 10 + R() * 10, h = 40 + R() * 70; parts.push(box(x, h * 0.35, z, w, h * 0.7, w * 1.6, 0x888888, { ...bk }), cone(x, h * 0.7 + h * 0.22, z, w * 0.45, h * 0.46, 0x888888, { ...bk, seg: 5 }), box(x, h * 0.3, z + w * 0.82, w * 0.5, h * 0.4, 0.2, 0xffcf8a, { g: R() > 0.4 })); }
        else /* clouds */ { const w = 40 + R() * 50; parts.push(ball(x, 14 + R() * 30, z, 1, 0xffffff, { ...bk, sc: [w, w * 0.34, w * 0.6], seg: 8 }), ball(x + w * 0.5, 10 + R() * 26, z - 6, 1, 0xffffff, { ...bk, sc: [w * 0.7, w * 0.3, w * 0.5], seg: 8 })); }
      }
      const b = buildBundle(parts), g = new THREE.Group(); const mats = { m0: this.skyMats[0], m1: this.skyMats[1], m2: this.skyMats[2], lit: this.skyLit || (this.skyLit = new THREE.MeshLambertMaterial({ vertexColors: true })), glow: this.glowMat, 'tx:win': this.winMat };
      const meshes = []; Object.keys(b.buckets).forEach(n => { const mat = mats[n]; if (!mat) return; const m = new THREE.Mesh(b.buckets[n], mat); m.frustumCulled = false; g.add(m); meshes.push(m); });
      g.position.z = ci * -430; this.group.add(g); this.skyChunks.push({ group: g, mesh: g, bundleList: [b], z0: ci * -430 });
    });
  }
  /** Parallax: skyline scrolls at 12% of the world speed. */
  updateSkyline(dt, scroll, env) {
    const sp = scroll * 0.12 * dt;
    const dipY = (this.mode === 'boat' && this.valleyOn && this.aq && (this.aq[0] !== undefined || this.aq[1] !== undefined)) ? -AQ_DEPTH * 0.85 : 0;
    this.skyChunks.forEach(c => {
      c.z0 += sp; if (c.z0 > 440) c.z0 -= 860;
      c.group.position.z = c.z0;
      c.group.position.y += (dipY - c.group.position.y) * Math.min(1, dt * 3);
    });
    this.skyMats.forEach((m, i) => m.color.copy(env.mountains[i]));
  }

  /* ---------------------------- edge dressing (balustrades etc.) ---------------------------- */
  setEdge(type) {
    if (type === this.edge.type) return;
    this.edge.meshes.forEach(m => this.group.remove(m)); if (this.edge.bundle) this.edge.bundle.dispose();
    this.edge = { type, meshes: [], bundle: null, off: 0 };
    if (!type) return;
    const parts = []; for (let i = 0; i < 48; i++) edgeTile(type, i).forEach(p => parts.push({ ...p, p: p.p ? [p.p[0], p.p[1], p.p[2] + 40 - i * EDGE_TILE - EDGE_TILE / 2] : p.p }));
    const b = buildBundle(parts); this.edge.bundle = b;
    [-1, 1].forEach(s => {
      const g = new THREE.Group(); Object.keys(b.buckets).forEach(n => { const mat = n === 'glow' ? this.glowMat : this.edgeLit || (this.edgeLit = new THREE.MeshLambertMaterial({ vertexColors: true })); const m = new THREE.Mesh(b.buckets[n], mat); m.frustumCulled = false; g.add(m); });
      g.position.x = s * 25.4; this.group.add(g); this.edge.meshes.push(g);
    });
  }
  updateEdge(dt, scroll) {
    if (!this.edge.type) return; this.edge.off = (this.edge.off + scroll * dt) % (EDGE_TILE * 3);
    this.edge.meshes.forEach(g => { g.position.z = this.edge.off; g.visible = this.mode === 'car'; });
  }

  dispose() {
    this.groundGeo.dispose(); this.groundMat.dispose(); this.roadMat.dispose(); this.dashMat.dispose(); this.waterMat.dispose(); this.water.geometry.dispose(); this.bankGeos && this.bankGeos.forEach(g => g.dispose()); this.bankMat.dispose();
    this.skyChunks.forEach(c => c.bundleList.forEach(b => b.dispose())); if (this.edge.bundle) this.edge.bundle.dispose(); this.parent.remove(this.group);
  }
}
