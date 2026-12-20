/**
 * =====================================================================
 * VELOZAAR · sky.js
 * Sky dome (gradient + sun glow + moon halo + milky-way band), sun & moon
 * that really travel across the sky with the day/night cycle, stars and
 * volumetric-looking sprite clouds (the original voxel clouds stay for LD).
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
varying vec3 vDir;
float hash31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  float hp = max(h, 0.0);
  vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.32, hp));
  col = mix(col, uTop, smoothstep(0.2, 0.95, hp));
  col = mix(col, uHor * 0.9, smoothstep(0.0, -0.25, h));
  float sd = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSunCol * (pow(sd, 5.0) * 0.12 + pow(sd, 40.0) * 0.32 + pow(sd, 600.0) * 1.3) * uSunI;
  float md = max(dot(d, normalize(uMoonDir)), 0.0);
  col += uMoonCol * (pow(md, 9.0) * 0.10 + pow(md, 110.0) * 0.28) * uMoonI;
  float band = exp(-pow((h - 0.30 + 0.16 * sin(d.x * 2.6 + 1.3)) * 4.0, 2.0));
  float dust = 0.55 + 0.45 * hash31(floor(d * 90.0));
  col += vec3(0.09, 0.11, 0.22) * band * dust * uNight * uBand;
  col = mix(col, uHor, exp(-hp * 8.0) * 0.32);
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
      uNight: { value: 1 }, uBand: { value: perf.skyFancy ? 1 : 0 }, uTime: { value: 0 }
    };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(480, perf.skyFancy ? 28 : 16, perf.skyFancy ? 18 : 10),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false }));
    this.dome.renderOrder = -100; this.dome.frustumCulled = false; this.group.add(this.dome);

    const spr = (map, color, scale, additive) => {
      const m = new THREE.SpriteMaterial({ map, color, transparent: true, depthTest: true, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
      const s = new THREE.Sprite(m); s.scale.set(scale, scale, 1); s.renderOrder = -90; s.frustumCulled = false; this.group.add(s); return s;
    };
    this.sunHalo = spr(tex('glow'), 0xffd9a8, 330, true); this.sun = spr(tex('sunDisc'), 0xffffff, 80, true);
    this.moonHalo = spr(tex('glow'), 0xbcd0ff, 230, true); this.moon = spr(tex('moonDisc'), 0xffffff, 52, false);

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

    this._buildClouds(perf);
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
      // original voxel clouds (merged, 1 draw call each)
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false, depthWrite: false }); this.cloudMats.push(mat);
      for (let i = 0; i < N; i++) {
        const parts = []; const n = 3 + ((R() * 3) | 0);
        for (let k = 0; k < n; k++) parts.push(box((k - n / 2) * 9 + R() * 3, R() * 3, R() * 6, 10 + R() * 8, 5 + R() * 3, 8 + R() * 5, 0xffffff));
        const b = buildBundle(parts); const m = new THREE.Mesh(b.buckets.lit, mat); m.userData = { x: (R() - 0.5) * 700, y: 40 + R() * 50, z: -120 - R() * 320, spd: 0.5 + R() * 0.5, bundle: b };
        m.position.set(m.userData.x, m.userData.y, m.userData.z); m.renderOrder = -50; m.frustumCulled = false; this.group.add(m); this.clouds.push(m);
      }
    }
  }

  /**
   * env: { zenith, mid, horizon (Color) · sunVis, moonVis ([x,y,z]) · sunCol, moonCol (Color) ·
   *        daylight, night, cloud (Color), cover, dark · starK }
   */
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
    const hide = cameraMode === 'top' ? 0.0 : 1.0; // looking straight down: no sky objects
    this.sun.material.opacity = sunK * hide; this.sun.material.color.copy(env.sunCol).lerp(new THREE.Color(0xffffff), 0.5);
    this.sunHalo.material.opacity = sunK * 0.55 * hide; this.sunHalo.material.color.copy(env.sunCol);
    this.moon.material.opacity = moonK * hide; this.moonHalo.material.opacity = moonK * 0.4 * hide; this.moonHalo.material.color.copy(env.moonCol);
    this.sun.visible = this.sunHalo.visible = sunK > 0.01; this.moon.visible = this.moonHalo.visible = moonK > 0.01;
    this.starMat.opacity = Math.pow(env.night, 1.6) * 0.9 * env.starK * hide; this.stars.visible = this.starMat.opacity > 0.02;
    this.stars.rotation.y = env.tod * 6.283 * 0.35;
    // clouds
    const cover = env.cover, vis = Math.floor(this.clouds.length * Math.min(1, 0.15 + cover * 1.05));
    this.cloudMats.forEach(m => { m.color.copy(env.cloud); m.opacity = (this.perf.spriteClouds ? 0.35 + 0.6 * cover : 0.85) * env.cloudA; });
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i], u = c.userData; c.visible = i < vis;
      u.z += (scroll * 0.12 + u.spd * 1.4) * dt; if (u.z > -60) { u.z = -460; u.x = (Math.random() - 0.5) * 880; }
      c.position.set(u.x - camPos.x * 0.02, u.y, u.z - 0);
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
  dispose() { this._disposeClouds(); this.dome.geometry.dispose(); this.dome.material.dispose(); this.stars.geometry.dispose(); this.starMat.dispose(); [this.sun, this.sunHalo, this.moon, this.moonHalo].forEach(s => s.material.dispose()); this.scene.remove(this.group); }
}
