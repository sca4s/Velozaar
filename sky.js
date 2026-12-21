/**
 * =====================================================================
 * VELOZAAR · sky.js
 * Physically-inspired seasonal sky dome (Rayleigh/Mie scattering, seasonal
 * cirrus & storm-anvil FBM cloud decks, 22° winter ice halo, northern aurora,
 * solar eclipse corona, blood moon tint, milky-way band, clearing-rain rainbow)
 * + traveling sun/moon + stars + sprite/voxel clouds.
 * =====================================================================
 */
import { buildBundle, box } from './geo-kit.js';
import { rngFrom } from './textures.js';
const THREE = window.THREE;

export const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}`;

export const SKY_FRAG = `
uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uSunI;
uniform vec3 uMoonDir; uniform vec3 uMoonCol; uniform float uMoonI;
uniform float uNight; uniform float uBand; uniform float uTime;
uniform float uTurbidity; uniform float uCirrus; uniform float uStorm;
uniform float uIceHalo; uniform float uAurora; uniform float uEclipse;
uniform float uBloodMoon; uniform float uLightning;
uniform vec3 uScatterCol; uniform vec3 uHazeCol;
varying vec3 vDir;

float hash31(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = p * 2.07 + vec2(13.1, 7.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  float hp = max(h, 0.0);
  float day = 1.0 - uNight;

  // Rayleigh vertical optical depth gradient
  float rayleigh = pow(1.0 - hp, 2.2);
  vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.30, hp));
  col = mix(col, uTop, smoothstep(0.18, 0.92, hp));
  col = mix(col, uHor * 0.85, smoothstep(0.0, -0.25, h));

  // Mie forward scattering & seasonal horizon turbidity
  vec3 sDir = normalize(uSunDir);
  float sd = max(dot(d, sDir), 0.0);
  float mieGlow = pow(sd, 3.0) * 0.16 * uTurbidity + pow(sd, 18.0) * 0.24 + pow(sd, 120.0) * 0.42 + pow(sd, 700.0) * 1.45;
  vec3 sunScatter = mix(uSunCol, uScatterCol, 0.45);
  col += sunScatter * mieGlow * uSunI * (1.0 - uEclipse * 0.82);

  // Horizon atmospheric belt (warm golden in Summer/Autumn, crisp icy in Winter, misty in Monsoon)
  float horBelt = exp(-hp * (5.5 - uTurbidity * 2.2));
  col = mix(col, mix(uHor, uHazeCol, 0.45 * day), horBelt * (0.28 + uTurbidity * 0.26));

  // Winter 22-degree ice-crystal solar halo (sundog ring)
  if (uIceHalo > 0.02 && uSunI > 0.05) {
    float ang = acos(clamp(dot(d, sDir), -1.0, 1.0));
    float ring = exp(-pow((ang - 0.384) / 0.026, 2.0));
    float parhelia = exp(-pow((d.y - sDir.y) / 0.06, 2.0)) * ring;
    col += vec3(0.88, 0.95, 1.0) * (ring * 0.14 + parhelia * 0.22) * uIceHalo * uSunI;
  }

  // Solar Eclipse diamond corona & darkened twilight sky
  if (uEclipse > 0.01) {
    col *= mix(1.0, 0.26, uEclipse);
    float angE = acos(clamp(dot(d, sDir), -1.0, 1.0));
    float corona = exp(-pow((angE - 0.092) / 0.014, 2.0)) * 1.35 + exp(-pow((angE - 0.12) / 0.055, 2.0)) * 0.42;
    float occ = 1.0 - smoothstep(0.065, 0.088, angE);
    col = mix(col, vec3(0.01, 0.015, 0.03), occ * uEclipse);
    col += vec3(1.0, 0.86, 0.58) * corona * uEclipse;
  }

  // Moon glow & Blood Moon crimson aura
  vec3 mDir = normalize(uMoonDir);
  float md = max(dot(d, mDir), 0.0);
  vec3 mCol = mix(uMoonCol, vec3(0.95, 0.18, 0.14), uBloodMoon);
  col += mCol * (pow(md, 7.0) * (0.11 + uBloodMoon * 0.16) + pow(md, 95.0) * (0.28 + uBloodMoon * 0.25)) * uMoonI;

  // High-altitude procedural seasonal cirrus wisps & Monsoon storm-anvil cloud deck
  if (uBand > 0.5 && hp > 0.015) {
    vec2 skyUv = d.xz / (hp + 0.18);
    float wind = uTime * 0.018;
    float c1 = fbm(skyUv * vec2(1.4, 2.1) + vec2(wind, wind * 0.4));
    float c2 = fbm(skyUv * vec2(3.1, 1.6) - vec2(wind * 1.6, -wind * 0.6));
    float cirrusMask = smoothstep(0.50, 0.82, c1 * 0.65 + c2 * 0.35) * smoothstep(0.02, 0.25, hp) * (1.0 - smoothstep(0.75, 0.98, hp));
    vec3 cirrusCol = mix(vec3(0.18, 0.24, 0.36), mix(vec3(1.0), sunScatter, 0.48), day);
    cirrusCol += sunScatter * pow(sd, 6.0) * 0.45 * uSunI;
    col = mix(col, cirrusCol, cirrusMask * uCirrus * 0.44 * (1.0 - uStorm * 0.5));

    // Monsoon layered dark storm deck + silver-lining + sheet lightning glow
    if (uStorm > 0.05) {
      float st = fbm(skyUv * 1.15 + vec2(wind * 2.2, wind * 1.1));
      float deck = smoothstep(0.28, 0.72, st) * smoothstep(0.01, 0.20, hp);
      vec3 stormDark = mix(vec3(0.04, 0.06, 0.09), vec3(0.22, 0.28, 0.33), day);
      vec3 stormRim = mix(vec3(0.18, 0.24, 0.32), vec3(0.62, 0.72, 0.78), day);
      vec3 sCol = mix(stormDark, stormRim, smoothstep(0.52, 0.85, c2));
      sCol += vec3(0.75, 0.88, 1.0) * uLightning * (0.45 + 0.55 * st);
      col = mix(col, sCol, deck * uStorm * 0.82);
    }
  }

  // Milky-way band on clear nights
  float band = exp(-pow((h - 0.30 + 0.16 * sin(d.x * 2.6 + 1.3)) * 4.0, 2.0));
  float dust = 0.55 + 0.45 * hash31(floor(d * 90.0));
  col += vec3(0.09, 0.11, 0.22) * band * dust * uNight * uBand * (1.0 - uStorm * 0.85);

  // Winter / Alpine / Polar night aurora curtains
  if (uAurora > 0.05 && uNight > 0.2 && hp > 0.06 && uBand > 0.5) {
    float wave = sin(d.x * 5.2 + uTime * 0.35 + sin(d.z * 3.0 + uTime * 0.2)) * 0.5 + 0.5;
    float curtain = exp(-pow((hp - 0.24 - 0.10 * wave) * 6.5, 2.0)) * smoothstep(-0.2, -0.95, d.z);
    float rays = 0.55 + 0.45 * sin(d.x * 26.0 + uTime * 1.1);
    vec3 aurCol = mix(vec3(0.12, 0.95, 0.62), vec3(0.32, 0.52, 1.0), wave);
    col += aurCol * curtain * rays * uAurora * uNight * (1.0 - uStorm * 0.8) * 0.46;
  }

  // Soft horizon atmospheric blend
  col = mix(col, uHor, exp(-hp * 8.0) * 0.28);
  gl_FragColor = vec4(col, 1.0);
}`;

export class Sky {
  /** @param {THREE.Scene} scene @param {Object} perf @param {(name:string)=>THREE.Texture} tex */
  constructor(scene, perf, tex) {
    this.scene = scene; this.perf = perf; this.tex = tex; this.time = 0;
    this.group = new THREE.Group(); scene.add(this.group);
    this.uniforms = {
      uTop: { value: new THREE.Color(0x0a1030) }, uMid: { value: new THREE.Color(0x101a42) }, uHor: { value: new THREE.Color(0x24366a) },
      uSunDir: { value: new THREE.Vector3(0.2, 0.3, -1) }, uSunCol: { value: new THREE.Color(0xffd9a8) }, uSunI: { value: 0 },
      uMoonDir: { value: new THREE.Vector3(-0.2, 0.3, -1) }, uMoonCol: { value: new THREE.Color(0xbcd0ff) }, uMoonI: { value: 1 },
      uNight: { value: 1 }, uBand: { value: perf.skyFancy ? 1 : 0 }, uTime: { value: 0 },
      uTurbidity: { value: 0.45 }, uCirrus: { value: 0.45 }, uStorm: { value: 0.1 },
      uIceHalo: { value: 0.0 }, uAurora: { value: 0.2 }, uEclipse: { value: 0.0 },
      uBloodMoon: { value: 0.0 }, uLightning: { value: 0.0 },
      uScatterCol: { value: new THREE.Color(0xffe0b8) }, uHazeCol: { value: new THREE.Color(0xd8e8ff) }
    };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(480, perf.skyFancy ? 32 : 16, perf.skyFancy ? 20 : 10),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false }));
    this.dome.renderOrder = -100; this.dome.frustumCulled = false; this.group.add(this.dome);

    const spr = (map, color, scale, additive) => {
      const m = new THREE.SpriteMaterial({ map, color, transparent: true, depthTest: true, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
      const s = new THREE.Sprite(m); s.scale.set(scale, scale, 1); s.renderOrder = -90; s.frustumCulled = false; this.group.add(s); return s;
    };
    this.sunHalo = spr(tex('glow'), 0xffd9a8, 330, true); this.sun = spr(tex('sunDisc'), 0xffffff, 80, true);
    this.moonHalo = spr(tex('glow'), 0xbcd0ff, 230, true); this.moon = spr(tex('moonDisc'), 0xffffff, 52, false);

    // Clearing-rain & Spring sky rainbow arc
    this.rainbowMat = new THREE.MeshBasicMaterial({ map: tex('rainbow'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
    this.rainbow = new THREE.Mesh(new THREE.PlaneGeometry(420, 210), this.rainbowMat);
    this.rainbow.position.set(20, 72, -395);
    this.rainbow.renderOrder = -85;
    this.rainbow.frustumCulled = false;
    this.rainbow.visible = false;
    this.group.add(this.rainbow);

    // stars
    const N = perf.skyFancy ? 520 : 220, R = rngFrom(21), pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const u = R() * 2 - 1, a = R() * 6.283, s = Math.sqrt(1 - u * u), y = Math.abs(u) * 0.92 + 0.04;
      pos[i * 3] = Math.cos(a) * s * 455; pos[i * 3 + 1] = y * 455; pos[i * 3 + 2] = Math.sin(a) * s * 455;
      const t = R(), c = t > 0.85 ? [1, 0.82, 0.7] : t > 0.6 ? [0.75, 0.85, 1] : [1, 1, 1]; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.starMat = new THREE.PointsMaterial({ size: 2.0, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthTest: true, depthWrite: false, fog: false, map: tex('dot') });
    this.stars = new THREE.Points(g, this.starMat); this.stars.renderOrder = -95; this.stars.frustumCulled = false; this.group.add(this.stars);

    this._seasonal = { rainbow: 0, eclipse: 0, bloodMoon: 0 };
    this._buildClouds(perf);
  }

  setSeasonalAtmosphere(a) {
    const U = this.uniforms;
    U.uTurbidity.value = a.turbidity;
    U.uCirrus.value = a.cirrus;
    U.uStorm.value = a.storm;
    U.uIceHalo.value = a.iceHalo;
    U.uAurora.value = a.aurora;
    U.uEclipse.value = a.eclipse || 0;
    U.uBloodMoon.value = a.bloodMoon || 0;
    U.uLightning.value = a.lightning || 0;
    if (a.scatterCol) U.uScatterCol.value.copy(a.scatterCol);
    if (a.hazeCol) U.uHazeCol.value.copy(a.hazeCol);
    this._seasonal = a;
  }

  _buildClouds(perf) {
    this.clouds = []; this.cloudMats = [];
    const N = perf.clouds, R = rngFrom(5);
    if (perf.spriteClouds) {
      for (let v = 0; v < 3; v++) this.cloudMats.push(new THREE.SpriteMaterial({ map: this.tex('cloud' + v), color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
      for (let i = 0; i < N; i++) {
        const s = new THREE.Sprite(this.cloudMats[i % 3]); const w = 90 + R() * 130;
        s.scale.set(w, w * 0.42, 1); s.userData = { x: (R() - 0.5) * 880, y: 34 + R() * 70, z: -150 - R() * 300, spd: 0.5 + R() * 0.6, w };
        s.position.set(s.userData.x, s.userData.y, s.userData.z); s.renderOrder = -50; s.frustumCulled = false; this.group.add(s); this.clouds.push(s);
      }
    } else {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false, depthWrite: false }); this.cloudMats.push(mat);
      for (let i = 0; i < N; i++) {
        const parts = []; const n = 3 + ((R() * 3) | 0);
        for (let k = 0; k < n; k++) parts.push(box((k - n / 2) * 9 + R() * 3, R() * 3, R() * 6, 10 + R() * 8, 5 + R() * 3, 8 + R() * 5, 0xffffff));
        const b = buildBundle(parts); const m = new THREE.Mesh(b.buckets.lit, mat); m.userData = { x: (R() - 0.5) * 700, y: 40 + R() * 50, z: -120 - R() * 320, spd: 0.5 + R() * 0.5, bundle: b };
        m.position.set(m.userData.x, m.userData.y, m.userData.z); m.renderOrder = -50; m.frustumCulled = false; this.group.add(m); this.clouds.push(m);
      }
    }
  }

  update(dt, env, camPos, scroll, cameraMode) {
    this.time += dt; const U = this.uniforms;
    U.uTop.value.copy(env.zenith); U.uMid.value.copy(env.mid); U.uHor.value.copy(env.horizon);
    U.uSunDir.value.set(env.sunVis[0], env.sunVis[1], env.sunVis[2]); U.uMoonDir.value.set(env.moonVis[0], env.moonVis[1], env.moonVis[2]);
    U.uSunCol.value.copy(env.sunCol); U.uMoonCol.value.copy(env.moonCol);
    const sunUp = Math.max(0, Math.min(1, (env.sunVis[1] + 0.06) / 0.16)), moonUp = Math.max(0, Math.min(1, (env.moonVis[1] + 0.06) / 0.16));
    const sunK = sunUp * Math.max(0, Math.min(1, env.daylight * 3.5 + 0.05)), moonK = moonUp * Math.max(0, Math.min(1, env.night * 1.6));
    U.uSunI.value = sunK; U.uMoonI.value = moonK * 0.9; U.uNight.value = env.night; U.uTime.value = this.time;
    this.group.position.copy(camPos);
    const place = (s, v, dist) => s.position.set(v[0] * dist, v[1] * dist, v[2] * dist);
    place(this.sun, env.sunVis, 468); place(this.sunHalo, env.sunVis, 468); place(this.moon, env.moonVis, 468); place(this.moonHalo, env.moonVis, 468);
    const hide = cameraMode === 'top' ? 0.0 : 1.0;
    const ec = this._seasonal.eclipse || 0, bm = this._seasonal.bloodMoon || 0;
    this.sun.material.opacity = sunK * (1 - ec * 0.85) * hide; this.sun.material.color.copy(env.sunCol).lerp(new THREE.Color(0xffffff), 0.5);
    this.sunHalo.material.opacity = sunK * (0.55 + ec * 0.25) * hide; this.sunHalo.material.color.copy(env.sunCol);
    this.moon.material.opacity = moonK * hide;
    this.moon.material.color.setHex(0xffffff).lerp(new THREE.Color(0xff5242), bm * 0.8);
    this.moonHalo.material.opacity = moonK * (0.4 + bm * 0.35) * hide;
    this.moonHalo.material.color.copy(env.moonCol).lerp(new THREE.Color(0xff2e24), bm * 0.85);
    this.sun.visible = this.sunHalo.visible = sunK > 0.01; this.moon.visible = this.moonHalo.visible = moonK > 0.01;
    this.starMat.opacity = Math.pow(Math.max(env.night, ec * 0.85), 1.6) * 0.92 * env.starK * hide; this.stars.visible = this.starMat.opacity > 0.02;
    this.stars.rotation.y = env.tod * 6.283 * 0.35;
    // Rainbow visibility
    const rb = (this._seasonal.rainbow || 0) * hide;
    this.rainbow.visible = rb > 0.02;
    this.rainbowMat.opacity = rb * 0.55;
    // clouds
    const cover = env.cover, vis = Math.floor(this.clouds.length * Math.min(1, 0.15 + cover * 1.05));
    this.cloudMats.forEach(m => { m.color.copy(env.cloud); m.opacity = (this.perf.spriteClouds ? 0.35 + 0.6 * cover : 0.85) * env.cloudA; });
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i], u = c.userData; c.visible = i < vis;
      u.z += (scroll * 0.12 + u.spd * 1.4) * dt; if (u.z > -60) { u.z = -460; u.x = (Math.random() - 0.5) * 880; }
      c.position.set(u.x - camPos.x * 0.02, u.y, u.z);
    }
  }

  setQuality(perf) {
    const changed = perf.spriteClouds !== this.perf.spriteClouds || perf.clouds !== this.perf.clouds;
    this.perf = perf; if (!changed) return;
    this._disposeClouds(); this._buildClouds(perf);
  }
  _disposeClouds() {
    this.clouds.forEach(c => { this.group.remove(c); if (c.userData.bundle) c.userData.bundle.dispose(); }); this.cloudMats.forEach(m => m.dispose()); this.clouds = []; this.cloudMats = [];
  }
  dispose() { this._disposeClouds(); this.dome.geometry.dispose(); this.dome.material.dispose(); this.rainbow.geometry.dispose(); this.rainbowMat.dispose(); this.stars.geometry.dispose(); this.starMat.dispose(); [this.sun, this.sunHalo, this.moon, this.moonHalo].forEach(s => s.material.dispose()); this.scene.remove(this.group); }
}
