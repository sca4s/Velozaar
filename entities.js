/**
 * =====================================================================
 * VELOZAAR · entities.js
 * Zero-allocation entity systems. Everything is pooled and recycled:
 *   ObstacleField · Collectibles · Projectiles · Particles (one InstancedMesh)
 * Memory stays flat; no garbage-collection stutters in the main loop.
 * =====================================================================
 */
import { TRAFFIC_COLORS, pickDistinctColor, TUNING } from './config.js';
import { OBSTACLE_CLASSES } from './vehicles.js';
const THREE = window.THREE;

const WEIGHTS = {
  car: { semiTruck: 0.14, cityBus: 0.14, motorcycle: 0.22, pickup: 0.2, hatchback: 0.3 },
  boat: { rock: 0.3, log: 0.25, buoy: 0.2, barge: 0.1, rivalBoat: 0.15 },
  balloon: { bird: 0.6, drone: 0.4 }
};
function weighted(map, r) { let t = 0; for (const k in map) t += map[k]; r *= t; for (const k in map) { r -= map[k]; if (r <= 0) return k; } return Object.keys(map)[0]; }

/* =============================== PARTICLES =============================== */
export class Particles {
  constructor(scene, max = 120) {
    this.max = max; this.n = 0;
    this.geo = new THREE.BoxGeometry(1, 1, 1); this.mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, max); this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh);
    this.mAdd = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    this.add = new THREE.InstancedMesh(this.geo, this.mAdd, max); this.add.frustumCulled = false; this.add.count = 0; scene.add(this.add);
    this.P = []; for (let i = 0; i < max; i++) this.P.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s: 1, r: 1, g: 1, b: 1, grav: 0, drag: 0, add: false, spin: 0, rot: 0 });
    this.nA = 0; this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._c = new THREE.Color();
    this.scene = scene;
  }
  /** Spawn one particle (recycles the oldest when full). */
  emit(x, y, z, vx, vy, vz, life, size, hex, grav = 14, drag = 0.4, add = false) {
    const i = this.n < this.max ? this.n++ : (Math.random() * this.max) | 0, p = this.P[i];
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = life; p.max = life; p.s = size; p.grav = grav; p.drag = drag; p.add = add; p.rot = Math.random() * 6; p.spin = (Math.random() - 0.5) * 8;
    p.r = ((hex >> 16) & 255) / 255; p.g = ((hex >> 8) & 255) / 255; p.b = (hex & 255) / 255;
  }
  /** Radial burst (explosions, sparks). */
  burst(x, y, z, n, colors, speed = 12, size = 0.5, life = 0.9, grav = 16, add = false) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, el = (Math.random() - 0.3) * 1.6, sp = speed * (0.35 + Math.random() * 0.8);
      this.emit(x, y, z, Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp + speed * 0.25, Math.sin(a) * Math.cos(el) * sp, life * (0.6 + Math.random() * 0.6), size * (0.5 + Math.random()), colors[(Math.random() * colors.length) | 0], grav, 0.5, add);
    }
  }
  update(dt, scroll) {
    let w = 0;
    for (let i = 0; i < this.n; i++) {
      const p = this.P[i]; p.life -= dt; if (p.life <= 0) continue;
      const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vz *= d; p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += (p.vz + scroll * 0.6) * dt;
      if (p.y < 0.05 && p.grav > 0) { p.y = 0.05; p.vy *= -0.35; p.vx *= 0.8; p.vz *= 0.8; }
      if (w !== i) { const q = this.P[w]; this.P[w] = p; this.P[i] = q; } w++;
    }
    this.n = w;
    let a = 0, b = 0; const m = this._m, q = this._q, e = this._e, pp = this._p, s = this._s, c = this._c;
    for (let i = 0; i < this.n; i++) {
      const p = this.P[i], k = Math.max(0.05, p.life / p.max), sz = p.s * (p.add ? (0.4 + k) : (0.3 + 0.7 * k)); p.rot += p.spin * dt;
      pp.set(p.x, p.y, p.z); e.set(p.rot, p.rot * 0.7, 0); q.setFromEuler(e); s.set(sz, sz, sz); m.compose(pp, q, s);
      if (p.add) { this.add.setMatrixAt(b, m); c.setRGB(p.r * k * 1.4, p.g * k * 1.4, p.b * k * 1.4); this.add.setColorAt(b, c); b++; }
      else { this.mesh.setMatrixAt(a, m); c.setRGB(p.r, p.g, p.b); this.mesh.setColorAt(a, c); a++; }
    }
    this.mesh.count = a; this.add.count = b; this.mesh.instanceMatrix.needsUpdate = true; this.add.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; if (this.add.instanceColor) this.add.instanceColor.needsUpdate = true;
  }
  clear() { this.n = 0; this.mesh.count = 0; this.add.count = 0; }
  dispose() { this.scene.remove(this.mesh); this.scene.remove(this.add); this.geo.dispose(); this.mat.dispose(); this.mAdd.dispose(); }
}

/* =============================== OBSTACLES =============================== */
export class ObstacleField {
  /** @param {THREE.Scene} scene @param {VehicleKit} kit @param {Game} game */
  constructor(scene, kit, game) { this.scene = scene; this.kit = kit; this.game = game; this.list = []; this.pool = {}; this.count = 12; }
  _acquire(mode, cls, color) {
    const key = mode + ':' + cls, pl = this.pool[key];
    let g = pl && pl.length ? pl.pop() : this.kit.buildObstacle(mode, cls, color);
    g.userData.key = key; this._recolor(g, color); return g;
  }
  _recolor(g, color) { g.userData.paintMeshes.forEach((m, i) => { m.material = this.kit.paintMat(color, 'p' + i); }); g.userData.color = color; }
  /** Remove + pool. */
  release(o) { const i = this.list.indexOf(o); if (i >= 0) this.list.splice(i, 1); this.scene.remove(o.obj); o.obj.rotation.set(0, 0, 0); o.obj.scale.setScalar(1); o.obj.position.y = 0; (this.pool[o.obj.userData.key] || (this.pool[o.obj.userData.key] = [])).push(o.obj); }
  clear() { while (this.list.length) this.release(this.list[0]); }
  pickClass(mode) { return weighted(WEIGHTS[mode], this.game.rnd()); }
  _isTwoWay() {
    const G = this.game;
    return Boolean(G && (G.twoWayMode || (G.prefs && (G.prefs.twoWay || G.prefs.runMode === 'twoway'))));
  }
  /** Spawn an obstacle of `cls` (or random) at z. opts: {x, speed, tag, hp, vx, dir} */
  spawn(mode, z, opts = {}) {
    const G = this.game, cls = opts.cls || this.pickClass(mode);
    const avoid = G.playerPaint(); const color = opts.color !== undefined ? opts.color : pickDistinctColor(TRAFFIC_COLORS, avoid, 150, G.rnd);
    const obj = this._acquire(opts.model || mode, cls, color), u = obj.userData;
    const lvl = 1 + G.level * 0.04, df = G.diff.speed;
    const twoWay = this._isTwoWay();
    const isStatic = cls === 'rock' || cls === 'buoy' || cls === 'log' || cls === 'crate';
    const xPos = opts.x !== undefined ? opts.x : (G.rnd() - 0.5) * 42;
    const tag = opts.tag || 'traffic';
    // In 2-Way Traffic Mode (Indian left-side driving): left lanes (x < 0) travel same direction (-1), right lanes (x >= 0) oncoming (+1)
    let dir = opts.dir !== undefined ? opts.dir : 1;
    if (opts.dir === undefined && twoWay && tag === 'traffic' && !isStatic && cls !== 'train') {
      dir = xPos < 0 ? -1 : 1;
    }
    const baseSame = mode === 'car' ? 14 + G.rnd() * 11 : mode === 'boat' ? 8 + G.rnd() * 7 : 7 + G.rnd() * 7;
    const baseOn = mode === 'car' ? 14 + G.rnd() * 16 : mode === 'boat' ? 7 + G.rnd() * 9 : 6 + G.rnd() * 10;
    const rawSp = opts.speed !== undefined ? opts.speed : (dir === -1 ? baseSame : baseOn);
    const sp = dir === -1 ? Math.min(28, rawSp * (0.85 + df * 0.15)) : rawSp * df * lvl;
    const o = { obj, cls, mode, x: xPos, z, sp, dir, vx: opts.vx || 0, hx: u.hx, hz: u.hz, hp: opts.hp || 1, tag, homing: !!opts.homing, ghost: 0, falling: opts.falling || 0,
      yieldT: 0, yieldV: 0, blinkT: 0, weaveT: 2 + G.rnd() * 5, weaveV: 0, frozenT: 0, pingT: 0, passed: false, bob: G.rnd() * 6.28, lift: 0, dead: false, y: 0, data: opts.data || null };
    if (cls === 'train' || dir === -1) obj.rotation.y = 0; else if (isStatic) obj.rotation.y = G.rnd() * 6.28; else obj.rotation.y = Math.PI;
    obj.position.set(o.x, mode === 'balloon' ? 5.6 + G.rnd() * 4 : mode === 'boat' ? 0.35 : 0, z); o.y = obj.position.y; o.baseY = o.y;
    obj.visible = true; this.scene.add(obj); this.list.push(o); return o;
  }
  /** Fill up to the wanted count at far distances. */
  topUp(mode, want) {
    const twoWay = this._isTwoWay();
    const lanes = [-17.25, -5.75, 5.75, 17.25];
    let n = 0;
    while (this.list.length < want && n++ < 6) {
      const z = -310 - this.game.rnd() * 65;
      const x = twoWay && mode === 'car'
        ? lanes[(this.game.rnd() * 4) | 0] + (this.game.rnd() - 0.5) * 1.1
        : (this.game.rnd() - 0.5) * 42;
      if (this.list.some(o => Math.abs(o.z - z) < (twoWay ? 24 : 18) && Math.abs(o.x - x) < (twoWay ? 7.5 : 9))) continue;
      this.spawn(mode, z, { x });
    }
  }
  update(dt, scroll, px) {
    const G = this.game, T = G.time, twoWay = this._isTwoWay();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i], u = o.obj.userData; if (o.dead) { this.release(o); continue; }
      const k = o.frozenT > 0 ? 0.0 : 1;                       // frozen = stopped in the water / road (relative to the world)
      o.prevZ = o.z;
      o.z += (o.dir === -1 ? (scroll - o.sp * k) : (scroll + o.sp * k)) * dt;
      // lateral behaviours: weave (with hazard-light telegraph), yield (horn), homing (interceptors)
      if (o.tag === 'traffic' && o.cls !== 'motorcycle' && o.mode === 'car' && o.weaveT !== undefined && o.z > -230 && o.z < -30) {
        o.weaveT -= dt;
        if (o.weaveT < 0 && o.blinkT <= 0 && G.rnd() < 0.5) {
          o.blinkT = 0.9;
          if (twoWay) {
            // Change lanes strictly within own side of the double amber divider
            const tgt = o.dir === -1 ? (o.x < -11.5 ? -5.75 : -17.25) : (o.x > 11.5 ? 5.75 : 17.25);
            o.weaveV = Math.sign(tgt - o.x) * (6.5 + G.rnd() * 3.5);
          } else {
            o.weaveV = (G.rnd() > 0.5 ? 1 : -1) * (6 + G.rnd() * 5);
          }
          o.weaveT = 99;
        }
      }
      if (o.blinkT > 0) { o.blinkT -= dt; if (o.blinkT <= 0) { o.vx = o.weaveV; o.weaveHold = 1.2; } }
      if (o.weaveHold > 0) { o.weaveHold -= dt; if (o.weaveHold <= 0) { o.vx = 0; o.weaveV = 0; } }
      if (o.yieldT > 0) { o.yieldT -= dt; o.x += o.yieldV * dt; }
      if (o.homing && o.z > -190 && o.z < -4) o.x += Math.max(-9, Math.min(9, (px - o.x) * 0.9)) * dt;
      o.x += o.vx * dt;
      if (o.cls !== 'train') {
        if (twoWay && o.tag === 'traffic' && o.mode === 'car' && o.yieldT <= 0) {
          o.x = o.dir === -1 ? Math.max(-21.2, Math.min(-3.0, o.x)) : Math.max(3.0, Math.min(21.2, o.x));
        } else {
          o.x = Math.max(-26, Math.min(26, o.x));
        }
      }
      if (o.frozenT > 0) { o.frozenT -= dt; if (o.frozenT <= 0) G.freezeVisual(o, false); } if (o.pingT > 0) o.pingT -= dt; if (o.ghost > 0) o.ghost -= dt;
      if (o.falling > 0) { o.falling -= dt; o.lift = Math.max(0, o.falling * 14); }
      const bobY = o.mode === 'boat' ? Math.sin(T * 1.8 + o.bob) * (u.bob || 0.1) : 0;
      const wob = o.mode === 'balloon' ? Math.sin(T * 1.6 + o.bob) * 0.8 : 0;
      o.obj.position.set(o.x, o.baseY + bobY + wob + o.lift, o.z); o.y = o.obj.position.y;
      o.obj.rotation.z = o.mode === 'boat' ? Math.sin(T * 1.4 + o.bob) * 0.06 : (o.vx * 0.012);
      // spinning wheels / rotors / wings
      const sp = u.spin, w = u.wheels;
      const wheelV = o.dir === -1 ? -o.sp * k : (scroll + o.sp * k);
      for (let j = 0; j < w.length; j++) w[j].rotation.x += wheelV * dt * 2.2;
      if (sp.length) { if (o.cls === 'drone') for (let j = 0; j < sp.length; j++) sp[j].rotation.y += 60 * dt; else if (o.cls === 'bird') for (let j = 0; j < sp.length; j++) sp[j].rotation.z = Math.sin(T * 9 + o.bob) * 0.7 * (sp[j].userData.side || 1); }
      const bl = u.blink; if (bl && bl.length) { const siren = o.cls === 'interceptor' || o.cls === 'patrol'; const on = siren ? true : o.blinkT > 0 || (o.weaveHold > 0); const ph = Math.floor(T * (siren ? 9 : 5)) % 2;
        for (let j = 0; j < bl.length; j++) { bl[j].visible = on && (siren || ph === 0); if (siren) bl[j].material = ph === (j % 2) ? this.kit.sirenMat(0xff2a3a) : this.kit.sirenMat(0x2a6bff); } }
      if (o.z > 30 || o.z < -440) { this.release(o); if (o.z > 30 && G.onObstaclePassed) G.onObstaclePassed(o); }
    }
  }
}

/* =============================== COLLECTIBLES =============================== */
export class Collectibles {
  constructor(scene, kit, game) { this.scene = scene; this.kit = kit; this.game = game; this.list = []; this.pool = {}; this.sinceAscend = 0; }
  _acquire(kind) { const pl = this.pool[kind]; return pl && pl.length ? pl.pop() : this.kit.collectible(kind); }
  release(c) { const i = this.list.indexOf(c); if (i >= 0) this.list.splice(i, 1); this.scene.remove(c.obj); (this.pool[c.kind] || (this.pool[c.kind] = [])).push(c.obj); }
  clear() { while (this.list.length) this.release(this.list[0]); }
  pickKind() {
    const G = this.game; this.sinceAscend += 1;
    const pity = this.sinceAscend > 95 && G.runTime - (this.lastAscendT || 0) > 70;
    if (pity || G.rnd() < 0.012) { this.sinceAscend = 0; this.lastAscendT = G.runTime; return 'ascend'; }
    const r = G.rnd(); return r < 0.2 ? 'shield' : r < 0.36 ? 'nitro' : 'credit';
  }
  spawn(mode, z, opts = {}) {
    const G = this.game, kind = opts.kind || this.pickKind(), obj = this._acquire(kind), M = G.modeCfg;
    const x = opts.x !== undefined ? opts.x : (G.rnd() - 0.5) * 40, y = (opts.y !== undefined ? opts.y : M.pickupY);
    const c = { obj, kind, x, z, y, spin: G.rnd() * 6.28, bob: G.rnd() * 6.28, taken: false, magnet: false };
    obj.scale.setScalar(kind === 'ascend' ? 1.3 : 1); obj.position.set(x, y, z); obj.visible = true; this.scene.add(obj); this.list.push(c); return c;
  }
  topUp(mode, want) {
    let n = 0; while (this.list.length < want && n++ < 4) { const z = -90 - this.game.rnd() * 300, x = (this.game.rnd() - 0.5) * 40; if (this.game.obstacles.list.some(o => Math.abs(o.z - z) < 14 && Math.abs(o.x - x) < 8)) continue; this.spawn(mode, z, { x }); }
  }
  /** A line / arc of credits (risk-reward lines hug traffic). */
  line(mode, x, z, n = 6, gap = 7, arc = 0, y = null) { for (let i = 0; i < n; i++) this.spawn(mode, z - i * gap, { kind: 'credit', x: x + Math.sin(i / (n - 1) * Math.PI) * arc, y: y === null ? undefined : y }); }
  update(dt, scroll, px, py, magnetR) {
    const T = this.game.time;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i]; c.z += scroll * dt; c.spin += dt * 2.4;
      if (magnetR && Math.hypot(c.x - px, c.z) < magnetR && c.kind === 'credit') { c.x += (px - c.x) * Math.min(1, dt * 5); c.z += (0 - c.z) * Math.min(1, dt * 1.8); }
      c.obj.position.set(c.x, c.y + Math.sin(T * 2.4 + c.bob) * 0.28, c.z); c.obj.rotation.y = c.spin; if (c.kind === 'nitro') c.obj.rotation.z = Math.sin(T * 3) * 0.2;
      if (c.z > 26) this.release(c);
    }
  }
}

/* =============================== PROJECTILES =============================== */
export class Projectiles {
  constructor(scene, game, kit) {
    this.scene = scene; this.game = game; this.list = []; this.pool = [];
    this.geo = new THREE.OctahedronGeometry(0.32, 0); this.geo.scale(1, 1, 3.2);
    this.matCache = {};
  }
  _mat(hex) { return this.matCache[hex] || (this.matCache[hex] = new THREE.MeshBasicMaterial({ color: hex })); }
  _halo(hex) { const k = 'h' + hex; if (!this.matCache[k]) this.matCache[k] = new THREE.SpriteMaterial({ map: this.game.world.tex('glow'), color: hex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9, fog: false }); return this.matCache[k]; }
  fire(type, x, y, z, o = {}) {
    const hex = o.color || 0x39d7ff;
    let g = this.pool.pop(); if (!g) { g = new THREE.Group(); g.userData.core = new THREE.Mesh(this.geo, this._mat(hex)); g.userData.halo = new THREE.Sprite(this._halo(hex)); g.add(g.userData.core); g.add(g.userData.halo); }
    g.userData.core.material = this._mat(hex); g.userData.halo.material = this._halo(hex); g.userData.halo.scale.set(type === 'rail' ? 2.2 : 1.8, type === 'rail' ? 2.2 : 1.8, 1);
    g.userData.core.scale.set(type === 'rail' ? 0.6 : 1, type === 'rail' ? 0.6 : 1, type === 'rail' ? 3.4 : 1);
    g.position.set(x, y, z); g.visible = true; this.scene.add(g);
    const p = { obj: g, type, x, y, z, vz: o.speed || (type === 'rail' ? -230 : -118), vx: o.vx || 0, life: o.life || (type === 'rail' ? 1.2 : 2.1), pierce: type === 'rail' ? 99 : 0, hits: new Set(), chain: type === 'chain', color: hex, power: o.power || 1 };
    this.list.push(p); return p;
  }
  release(p) { const i = this.list.indexOf(p); if (i >= 0) this.list.splice(i, 1); this.scene.remove(p.obj); this.pool.push(p.obj); }
  clear() { while (this.list.length) this.release(this.list[0]); }
  update(dt, scroll) {
    for (let i = this.list.length - 1; i >= 0; i--) { const p = this.list[i]; p.prevZ = p.z; p.life -= dt; p.z += p.vz * dt; p.x += p.vx * dt; p.obj.position.set(p.x, p.y, p.z); p.obj.rotation.z += dt * 8; if (p.life <= 0 || p.z < -380) this.release(p); }
  }
}
