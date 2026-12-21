/**
 * =====================================================================
 * VELOZAAR · features/run-modes.js
 * Category 1 — Gameplay, Modes & Run Twists (17 complete systems):
 *   1. Cross-Mode Relay Runs (Highway -> River -> Sky at 1.2 km checkpoints)
 *   2. Time-Trial & Checkpoint Modes (timed sprint + checkpoint time-extend)
 *   3. Named Sector Pacing (every 1,000 m with chime & non-blocking summary)
 *   4. Rival AI Races / Duel Mode (3D weaving AI rival to 2 km finish)
 *   5. Escort / Payload Runs (protect friendly convoy/rescue craft)
 *   6. Boss / Juggernaut Convoy Runs (destructible weak-point shield & turrets)
 *   7. Sudden-Death / One-Hit Rush + Fast Escalation toggle
 *   8. Zero-Weapon Pacifist Run (2x diamonds, blaster/horn disabled)
 *   9. No-Nitro / Pure Skill Mode
 *  10. Mirror-World Mode (horizontal flip + inverted steering)
 *  11. Fuel / Battery Endurance Sprint (energy drain & refill)
 *  12. Endless Tunnel Gauntlet (alternating rock/glass/storm-drain tunnels)
 *  13. Mid-Run Mode Portals (45s temporary vehicle swap in Grand Tour)
 *  14. Elimination / Pulse Zones (shifting safe-lane beacon ring)
 *  15. Practice / Free-Roam Sandbox (instant spawner toolbar, no score)
 *  16. Curated Challenge Presets (Midnight Rain, Pacifist, Aqueduct Rush, Storm)
 *  17. One-Click "Randomize Everything" Launch
 * =====================================================================
 */
import { MODES, MODE_ORDER, CARS, CRAFTS, BOATS, TUNING } from '../config.js';
import { REAL_BIOMES } from '../biomes.js';
import { SEASON_MODES, TIME_MODES } from '../climate.js';
import { WEAPON_ORDER } from '../arsenal.js';
const THREE = window.THREE;

export const RUN_MODES = {
  endless:    { key: 'endless',    name: 'Endless Classic',   icon: 'fa-infinity',        note: 'Classic endless run' },
  twoway:     { key: 'twoway',     name: '2-Way Traffic',     icon: 'fa-arrows-up-down',  note: 'Left same-way · Right oncoming · 1.45× score' },
  relay:      { key: 'relay',      name: 'Cross-Mode Relay',  icon: 'fa-repeat',          note: 'Highway → River → Sky every 1.2 km' },
  timetrial:  { key: 'timetrial',  name: 'Time-Trial',        icon: 'fa-stopwatch',       note: '90s checkpoint sprint (+22s per sector)' },
  duel:       { key: 'duel',       name: 'Rival AI Duel',     icon: 'fa-flag-checkered',  note: 'Beat named AI rival to 2 km (+25 💎)' },
  escort:     { key: 'escort',     name: 'Escort Payload',    icon: 'fa-shield-heart',    note: 'Clear path for friendly convoy to 1.8 km' },
  juggernaut: { key: 'juggernaut', name: 'Boss Juggernaut',   icon: 'fa-skull-crossbones',note: 'Destroy weak-point convoy shields' },
  suddendeath:{ key: 'suddendeath',name: 'Sudden-Death Rush', icon: 'fa-bolt',            note: 'No shields/revives · 2.2× score' },
  pacifist:   { key: 'pacifist',   name: 'Pacifist 2×',       icon: 'fa-dove',            note: 'No weapons/horn · 2× diamonds' },
  nonitro:    { key: 'nonitro',    name: 'Pure Skill',        icon: 'fa-gauge',           note: 'No Nitro · pure speed & slipstream' },
  endurance:  { key: 'endurance',  name: 'Fuel Endurance',    icon: 'fa-battery-half',    note: 'Refill battery via pads, diamonds & draft' },
  tunnels:    { key: 'tunnels',    name: 'Tunnel Gauntlet',   icon: 'fa-archway',         note: 'Nonstop rock, glass & neon tunnels' },
  sandbox:    { key: 'sandbox',    name: 'Free-Roam Sandbox', icon: 'fa-flask',           note: 'No-score playground + live spawner' }
};

export const CHALLENGE_PRESETS = [
  { key: 'midnight_rain', name: 'Midnight Rain Sprint', icon: 'fa-cloud-showers-heavy', mode: 'car', biome: 'cyberdrift', time: 'night', season: 'monsoon', runMode: 'timetrial', diff: 'street' },
  { key: 'pacifist_run',  name: 'No-Blaster Pacifist',  icon: 'fa-dove',                mode: 'car', biome: 'lofi',       time: 'night', season: 'autumn',  runMode: 'pacifist',  diff: 'street' },
  { key: 'aqueduct_rush', name: 'River Aqueduct Rush',  icon: 'fa-water',               mode: 'boat',biome: 'gothiccastle',time: 'cycle', season: 'spring',  runMode: 'relay',     diff: 'street' },
  { key: 'sky_storm',     name: 'High-Altitude Storm',  icon: 'fa-bolt',                mode: 'balloon',biome: 'alpine',  time: 'night', season: 'monsoon', runMode: 'suddendeath',diff: 'insane' },
  { key: 'twoway_rush',   name: '2-Way Midnight Rush',  icon: 'fa-arrows-up-down',      mode: 'car',    biome: 'lofi',    time: 'night', season: 'spring',  runMode: 'twoway',     diff: 'street' }
];

const SECTOR_NAMES = [
  'Ignition Strip', 'Neon Overpass', 'Velvet Basin', 'Apex Straight', 'Obsidian Mile',
  'Horizon Drift', 'Storm Corridor', 'Starlight Reach', 'Solar Causeway', 'Mythic Frontier'
];
const RIVAL_NAMES = ['VEX-09', 'KAIRO', 'NYX-GT', 'SOLARIS', 'KRONOS', 'VALKYRIE'];

export class RunModesManager {
  constructor(game) {
    this.g = game;
    this.active = 'endless';
    this.mirror = false;
    this.fastEsc = false;
    this.twoWay = false;
    this.sectorIdx = 0;
    this.nextSectorDist = 1000;
    this.timer = 90;
    this.fuel = 100;
    this.relayNext = 1200;
    this.rival = null;
    this.escort = null;
    this.boss = null;
    this.portal = null;
    this.tempSwapT = 0;
    this.origMode = null;
    this.pulse = { active: false, t: 0, nextT: 48, x: 0, w: 12, mesh: null };
    this.tunnelT = 0;
    this._hudChip = null;
    this._sandboxBar = null;
    this._initVisuals();
  }

  _initVisuals() {
    const g = this.g;
    // Shifting Pulse Zone safe-lane visual strip
    const geo = new THREE.PlaneGeometry(1, 140);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0x34e5a0, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.pulse.mesh = new THREE.Mesh(geo, mat);
    this.pulse.mesh.position.set(0, 0.14, -50);
    this.pulse.mesh.visible = false;
    g.scene.add(this.pulse.mesh);
    this._ensureOverlayUI();
  }

  _ensureOverlayUI() {
    // Lightweight mode status pill inside .hud-center (non-overlapping!)
    const hc = document.querySelector('.hud-center .hud-world');
    if (hc && !document.getElementById('vz-mode-pill')) {
      const sp = document.createElement('span');
      sp.id = 'vz-mode-pill';
      sp.className = 'chip';
      sp.hidden = true;
      sp.style.cssText = 'border-color:rgba(var(--b-rgb),.6);color:#ffd45a;';
      hc.appendChild(sp);
      this._hudChip = sp;
    }
    // Live World Preview is now integrated exclusively inside the Setup screen.
  }

  _sandboxAction(act, arg) {
    const g = this.g;
    if (act === 'sbSeason') { g.setSeason(arg); g.ui.toast('Preview Season: ' + arg, 'fa-leaf'); }
    else if (act === 'sbEvent') { g.features && g.features.sky && g.features.sky.triggerEvent(arg, 30); }
    else if (act === 'sbSpawn') {
      if (arg === 'tunnel') g.world._spawnStruct(g.mode === 'boat' ? 'aqueduct' : 'rockTunnel', { z: -260 });
      else if (arg === 'gate') g.enc.spawnGate('laser');
      else if (arg === 'boss') this._spawnBoss();
      else if (arg === 'portal') this._spawnModePortal();
    }
  }

  setRunMode(key) {
    this.active = RUN_MODES[key] ? key : 'endless';
    this.g.prefs.runMode = this.active;
    this.g.sandboxMode = this.active === 'sandbox';
    this.g.twoWayMode = Boolean(this.g.prefs.twoWay || this.active === 'twoway');
    this.twoWay = this.g.twoWayMode;
    this.g.world && this.g.world.setTwoWay && this.g.world.setTwoWay(this.g.twoWayMode);
    this.g.save();
    this.g.ui.setActive && this.g.ui.setActive('runMode', this.active);
    this.g.ui.setActive && this.g.ui.setActive('twoWay', this.g.twoWayMode ? 'on' : 'off');
    this.g.ui.toast && this.g.ui.toast('Mode: ' + RUN_MODES[this.active].name, RUN_MODES[this.active].icon);
  }

  setTwoWay(on) {
    this.twoWay = !!on;
    this.g.setTwoWay(this.twoWay);
    this.g.ui.toast && this.g.ui.toast(this.twoWay ? '2-Way Traffic: ON (Left same-way · Right oncoming)' : '2-Way Traffic: OFF', 'fa-arrows-up-down');
  }

  setMirror(on) {
    this.mirror = !!on;
    this.g.prefs.mirror = this.mirror;
    this.g.save();
    const cv = this.g.canvas;
    if (cv) cv.style.transform = this.mirror ? 'scaleX(-1)' : '';
    this.g.ui.setActive && this.g.ui.setActive('mirror', this.mirror ? 'on' : 'off');
  }

  setFastEscalation(on) {
    this.fastEsc = !!on;
    this.g.prefs.fastEsc = this.fastEsc;
    this.g.save();
    this.g.ui.setActive && this.g.ui.setActive('fastEsc', this.fastEsc ? 'on' : 'off');
  }

  applyPreset(key) {
    const p = CHALLENGE_PRESETS.find(c => c.key === key);
    if (!p) return;
    const g = this.g;
    g.mode = p.mode; g.modeCfg = MODES[p.mode]; g.prefs.mode = p.mode;
    g.world.setMode(p.mode);
    g.setBiome(p.biome, true);
    g.setTimeMode(p.time);
    g.setSeason(p.season);
    g.setDifficulty(p.diff);
    this.setRunMode(p.runMode);
    g.applyGarage(true);
    g.ui.toast && g.ui.toast('Preset: ' + p.name, p.icon);
    g.launch({ keepBiome: true });
  }

  randomizeEverything() {
    const g = this.g;
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const mode = pick(MODE_ORDER);
    const vehs = Object.keys(mode === 'car' ? CARS : mode === 'boat' ? BOATS : CRAFTS);
    const biome = pick(REAL_BIOMES);
    const season = pick(SEASON_MODES);
    const time = pick(TIME_MODES);
    const weapon = pick(WEAPON_ORDER);
    g.mode = mode; g.modeCfg = MODES[mode]; g.prefs.mode = mode;
    g.prefs.garage[mode === 'car' ? 'car' : mode === 'boat' ? 'boat' : 'balloon'] = pick(vehs);
    g.prefs.garage.weapon = weapon;
    g.arsenal.weapon = weapon;
    g.world.setMode(mode);
    g.setBiome(biome, true);
    g.setSeason(season);
    g.setTimeMode(time);
    g.applyGarage(true);
    g.ui.toast && g.ui.toast(`Mystery Run: ${MODES[mode].short} · ${biome} · ${season}`, 'fa-dice');
    g.launch({ keepBiome: true });
  }

  onLaunch() {
    const g = this.g;
    this.active = g.prefs.runMode || this.active || 'endless';
    this.mirror = !!g.prefs.mirror;
    this.fastEsc = !!g.prefs.fastEsc;
    this.twoWay = Boolean(g.prefs.twoWay || this.active === 'twoway');
    g.twoWayMode = this.twoWay;
    g.world && g.world.setTwoWay && g.world.setTwoWay(this.twoWay);
    this.setMirror(this.mirror);
    g.sandboxMode = this.active === 'sandbox';
    this.sectorIdx = 0;
    this.nextSectorDist = 1000;
    this.timer = 90;
    this.fuel = 100;
    this.relayNext = 1200;
    this.tempSwapT = 0;
    this.origMode = null;
    this.tunnelT = 2.0;
    this._clearEntities();

    if (this.active === 'suddendeath') {
      g.shields = 0;
      g.ui.popup && g.ui.popup('SUDDEN DEATH · ONE HIT · 2.2× SCORE', 'warn');
    } else if (this.active === 'pacifist') {
      g.ui.popup && g.ui.popup('PACIFIST RUN · 2× DIAMONDS', 'gold');
    } else if (this.active === 'nonitro') {
      g.nitro = 0;
      g.ui.popup && g.ui.popup('PURE SKILL · NO NITRO', 'cyan');
    } else if (this.active === 'endurance') {
      g.ui.popup && g.ui.popup('FUEL ENDURANCE · HIT PADS & DIAMONDS', 'orange');
    } else if (this.active === 'timetrial') {
      g.ui.popup && g.ui.popup('TIME-TRIAL · 90s ON THE CLOCK', 'gold');
    } else if (this.active === 'duel') {
      this._spawnRival();
    } else if (this.active === 'escort') {
      this._spawnEscort();
    } else if (this.active === 'juggernaut') {
      this._spawnBoss();
    } else if (this.active === 'relay') {
      g.ui.popup && g.ui.popup('CROSS-MODE RELAY · NEXT SWAP 1.2 KM', 'cyan');
    } else if (this.active === 'twoway' || this.twoWay) {
      g.ui.popup && g.ui.popup('2-WAY TRAFFIC · LEFT SAME-WAY · RIGHT ONCOMING', 'gold');
    } else if (this.active === 'tunnels') {
      g.ui.popup && g.ui.popup('ENDLESS TUNNEL GAUNTLET', 'violet');
      g.world._spawnStruct(g.mode === 'boat' ? 'aqueduct' : 'rockTunnel', { z: -180 });
    }
    this._updateSandboxVisibility();
  }

  _clearEntities() {
    const g = this.g;
    if (this.rival) { g.scene.remove(this.rival.rig.root); this.rival.rig.dispose(); this.rival = null; }
    if (this.escort) { g.scene.remove(this.escort.mesh); this.escort = null; }
    if (this.boss) { g.scene.remove(this.boss.mesh); this.boss = null; }
    if (this.portal) { g.scene.remove(this.portal.mesh); this.portal = null; }
    this.pulse.active = false;
    this.pulse.t = 0;
    this.pulse.nextT = 46;
    if (this.pulse.mesh) this.pulse.mesh.visible = false;
  }

  _updateSandboxVisibility() {
    if (this._sandboxBar) {
      this._sandboxBar.hidden = !(this.active === 'sandbox' && this.g.state === 'PLAYING');
    }
    if (this._hudChip && this.g.state !== 'PLAYING') {
      this._hudChip.hidden = true;
    }
  }

  _spawnRival() {
    const g = this.g;
    const keys = Object.keys(g.mode === 'car' ? CARS : g.mode === 'boat' ? BOATS : CRAFTS);
    const key = keys[(Math.random() * keys.length) | 0];
    const rig = g.kit.buildRig(g.mode, key, [0xff3b4e, 0x15181e, 0xffc233], 'metallic', 'crimson');
    rig.root.position.set(6, g.mode === 'balloon' ? 6.5 : 0, -28);
    g.scene.add(rig.root);
    const name = RIVAL_NAMES[(Math.random() * RIVAL_NAMES.length) | 0];
    if (g.features && g.features.identity) {
      g.features.identity.attachBotTag(rig.root, name, g.mode === 'balloon' ? 5.2 : 3.0, '#ff4a5c');
    }
    this.rival = { rig, name, x: 6, dist: g.dist + 28, speed: 56, goal: g.dist + 2000, done: false, empCd: 9 };
    g.ui.popup && g.ui.popup(`DUEL VS ${name} · FIRST TO 2 KM!`, 'warn');
  }

  _spawnEscort() {
    const g = this.g;
    const mesh = g.kit.buildObstacle(g.mode, g.mode === 'car' ? 'convoy' : g.mode === 'boat' ? 'convoy' : 'zepp', 0x25e39a);
    mesh.rotation.y = 0;
    mesh.position.set(0, g.mode === 'balloon' ? 7 : 0.2, -32);
    g.scene.add(mesh);
    this.escort = { mesh, x: 0, hp: 5, maxHp: 5, goal: g.dist + 1800, done: false };
    g.ui.popup && g.ui.popup('ESCORT PAYLOAD · PROTECT TO 1.8 KM', 'emerald');
  }

  _spawnBoss() {
    const g = this.g;
    if (this.boss) { g.scene.remove(this.boss.mesh); this.boss = null; }
    const mesh = g.kit.buildObstacle(g.mode, g.mode === 'car' ? 'convoy' : g.mode === 'boat' ? 'convoy' : 'zepp', 0xff3b4e);
    mesh.scale.setScalar(1.38);
    mesh.rotation.y = 0;
    mesh.position.set(0, g.mode === 'balloon' ? 7.2 : 0.2, -55);
    g.scene.add(mesh);
    this.boss = { mesh, x: 0, z: -55, hp: 8, maxHp: 8, weakSide: 1, phaseT: 0 };
    g.ui.popup && g.ui.popup('JUGGERNAUT CONVOY · SHOOT WEAK POINTS!', 'warn');
    g.audio && g.audio.playHorn && g.audio.playHorn('car', 2);
  }

  _spawnModePortal() {
    const g = this.g;
    if (this.portal) { g.scene.remove(this.portal.mesh); this.portal = null; }
    const grp = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(6.5, 0.45, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xb9a8ff })
    );
    ring.position.y = 6.5;
    grp.add(ring);
    const nextModes = MODE_ORDER.filter(m => m !== g.mode);
    const targetMode = nextModes[(Math.random() * nextModes.length) | 0];
    const x = (Math.random() - 0.5) * 20;
    grp.position.set(x, 0, -280);
    g.scene.add(grp);
    this.portal = { mesh: grp, ring, x, z: -280, targetMode };
    g.ui.popup && g.ui.popup(`MODE PORTAL AHEAD: ${MODES[targetMode].short.toUpperCase()}`, 'violet');
  }

  _swapVehicleMode(nextMode, temporary = false) {
    const g = this.g;
    if (temporary && !this.origMode) this.origMode = g.mode;
    g.mode = nextMode;
    g.modeCfg = MODES[nextMode];
    g.world.setMode(nextMode);
    g.applyGarage(true);
    g.ui.ripple && g.ui.ripple();
    g.audio && g.audio.playPortal && g.audio.playPortal();
    g.audio && g.audio.startEngineSound && g.audio.startEngineSound(nextMode);
    g.ui.popup && g.ui.popup(`RELAY SWAP → ${MODES[nextMode].short.toUpperCase()}`, 'gold');
  }

  /** Filter inputs according to active mode constraints (Mirror, Pacifist, No-Nitro) */
  filterInput(inp) {
    if (!inp) return inp;
    const out = { ...inp };
    if (this.mirror) {
      out.steer = -out.steer;
      if (out.swipeX !== null && out.swipeX !== undefined) out.swipeX = -out.swipeX;
    }
    if (this.active === 'pacifist') {
      out.fire = false;
      out.horn = false;
    }
    if (this.active === 'nonitro') {
      out.nitro = false;
    }
    return out;
  }

  scoreMultiplier() {
    let m = 1;
    if (this.active === 'suddendeath') m *= 2.2;
    if (this.active === 'nonitro') m *= 1.35;
    if (this.active === 'twoway' || this.twoWay) m *= (this.g.px > 1.5 ? 1.65 : 1.45);
    if (this.mirror) m *= 1.25;
    if (this.fastEsc) m *= 1.3;
    if (this.pulse.active && Math.abs(this.g.px - this.pulse.x) < this.pulse.w * 0.55) m *= 1.5;
    if (this.active === 'sandbox') return 0;
    return m;
  }

  diamondMultiplier() {
    return this.active === 'pacifist' ? 2 : 1;
  }

  refillFuel(amount) {
    if (this.active === 'endurance') {
      this.fuel = Math.min(100, this.fuel + amount);
    }
  }

  update(dt, scroll) {
    const g = this.g;
    this._updateSandboxVisibility();
    if (g.state !== 'PLAYING') return;

    // 1. Named Sector Pacing (every 1,000 m, non-blocking)
    if (g.dist >= this.nextSectorDist) {
      this.nextSectorDist += 1000;
      this.sectorIdx++;
      const sName = SECTOR_NAMES[this.sectorIdx % SECTOR_NAMES.length];
      g.ui.toast && g.ui.toast(`Sector ${this.sectorIdx} Clear · ${sName}`, 'fa-flag-checkered');
      g.audio && g.audio.playCombo && g.audio.playCombo(6);
      if (this.active === 'timetrial') {
        this.timer += 22;
        g.ui.popup && g.ui.popup('CHECKPOINT +22s', 'emerald');
      }
      if (g.features && g.features.audioPolish) g.features.audioPolish.playMilestoneStinger(this.sectorIdx);
    }

    // 2. Fast Escalation risk toggle
    if (this.fastEsc) {
      const targetLvl = 1 + Math.floor(g.runTime / 14);
      if (targetLvl > g.level) g.level = targetLvl;
    }

    // 3. Cross-Mode Relay Swaps
    if (this.active === 'relay' && g.dist >= this.relayNext) {
      this.relayNext += 1200;
      const idx = (MODE_ORDER.indexOf(g.mode) + 1) % MODE_ORDER.length;
      this._swapVehicleMode(MODE_ORDER[idx], false);
    }

    // 4. Time-Trial Countdown
    if (this.active === 'timetrial') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 0;
        g.ui.popup && g.ui.popup('TIME UP!', 'warn');
        g.crash({ x: g.px, z: 0, cls: 'time' });
        return;
      }
    }

    // 5. Fuel / Battery Endurance Sprint
    if (this.active === 'endurance') {
      const drain = (3.4 + (g.speed / 45) * 2.2 + (g.nitroOn ? 4.5 : 0)) * dt;
      this.fuel = Math.max(0, this.fuel - drain);
      if (this.fuel <= 0) {
        g.ui.popup && g.ui.popup('BATTERY DEPLETED!', 'warn');
        g.crash({ x: g.px, z: 0, cls: 'fuel' });
        return;
      }
    }

    // 6. Endless Tunnel Gauntlet
    if (this.active === 'tunnels') {
      this.tunnelT -= dt;
      if (this.tunnelT <= 0) {
        this.tunnelT = 5.4;
        const pool = g.mode === 'boat' ? ['aqueduct', 'rockTunnel', 'cavern'] : ['rockTunnel', 'glassTunnel', 'stormDrain', 'crystalGrotto'];
        g.world._spawnStruct(pool[(Math.random() * pool.length) | 0], { z: -290 });
      }
    }

    // 7. Rival AI Duel
    if (this.rival && !this.rival.done) {
      const rv = this.rival;
      const targetSpd = g.speed * 0.96 + Math.sin(g.time * 1.1) * 8 + (rv.dist < g.dist ? 10 : -5);
      rv.speed += (targetSpd - rv.speed) * Math.min(1, dt * 2.2);
      rv.dist += rv.speed * dt * 0.35;
      // AI weaves away from nearby traffic
      let avoidX = Math.sin(g.time * 0.7) * 10;
      g.obstacles.list.forEach(o => {
        if (Math.abs(o.z - (g.dist - rv.dist)) < 30 && Math.abs(o.x - rv.x) < 5) {
          avoidX = rv.x + (o.x > rv.x ? -9 : 9);
        }
      });
      rv.x += (Math.max(-18, Math.min(18, avoidX)) - rv.x) * Math.min(1, dt * 3.5);
      const dz = (g.dist - rv.dist) * 2.2;
      rv.rig.root.position.set(rv.x, g.mode === 'balloon' ? 6.5 : 0, Math.max(-180, Math.min(70, dz)));
      rv.rig.tick(dt, g.time, { speed: rv.speed, nitro: rv.speed > 78 ? 0.8 : 0, night: 1 - g.world.n.daylight });
      // Periodic rival EMP / horn trick
      rv.empCd -= dt;
      if (rv.empCd <= 0 && Math.abs(dz) < 28) {
        rv.empCd = 11;
        g.audio && g.audio.playHorn && g.audio.playHorn(g.mode, 4);
        g.ui.popup && g.ui.popup(`${rv.name} FIRED EMP!`, 'warn');
        g.shake(0.25);
      }
      if (g.dist >= rv.goal) {
        rv.done = true;
        g.collectCredit(25, false);
        g.addScore(1500);
        g.ui.popup && g.ui.popup(`DUEL WON VS ${rv.name}! +25 💎`, 'gold');
        g.audio && g.audio.playReviveFanfare && g.audio.playReviveFanfare();
        if (g.features && g.features.progression) g.features.progression.unlockTrophy('duel_win');
      } else if (rv.dist >= rv.goal) {
        rv.done = true;
        g.ui.popup && g.ui.popup(`${rv.name} REACHED FINISH FIRST`, 'warn');
      }
    }

    // 8. Escort / Payload Run
    if (this.escort && !this.escort.done) {
      const es = this.escort;
      es.x = Math.sin(g.time * 0.45) * 9;
      es.mesh.position.set(es.x, g.mode === 'balloon' ? 7 : 0.2, -32);
      // Incoming interceptors damage payload if not cleared
      for (const o of g.obstacles.list) {
        if (!o.dead && Math.abs(o.z - (-32)) < 5 && Math.abs(o.x - es.x) < 4.5 && o.tag !== 'friendly') {
          o.dead = true;
          es.hp--;
          g.particles.burst(es.x, 2, -32, 16, [0xff4a5c, 0xffd45a], 12, 0.4, 0.7, 10, true);
          g.ui.popup && g.ui.popup(`CONVOY HIT! (${es.hp}/${es.maxHp})`, 'warn');
          if (es.hp <= 0) {
            es.done = true;
            g.ui.popup && g.ui.popup('PAYLOAD LOST!', 'warn');
            g.crash({ x: es.x, z: -32, cls: 'escort' });
            return;
          }
        }
      }
      if (g.dist >= es.goal) {
        es.done = true;
        g.collectCredit(20, false);
        g.addScore(1200);
        g.ui.popup && g.ui.popup('ESCORT DELIVERED! +20 💎', 'emerald');
        g.audio && g.audio.playReviveFanfare && g.audio.playReviveFanfare();
      }
    }

    // 9. Boss / Juggernaut Convoy Weak-Point Battle
    if (this.boss) {
      const bs = this.boss;
      bs.phaseT += dt;
      bs.x = Math.sin(bs.phaseT * 0.65) * 14;
      bs.mesh.position.set(bs.x, g.mode === 'balloon' ? 7.2 : 0.2, bs.z);
      for (let i = g.projectiles.list.length - 1; i >= 0; i--) {
        const p = g.projectiles.list[i];
        if (Math.abs(p.z - bs.z) < 6 && Math.abs(p.x - bs.x) < 6.2) {
          bs.hp -= (p.power || 1);
          g.projectiles.release(p);
          g.particles.burst(p.x, 3, bs.z, 18, [0xffd45a, 0x39d7ff, 0xffffff], 14, 0.45, 0.7, 8, true);
          g.audio && g.audio.playShieldDeflect && g.audio.playShieldDeflect();
          if (bs.hp <= 0) {
            g.scene.remove(bs.mesh);
            this.boss = null;
            g.collectCredit(30, false);
            g.addScore(2000);
            g.shake(0.9);
            g.audio && g.audio.playVoxelExplosion && g.audio.playVoxelExplosion(true);
            g.ui.popup && g.ui.popup('JUGGERNAUT DESTROYED! +30 💎', 'gold');
            if (g.features && g.features.progression) g.features.progression.unlockTrophy('boss_kill');
            break;
          } else {
            g.ui.popup && g.ui.popup(`JUGGERNAUT SHIELD ${bs.hp}/${bs.maxHp}`, 'cyan');
          }
        }
      }
    }

    // 10. Mid-Run Mode Portals in Grand Tour (temporary 45s vehicle swap)
    if (g.world.tour && g.world.tour.on && !this.portal && this.tempSwapT <= 0 && g.runTime > 40 && Math.random() < dt * 0.012) {
      this._spawnModePortal();
    }
    if (this.portal) {
      const pt = this.portal;
      pt.z += scroll * dt;
      pt.mesh.position.z = pt.z;
      pt.ring.rotation.z += dt * 2.2;
      if (Math.abs(pt.z) < 4 && Math.abs(g.px - pt.x) < 6.8) {
        const target = pt.targetMode;
        g.scene.remove(pt.mesh);
        this.portal = null;
        this.tempSwapT = 45;
        this._swapVehicleMode(target, true);
      } else if (pt.z > 40) {
        g.scene.remove(pt.mesh);
        this.portal = null;
      }
    }
    if (this.tempSwapT > 0) {
      this.tempSwapT -= dt;
      if (this.tempSwapT <= 0 && this.origMode) {
        const back = this.origMode;
        this.origMode = null;
        this._swapVehicleMode(back, false);
      }
    }

    // 11. Elimination / Shifting Pulse Zone
    if (this.active !== 'sandbox') {
      if (!this.pulse.active) {
        this.pulse.nextT -= dt;
        if (this.pulse.nextT <= 0) {
          this.pulse.active = true;
          this.pulse.t = 14;
          this.pulse.mesh.visible = true;
          g.ui.popup && g.ui.popup('PULSE ZONE · HOLD GREEN LANE FOR 1.5×', 'emerald');
        }
      } else {
        this.pulse.t -= dt;
        this.pulse.x = Math.sin(g.time * 0.55) * 14;
        this.pulse.w = 8 + Math.sin(g.time * 1.4) * 3;
        this.pulse.mesh.position.x = this.pulse.x;
        this.pulse.mesh.scale.x = this.pulse.w;
        const inside = Math.abs(g.px - this.pulse.x) < this.pulse.w * 0.55;
        this.pulse.mesh.material.color.setHex(inside ? 0x34e5a0 : 0xffc233);
        if (this.pulse.t <= 0) {
          this.pulse.active = false;
          this.pulse.mesh.visible = false;
          this.pulse.nextT = 55 + Math.random() * 35;
        }
      }
    }

    // 12. Update mode HUD pill cleanly
    if (this._hudChip) {
      let text = '';
      if (this.active === 'timetrial') text = `⏱ ${Math.ceil(this.timer)}s`;
      else if (this.active === 'endurance') text = `🔋 ${Math.round(this.fuel)}%`;
      else if (this.active === 'duel' && this.rival && !this.rival.done) {
        const gap = Math.round(g.dist - this.rival.dist);
        text = `⚔ ${this.rival.name}: ${gap >= 0 ? '+' : ''}${gap}m`;
      } else if (this.active === 'escort' && this.escort && !this.escort.done) {
        text = `🛡 Escort HP ${this.escort.hp}/${this.escort.maxHp}`;
      } else if (this.boss) {
        text = `☠ Boss ${this.boss.hp}/${this.boss.maxHp}`;
      } else if (this.tempSwapT > 0) {
        text = `🌀 Swap ${Math.ceil(this.tempSwapT)}s`;
      } else if (this.active === 'relay') {
        text = `🔁 Swap in ${Math.max(0, Math.round(this.relayNext - g.dist))}m`;
      } else if (this.active === 'twoway' || this.twoWay) {
        text = g.px > 1.5 ? '⇄ ONCOMING LANE ×1.65' : '⇄ 2-WAY TRAFFIC ×1.45';
      } else if (this.active !== 'endless') {
        text = RUN_MODES[this.active].name;
      }
      this._hudChip.textContent = text;
      this._hudChip.hidden = !text;
    }
  }
}
