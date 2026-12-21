/**
 * =====================================================================
 * VELOZAAR · features/combat-driving.js
 * Category 2 — Driving, Flight & Combat Mechanics (20 complete systems):
 *   1. Mode-Specific Signature Moves (Highway Drift-Boost, Sky Barrel Roll, River Hydro-Hop)
 *   2. Quick-Tap Lane Flick (Double-Tap Dash left/right)
 *   3. Slipstream / Drafting & Tow-Wake Boost + Slipstream Rings
 *   4. Momentum / Drift-Chain Multiplier
 *   5. Reverse-Lane / Wrong-Way Bonus & Outer-Edge Risk Bonus
 *   6. Close-Call Chain Streak (3 / 5 / 10) + Screen-Edge Glint
 *   7. Slipstream Jump / Ramp-to-Wing Glide Transition
 *   8. Manual 3-Step Throttle Gear Trim (Eco / Sport / Overdrive)
 *   9. Optional Steering Assist / Lane-Snap
 *  10. Pursuit / Heat Level System (1–5)
 *  11. Overcharge Blaster Sphere (hold Fire)
 *  12. Ricochet & Bank-Shot Blasts off walls/tunnels
 *  13. Chain-Reaction Takedowns (knockback & frozen smash)
 *  14. Elemental Weapon Combos (Cryo+Monsoon, Chain+Storm)
 *  15. Shield Pulse / Shockwave Escape Blast
 *  16. Near-Miss EMP Recharge Arc (3D electric snap)
 *  17. Clean-Pass Streak (5 gaps) & Vehicle-Type Variety Bonus (3 classes)
 *  18. Adaptive Traffic Density Ease after shield break/crash
 *  19. 1.5s Grace-Period Spawn Shield on Resume / Revive
 * =====================================================================
 */
import { TUNING } from '../config.js';
const THREE = window.THREE;

export const GEAR_TRIMS = {
  eco:       { key: 'eco',       name: 'Eco',       mul: 0.78 },
  sport:     { key: 'sport',     name: 'Sport',     mul: 1.0  },
  overdrive: { key: 'overdrive', name: 'Overdrive', mul: 1.14 }
};

export class CombatDrivingManager {
  constructor(game) {
    this.g = game;
    this.gear = 'sport';
    this.laneAssist = false;
    this.heat = 0;            // 0..5
    this.heatPts = 0;
    this.heatInterCd = 14;
    this.nearStreak = 0;
    this.cleanPasses = 0;
    this.varietySet = [];
    this.draftT = 0;
    this.wrongWayT = 0;
    this.glideFinT = 0;
    this.barrelT = 0;
    this.barrelDir = 1;
    this.sigCd = 0;
    this.dashCd = 0;
    this.chargeT = 0;
    this.easeTrafficT = 0;
    this._lastTap = { dir: 0, t: 0 };
    this._lastSteer = 0;
    this._lastFire = false;
    this.rings = [];
    this.nextRingT = 18;
    this._bindHotkeys();
    this._ensureHud();
  }

  _bindHotkeys() {
    window.addEventListener('keydown', e => {
      if (this.g.state !== 'PLAYING') return;
      if (e.repeat) return;
      if (e.code === 'KeyG') this.triggerSignatureMove();
      else if (e.code === 'KeyR') this.shieldPulseEscape();
      else if (e.code === 'KeyT') this.cycleGear();
      // Double-tap left/right dash
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this._checkDoubleTap(-1);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this._checkDoubleTap(1);
    });
  }

  _ensureHud() {
    const hc = document.querySelector('.hud-center .hud-world');
    if (hc && !document.getElementById('vz-heat-pill')) {
      const sp = document.createElement('span');
      sp.id = 'vz-heat-pill';
      sp.className = 'chip';
      sp.hidden = true;
      sp.style.cssText = 'border-color:rgba(255,74,92,.65);color:#ff8a96;';
      hc.appendChild(sp);
      this._heatEl = sp;
    }
  }

  reset() {
    this.heat = 0; this.heatPts = 0; this.heatInterCd = 14;
    this.nearStreak = 0; this.cleanPasses = 0; this.varietySet = [];
    this.draftT = 0; this.wrongWayT = 0; this.glideFinT = 0;
    this.barrelT = 0; this.sigCd = 0; this.dashCd = 0; this.chargeT = 0;
    this.easeTrafficT = 0; this.nextRingT = 18;
    this.rings.forEach(r => this.g.scene.remove(r.mesh));
    this.rings = [];
    if (this._heatEl) this._heatEl.hidden = true;
  }

  setGear(key) {
    if (!GEAR_TRIMS[key]) return;
    this.gear = key;
    this.g.prefs.gearTrim = key;
    this.g.save();
    this.g.ui.setActive && this.g.ui.setActive('gearTrim', key);
    this.g.ui.toast && this.g.ui.toast('Throttle Trim: ' + GEAR_TRIMS[key].name, 'fa-gauge-high');
  }

  cycleGear() {
    const order = ['eco', 'sport', 'overdrive'];
    this.setGear(order[(order.indexOf(this.gear) + 1) % order.length]);
  }

  setLaneAssist(on) {
    this.laneAssist = !!on;
    this.g.prefs.laneAssist = this.laneAssist;
    this.g.save();
    this.g.ui.setActive && this.g.ui.setActive('laneAssist', this.laneAssist ? 'on' : 'off');
  }

  /** Double-Tap Lane Flick Dash */
  _checkDoubleTap(dir) {
    const now = performance.now();
    if (this._lastTap.dir === dir && now - this._lastTap.t < 260 && this.dashCd <= 0) {
      this.laneFlickDash(dir);
      this._lastTap = { dir: 0, t: 0 };
    } else {
      this._lastTap = { dir, t: now };
    }
  }

  laneFlickDash(dir) {
    const g = this.g;
    if (this.dashCd > 0 || g.arsenal.cap < 10) return;
    g.arsenal.cap -= 10;
    this.dashCd = 0.65;
    g.px = Math.max(-TUNING.WORLD_HALF + 1, Math.min(TUNING.WORLD_HALF - 1, g.px + dir * 5.2));
    g.vx = dir * 24;
    g.particles.burst(g.px - dir * 2, g.modeCfg.hitY + g.py, 0, 12, [0x39d7ff, 0xffffff], 11, 0.3, 0.45, 4, true);
    g.audio && g.audio.playWhoosh && g.audio.playWhoosh();
    g.ui.popup && g.ui.popup(dir < 0 ? '◀ FLICK DASH' : 'FLICK DASH ▶', 'cyan');
  }

  /** Tailored Mode-Specific Signature Move */
  triggerSignatureMove() {
    const g = this.g;
    if (this.sigCd > 0 || g.state !== 'PLAYING') return;
    if (g.mode === 'car') {
      // Highway Drift-Boost Snap
      this.sigCd = 3.2;
      g.surge = Math.max(g.surge, 1.0);
      g.nitro = Math.min(TUNING.nitroMax, g.nitro + 12);
      g.kickFov = 11;
      g.audio && g.audio.playNitro && g.audio.playNitro();
      g.particles.burst(g.px, 0.3, 2, 16, [0xffc233, 0xff7a1a, 0xffffff], 10, 0.3, 0.5, 6, true);
      g.ui.popup && g.ui.popup('DRIFT-BOOST SNAP', 'gold');
    } else if (g.mode === 'balloon') {
      // Sky Barrel Roll Dodge (brief invulnerability + lateral dodge)
      this.sigCd = 3.0;
      this.barrelT = 0.55;
      this.barrelDir = g.vx >= 0 ? 1 : -1;
      g.graceT = Math.max(g.graceT, 0.6);
      g.audio && g.audio.playWhoosh && g.audio.playWhoosh();
      g.ui.popup && g.ui.popup('BARREL ROLL!', 'cyan');
    } else if (g.mode === 'boat') {
      // River Hydro-Hop over floating logs & buoys
      this.sigCd = 2.6;
      g.jumpVy = 12.5;
      g.audio && g.audio.playWhoosh && g.audio.playWhoosh();
      g.particles.burst(g.px, 0.4, 0, 18, [0x7ff0ff, 0xffffff], 10, 0.35, 0.55, 14, true);
      g.ui.popup && g.ui.popup('HYDRO-HOP!', 'cyan');
    }
  }

  /** Shield Pulse / Shockwave Parry Escape */
  shieldPulseEscape() {
    const g = this.g;
    if (g.state !== 'PLAYING') return;
    if (g.shields > 0) g.shields--;
    else if (g.arsenal.cap >= 95) g.arsenal.cap = 0;
    else { g.audio && g.audio.playErrorBuzz && g.audio.playErrorBuzz(); return; }
    let n = 0;
    g.obstacles.list.forEach(o => {
      if (!o.dead && Math.hypot(o.x - g.px, o.z) < 42) {
        const s = Math.sign(o.x - g.px) || 1;
        o.yieldT = 1.6; o.yieldV = s * 24;
        if (Math.abs(o.z) < 22) g.damageObstacle(o, 2, 'pulse');
        n++;
      }
    });
    g.arsenal.ring(g.px, 0.5, 0, 0x34e5a0, 40, 0.6);
    g.shake(0.5);
    g.audio && g.audio.playShieldDeflect && g.audio.playShieldDeflect();
    g.ui.popup && g.ui.popup(`SHIELD PULSE ×${n}`, 'emerald');
  }

  addHeat(pts) {
    this.heatPts = Math.min(100, this.heatPts + pts);
    const next = Math.min(5, Math.floor(this.heatPts / 20));
    if (next > this.heat) {
      this.heat = next;
      this.g.ui.popup && this.g.ui.popup(`HEAT LEVEL ${this.heat}`, 'warn');
    }
  }

  coolHeat() {
    if (this.heat > 0) {
      this.heat = 0;
      this.heatPts = 0;
      this.g.ui.popup && this.g.ui.popup('HEAT COOLED · +3 💎', 'emerald');
      this.g.collectCredit(3, false);
    }
  }

  /** Hooked when player executes a near-miss */
  onNearMiss(o) {
    const g = this.g;
    this.nearStreak++;
    this.cleanPasses++;
    this.addHeat(6);
    // Near-Miss EMP Recharge Arc visually snapping from obstacle to player
    g.arcFx(o, { x: g.px, y: g.modeCfg.hitY + g.py, z: 0 });
    g.arsenal.addCap(5);
    if (this.nearStreak === 3 || this.nearStreak === 5 || this.nearStreak === 10) {
      const bonus = this.nearStreak * 30;
      g.addScore(bonus);
      g.ui.popup && g.ui.popup(`CLOSE-CALL STREAK ×${this.nearStreak} +${bonus}`, 'gold');
      g.ui.edgePulse && g.ui.edgePulse(o.x < g.px ? 'left' : 'right', 1);
    }
    if (this.cleanPasses >= 5 && g.noBlaster) {
      this.cleanPasses = 0;
      g.addScore(200);
      g.arsenal.addCap(15);
      g.ui.popup && g.ui.popup('CLEAN-PASS STREAK +200', 'emerald');
    }
    if (g.features && g.features.audioPolish) g.features.audioPolish.playDopplerWhoosh(o.x - g.px, g.speed);
  }

  /** Hooked on takedowns for Elemental Combos, Chain-Reaction & Variety Bonus */
  onObstacleDamaged(o, type) {
    const g = this.g;
    this.addHeat(5);
    const rain = (g.world.n.rain || 0) + (g.world.front.rain || 0);
    // Elemental Weapon Combo: Cryo + Monsoon wet traffic freezes instantly & doubles shatter bonus
    if (type === 'cryo' && rain > 0.25) {
      o.frozenT = 5.0;
      g.addScore(45);
      g.ui.popup && g.ui.popup('HYDRO-FREEZE COMBO +45', 'cyan');
    }
    // Elemental Weapon Combo: Chain Lightning in storm jumps extra targets
    if (type === 'chain' && rain > 0.25) {
      const extra = g.obstacles.list.filter(q => q !== o && !q.dead && Math.abs(q.z - o.z) < 60 && Math.abs(q.x - o.x) < 22).slice(0, 2);
      extra.forEach(q => { g.arcFx(o, q); g.damageObstacle(q, 1, 'storm'); });
      if (extra.length) g.ui.popup && g.ui.popup(`STORM CONDUCTOR ×${extra.length}`, 'cyan');
    }
    // Chain-Reaction Takedown: knockback / frozen smash hits adjacent vehicles
    if (o.dead && (o.frozenT > 0 || type === 'overcharge' || type === 'pulse')) {
      let strikes = 0;
      g.obstacles.list.forEach(q => {
        if (q !== o && !q.dead && Math.hypot(q.x - o.x, q.z - o.z) < 9.5) {
          g.damageObstacle(q, 2, 'strike');
          strikes++;
        }
      });
      if (strikes) {
        g.addScore(strikes * 90);
        g.ui.popup && g.ui.popup(`CHAIN STRIKE ×${strikes}!`, 'gold');
      }
    }
    // Variety Takedown Streak (3 distinct vehicle types in a row)
    if (o.dead && o.cls) {
      if (!this.varietySet.includes(o.cls)) this.varietySet.push(o.cls);
      else this.varietySet = [o.cls];
      if (this.varietySet.length >= 3) {
        this.varietySet = [];
        g.addScore(180);
        g.collectCredit(2, false);
        g.ui.popup && g.ui.popup('VARIETY TAKEDOWN +180 & +2 💎', 'gold');
      }
    }
  }

  /** Hooked when player breaks a shield or resumes/revives */
  onRecoveryWindow(isShieldBreak) {
    this.nearStreak = 0;
    this.cleanPasses = 0;
    this.easeTrafficT = isShieldBreak ? 4.5 : 3.0;
    this.g.graceT = Math.max(this.g.graceT, 1.5);
  }

  _spawnSlipRing() {
    const g = this.g;
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.22, 6, 22),
      new THREE.MeshBasicMaterial({ color: 0x39d7ff, transparent: true, opacity: 0.85 })
    );
    const x = (Math.random() - 0.5) * 28;
    const y = g.mode === 'balloon' ? 7.2 : 3.4;
    mesh.position.set(x, y, -290);
    g.scene.add(mesh);
    this.rings.push({ mesh, x, y, z: -290, hit: false });
  }

  update(dt, scroll, inp) {
    const g = this.g;
    if (g.state !== 'PLAYING') return;
    this.sigCd = Math.max(0, this.sigCd - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    if (this.easeTrafficT > 0) this.easeTrafficT -= dt;

    // 1. Manual 3-Step Throttle Gear Trim multiplier
    const trim = GEAR_TRIMS[this.gear] || GEAR_TRIMS.sport;
    if (trim.mul !== 1 && !g.nitroOn) {
      g.speed = Math.max(TUNING.minSpeed, Math.min(TUNING.nitroSpeed, g.speed + (TUNING.baseSpeed * trim.mul - g.speed) * Math.min(1, dt * 0.7)));
    }

    // 2. Optional Steering Assist / Gentle Lane-Snap
    if (this.laneAssist && inp && Math.abs(inp.steer) < 0.08 && inp.swipeX === null) {
      const nearestLane = Math.round(g.px / 7.5) * 7.5;
      g.px += (nearestLane - g.px) * Math.min(1, dt * 3.8);
    }

    // 3. Slipstream / Drafting & Tow-Wake Boost behind traffic
    const ahead = g.obstacles.list.find(o => !o.dead && o.z < -4 && o.z > -38 && Math.abs(o.x - g.px) < o.hx + 1.6);
    if (ahead) {
      this.draftT += dt;
      g.nitro = Math.min(TUNING.nitroMax, g.nitro + dt * 9.5);
      g.arsenal.addCap(dt * 7.5);
      if (g.features && g.features.runModes) g.features.runModes.refillFuel(dt * 8);
      if (Math.random() < 0.45) {
        g.particles.emit(g.px + (Math.random() - 0.5) * 2.2, g.modeCfg.hitY + g.py + 0.6, -4, 0, 0.3, 18, 0.32, 0.16, 0x8fe8ff, 0, 0.1, true);
      }
    } else {
      if (this.draftT > 1.3) {
        g.surge = Math.max(g.surge, 1.15);
        g.addScore(85);
        g.kickFov = 10;
        g.audio && g.audio.playWhoosh && g.audio.playWhoosh();
        g.ui.popup && g.ui.popup('SLIPSTREAM SLINGSHOT +85', 'cyan');
      }
      this.draftT = 0;
    }

    // 4. Moving Slipstream Rings
    this.nextRingT -= dt;
    if (this.nextRingT <= 0) {
      this.nextRingT = 22 + Math.random() * 14;
      this._spawnSlipRing();
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.z += scroll * dt;
      r.x += Math.sin(g.time * 1.3 + i) * 3.5 * dt;
      r.mesh.position.set(r.x, r.y, r.z);
      r.mesh.rotation.z += dt * 1.8;
      if (!r.hit && Math.abs(r.z) < 4.5 && Math.abs(g.px - r.x) < 4.8) {
        r.hit = true;
        g.surge = Math.max(g.surge, 1.1);
        g.nitro = Math.min(TUNING.nitroMax, g.nitro + 14);
        g.addScore(95);
        g.audio && g.audio.playCombo && g.audio.playCombo(5);
        g.ui.popup && g.ui.popup('SLIPSTREAM RING +95', 'cyan');
      }
      if (r.z > 24 || r.hit) {
        g.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
      }
    }

    // 5. Wrong-Way (2-Way Oncoming Right Lane) & Outer-Edge High-Speed Risk Trickle
    const onOncoming2W = g.twoWayMode && g.px > 1.8 && g.speed > 45;
    const onRiskEdge = onOncoming2W || (Math.abs(g.px) > 16.5 && g.speed > 55);
    if (onRiskEdge) {
      this.wrongWayT += dt;
      g.addScore((onOncoming2W ? 26 : 18) * dt);
      g.arsenal.addCap((onOncoming2W ? 5.5 : 4) * dt);
    } else if (this.wrongWayT > 2.2) {
      const payout = Math.round(this.wrongWayT * (g.twoWayMode ? 35 : 25));
      g.addScore(payout);
      g.ui.popup && g.ui.popup((g.twoWayMode ? `ONCOMING MERGE +${payout}` : `RISK LANE MERGE +${payout}`), 'gold');
      this.wrongWayT = 0;
    } else {
      this.wrongWayT = 0;
    }

    // 6. Slipstream Jump / Ramp-to-Wing Glide Transition (Nitro while airborne)
    if (g.jumpY > 1.0 && g.nitroOn) {
      this.glideFinT = 0.35;
      g.jumpVy = Math.max(g.jumpVy, -3.2);
    } else {
      this.glideFinT = Math.max(0, this.glideFinT - dt);
    }

    // 7. Barrel Roll Animation in Sky Mode
    if (this.barrelT > 0 && g.rig) {
      this.barrelT -= dt;
      g.rig.body.rotation.z += this.barrelDir * dt * 11.4;
    }

    // 8. Overcharge Blaster Sphere (hold Fire for >= 0.75s then release)
    if (inp && g.arsenal.weapon !== 'lock') {
      if (inp.fire) {
        this.chargeT += dt;
      } else if (this._lastFire && this.chargeT >= 0.75 && g.arsenal.cap >= 25) {
        g.arsenal.cap -= 25;
        const p = g.projectiles.fire('rail', g.px, g.modeCfg.projY + g.py, -2.5, { color: 0xffd45a, speed: -145, power: 4 });
        p.type = 'overcharge';
        p.obj.scale.setScalar(2.4);
        g.audio && g.audio.playAscend && g.audio.playAscend();
        g.ui.popup && g.ui.popup('OVERCHARGE SPHERE!', 'gold');
        this.chargeT = 0;
      } else if (!inp.fire) {
        this.chargeT = 0;
      }
      this._lastFire = !!inp.fire;
    }

    // 9. Ricochet & Bank-Shot Blasts off tunnel walls / canyon edges
    g.projectiles.list.forEach(p => {
      const wall = g.world.enclosed > 0.2 ? 23.5 : 24.5;
      if (Math.abs(p.x) > wall && !p.bounced) {
        p.bounced = true;
        p.vx = -(p.vx || Math.sign(p.x) * 18);
        p.x = Math.sign(p.x) * (wall - 0.3);
        g.particles.burst(p.x, p.y, p.z, 6, [0xffd45a, 0xffffff], 8, 0.2, 0.35, 4, true);
      }
    });

    // 10. Pursuit / Heat Level 1–5 escalation
    if (this.heat > 0) {
      this.heatPts = Math.max(0, this.heatPts - dt * 0.65);
      this.heat = Math.floor(this.heatPts / 20);
      this.heatInterCd -= dt;
      if (this.heat >= 2 && this.heatInterCd <= 0) {
        this.heatInterCd = Math.max(8, 22 - this.heat * 2.6);
        const cls = g.mode === 'car' ? 'interceptor' : g.mode === 'boat' ? 'patrol' : 'drone';
        g.obstacles.spawn(g.mode, -310, { cls, x: g.px, speed: 22 + this.heat * 2.5, hp: 2, homing: true, tag: 'interceptor', color: 0xff3b4e });
        g.ui.popup && g.ui.popup(`HEAT ${this.heat} INTERCEPTOR!`, 'warn');
      }
    }
    if (this._heatEl) {
      this._heatEl.hidden = this.heat <= 0;
      if (this.heat > 0) this._heatEl.textContent = `🔥 HEAT ${this.heat}`;
    }
  }
}
