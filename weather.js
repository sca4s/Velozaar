/**
 * =====================================================================
 * VELOZAAR · weather.js
 * Four lightweight draw calls for all living weather & seasonal particles:
 *   1) rain      – LineSegments streaks slanted with world speed & wind
 *   2) ambient   – primary Points cloud (dry autumn leaves, spring blossoms,
 *                  crystalline winter snowflakes, blazing blowing dry sand,
 *                  bubbles, dust, sparks, embers, motes, sparkle)
 *   3) subAmb    – secondary seasonal accent cloud (occasional fresh spring
 *                  leaves drifting with spring flowers, blazing summer
 *                  heat-grit shimmering with blowing dry sand)
 *   4) fireflies – additive glow points that wander at night
 * Plus a lightning / thunder scheduler for monsoon storms.
 * =====================================================================
 */
const THREE = window.THREE;

const AMB = {
  // Spring: occasional delicate 5-petal flowers + secondary occasional young green leaves
  spring: {
    tex: 'petal', size: 1.55, fall: 1.05, sway: 1.65, wind: 0.75, add: false,
    colors: [0xffcfe0, 0xffe8f0, 0xffb7cc, 0xfff3c4, 0xffffff], op: 0.92,
    occasional: true, flutter: true,
    sub: { tex: 'springLeaf', size: 1.45, ratio: 0.34, colors: [0x6ad66e, 0x8ce57c, 0x4eb857, 0xb8f08a], op: 0.88, add: false }
  },
  petals: {
    tex: 'petal', size: 1.55, fall: 1.05, sway: 1.55, wind: 0.65, add: false,
    colors: [0xffcfe0, 0xffe8f0, 0xffb7cc, 0xffffff], op: 0.9,
    occasional: true, flutter: true,
    sub: { tex: 'springLeaf', size: 1.35, ratio: 0.25, colors: [0x6ad66e, 0x8ce57c, 0x52bd5c], op: 0.82, add: false }
  },
  // Winter: 6-pointed crystalline snowflakes with gentle winter swirl
  snow: {
    tex: 'flake', size: 1.35, fall: 2.65, sway: 1.15, wind: 0.85, add: false,
    colors: [0xffffff, 0xe8f5ff, 0xd8eeff], op: 0.95, swirl: true
  },
  // Autumn: realistic falling curled dry leaves with aerodynamic flutter & gusts
  leaves: {
    tex: 'leaf', size: 2.25, fall: 1.85, sway: 2.85, wind: 2.1, add: false,
    colors: [0xc95b1e, 0x9e3418, 0xdca22a, 0x8c4a16, 0xb8481b, 0x6e3b14], op: 0.96,
    flutter: true, gusty: true
  },
  // Summer / Desert: blazing blowing dry sand pieces + shimmering sunlit grit
  sand: {
    tex: 'sand', size: 1.85, fall: 0.32, sway: 0.75, wind: 11.5, add: false,
    colors: [0xffd685, 0xf2b45a, 0xe38b38, 0xffe8b0, 0xc9742c], op: 0.82,
    blazing: true, gusty: true,
    sub: { tex: 'heatMote', size: 1.25, ratio: 0.38, colors: [0xffdf8e, 0xffb654, 0xfff1c4], op: 0.68, add: true }
  },
  bubbles: { tex: 'bubble', size: 1.6, fall: -1.0, sway: 0.9, wind: 0.0, add: false, colors: [0xcff8ff, 0xffffff], op: 0.85 },
  dust:    { tex: 'sand',   size: 2.1, fall: 0.15, sway: 0.5, wind: 9.2, add: false, colors: [0xe6b576, 0xd99b52, 0xf2cb8d], op: 0.58, blazing: true, gusty: true },
  sparks:  { tex: 'spark',  size: 1.3, fall: -1.2, sway: 0.5, wind: 0.2, add: true,  colors: [0x2fe8ff, 0xff8a1f, 0x7a6cff], op: 0.95 },
  embers:  { tex: 'dot',    size: 1.15, fall: -1.7, sway: 1.2, wind: 0.8, add: true, colors: [0xff9a3c, 0xffc56a], op: 0.95 },
  motes:   { tex: 'dot',    size: 1.5, fall: -0.2, sway: 0.8, wind: 0.2, add: true,  colors: [0xffd9a0, 0xfff0d0], op: 0.7 },
  sparkle: { tex: 'spark',  size: 1.4, fall: -0.3, sway: 0.6, wind: 0.1, add: true,  colors: [0xfff1b8, 0xffffff, 0xffe3a0], op: 0.9 },
  none:    { tex: 'dot',    size: 1,   fall: 0,    sway: 0,   wind: 0,   add: false, colors: [0xffffff], op: 0 }
};

export class Weather {
  /** @param {THREE.Scene} scene @param {Object} perf @param {(kind:string)=>THREE.Texture} tex */
  constructor(scene, perf, tex) {
    this.scene = scene; this.tex = tex; this.perf = perf;
    this.time = 0; this.flash = 0; this.thunder = false; this._nextBolt = 6;
    this.type = 'none'; this.amount = 0; this.target = 0; this.fade = 0;
    this.rainAmt = 0; this.wind = 0.2; this.cx = 0;
    this.W = 120; this.H = 42; this.D = 150;
    this._build(perf);
  }

  _build(perf) {
    this.N = Math.max(0, perf.weather | 0);
    this.group = this.group || new THREE.Group();
    if (!this.group.parent) this.scene.add(this.group);

    // ---------- primary ambient points ----------
    const N = Math.max(8, this.N);
    this.ap = new Float32Array(N * 3); this.av = new Float32Array(N * 3); this.ac = new Float32Array(N * 3); this.aph = new Float32Array(N);
    for (let i = 0; i < N; i++) { this._seed(i, true); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.ap, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.ac, 3));
    this.ageo = g; this.amat = new THREE.PointsMaterial({ size: 1.5, map: this.tex('dot'), vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true });
    this.points = new THREE.Points(g, this.amat); this.points.frustumCulled = false; this.points.renderOrder = 4; this.group.add(this.points);
    this.ageo.setDrawRange(0, 0);

    // ---------- secondary seasonal accent points (spring leaves / summer heat-grit) ----------
    this.SN = Math.max(8, Math.floor(N * 0.42));
    this.sp = new Float32Array(this.SN * 3); this.sv = new Float32Array(this.SN * 3); this.sc = new Float32Array(this.SN * 3); this.sph = new Float32Array(this.SN);
    for (let i = 0; i < this.SN; i++) { this._seedSub(i, true); }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(this.sc, 3));
    this.sgeo = sg; this.smat = new THREE.PointsMaterial({ size: 1.35, map: this.tex('dot'), vertexColors: true, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true });
    this.subPoints = new THREE.Points(sg, this.smat); this.subPoints.frustumCulled = false; this.subPoints.renderOrder = 4; this.subPoints.visible = false; this.group.add(this.subPoints);
    this.sgeo.setDrawRange(0, 0);

    // ---------- rain ----------
    this.RN = Math.floor(Math.max(0, perf.weather) * 1.15);
    this.rp = new Float32Array(Math.max(1, this.RN) * 6); this.rv = new Float32Array(Math.max(1, this.RN));
    for (let i = 0; i < this.RN; i++) { const k = i * 6, x = (Math.random() - 0.5) * this.W, y = Math.random() * this.H, z = -Math.random() * this.D + 20; this.rp[k] = x; this.rp[k + 1] = y; this.rp[k + 2] = z; this.rv[i] = 0.75 + Math.random() * 0.5; }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(this.rp, 3));
    this.rgeo = rg; this.rmat = new THREE.LineBasicMaterial({ color: 0xb6cbe0, transparent: true, opacity: 0, depthWrite: false });
    this.rain = new THREE.LineSegments(rg, this.rmat); this.rain.frustumCulled = false; this.rain.renderOrder = 4; this.rain.visible = false; this.group.add(this.rain);
    rg.setDrawRange(0, 0);

    // ---------- fireflies ----------
    this.FN = Math.max(0, perf.fireflies | 0);
    const F = Math.max(4, this.FN);
    this.fp = new Float32Array(F * 3); this.fph = new Float32Array(F);
    for (let i = 0; i < F; i++) { this.fp[i * 3] = (Math.random() - 0.5) * 80; this.fp[i * 3 + 1] = 0.6 + Math.random() * 9; this.fp[i * 3 + 2] = -Math.random() * 110 + 10; this.fph[i] = Math.random() * 6.28; }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(this.fp, 3));
    this.fgeo = fg; this.fmat = new THREE.PointsMaterial({ size: 2.4, map: this.tex('dot'), color: 0xc8ff7a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.fire = new THREE.Points(fg, this.fmat); this.fire.frustumCulled = false; this.fire.renderOrder = 4; this.fire.visible = false; this.group.add(this.fire);
    this.fgeo.setDrawRange(0, 0);
    this.fAmt = 0; this.fTarget = 0;
  }

  _seed(i, initial) {
    const k = i * 3;
    const cfg = AMB[this.type] || AMB.spring;
    if (cfg.blazing) {
      this.ap[k] = initial ? (Math.random() - 0.5) * this.W : (-this.W * 0.52 + Math.random() * 14);
      this.ap[k + 1] = 0.25 + Math.pow(Math.random(), 1.65) * (this.H * 0.52);
      this.ap[k + 2] = -Math.random() * this.D + 25;
      this.av[k] = 0.7 + Math.random() * 1.1; this.av[k + 1] = 0.4 + Math.random() * 0.8; this.av[k + 2] = Math.random();
    } else {
      this.ap[k] = (Math.random() - 0.5) * this.W;
      this.ap[k + 2] = -Math.random() * this.D + 25;
      this.ap[k + 1] = initial ? Math.random() * this.H : (cfg.fall >= 0 ? this.H + Math.random() * 3 : -1);
      this.av[k] = (Math.random() - 0.5) * 0.9; this.av[k + 1] = 0.65 + Math.random() * 0.7; this.av[k + 2] = Math.random();
    }
    this.aph[i] = Math.random() * 6.283;
    const col = cfg.colors[(Math.random() * cfg.colors.length) | 0];
    this.ac[k] = ((col >> 16) & 255) / 255; this.ac[k + 1] = ((col >> 8) & 255) / 255; this.ac[k + 2] = (col & 255) / 255;
  }

  _seedSub(i, initial) {
    const k = i * 3;
    const cfg = AMB[this.type] || AMB.none;
    const sub = cfg.sub;
    if (cfg.blazing) {
      this.sp[k] = initial ? (Math.random() - 0.5) * this.W : (-this.W * 0.5 + Math.random() * 18);
      this.sp[k + 1] = 0.4 + Math.pow(Math.random(), 1.35) * (this.H * 0.48);
      this.sp[k + 2] = -Math.random() * this.D + 25;
    } else {
      this.sp[k] = (Math.random() - 0.5) * this.W;
      this.sp[k + 1] = initial ? Math.random() * this.H : this.H + Math.random() * 4;
      this.sp[k + 2] = -Math.random() * this.D + 25;
    }
    this.sv[k] = (Math.random() - 0.5) * 0.9; this.sv[k + 1] = 0.6 + Math.random() * 0.7; this.sv[k + 2] = Math.random();
    this.sph[i] = Math.random() * 6.283;
    const palette = (sub && sub.colors) || [0xffffff];
    const col = palette[(Math.random() * palette.length) | 0];
    this.sc[k] = ((col >> 16) & 255) / 255; this.sc[k + 1] = ((col >> 8) & 255) / 255; this.sc[k + 2] = (col & 255) / 255;
  }

  setAmbient(type, amount) {
    if (!AMB[type]) type = 'none';
    if (type !== this.type) {
      this.type = type; const cfg = AMB[type];
      this.amat.map = this.tex(cfg.tex); this.amat.size = cfg.size;
      this.amat.blending = cfg.add ? THREE.AdditiveBlending : THREE.NormalBlending;
      this.amat.needsUpdate = true;
      for (let i = 0; i < this.ap.length / 3; i++) this._seed(i, true);
      this.ageo.attributes.color.needsUpdate = true;
      if (cfg.sub) {
        this.smat.map = this.tex(cfg.sub.tex); this.smat.size = cfg.sub.size;
        this.smat.blending = cfg.sub.add ? THREE.AdditiveBlending : THREE.NormalBlending;
        this.smat.needsUpdate = true;
        for (let i = 0; i < this.SN; i++) this._seedSub(i, true);
        this.sgeo.attributes.color.needsUpdate = true;
      }
      this.fade = 0;
    }
    this.target = amount;
  }
  setRain(a) { this.rainAmt = a; }
  setFireflies(a) { this.fTarget = a; }
  setWind(w) { this.wind = w; }
  setQuality(perf) {
    if (perf.weather === this.perf.weather && perf.fireflies === this.perf.fireflies) { this.perf = perf; return; }
    this.perf = perf; this.dispose(false); this._build(perf); this.type = 'none';
  }

  update(dt, scroll, camX, night) {
    this.time += dt; this.cx = camX; this.group.position.x = camX;
    const total = this.ap.length / 3, cfg = AMB[this.type] || AMB.none;

    const gustWave = cfg.gusty ? (0.65 + 0.55 * Math.sin(this.time * 0.72) + 0.3 * Math.sin(this.time * 1.93)) : 1.0;
    const springWave = cfg.occasional
      ? (0.24 + 0.56 * Math.pow(0.5 + 0.5 * Math.sin(this.time * 0.34 + 0.6), 2.1) + 0.20 * Math.pow(0.5 + 0.5 * Math.sin(this.time * 0.81), 3.0))
      : 1.0;

    // ---- primary ambient ----
    this.fade += (1 - this.fade) * Math.min(1, dt * 1.6);
    this.amount += (this.target - this.amount) * Math.min(1, dt * 1.2);
    const effAmt = Math.max(0, Math.min(1, this.amount * springWave));
    const show = this.perf.weather > 0 ? Math.floor(Math.min(total, this.N) * effAmt) : 0;
    this.ageo.setDrawRange(0, show); this.points.visible = show > 2 && this.type !== 'none';
    this.amat.opacity = cfg.op * this.fade * (cfg.add ? (0.55 + 0.45 * Math.max(night, 0.3)) : 1);

    if (this.points.visible) {
      const wind = cfg.wind * (0.5 + this.wind) * gustWave;
      const sc = scroll * (cfg.blazing ? 0.92 : 0.7);
      for (let i = 0; i < show; i++) {
        const k = i * 3, ph = this.aph[i] + this.time * (0.65 + this.av[k + 2] * 1.35);
        if (cfg.blazing) {
          const eddy = Math.sin(ph * 2.4) * 1.35 + Math.cos(ph * 1.1) * 0.6;
          this.ap[k] += (wind * (0.75 + this.av[k] * 0.45) + Math.sin(ph * 1.6) * cfg.sway) * dt;
          this.ap[k + 1] += (eddy - cfg.fall * this.av[k + 1]) * dt;
          this.ap[k + 2] += (sc + Math.cos(ph * 1.8) * 1.6) * dt;
          if (this.ap[k + 1] < 0.15) this.ap[k + 1] = 0.25 + Math.random() * 1.8;
        } else if (cfg.flutter) {
          const lift = Math.sin(ph * 2.15) * (cfg.gusty ? 0.82 : 0.38);
          const flutterX = Math.sin(ph * 1.3) * cfg.sway * 0.95 + Math.cos(ph * 2.7) * cfg.sway * 0.38;
          this.ap[k] += (flutterX + wind + this.av[k] * 0.55) * dt;
          this.ap[k + 1] -= Math.max(0.18, cfg.fall * this.av[k + 1] - lift) * dt;
          this.ap[k + 2] += (sc + Math.cos(ph * 0.95) * cfg.sway * 0.55) * dt;
        } else if (cfg.swirl) {
          const swirlX = Math.sin(ph * 0.9) * cfg.sway + Math.cos(ph * 0.45) * 0.55;
          this.ap[k] += (swirlX + wind + this.av[k] * 0.45) * dt;
          this.ap[k + 1] -= cfg.fall * this.av[k + 1] * dt;
          this.ap[k + 2] += (sc + Math.cos(ph * 0.8) * cfg.sway * 0.5) * dt;
        } else {
          this.ap[k] += (Math.sin(ph) * cfg.sway * 0.6 + wind + this.av[k] * 0.5) * dt;
          this.ap[k + 1] -= cfg.fall * this.av[k + 1] * dt;
          this.ap[k + 2] += (sc + Math.cos(ph * 0.7) * cfg.sway * 0.3) * dt;
        }
        if (this.ap[k + 1] < -1.5 || this.ap[k + 1] > this.H + 4 || this.ap[k + 2] > 28 || this.ap[k] > this.W / 2 || this.ap[k] < -this.W / 2) {
          this._seed(i, false);
        }
        if (this.ap[k + 2] > 28) this.ap[k + 2] = -this.D;
      }
      this.ageo.attributes.position.needsUpdate = true;
    }

    // ---- secondary seasonal accent (occasional spring leaves / summer heat-grit) ----
    const sub = cfg.sub;
    const subShow = (sub && this.perf.weather > 0) ? Math.floor(this.SN * Math.min(1, effAmt * (sub.ratio || 0.35) * 1.45)) : 0;
    this.sgeo.setDrawRange(0, subShow);
    this.subPoints.visible = !!(sub && subShow > 2 && this.type !== 'none');
    if (this.subPoints.visible) {
      this.smat.opacity = sub.op * this.fade * (sub.add ? (0.6 + 0.4 * Math.max(1 - night, 0.35)) : 1);
      const swind = cfg.wind * (0.45 + this.wind) * gustWave;
      const ssc = scroll * (cfg.blazing ? 0.85 : 0.68);
      for (let i = 0; i < subShow; i++) {
        const k = i * 3, ph = this.sph[i] + this.time * (0.75 + this.sv[k + 2] * 1.2);
        if (cfg.blazing) {
          this.sp[k] += (swind * 0.85 + Math.sin(ph * 1.9) * 1.2) * dt;
          this.sp[k + 1] += (Math.sin(ph * 2.2) * 1.1 + 0.25) * dt;
          this.sp[k + 2] += (ssc + Math.cos(ph * 1.4) * 1.1) * dt;
        } else {
          this.sp[k] += (Math.sin(ph * 1.25) * 1.9 + swind * 1.15 + this.sv[k] * 0.5) * dt;
          this.sp[k + 1] -= Math.max(0.2, 1.15 * this.sv[k + 1] - Math.sin(ph * 2.0) * 0.42) * dt;
          this.sp[k + 2] += (ssc + Math.cos(ph * 0.85) * 0.7) * dt;
        }
        if (this.sp[k + 1] < -1.5 || this.sp[k + 1] > this.H + 5 || this.sp[k + 2] > 28 || this.sp[k] > this.W / 2 || this.sp[k] < -this.W / 2) {
          this._seedSub(i, false);
        }
        if (this.sp[k + 2] > 28) this.sp[k + 2] = -this.D;
      }
      this.sgeo.attributes.position.needsUpdate = true;
    }

    // ---- rain ----
    const ra = this.rainAmt, rshow = Math.floor(this.RN * ra);
    this.rain.visible = rshow > 4 && this.perf.weather > 0; this.rmat.opacity = 0.18 + 0.32 * ra;
    this.rgeo.setDrawRange(0, rshow * 2);
    if (this.rain.visible) {
      const fall = 52, slx = (this.wind - 0.2) * 7, slz = scroll * 0.06 + 2;
      for (let i = 0; i < rshow; i++) {
        const k = i * 6; let y = this.rp[k + 1] - fall * this.rv[i] * dt, z = this.rp[k + 2] + scroll * 0.35 * dt;
        if (y < -0.5 || z > 24) { y = this.H * (0.7 + Math.random() * 0.3); z = -Math.random() * this.D + 20; this.rp[k] = (Math.random() - 0.5) * this.W; }
        this.rp[k + 1] = y; this.rp[k + 2] = z;
        this.rp[k + 3] = this.rp[k] + slx * 0.05; this.rp[k + 4] = y + 2.6 * this.rv[i]; this.rp[k + 5] = z - slz * 0.12;
      }
      this.rgeo.attributes.position.needsUpdate = true;
    }

    // ---- fireflies ----
    this.fAmt += (this.fTarget - this.fAmt) * Math.min(1, dt * 1.0);
    const fshow = Math.floor(this.FN * Math.max(0, Math.min(1, this.fAmt)));
    this.fire.visible = fshow > 1; this.fgeo.setDrawRange(0, fshow);
    if (this.fire.visible) {
      this.fmat.opacity = 0.55 + 0.4 * Math.sin(this.time * 2.3);
      for (let i = 0; i < fshow; i++) { const k = i * 3, ph = this.fph[i] + this.time * 0.7; this.fp[k] += Math.cos(ph * 1.3) * 1.2 * dt; this.fp[k + 1] += Math.sin(ph * 1.7) * 0.6 * dt; this.fp[k + 2] += (scroll * 0.9 + Math.sin(ph) * 0.8) * dt; if (this.fp[k + 2] > 20) { this.fp[k + 2] = -110; this.fp[k] = (Math.random() - 0.5) * 80; } this.fp[k + 1] = Math.max(0.4, Math.min(11, this.fp[k + 1])); }
      this.fgeo.attributes.position.needsUpdate = true;
    }

    // ---- lightning ----
    this.thunder = false;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 3.2);
    if (ra > 0.55) {
      this._nextBolt -= dt * (0.6 + ra);
      if (this._nextBolt <= 0) { this._nextBolt = 7 + Math.random() * 11; this.flash = 1; this.thunder = true; }
    }
  }

  dispose(all = true) {
    [this.ageo, this.sgeo, this.rgeo, this.fgeo].forEach(g => g && g.dispose());
    [this.amat, this.smat, this.rmat, this.fmat].forEach(m => m && m.dispose());
    if (this.points) this.group.remove(this.points);
    if (this.subPoints) this.group.remove(this.subPoints);
    if (this.rain) this.group.remove(this.rain);
    if (this.fire) this.group.remove(this.fire);
    if (all && this.group.parent) this.scene.remove(this.group);
  }
}
