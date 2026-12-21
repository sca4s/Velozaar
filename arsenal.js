/**
 * =====================================================================
 * VELOZAAR · arsenal.js
 * Blaster + horn + tactical kit.
 *   · Burst limiter: any 3 uses in a row → 3 s cooldown (blaster AND horn)
 *   · Capacitor (0‥100) charged by near-misses / parries / energy cells
 *   · Weapons: plasma · rail · twin · chain · cryo · lock-on · EMP · gravity · nova
 *   · Horn: tap = lane beam · hold = shock dome · sonar ping · biome resonance
 *   · Parry · phase-blink · focus time-dilation · thermal visor · companion drones
 * =====================================================================
 */
import { TUNING } from './config.js';
const THREE = window.THREE;

export const WEAPONS = {
  plasma:  { name: 'Plasma Bolt',        icon: 'fa-bolt',              color: 0x39d7ff, note: 'Fast single bolt' },
  rail:    { name: 'Piercing Rail',      icon: 'fa-arrows-up-down',    color: 0xffffff, note: 'Pierces everything in the lane' },
  twin:    { name: 'Twin-Beam Splitter', icon: 'fa-code-branch',       color: 0x8a9bff, note: 'Two wing beams clear the side lanes' },
  chain:   { name: 'Chain Lightning',    icon: 'fa-bolt-lightning',    color: 0xbff4ff, note: 'Arcs to nearby traffic' },
  cryo:    { name: 'Cryo-Stasis Lance',  icon: 'fa-snowflake',         color: 0x9fe8ff, note: 'Freeze, then smash for bonus' },
  lock:    { name: 'Lock-On Volley',     icon: 'fa-crosshairs',        color: 0xffd45a, note: 'Hold to mark 3 targets, release to fire' },
  emp:     { name: 'EMP Shockwave',      icon: 'fa-circle-radiation',  color: 0x7a6cff, note: 'Pushes traffic across lanes', cap: 35 },
  gravity: { name: 'Gravity Well',       icon: 'fa-circle-dot',        color: 0x8f6bff, note: 'Pulls cars in, implodes', cap: 60 }
};
export const WEAPON_ORDER = ['plasma', 'rail', 'twin', 'chain', 'cryo', 'lock', 'emp', 'gravity'];

/** "Use it three times in a row, then it cools down for three seconds." */
export class Burst {
  constructor(max = 3, window = 1.6, lock = 3) { this.max = max; this.win = window; this.lock = lock; this.n = 0; this.last = -9; this.lockUntil = -9; }
  ready(t) { return t >= this.lockUntil; }
  use(t) { if (t < this.lockUntil) return false; if (t - this.last > this.win) this.n = 0; this.n++; this.last = t; if (this.n >= this.max) { this.lockUntil = t + this.lock; this.n = 0; return 'locked'; } return true; }
  pips(t) { if (t < this.lockUntil) return 0; return (t - this.last > this.win) ? this.max : this.max - this.n; }
  lockFrac(t) { return t < this.lockUntil ? (this.lockUntil - t) / this.lock : 0; }
  reset() { this.n = 0; this.last = -9; this.lockUntil = -9; }
}

export class Arsenal {
  constructor(g) {
    this.g = g; this.fireB = new Burst(); this.hornB = new Burst(); this.weapon = 'plasma'; this.cap = 40;
    this.cd = 0; this.hornCd = 0; this.parryT = 0; this.sonarT = 0; this.visorT = 0; this.focusT = 0; this.blinkT = 0; this.glideT = 0;
    this.locks = []; this.lockT = 0; this.wells = []; this.droneType = 'none'; this.drone = null; this.aegisT = 0; this.gunT = 2; this.domeCharge = 0; this.nitroDriftT = 0;
    this._ret = []; this.rings = []; this._lastFireHeld = false;
    this._buildFx();
  }
  _buildFx() {
    const g = this.g, scene = g.scene, tex = n => g.world.tex(n);
    this.retMat = new THREE.SpriteMaterial({ map: tex('reticle'), color: 0xffffff, transparent: true, depthTest: false, depthWrite: false, fog: false, opacity: 0.95 });
    this.retPool = []; for (let i = 0; i < 12; i++) { const s = new THREE.Sprite(this.retMat.clone()); s.visible = false; s.renderOrder = 20; s.scale.set(4, 4, 1); scene.add(s); this.retPool.push(s); }
    this.ringGeo = new THREE.RingGeometry(0.92, 1.0, 40); this.ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; m.renderOrder = 6; scene.add(m); this.rings.push({ mesh: m, t: 0, dur: 1, r: 1, active: false }); }
    // gravity well orb
    this.wellGeo = new THREE.SphereGeometry(1, 10, 8);
  }
  reset() {
    this.fireB.reset(); this.hornB.reset(); this.cap = 40; this.cd = this.hornCd = this.parryT = this.sonarT = this.visorT = this.focusT = this.blinkT = this.glideT = 0; this.locks.length = 0; this.aegisT = 0; this.gunT = 2; this.domeCharge = 0;
    this.wells.forEach(w => { this.g.scene.remove(w.mesh); }); this.wells.length = 0; this.retPool.forEach(s => { s.visible = false; }); this.rings.forEach(r => { r.active = false; r.mesh.visible = false; });
    this.g.slow = 1; if (this.g.ui && this.g.ui.visor) this.g.ui.visor(false);
  }
  addCap(n) { this.cap = Math.max(0, Math.min(TUNING.nitroMax, this.cap + n)); }
  setDrone(type) {
    this.droneType = type || 'none'; if (this.drone) { this.g.scene.remove(this.drone); this.drone = null; }
    if (this.droneType === 'none') return; const col = { magnet: 0xffd45a, recon: 0x39d7ff, aegis: 0x2dff9a, gunner: 0xff6a3d }[this.droneType] || 0xffffff;
    const grp = new THREE.Group(); grp.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color: col })));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 4, 16), new THREE.MeshBasicMaterial({ color: 0xffffff })); ring.rotation.x = Math.PI / 2; grp.add(ring);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.g.world.tex('glow'), color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 })); glow.scale.set(2.2, 2.2, 1); grp.add(glow);
    this.drone = grp; this.g.scene.add(grp);
  }

  /* ---------------------------- frame ---------------------------- */
  update(dt, inp) {
    const g = this.g, t = g.time; this.cd -= dt; this.hornCd -= dt; this.parryT -= dt;
    this.addCap(dt * 0.9);                           // slow trickle so the capacitor always comes back
    if (inp) {
      if (g.input.consume('weapon')) this.cycle(1); if (g.input.consume('weaponPrev')) this.cycle(-1);
      if (g.input.consume('nova')) this.nova(); if (g.input.consume('blink')) this.blink(); if (g.input.consume('focus')) this.focus(); if (g.input.consume('visor')) this.visor();
      // blaster
      if (this.weapon === 'lock') this._lockUpdate(dt, inp.fire);
      else if (inp.fire && this.cd <= 0) { if (this.fire()) this.cd = TUNING.shotCooldown; }
      // horn
      if (g.input.consume('horn')) this.hornTap();
      if (inp.horn && inp.hornHeld > 0.55) { this.domeCharge = Math.min(1, (inp.hornHeld - 0.55) / 0.9); } else if (this.domeCharge > 0.25 && !inp.horn) { this.dome(this.domeCharge); this.domeCharge = 0; } else if (!inp.horn) this.domeCharge = 0;
    }
    // timers
    if (this.sonarT > 0) this.sonarT -= dt; if (this.visorT > 0) { this.visorT -= dt; if (this.visorT <= 0 && g.ui.visor) g.ui.visor(false); }
    if (this.focusT > 0) { this.focusT -= dt; g.slow = 0.6; if (this.focusT <= 0) { g.slow = 1; g.ui.flash && g.ui.flash('focus-end'); } }
    if (this.blinkT > 0) this.blinkT -= dt; if (this.aegisT > 0) this.aegisT -= dt;
    this._wells(dt); this._rings(dt); this._reticles(dt); this._drone(dt);
    // HUD
    const ui = g.ui; if (ui) { ui.setBar && ui.setBar('capacitor', this.cap / 100); ui.setBind && ui.setBind('capPct', Math.round(this.cap)); ui.setBind && ui.setBind('weapon', WEAPONS[this.weapon].name);
      ui.setPips && ui.setPips('fire', this.fireB.pips(t), this.fireB.lockFrac(t)); ui.setPips && ui.setPips('horn', this.hornB.pips(t), this.hornB.lockFrac(t)); ui.setBar && ui.setBar('dome', this.domeCharge); }
  }
  cycle(dir) {
    const i = WEAPON_ORDER.indexOf(this.weapon); this.weapon = WEAPON_ORDER[(i + dir + WEAPON_ORDER.length) % WEAPON_ORDER.length]; this.locks.length = 0;
    const w = WEAPONS[this.weapon]; this.g.audio.playUITap(700 + WEAPON_ORDER.indexOf(this.weapon) * 40); this.g.ui.toast && this.g.ui.toast(w.name, w.icon); this.g.ui.setBind && this.g.ui.setBind('weapon', w.name); this.g.ui.setWeaponIcon && this.g.ui.setWeaponIcon(w.icon);
  }
  _y() { return this.g.modeCfg.projY + this.g.py; }

  /* ---------------------------- blaster ---------------------------- */
  fire() {
    const g = this.g, t = g.time, w = WEAPONS[this.weapon];
    if (w.cap) { if (this.cap < w.cap) { this._deny(); return false; } this.cap -= w.cap; }
    else { const r = this.fireB.use(t); if (!r) { this._deny(); return false; } if (r === 'locked') { g.audio.playCooldown(); g.ui.popup && g.ui.popup('BLASTER COOLING 3s', 'warn'); } }
    g.blastsFired++; this.parryT = 0.2; g.audio.playLaserPew(); g.noBlaster = false; g.cleanSector = false;
    const y = this._y(), px = g.px, P = g.projectiles;
    switch (this.weapon) {
      case 'plasma': P.fire('plasma', px, y, -2.2, { color: w.color }); break;
      case 'rail': P.fire('rail', px, y, -2.2, { color: w.color }); g.audio.playNitro && g.audio.playUITap(1800); break;
      case 'twin': P.fire('plasma', px - 0.8, y, -2, { color: w.color, vx: -15, speed: -105 }); P.fire('plasma', px + 0.8, y, -2, { color: w.color, vx: 15, speed: -105 }); break;
      case 'chain': P.fire('chain', px, y, -2.2, { color: w.color }); break;
      case 'cryo': P.fire('cryo', px, y, -2.2, { color: w.color, speed: -96 }); break;
      case 'emp': this.emp(); break;
      case 'gravity': this.gravity(); break;
    }
    g.ui.setPips && g.ui.setPips('fire', this.fireB.pips(t), this.fireB.lockFrac(t)); if (g.input.pad && g.vibrate) g.vibrate(8);
    return true;
  }
  _deny() { const g = this.g; if (g.time - (this._denyT || 0) > 0.5) { this._denyT = g.time; g.audio.playErrorBuzz(); } }

  /** Called by the game when a projectile touches an obstacle. */
  onHit(p, o) {
    const g = this.g;
    if (p.type === 'cryo') { o.frozenT = 3.2; g.freezeVisual(o, true); g.particles.burst(o.x, o.y + 1, o.z, 14, [0x9fe8ff, 0xffffff], 9, 0.3, 0.7, 8, true); g.audio.playShieldDeflect(); g.addScore(15); return false; }
    // point-blank bonus
    const pb = o.z > -22; if (pb) { g.addScore(60); this.addCap(8); g.ui.popup && g.ui.popup('POINT BLANK +60', 'gold'); g.hitStop(0.04); }
    const killed = g.damageObstacle(o, 1, p.type); 
    if (p.type === 'chain') this._chain(o);
    return killed;
  }
  _chain(o) {
    const g = this.g; let n = 0; const list = g.obstacles.list.filter(q => q !== o && !q.dead && q.tag !== 'friendly' && Math.abs(q.x - o.x) < 14 && Math.abs(q.z - o.z) < 46).sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z));
    for (const q of list) { if (n >= 2) break; g.arcFx(o, q); g.damageObstacle(q, 1, 'chain'); n++; }
    if (n) g.ui.popup && g.ui.popup('CHAIN ×' + (n + 1), 'cyan');
  }

  /* ---------------------------- lock-on ---------------------------- */
  _lockUpdate(dt, held) {
    const g = this.g;
    if (held) {
      this.lockT -= dt;
      if (this.lockT <= 0 && this.locks.length < 3) {
        this.lockT = 0.16; const px = g.px, cand = g.obstacles.list.filter(o => !o.dead && !this.locks.includes(o) && o.z < -8 && o.z > -175 && Math.abs(o.x - px) < 15).sort((a, b) => b.z - a.z)[0];
        if (cand) { this.locks.push(cand); g.audio.playUITap(900 + this.locks.length * 160); }
      }
    } else if (this._lastFireHeld && this.locks.length) {
      const r = this.fireB.use(g.time);
      if (r) { if (r === 'locked') g.audio.playCooldown(); const y = this._y(); this.locks.forEach(o => { if (!o.dead) { g.beamFx(g.px, y, o); g.damageObstacle(o, 99, 'lock'); } }); g.audio.playLaserPew(); g.addScore(25 * this.locks.length); g.ui.popup && g.ui.popup('VOLLEY ×' + this.locks.length, 'gold'); g.blastsFired++; g.noBlaster = false; this.parryT = 0.2; }
      else this._deny(); this.locks.length = 0;
    }
    if (!held && !this._lastFireHeld) this.locks.length = 0; this._lastFireHeld = held;
  }

  /* ---------------------------- heavy slot weapons ---------------------------- */
  emp() { const g = this.g; this.ring(g.px, 0.3, 0, 0x7a6cff, 36, 0.6); g.shake(0.25); g.obstacles.list.forEach(o => { if (o.z < -4 && o.z > -80) { const d = Math.sign(o.x - g.px) || (g.rnd() > 0.5 ? 1 : -1); o.yieldT = 1.4; o.yieldV = d * (14 + g.rnd() * 6); o.weaveV = 0; o.blinkT = 0; } }); g.audio.playShieldDeflect(); g.ui.popup && g.ui.popup('EMP', 'violet'); }
  gravity() {
    const g = this.g; this.wellMat = this.wellMat || new THREE.MeshBasicMaterial({ color: 0x120a2a }); this.wellHalo = this.wellHalo || new THREE.SpriteMaterial({ map: g.world.tex('glow'), color: 0x8f6bff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.95 });
    const m = new THREE.Mesh(this.wellGeo, this.wellMat); const halo = new THREE.Sprite(this.wellHalo); halo.scale.set(5, 5, 1); m.add(halo);
    m.scale.setScalar(1.1); m.position.set(g.px, this._y(), -10); g.scene.add(m); this.wells.push({ mesh: m, t: 0, x: g.px, z: -10 }); g.audio.playPortal();
  }
  _wells(dt) {
    const g = this.g;
    for (let i = this.wells.length - 1; i >= 0; i--) {
      const w = this.wells[i]; w.t += dt; w.z -= 26 * dt; w.mesh.position.z = w.z; w.mesh.scale.setScalar(1.1 + Math.sin(w.t * 12) * 0.12);
      g.obstacles.list.forEach(o => { const dz = o.z - w.z, dx = o.x - w.x; if (Math.abs(dz) < 42 && Math.abs(dx) < 24) { o.x -= dx * Math.min(1, dt * 2.4); o.z -= dz * Math.min(1, dt * 0.4) * (dz > 0 ? 0.3 : 1) * 0; } });
      if (w.t > 2.0) { g.obstacles.list.forEach(o => { if (!o.dead && Math.abs(o.x - w.x) < 10 && Math.abs(o.z - w.z) < 24) g.damageObstacle(o, 99, 'gravity'); }); this.ring(w.x, 1, w.z, 0x8f6bff, 24, 0.6); g.shake(0.4); g.audio.playVoxelExplosion(true); g.scene.remove(w.mesh); this.wells.splice(i, 1); }
    }
  }
  nova() {
    const g = this.g; if (this.cap < 100) { this._deny(); g.ui.popup && g.ui.popup('NOVA NEEDS A FULL CAPACITOR', 'warn'); return; }
    this.cap = 0; let n = 0; g.obstacles.list.forEach(o => { if (!o.dead && Math.abs(o.z) < 52) { g.damageObstacle(o, 99, 'nova'); n++; } });
    this.ring(g.px, 0.4, 0, 0xffd45a, 52, 0.7); this.ring(g.px, 0.4, 0, 0xffffff, 38, 0.5); g.particles.burst(g.px, g.modeCfg.hitY + g.py, 0, 40, [0xffd45a, 0xffffff, 0x39d7ff], 24, 0.5, 1.0, 6, true);
    g.shake(0.8); g.ui && g.ui.flash && g.ui.flash('boost'); g.audio.playVoxelExplosion(true); g.addScore(n * 40); g.ui.popup && g.ui.popup(n ? 'NOVA  ×' + n : 'NOVA', 'gold'); g.hitStop(0.06);
  }

  /* ---------------------------- horn ---------------------------- */
  hornTap() {
    const g = this.g, t = g.time; if (this.hornCd > 0) return; const r = this.hornB.use(t);
    if (!r) { this._deny(); g.ui.popup && g.ui.popup('HORN COOLING', 'warn'); return; } if (r === 'locked') { g.audio.playCooldown(); g.ui.popup && g.ui.popup('HORN COOLING 3s', 'warn'); }
    this.hornCd = 0.4; this.parryT = 0.2; g.hornsUsed++; g.audio.playHorn(g.mode === 'balloon' ? 'balloon' : g.mode === 'boat' ? 'boat' : 'car', g.prefs.hornPreset);
    const w = TUNING.hornWidth, range = TUNING.hornRange, px = g.px; let moved = 0;
    g.obstacles.list.forEach(o => { if (o.z < -6 && o.z > -range && Math.abs(o.x - px) < w + o.hx) { const d = Math.sign(o.x - px) || (g.rnd() > 0.5 ? 1 : -1); o.yieldT = 2.4; o.yieldV = d * (9 + g.rnd() * 6); o.blinkT = 0; moved++; if (o.cls === 'bird') g.scatterBird && g.scatterBird(o); } });
    this.ring(px, 0.3, 0, g.riderColor(), 18, 0.5);
    const dark = g.world.enclosed > 0.4 || (1 - g.world.n.daylight) > 0.8 && g.world.n.fogD > 0.0048; if (dark || this.droneType === 'recon' || g.sonarUnlocked) this.sonar();
    g.enc && g.enc.onHorn && g.enc.onHorn();
    this._resonance(); if (moved) g.ui.popup && g.ui.popup('CLEAR  ×' + moved, 'cyan'); g.vibrate && g.vibrate(30);
  }
  /** hold & release: shock dome that shoves side traffic outward */
  dome(k) {
    const g = this.g; g.audio.playHorn(g.mode === 'balloon' ? 'balloon' : g.mode === 'boat' ? 'boat' : 'car', g.prefs.hornPreset); g.audio.playVoxelExplosion(false);
    const r = this.hornB.use(g.time); if (!r) return; const rad = 26 + k * 24;
    g.obstacles.list.forEach(o => { const d = Math.hypot(o.x - g.px, o.z); if (d < rad + 22) { const s = Math.sign(o.x - g.px) || 1; o.yieldT = 1.6; o.yieldV = s * (16 + 10 * k); if (d < 26 && o.cls !== 'train' && o.tag === 'traffic') o.sp = Math.max(0, o.sp - 12 * k); } });
    this.ring(g.px, 0.4, 0, g.riderColor(), rad, 0.7); this.ring(g.px, 0.4, 0, 0xffffff, rad * 0.7, 0.5); g.shake(0.35 * k); g.ui.popup && g.ui.popup('SHOCK DOME', 'cyan'); this.hornCd = 0.6;
    g.enc && g.enc.onHorn && g.enc.onHorn(true);
  }
  sonar() { this.sonarT = 3; this.g.ui.popup && this.g.ui.popup('SONAR PING', 'emerald'); this.ring(this.g.px, 0.3, -20, 0x2dff9a, 48, 1.1); }
  _resonance() {
    const g = this.g, b = g.world.palKey;
    if (b === 'gothiccastle' || b === 'gothicbalcony') { g.audio.playBell && g.audio.playBell(); g.world.flare = 1; }
    else if (b === 'underwater' || b === 'lagoon') { g.world.flare = 0.8; g.particles.burst(g.px, 2 + g.py, -6, 14, [0x7affea, 0xffffff], 5, 0.3, 1.4, -1.5, true); }
    else if (b === 'alpine' || b === 'snow') { g.shake(0.25); g.particles.burst(g.px, 5, 24, 26, [0xffffff, 0xdfeaf5], 10, 0.8, 1.6, 5); }
    else if (b === 'angelic' && g.ascendT > 0) { g.ascendT = Math.min(TUNING.ascendDuration + 4, g.ascendT + 1.5); g.ui.popup && g.ui.popup('RESONANCE +1.5s', 'gold'); }
  }

  /* ---------------------------- tactical ---------------------------- */
  blink() {
    const g = this.g; if (this.blinkT > 0) return; if (this.cap < 30) { this._deny(); return; } this.cap -= 30; this.blinkT = 0.55; g.dist += 15; g.addScore(15);
    g.particles.burst(g.px, g.modeCfg.hitY + g.py, 4, 22, [0x39d7ff, 0xffffff, 0x2a2f3a], 14, 0.45, 0.7, 4, true); g.shake(0.2); g.kickFov = 14; g.audio.playWhoosh(); g.ui.popup && g.ui.popup('PHASE BLINK', 'cyan');
    g.obstacles.list.forEach(o => { if (o.z > -42 && o.z < 4 && Math.abs(o.x - g.px) < o.hx + 3) o.ghost = 0.6; });
  }
  focus() { const g = this.g; if (this.focusT > 0) return; if (this.cap < 50) { this._deny(); g.ui.popup && g.ui.popup('FOCUS NEEDS 50 CAPACITOR', 'warn'); return; } this.cap -= 50; this.focusT = 4; g.slow = 0.6; g.ui.flash && g.ui.flash('focus'); g.audio.playPortal(); g.ui.popup && g.ui.popup('RIDER FOCUS', 'emerald'); }
  visor() { const g = this.g; if (this.visorT > 0) { this.visorT = 0.01; return; } if (this.cap < 12) { this._deny(); return; } this.cap -= 12; this.visorT = 4; g.ui.visor && g.ui.visor(true); this.sonarT = Math.max(this.sonarT, 4); g.audio.playUITap(1200); }
  /** Perfect parry: horn/blast pressed just before impact. */
  tryParry(o) {
    if (this.parryT <= 0) return false; const g = this.g; this.parryT = 0; g.parryCount++; const dir = Math.sign(o.x - g.px) || 1; o.yieldT = 1.2; o.yieldV = dir * 22; o.ghost = 0.5;
    g.particles.burst(g.px + dir * 1.2, g.modeCfg.hitY + g.py, o.z, 22, [0xffd45a, 0xffffff, 0xff8a1f], 16, 0.35, 0.6, 12, true); g.shake(0.3); g.hitStop(0.05);
    g.audio.playShieldDeflect(); g.audio.playCreditChime(); g.collectCredit(1, true); this.addCap(20); g.addCombo(1); g.ui.popup && g.ui.popup('PERFECT PARRY +💎', 'gold'); return true;
  }
  /** Aegis drone: one free save, then a 22 s recharge. */
  aegisBlock() { if (this.droneType !== 'aegis' || this.aegisT > 0) return false; this.aegisT = 22; this.g.ui.popup && this.g.ui.popup('AEGIS DRONE BLOCKED', 'emerald'); this.g.audio.playShieldDeflect(); return true; }

  /* ---------------------------- visual helpers ---------------------------- */
  ring(x, y, z, hex, maxR, dur) { const r = this.rings.find(q => !q.active) || this.rings[0]; r.active = true; r.t = 0; r.dur = dur; r.r = maxR; r.mesh.position.set(x, y, z); r.mesh.material.color.setHex(hex); r.mesh.visible = true; r.mesh.scale.setScalar(1); }
  _rings(dt) { this.rings.forEach(r => { if (!r.active) return; r.t += dt; const k = r.t / r.dur; if (k >= 1) { r.active = false; r.mesh.visible = false; return; } r.mesh.scale.setScalar(1 + k * r.r); r.mesh.material.opacity = (1 - k) * 0.85; r.mesh.position.z += this.g.speed * dt * 0.5; }); }
  _reticles(dt) {
    const g = this.g, show = this.sonarT > 0 || this.visorT > 0, col = this.visorT > 0 ? 0x2dff9a : g.riderColor(); let n = 0;
    const put = (x, y, z, c, sc) => { if (n >= this.retPool.length) return; const s = this.retPool[n++]; s.visible = true; s.position.set(x, y, z); s.material.color.setHex(c); const k = sc * (1 + Math.sin(g.time * 8 + n) * 0.06); s.scale.set(k, k, 1); };
    if (show) g.obstacles.list.forEach(o => { if (o.z < -6 && o.z > -170) put(o.x, o.y + o.hz * 0.4 + 2.4, o.z, o.cls === 'rock' || o.tag === 'gate' ? 0xff6a3d : col, 3.6 + o.hx); });
    this.locks.forEach(o => { if (!o.dead) put(o.x, o.y + 2.2, o.z, 0xffd45a, 4.6 + o.hx); });
    for (let i = n; i < this.retPool.length; i++) this.retPool[i].visible = false;
  }
  _drone(dt) {
    const g = this.g, d = this.drone; if (!d) return; const a = g.time * 2.2;
    d.position.set(g.px + Math.cos(a) * 2.6, g.modeCfg.hitY + g.py + 2.4 + Math.sin(a * 1.3) * 0.4, Math.sin(a) * 1.8); d.rotation.y += dt * 4; d.visible = g.state === 'PLAYING' || g.state === 'PAUSED';
    if (this.droneType === 'magnet') g.magnetR = 30; else g.magnetR = 0;
    if (this.droneType === 'recon') this.sonarT = Math.max(this.sonarT, 0.3);
    if (this.droneType === 'gunner' && g.state === 'PLAYING') { this.gunT -= dt; if (this.gunT <= 0) { const o = g.obstacles.list.filter(q => !q.dead && q.z < -12 && q.z > -120 && Math.abs(q.x - g.px) < 4 && q.hx < 1.8 && q.tag === 'traffic').sort((a, b) => b.z - a.z)[0]; if (o) { g.projectiles.fire('plasma', d.position.x, d.position.y, d.position.z - 1, { color: 0xff6a3d }); this.gunT = 2.2; } else this.gunT = 0.4; } }
  }
}
