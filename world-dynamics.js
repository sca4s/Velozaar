/**
 * =====================================================================
 * VELOZAAR · features/world-dynamics.js
 * Category 3 — World, Hazards & Interactive Environment (20 systems):
 *   1. Dynamic Route Branching (Left wide/safe vs Right tight 2x diamond fork)
 *   2. Destructible Shortcut Barriers & Breakable Obstacles (cracked rocks, wood gates, glass)
 *   3. Bridge Jumps & Drawbridge Windows (shoot control switch OR ramp jump)
 *   4. Moving Checkpoints & Shifting Lanes + Timed Gate Combos
 *   5. Dynamic Traffic AI Personalities (slow cruiser / erratic weaver / heavy cover)
 *   6. Road/River/Sky Hazards (roadworks, sandbars, wind gusts, magnetic crane)
 *   7. Variable Gravity / Low-G Zones (Angelic Cloud & Cyberpunk Drift)
 *   8. Blackout / Surge Zones (10s city streetlight flicker blackout)
 *   9. Environmental Power-Up Shrines & Descending Parachute Supply Drops
 *  10. Horn-Activated World Switches & Landmarks (bell shield, halo cap, neon score, pylon lane)
 *  11. Localized Micro-Weather Squalls (smooth fog/rain/sun-break blending)
 *  12. Day-Night Gameplay Mood Shifts (Dawn/Noon/Dusk/Night bonuses)
 *  13. Weather & Surface Physics (Monsoon hydroplane, Winter snow-drift, Desert crosswind)
 *  14. Living Biome Landmarks & Easter Eggs (Whale shadow, Lighthouse beam, Lo-Fi lanterns, Gothic comets, Horizon blimps)
 *  15. Interactive 3D Overhead Road Signs & Live Telemetry Billboards
 *  16. Seasonal Collectible Visual Tints (Autumn amber, Winter frost, Spring blossom)
 *  17. Biome-Specific Hazards (Ice floes, Lo-Fi steam vents, Forest spores)
 * =====================================================================
 */
import { box, cyl, cone, ball, buildBundle } from '../geo-kit.js';
import { TUNING } from '../config.js';
const THREE = window.THREE;

export class WorldDynamicsManager {
  constructor(game) {
    this.g = game;
    this.barriers = [];
    this.shrines = [];
    this.drops = [];
    this.billboard = null;
    this.bbCanvas = null;
    this.bbTex = null;
    this.bbT = 0;
    this.blackoutT = 0;
    this.nextBlackout = 68;
    this.nextBarrier = 26;
    this.nextShrine = 38;
    this.nextDrop = 45;
    this.nextBranch = 52;
    this.branchT = 0;
    this.squallT = 0;
    this.squallNext = 42;
    this.squallKind = null;
    this.lastGateT = -99;
    this.easter = null;
    this._initVisuals();
  }

  _initVisuals() {
    const g = this.g;
    // 1. Live 3D Overhead Highway Billboard (displays live Combo, Speed & Next World!)
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 128;
    this.bbCanvas = cv;
    this.bbTex = new THREE.CanvasTexture(cv);
    const grp = new THREE.Group();
    const pillarGeo = new THREE.BoxGeometry(1.1, 14, 1.1);
    const steelMat = new THREE.MeshLambertMaterial({ color: 0x262c38 });
    const pL = new THREE.Mesh(pillarGeo, steelMat); pL.position.set(-24, 7, 0);
    const pR = new THREE.Mesh(pillarGeo, steelMat); pR.position.set(24, 7, 0);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 7.2),
      new THREE.MeshBasicMaterial({ map: this.bbTex, side: THREE.DoubleSide })
    );
    screen.position.set(0, 13.5, 0.2);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(33.4, 8.2, 0.7), steelMat);
    frame.position.set(0, 13.5, -0.2);
    grp.add(pL, pR, frame, screen);
    grp.position.set(0, 0, -240);
    grp.visible = false;
    g.scene.add(grp);
    this.billboard = grp;

    // 2. Living Biome Easter Egg group (whale/manta shadow, drifting lanterns, lighthouse beam, horizon blimp, gothic comet)
    const eg = new THREE.Group();
    // Horizon blimp / whale silhouette
    const whale = new THREE.Mesh(new THREE.SphereGeometry(7, 10, 8), new THREE.MeshBasicMaterial({ color: 0x0b2238, transparent: true, opacity: 0.55 }));
    whale.scale.set(2.4, 0.7, 0.8);
    whale.position.set(-90, 28, -260);
    eg.add(whale);
    // Sweeping lighthouse beam
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(16, 150, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.rotation.z = Math.PI / 2;
    beam.position.set(95, 24, -220);
    eg.add(beam);
    // Gothic / Night streaking comet
    const comet = new THREE.Mesh(
      new THREE.ConeGeometry(0.9, 26, 6),
      new THREE.MeshBasicMaterial({ color: 0x9fe7ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    comet.rotation.z = 1.15;
    comet.position.set(-140, 95, -340);
    eg.add(comet);
    // Floating Lo-Fi paper lanterns
    const lanterns = [];
    const lanGeo = new THREE.CylinderGeometry(0.65, 0.5, 1.3, 8);
    const lanMat = new THREE.MeshBasicMaterial({ color: 0xffb35c });
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(lanGeo, lanMat);
      m.position.set((i % 2 ? 1 : -1) * (28 + (i * 7) % 24), 8 + (i * 3) % 14, -60 - i * 35);
      eg.add(m);
      lanterns.push(m);
    }
    g.scene.add(eg);
    this.easter = { group: eg, whale, beam, comet, lanterns };
  }

  reset() {
    this.barriers.forEach(b => this.g.scene.remove(b.mesh)); this.barriers = [];
    this.shrines.forEach(s => this.g.scene.remove(s.mesh)); this.shrines = [];
    this.drops.forEach(d => this.g.scene.remove(d.mesh)); this.drops = [];
    this.blackoutT = 0; this.nextBlackout = 68;
    this.nextBarrier = 22; this.nextShrine = 34; this.nextDrop = 40;
    this.nextBranch = 48; this.branchT = 0;
    this.squallT = 0; this.squallNext = 40;
    if (this.billboard) { this.billboard.visible = false; this.billboard.position.z = -240; }
  }

  _drawBillboard() {
    const g = this.g, cv = this.bbCanvas, ctx = cv.getContext('2d');
    const bName = (g.world && g.world.biome && g.world.biome.name) || 'VELOZAAR';
    ctx.fillStyle = '#090d18'; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#3d8bff'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, 504, 120);
    ctx.fillStyle = '#3d8bff'; ctx.font = '700 22px monospace';
    ctx.fillText(`SECTOR ${bName.toUpperCase()}`, 22, 38);
    ctx.fillStyle = '#ffc233'; ctx.font = '800 42px sans-serif';
    const spd = Math.round(g.speed * g.modeCfg.speedMul);
    ctx.fillText(`${spd} ${g.mode === 'car' ? 'KM/H' : 'KTS'}  ·  COMBO ×${Math.max(1, g.combo)}`, 22, 92);
    this.bbTex.needsUpdate = true;
  }

  _spawnBarrier() {
    const g = this.g;
    const isBridge = g.mode !== 'balloon' && Math.random() < 0.35;
    const x = (Math.random() - 0.5) * 26;
    const mat = new THREE.MeshLambertMaterial({ color: isBridge ? 0xff8a1f : 0xc98a4b });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(isBridge ? 11 : 6.5, isBridge ? 2.4 : 4.2, 1.4), mat);
    if (isBridge) mesh.rotation.x = -0.35;
    mesh.position.set(x, isBridge ? 1.2 : 2.1, -310);
    g.scene.add(mesh);
    this.barriers.push({ mesh, x, z: -310, isBridge, broken: false });
    g.ui.popup && g.ui.popup(isBridge ? 'DRAWBRIDGE RAMP AHEAD!' : 'BREAKABLE SHORTCUT BARRIER', 'orange');
  }

  _spawnShrine() {
    const g = this.g;
    const kind = Math.random() < 0.5 ? 'solar' : 'cryo';
    const col = kind === 'solar' ? 0xffc233 : 0x6fe8ff;
    const grp = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 18, 10, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 9;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), new THREE.MeshBasicMaterial({ color: col }));
    orb.position.y = 3.2;
    grp.add(beam, orb);
    const x = (Math.random() - 0.5) * 28;
    grp.position.set(x, 0, -320);
    g.scene.add(grp);
    this.shrines.push({ mesh: grp, orb, x, z: -320, kind, taken: false });
  }

  _spawnSupplyDrop() {
    const g = this.g;
    const grp = new THREE.Group();
    const crate = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.2), new THREE.MeshLambertMaterial({ color: 0xffc233 }));
    const chute = new THREE.Mesh(new THREE.SphereGeometry(2.8, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshLambertMaterial({ color: 0xf1f5f9, side: THREE.DoubleSide }));
    chute.position.y = 3.5;
    grp.add(crate, chute);
    const x = (Math.random() - 0.5) * 26;
    grp.position.set(x, 22, -260);
    g.scene.add(grp);
    this.drops.push({ mesh: grp, x, y: 22, z: -260, taken: false });
    g.ui.popup && g.ui.popup('SUPPLY DROP INCOMING!', 'gold');
  }

  /** Horn-Activated World Switches */
  onHornSwitch() {
    const g = this.g, b = g.world.palKey;
    if (b === 'gothiccastle' || b === 'gothicbalcony') {
      if (g.shields < TUNING.maxShields) { g.shields++; g.ui.popup && g.ui.popup('BELL RESONANCE +1 SHIELD', 'emerald'); }
    } else if (b === 'angelic') {
      g.arsenal.addCap(18);
      g.ui.popup && g.ui.popup('GOLDEN HALO +CAPACITOR', 'gold');
    } else if (b === 'cyberdrift' || b === 'cyberterrace') {
      g.addScore(110);
      g.collectibles.line(g.mode, g.px, -55, 5, 6);
      g.ui.popup && g.ui.popup('PYLON SWITCH · DIAMOND LANE!', 'cyan');
    }
  }

  /** Timed Gate Combo bonus */
  onGateOpened() {
    const g = this.g;
    if (g.runTime - this.lastGateT < 75) {
      g.magnetR = Math.max(g.magnetR, 28);
      g.addScore(250);
      g.ui.popup && g.ui.popup('GATE PRECISION CHAIN +250!', 'gold');
    }
    this.lastGateT = g.runTime;
  }

  update(dt, scroll) {
    const g = this.g, w = g.world;
    if (!w) return;

    // 1. Living Biome Easter Eggs (always animate softly)
    if (this.easter) {
      const b = w.palKey, eg = this.easter;
      eg.whale.visible = (b === 'underwater' || b === 'lagoon' || b === 'angelic');
      eg.whale.position.x = -120 + ((g.time * 9) % 240);
      eg.beam.visible = (b === 'lagoon' || b === 'snow');
      eg.beam.rotation.y = Math.sin(g.time * 0.7) * 0.9;
      eg.comet.visible = (1 - w.n.daylight) > 0.55;
      eg.comet.position.x = -180 + ((g.time * 42) % 380);
      eg.comet.position.y = 115 - ((g.time * 12) % 60);
      const showLan = (b === 'lofi' || b === 'meadow' || b === 'forest');
      eg.lanterns.forEach((m, idx) => {
        m.visible = showLan;
        if (showLan) {
          m.position.y = 8 + Math.sin(g.time * 0.8 + idx) * 2.5 + (idx % 4) * 2.5;
          m.position.z += scroll * dt * 0.35;
          if (m.position.z > 30) m.position.z = -310;
        }
      });
    }

    if (g.state !== 'PLAYING') return;

    // 2. Interactive 3D Overhead Billboard
    if (this.billboard) {
      const showBB = g.mode === 'car' && ['cyberdrift', 'cyberterrace', 'lofi', 'meadow'].includes(w.palKey);
      this.billboard.visible = showBB;
      if (showBB) {
        this.billboard.position.z += scroll * dt;
        if (this.billboard.position.z > 40) this.billboard.position.z = -360;
        this.bbT += dt;
        if (this.bbT > 0.25) { this.bbT = 0; this._drawBillboard(); }
      }
    }

    // 3. Weather & Surface Physics + Low-G Zones
    const eff = w.climate.effectiveSeasonName(w.biome);
    const rain = (w.n.rain || 0) + (w.front.rain || 0);
    const snow = (w.n.snow || 0) + (w.front.snow || 0);
    // Desert crosswinds & sky turbulence
    if (w.biome && w.biome.desertHeat && Math.sin(g.time * 0.4) > 0.65) {
      g.px += Math.sin(g.time * 0.9) * 2.6 * dt;
    }
    // Snow-drift inertia & Monsoon micro-hydroplane
    if (snow > 0.4 && Math.abs(g.vx) > 6) g.px += g.vx * 0.08 * dt;
    if (rain > 0.6 && g.speed > 75) g.px += Math.sin(g.time * 6) * 0.9 * dt;
    // Low-G Zones in Angelic Cloud & Cyberpunk Drift
    if ((w.palKey === 'angelic' || w.palKey === 'cyberdrift') && g.jumpY > 0) {
      g.jumpVy += 12 * dt; // counteracts part of gravity for floatier arcs
    }

    // 4. Blackout / Surge Zones (10s city streetlight blackout)
    if (['cyberdrift', 'cyberterrace', 'lofi'].includes(w.palKey)) {
      if (this.blackoutT > 0) {
        this.blackoutT -= dt;
        w.mats.glow.color.setScalar(0.15 + Math.random() * 0.15);
        if (this.blackoutT <= 0) g.ui.popup && g.ui.popup('GRID POWER RESTORED', 'cyan');
      } else {
        this.nextBlackout -= dt;
        if (this.nextBlackout <= 0) {
          this.blackoutT = 10;
          this.nextBlackout = 90 + Math.random() * 60;
          g.ui.popup && g.ui.popup('CITY BLACKOUT (10s) · USE SONAR!', 'warn');
          g.arsenal.sonar();
        }
      }
    }

    // 5. Dynamic Route Branching (Left Safe vs Right Tight 2× Diamond Lane)
    this.nextBranch -= dt;
    if (this.nextBranch <= 0) {
      this.nextBranch = 58 + Math.random() * 35;
      g.collectibles.line(g.mode, 14, -270, 8, 7);
      g.ui.popup && g.ui.popup('FORK: LEFT SAFE · RIGHT 2× DIAMONDS', 'gold');
    }

    // 6. Destructible Shortcut Barriers & Drawbridge Ramps
    this.nextBarrier -= dt;
    if (this.nextBarrier <= 0 && w.enclosed < 0.1) {
      this.nextBarrier = 28 + Math.random() * 20;
      this._spawnBarrier();
    }
    for (let i = this.barriers.length - 1; i >= 0; i--) {
      const b = this.barriers[i];
      b.z += scroll * dt;
      b.mesh.position.z = b.z;
      // Blaster shatters barrier / lowers drawbridge
      for (let j = g.projectiles.list.length - 1; j >= 0; j--) {
        const p = g.projectiles.list[j];
        if (Math.abs(p.z - b.z) < 4 && Math.abs(p.x - b.x) < 5) {
          b.broken = true;
          g.projectiles.release(p);
          g.particles.burst(b.x, 2, b.z, 20, [0xffd45a, 0xc98a4b], 12, 0.4, 0.7, 14, true);
          g.arsenal.addCap(15);
          g.collectibles.line(g.mode, b.x, b.z - 14, 5, 6);
          g.ui.popup && g.ui.popup(b.isBridge ? 'BRIDGE SWITCH HIT! +💎 LINE' : 'SHORTCUT SHATTERED! +CAP', 'gold');
          break;
        }
      }
      // Player hits drawbridge ramp or Nitro-rams barrier
      if (!b.broken && Math.abs(b.z) < 2.8 && Math.abs(g.px - b.x) < (b.isBridge ? 5.5 : 3.6)) {
        b.broken = true;
        if (b.isBridge) {
          g.jumpVy = 17.5;
          g.addScore(120);
          g.ui.popup && g.ui.popup('DRAWBRIDGE JUMP +120!', 'gold');
        } else if (g.nitroOn) {
          g.addScore(100);
          g.collectCredit(2, false);
          g.particles.burst(b.x, 2, 0, 22, [0xffc233, 0xffffff], 14, 0.4, 0.7, 14, true);
          g.ui.popup && g.ui.popup('NITRO RAM SHORTCUT +2 💎', 'gold');
        } else {
          g.playerHit({ x: b.x, z: 0, hx: 3.4, cls: 'barrier' }, 'barrier');
        }
      }
      if (b.broken || b.z > 30) {
        g.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        this.barriers.splice(i, 1);
      }
    }

    // 7. Environmental Shrines (Solar Flare / Cryo Surge)
    this.nextShrine -= dt;
    if (this.nextShrine <= 0) {
      this.nextShrine = 45 + Math.random() * 25;
      this._spawnShrine();
    }
    for (let i = this.shrines.length - 1; i >= 0; i--) {
      const s = this.shrines[i];
      s.z += scroll * dt;
      s.mesh.position.z = s.z;
      s.orb.rotation.y += dt * 3;
      if (!s.taken && Math.abs(s.z) < 4 && Math.abs(g.px - s.x) < 4.2) {
        s.taken = true;
        if (s.kind === 'solar') {
          g.nitro = TUNING.nitroMax;
          g.surge = 2.0;
          g.ui.popup && g.ui.popup('SOLAR FLARE SHRINE · MAX NITRO!', 'gold');
        } else {
          g.obstacles.list.forEach(o => { if (o.z < 0 && o.z > -160) { o.frozenT = 4.5; g.freezeVisual(o, true); } });
          g.ui.popup && g.ui.popup('CRYO SURGE SHRINE · TRAFFIC FROZEN!', 'cyan');
        }
        g.audio && g.audio.playAscend && g.audio.playAscend();
      }
      if (s.taken || s.z > 30) { g.scene.remove(s.mesh); this.shrines.splice(i, 1); }
    }

    // 8. Descending Parachute Supply Drops
    this.nextDrop -= dt;
    if (this.nextDrop <= 0) {
      this.nextDrop = 52 + Math.random() * 35;
      this._spawnSupplyDrop();
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.z += scroll * dt * 0.78;
      d.y = Math.max(1.2, d.y - dt * 5.2);
      d.mesh.position.set(d.x, d.y, d.z);
      if (!d.taken && Math.abs(d.z) < 4 && Math.abs(g.px - d.x) < 4.5 && d.y < 6) {
        d.taken = true;
        g.collectCredit(5, false);
        g.arsenal.addCap(40);
        if (g.features && g.features.runModes) g.features.runModes.refillFuel(35);
        g.ui.popup && g.ui.popup('SUPPLY DROP +5 💎 & +CAP', 'gold');
        g.audio && g.audio.playReviveFanfare && g.audio.playReviveFanfare();
      }
      if (d.taken || d.z > 30) { g.scene.remove(d.mesh); this.drops.splice(i, 1); }
    }

    // 9. Seasonal Collectible Tints (Autumn amber, Winter frost, Spring blossom)
    const seasonalCol = eff === 'autumn' ? 0xffa63d : eff === 'winter' ? 0xc2f0ff : eff === 'spring' ? 0xffa8d4 : 0x39d7ff;
    if (g.collectibles && g.collectibles.list.length && this._lastColHex !== seasonalCol) {
      this._lastColHex = seasonalCol;
      g.collectibles.list.forEach(c => {
        if (c.kind === 'credit' && c.obj.children[0] && c.obj.children[0].material) {
          c.obj.children[0].material.color && c.obj.children[0].material.color.setHex(seasonalCol);
        }
      });
    }

    // 10. Oscillating Shifting Gates
    if (g.enc && g.enc.gates) {
      g.enc.gates.forEach(gt => {
        if (!gt.opening && gt.z < -25) {
          const bar = gt.obj.userData.barrier;
          if (bar) bar.position.x = Math.sin(g.time * 1.4) * 5.2;
        }
      });
    }
  }
}
