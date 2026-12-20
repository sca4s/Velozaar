/**
 * =====================================================================
 * VELOZAAR · encounters.js
 * Everything that makes a run more than dodging:
 *   pads   – boost · conveyor · ramp · apex chain · geothermal vent · whirlpool · thermal · lift
 *   gates  – laser · portcullis · blast door · sluice (shoot the lock node, or honk) · Grand Tour boss gates
 *   specials – monorail train · armoured diamond convoy · racer pack (Ace Thread) · interceptor bounty · crates
 *   debris – telegraphed falling rock inside tunnels
 *   secret archways → 15 s traffic-free diamond detours
 *   risk-reward diamond lines · live weather fronts
 * =====================================================================
 */
import { SPECIAL_CLASSES } from './vehicles.js';
import { TRAFFIC_COLORS, TUNING } from './config.js';
const THREE = window.THREE;

const TUNNELS = ['rockTunnel', 'cavern', 'crystalGrotto'];

export class Encounters {
  constructor(g) {
    this.g = g; this.pads = []; this.gates = []; this.arches = []; this.packs = []; this.markers = []; this.padPool = {}; this.gatePool = {}; this.archPool = [];
    this.reset(); g.world.onStructSpawn = s => this.onStruct(s);
    this.markMat = new THREE.SpriteMaterial({ map: g.world.tex('reticle'), color: 0xff3347, transparent: true, depthTest: false, depthWrite: false, fog: false, opacity: 0.95 });
  }
  reset() {
    const g = this.g;
    [...this.pads].forEach(p => this._relPad(p)); [...this.gates].forEach(p => this._relGate(p)); [...this.arches].forEach(p => this._relArch(p)); this.markers.forEach(m => { g.scene.remove(m.sprite); }); this.markers = []; this.packs = [];
    this.nextPad = 11; this.nextGate = 62; this.nextSpecial = 24; this.nextPattern = 15; this.nextArch = 90; this.nextFront = 55; this.nextDebris = 3; this.apex = { n: 0, t: -9 };
    this.nextBoss = 5000; this.warn = 0; this.streamT = 0; this.frontT = 0; this.frontType = null; this.frontK = 0; this.frontDur = 0;
    if (g.world) { g.world.front.rain = g.world.front.snow = g.world.front.dust = g.world.front.embers = 0; }
  }

  /* ============================ pads ============================ */
  spawnPad(kind, x, z) {
    const g = this.g, pl = this.padPool[kind], obj = pl && pl.length ? pl.pop() : g.kit.pad(kind), p = { obj, kind, x, z, r: obj.userData.r, len: obj.userData.len || obj.userData.r, used: false, t: 0, prev: z };
    obj.position.set(x, g.mode === 'boat' ? 0.05 : 0, z); obj.visible = true; g.scene.add(obj); this.pads.push(p); return p;
  }
  _relPad(p) { const i = this.pads.indexOf(p); if (i >= 0) this.pads.splice(i, 1); this.g.scene.remove(p.obj); (this.padPool[p.kind] || (this.padPool[p.kind] = [])).push(p.obj); }
  _schedPad() {
    const g = this.g, mode = g.mode, b = g.world.palKey, r = g.rnd(), x = (g.rnd() - 0.5) * 30;
    if (mode === 'car') {
      if (['canyon', 'desert', 'alpine'].includes(b) && r > 0.45) { for (let i = 0; i < 3; i++) this.spawnPad('apex', (i % 2 ? 1 : -1) * 12, -330 - i * 40); g.ui.popup && g.ui.popup('HAIRPIN CHICANE AHEAD', 'warn'); return; }
      this.spawnPad(r < 0.36 ? 'boost' : r < 0.62 ? 'conveyor' : r < 0.84 ? 'ramp' : 'lift', x, -330);
    } else if (mode === 'boat') this.spawnPad(r < 0.35 ? 'boost' : r < 0.8 ? 'whirl' : 'ramp', x, -330);
    else this.spawnPad(r < 0.62 ? 'thermal' : 'boost', x, -330);
  }
  onStruct(s) {
    const g = this.g; if (!g || !TUNNELS.includes(s.type)) return;
    if (g.mode === 'car' || g.mode === 'boat') for (let i = 0; i < 2; i++) this.spawnPad('vent', (i ? 1 : -1) * (5 + g.rnd() * 10), s.z + (g.rnd() - 0.5) * 50);
    this.tunnel = s;
  }
  _updatePads(dt, scroll) {
    const g = this.g, T = g.time; let onConveyor = false;
    for (let i = this.pads.length - 1; i >= 0; i--) {
      const p = this.pads[i]; p.prev = p.z; p.z += scroll * dt; p.obj.position.z = p.z; p.t += dt;
      if (p.kind === 'whirl') p.obj.rotation.y += dt * 2.2; else if (p.kind === 'vent') { const k = 1 + Math.sin(T * 6 + p.x) * 0.05; p.obj.scale.set(k, 1, k); } else if (p.kind === 'thermal') p.obj.rotation.y += dt * 1.4; else if (p.kind === 'lift') p.obj.rotation.y -= dt * 0.8;
      const dz = p.z, dx = g.px - p.x;
      if (!p.used && Math.abs(dz) < p.r * 0.95 && Math.abs(dx) < p.r && g.py < 3.2) this._padHit(p, dx, dz);
      if (p.kind === 'conveyor' && Math.abs(dz) < p.len && Math.abs(dx) < p.r && g.py < 2) onConveyor = true;
      if (p.z - p.r > 40) this._relPad(p);
    }
    g.conveyorT = onConveyor ? 0.25 : Math.max(0, (g.conveyorT || 0) - dt);
  }
  _padHit(p, dx, dz) {
    const g = this.g, A = g.arsenal, pop = (t, k) => g.ui.popup && g.ui.popup(t, k); p.used = true;
    switch (p.kind) {
      case 'boost': g.surge = 1.6; g.nitro = Math.min(TUNING.nitroMax, g.nitro + 12); g.audio.playNitro(); g.kickFov = 12; pop('BOOST PAD', 'cyan'); g.addScore(30); break;
      case 'conveyor': p.used = false; break;
      case 'ramp': g.jumpVy = g.mode === 'boat' ? 13 : 16; g.audio.playWhoosh(); pop('LAUNCH', 'cyan'); g.collectibles.line(g.mode, g.px, -26, 6, 8, 0, g.modeCfg.pickupY + 4.2); g.addScore(40); break;
      case 'vent': g.ventT = 1.5; A.addCap(35); g.audio.playPortal(); g.particles.burst(p.x, 1, p.z, 22, [0xff8a1f, 0xffd45a], 9, 0.35, 0.9, -4, true); pop('VENT LIFT  +CAPACITOR', 'orange'); g.shake(0.2); break;
      case 'apex': if (g.runTime - this.apex.t < 4.4) this.apex.n++; else this.apex.n = 1; this.apex.t = g.runTime; pop('APEX ' + this.apex.n + '/3', 'gold');
        if (this.apex.n >= 3) { g.surge = 2.2; g.nitro = Math.min(TUNING.nitroMax, g.nitro + 22); g.kickFov = 16; g.audio.playAscend(); pop('SLINGSHOT!', 'gold'); g.addScore(120); this.apex.n = 0; } else g.audio.playCombo(this.apex.n); break;
      case 'whirl': { const d = Math.hypot(dx, dz); if (d > p.r * 0.5) { g.surge = 1.4; g.audio.playNitro(); pop('WHIRLPOOL SLINGSHOT', 'cyan'); g.addScore(50); } else { g.spinT = 0.9; g.audio.playErrorBuzz(); pop('SWIRLED!', 'warn'); g.resetCombo && g.resetCombo(); } break; }
      case 'thermal': g.thermalT = 1.9; g.audio.playShieldPowerup(); pop('THERMAL COLUMN', 'gold'); g.collectibles.line(g.mode, g.px, -30, 5, 8, 0, g.modeCfg.pickupY + 3); break;
      case 'lift': if (!g.world.blockLift) { g.startAscend(3.4, 'lift'); pop('LIFT PAD', 'cyan'); } break;
    }
  }

  /* ============================ gates ============================ */
  _relGate(gt) { const i = this.gates.indexOf(gt); if (i >= 0) this.gates.splice(i, 1); this.g.scene.remove(gt.obj); (this.gatePool[gt.style] || (this.gatePool[gt.style] = [])).push(gt.obj); }
  spawnGate(style, opts = {}) {
    const g = this.g, pl = this.gatePool[style], obj = pl && pl.length ? pl.pop() : g.kit.gate(style), side = g.rnd() > 0.5 ? 1 : -1, bar = obj.userData.barrier;
    bar.position.set(-side * 26 * 0.11, 0, 0); bar.scale.set(0.78, 1, 1); obj.userData.open = 0; obj.position.set(0, g.mode === 'boat' ? 0 : 0, -340); obj.visible = true; g.scene.add(obj);
    const gt = { obj, style, z: -340, prev: -340, open: 0, opening: false, side, boss: !!opts.boss, openedAt: -1, done: false, hornOpens: style === 'sluice' };
    this.gates.push(gt); if (this.g.ui.popup) this.g.ui.popup(opts.boss ? 'MILESTONE GATE: SHOOT THE LOCK' : style === 'sluice' ? 'SLUICE GATE: HONK TO OPEN' : 'CHECKPOINT: SHOOT THE LOCK', 'warn'); return gt;
  }
  _open(gt, how) {
    if (gt.opening) return; gt.opening = true; gt.openedAt = this.g.runTime; const g = this.g; g.audio.playShieldPowerup(); g.particles.burst(0, 12, gt.z, 26, [0xffd45a, 0x39d7ff, 0xffffff], 14, 0.4, 0.9, 6, true); g.shake(0.25); g.ui.popup && g.ui.popup(how === 'horn' ? 'GATE HELD OPEN' : 'LOCK BROKEN', 'gold'); g.addCap && g.arsenal.addCap(10);
  }
  /** Called by the game for every projectile each frame. Returns true if it opened a gate. */
  tryHitGate(p) { for (const gt of this.gates) { if (gt.opening || gt.done) continue; if (p.prevZ >= gt.z - 2 && p.z <= gt.z + 2 && Math.abs(p.x) < 7) { this._open(gt, 'shot'); return true; } } return false; }
  onHorn(dome) { const g = this.g; this.gates.forEach(gt => { if ((gt.hornOpens || dome) && gt.z > -110 && gt.z < 0 && !gt.opening) this._open(gt, 'horn'); }); if (g.mode === 'boat') this.gates.forEach(gt => { if (gt.style === 'sluice' && gt.z > -140 && !gt.opening) this._open(gt, 'horn'); }); }
  _updateGates(dt, scroll) {
    const g = this.g;
    for (let i = this.gates.length - 1; i >= 0; i--) {
      const gt = this.gates[i]; gt.prev = gt.z; gt.z += scroll * dt; gt.obj.position.z = gt.z; const bar = gt.obj.userData.barrier;
      if (gt.opening && gt.open < 1) { gt.open = Math.min(1, gt.open + dt / 0.6); const k = gt.open * gt.open * (3 - 2 * gt.open); bar.position.y = gt.style === 'sluice' ? -k * 11 : k * 14; }
      if (!gt.done && gt.prev < -1.2 && gt.z >= -1.2) {
        gt.done = true; const inGap = gt.side * g.px > 16.8, closed = gt.open < 0.55;
        if (closed && !inGap && g.py < 5 && !(g.arsenal.blinkT > 0)) { g.playerHit({ x: 0, z: 0, hx: 26, cls: 'gate', tag: 'gate', obj: gt.obj }, 'gate'); }
        else if (!closed) { const early = g.runTime - gt.openedAt > 0.8; g.surge = 1.8; g.kickFov = 10; g.audio.playAscend(); g.addScore(gt.boss ? 400 : 150); g.collectibles.line(g.mode, 0, -30, gt.boss ? 14 : 7, 6, 12); g.ui.popup && g.ui.popup(early ? 'CLEAN CROSSING' : 'GATE CLEARED', 'gold'); if (gt.boss) this.startDetour(10, 2); }
      }
      if (gt.z > 60) this._relGate(gt);
    }
  }

  /* ============================ archways + detours ============================ */
  _relArch(a) { const i = this.arches.indexOf(a); if (i >= 0) this.arches.splice(i, 1); this.g.scene.remove(a.obj); this.archPool.push(a.obj); }
  spawnArch() { const g = this.g, obj = this.archPool.pop() || g.kit.secretArch(), x = (g.rnd() - 0.5) * 30; obj.position.set(x, 0, -340); obj.visible = true; g.scene.add(obj); this.arches.push({ obj, x, z: -340, prev: -340, done: false }); g.ui.popup && g.ui.popup('SECRET ARCHWAY AHEAD', 'gold'); }
  startDetour(sec = 15, mul = 1) {
    const g = this.g; g.detourT = sec; g.creditMul = mul; this.streamT = 0; g.obstacles.list.forEach(o => { if (o.tag === 'traffic') o.dead = true; }); g.ui.flash && g.ui.flash('ascend'); g.audio.playPortal();
    g.ui.popup && g.ui.popup(mul > 1 ? 'DIAMOND TUNNEL  ×2' : 'HIDDEN DETOUR  ' + sec + 's', 'gold');
  }
  _updateArches(dt, scroll) {
    const g = this.g;
    for (let i = this.arches.length - 1; i >= 0; i--) {
      const a = this.arches[i]; a.prev = a.z; a.z += scroll * dt; a.obj.position.z = a.z;
      if (!a.done && a.prev < -0.5 && a.z >= -0.5) { a.done = true; if (Math.abs(g.px - a.x) < 5.4 && g.py < 7) this.startDetour(15, 1); }
      if (a.z > 50) this._relArch(a);
    }
    if (g.detourT > 0) { g.detourT -= dt; this.streamT -= dt; if (this.streamT <= 0) { this.streamT = 0.42; g.collectibles.spawn(g.mode, -280, { kind: 'credit', x: Math.sin(g.runTime * 1.4) * 15 }); } if (g.detourT <= 0) { g.creditMul = 1; g.ui.popup && g.ui.popup('MERGING BACK', 'warn'); } }
  }

  /* ============================ specials ============================ */
  _pickColor() { return TRAFFIC_COLORS[(this.g.rnd() * TRAFFIC_COLORS.length) | 0]; }
  _schedSpecial() {
    const g = this.g, mode = g.mode, SP = SPECIAL_CLASSES[mode], r = g.rnd(), O = g.obstacles;
    const roll = mode === 'car' && g.runTime > 25 && r < 0.18 ? 'train' : r < 0.42 ? 'convoy' : r < 0.64 ? 'pack' : r < 0.84 ? 'interceptor' : 'crates';
    if (roll === 'train') { const dir = g.rnd() > 0.5 ? 1 : -1; O.spawn(mode, -210, { cls: 'train', x: -dir * 48, vx: dir * (21 + g.rnd() * 6), speed: 0, tag: 'train', color: 0xdfe6f1 }); this.warn = 2.6; g.audio.playHorn('car', 1); g.ui.popup && g.ui.popup('⚠ MONORAIL CROSSING', 'warn'); g.ui.edgePulse && g.ui.edgePulse(dir > 0 ? 'left' : 'right', 1); }
    else if (roll === 'convoy') { O.spawn(mode, -330, { cls: SP.convoy, x: (g.rnd() - 0.5) * 26, speed: 9, hp: 3, tag: 'convoy', color: 0x2a303c }); g.ui.popup && g.ui.popup('ARMOURED CONVOY: BREAK THE SHIELD', 'cyan'); }
    else if (roll === 'pack') { const x0 = (g.rnd() - 0.5) * 16, id = ++this.packId || (this.packId = 1), cars = [-7.8, 0, 7.8].map((o, i) => O.spawn(mode, -330 - (i === 1 ? 6 : 0), { cls: SP.racer, x: x0 + o, speed: 16, tag: 'racer', color: i === 1 ? 0xe11d2e : 0x14171c, data: { pack: id } })); this.packs.push({ id, cars, done: false }); g.ui.popup && g.ui.popup('RACER PACK: THREAD THE GAP', 'gold'); }
    else if (roll === 'interceptor') { O.spawn(mode, -330, { cls: SP.interceptor, x: (g.rnd() - 0.5) * 30, speed: 21, hp: 2, homing: true, tag: 'interceptor', color: 0xeef1f6 }); g.ui.popup && g.ui.popup('INTERCEPTOR: BOUNTY ON ITS HEAD', 'warn'); g.audio.playCooldown(); }
    else { const x0 = (g.rnd() - 0.5) * 22; for (let i = 0; i < 3; i++) O.spawn(mode, -320 - i * 8, { cls: SP.crate, x: x0 + (i - 1) * 4.2, speed: 4, tag: 'crate', color: [0xd9824a, 0x39d7ff, 0xffc233][i] }); }
  }
  _updatePacks() {
    const g = this.g; this.packs = this.packs.filter(pk => { if (pk.done) return false; const m = pk.cars[1]; if (!m || m.dead || !g.obstacles.list.includes(m)) return false;
      if (m.prevZ < 0 && m.z >= 0) { pk.done = true; const a = pk.cars[0], c = pk.cars[2], inA = g.px > a.x + 1.5 && g.px < m.x - 1.5, inB = g.px > m.x + 1.5 && g.px < c.x - 1.5; if ((inA || inB) && !g.crashedThisFrame) { g.addScore(150); g.addCombo(3); g.arsenal.addCap(15); g.ui.popup && g.ui.popup('ACE THREAD +150', 'gold'); g.audio.playCombo(8); } } return true; });
  }
  /** a tunnel rock-fall: telegraphed, then lethal when it lands */
  _debris(dt) {
    const g = this.g, t = this.tunnel; if (!t || g.runTime < 18) return;
    if (!g.world.structs.includes(t) || t.z < -t.meta.len / 2 - 130 || t.z > t.meta.len / 2) return;
    this.nextDebris -= dt; if (this.nextDebris > 0) return; this.nextDebris = 2.6 + g.rnd() * 2.2;
    const x = Math.max(-20, Math.min(20, g.px + (g.rnd() - 0.5) * 14)), o = g.obstacles.spawn(g.mode, -120, { cls: 'rock', model: 'boat', x, speed: 0, tag: 'debris', falling: 1.3, color: 0x6a6a76 }); o.hx = 1.6;
    const sp = new THREE.Sprite(this.markMat); sp.scale.set(6, 6, 1); sp.renderOrder = 20; g.scene.add(sp); this.markers.push({ sprite: sp, o });
  }
  _updateMarkers(dt) { for (let i = this.markers.length - 1; i >= 0; i--) { const m = this.markers[i]; if (m.o.dead || m.o.falling <= 0 || !this.g.obstacles.list.includes(m.o)) { this.g.scene.remove(m.sprite); this.markers.splice(i, 1); continue; } m.sprite.position.set(m.o.x, 0.4, m.o.z); this.markMat.opacity = 0.4 + Math.sin(this.g.time * 22) * 0.4; } }

  /* ============================ patterns + weather ============================ */
  _schedPattern() {
    const g = this.g, mode = g.mode, C = g.collectibles, r = g.rnd(), c = (g.rnd() - 0.5) * 26;
    if (g.world.enclosed > 0.3) { C.line(mode, -14, -290, 8, 6); C.line(mode, 14, -290, 8, 6); g.ui.popup && g.ui.popup('NARROW LANES: DOUBLE DIAMONDS', 'cyan'); return; }
    if (r < 0.5) { const cls = mode === 'car' ? 'hatchback' : mode === 'boat' ? 'rock' : 'bird'; g.obstacles.spawn(mode, -300, { cls, x: c - 6.2, speed: 12 }); g.obstacles.spawn(mode, -300, { cls, x: c + 6.2, speed: 12 }); C.line(mode, c, -296, 7, 6); g.ui.popup && g.ui.popup('RISKY LINE: DIAMONDS BETWEEN TRAFFIC', 'gold'); }
    else C.line(mode, c - 7, -300, 9, 6, 14);
  }
  _updateFront(dt) {
    const g = this.g, w = g.world; this.nextFront -= dt;
    if (this.frontDur <= 0 && this.nextFront <= 0) {
      const b = w.palKey, bm = w.biome;
      if (b === 'underwater') { this.nextFront = 60; return; }
      this.frontType = (bm && bm.desertHeat) || ['desert', 'canyon'].includes(b) ? 'dust'
        : (bm && bm.lockedSeason === 'winter') || ['alpine', 'snow'].includes(b) ? 'snow'
        : ['gothiccastle', 'gothicbalcony'].includes(b) ? 'embers'
        : (bm && bm.lockedSeason === 'summer') ? 'dust'
        : 'rain';
      this.frontDur = 26 + g.rnd() * 22; this.frontMax = 0.45 + g.rnd() * 0.45; this.frontAge = 0;
      g.ui.popup && g.ui.popup({ dust: 'BLAZING SAND GUST', snow: 'WINTER BLIZZARD FLURRY', embers: 'GOTHIC EMBERS', rain: 'MIDNIGHT DRIZZLE' }[this.frontType], 'cyan');
    }
    if (this.frontDur > 0) { this.frontAge += dt; const f = Math.min(1, this.frontAge / 6, (this.frontDur - this.frontAge) / 6); this.frontK = Math.max(0, f) * this.frontMax; w.front[this.frontType] = this.frontK; if (this.frontAge >= this.frontDur) { w.front[this.frontType] = 0; this.frontDur = 0; this.nextFront = 70 + g.rnd() * 70; } }
  }

  /* ============================ frame ============================ */
  update(dt, scroll) {
    const g = this.g; if (g.state !== 'PLAYING') return;
    const calm = g.detourT > 0, rt = g.runTime;
    this.nextPad -= dt; if (this.nextPad <= 0) { this._schedPad(); this.nextPad = 13 + g.rnd() * 15; }
    if (g.mode !== 'balloon') { this.nextGate -= dt; if (this.nextGate <= 0 && g.world.enclosed < 0.1) { const b = g.world.palKey; const style = g.mode === 'boat' ? 'sluice' : ['gothiccastle', 'gothicbalcony'].includes(b) ? 'portcullis' : ['cyberdrift', 'cyberterrace'].includes(b) ? 'laser' : g.rnd() > 0.5 ? 'blast' : 'toll'; this.spawnGate(style); this.nextGate = 70 + g.rnd() * 40; } }
    if (g.world.tour.on && g.dist >= this.nextBoss) { this.spawnGate('boss', { boss: true }); this.nextBoss += 5000; }
    if (!calm) { this.nextSpecial -= dt; if (this.nextSpecial <= 0) { this._schedSpecial(); this.nextSpecial = Math.max(14, 34 - g.level * 1.6) + g.rnd() * 10; } }
    this.nextPattern -= dt; if (this.nextPattern <= 0) { this._schedPattern(); this.nextPattern = 14 + g.rnd() * 10; }
    this.nextArch -= dt; if (this.nextArch <= 0 && g.mode !== 'balloon') { this.spawnArch(); this.nextArch = 100 + g.rnd() * 60; }
    this._updatePads(dt, scroll); this._updateGates(dt, scroll); this._updateArches(dt, scroll); this._updatePacks(); this._debris(dt); this._updateMarkers(dt); this._updateFront(dt);
    if (this.warn > 0) { this.warn -= dt; g.ui.setBind && g.ui.setBind('warn', this.warn > 0 ? 1 : 0); }
  }
}
