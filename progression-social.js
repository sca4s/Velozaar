/**
 * =====================================================================
 * VELOZAAR · features/progression-social.js
 * Category 5 — Progression, Challenges & Social Sharing (15 systems):
 *   1. Daily Mini-Missions & Rotating 3-Goal Weekly Contracts
 *   2. Daily 3-Biome Mini-Tour Playlists
 *   3. Run Modifiers / Mutators (No Brakes, High Traffic, Double Diamonds, Glass Cannon)
 *   4. All-Time Biome, Mode & 15-Vehicle Mastery Trackers
 *   5. Trophy Shelf / Relic Room (First S-Rank, 5-Gate Chain, All 14 Biomes, 10 km, Farm Bloom, Eclipse, Boss, Duel)
 *   6. Run Streaks & Daily Login Bonus (consecutive day Vault bonus)
 *   7. Weekly Local Community Target (50 km cumulative target)
 *   8. Local Split-Screen / Hot-Seat Top-10 Leaderboard
 *   9. Ghost Challenge Import & Live Ahead/Behind Pace Delta Gauge
 *  10. 10-Second Slow-Motion Highlight Replay Ring Buffer
 *  11. Mini Custom Track / Wave Editor (shareable VZW- codes)
 *  12. Shareable PNG Replay Cards stamped with Velozaar Crest, Callsign, Score, Biome & Code
 *  13. Post-Run Telemetry Breakdown & Canvas Sparkline Chart
 *  14. Custom Title Screen Showcase & Zen Screensaver Toggle
 *  15. Spectator AI Bot Tournament Mode
 * =====================================================================
 */
import { store, Vault, MODES, CARS, CRAFTS, BOATS } from '../config.js';
import { REAL_BIOMES, BIOMES } from '../biomes.js';
import { dateSeed } from '../progress.js';
const THREE = window.THREE;

export const MUTATORS = {
  noBrakes:    { key: 'noBrakes',    name: 'No Brakes',       mul: 1.35, note: 'Throttle never slows below cruise' },
  highTraffic: { key: 'highTraffic', name: 'Rush Hour',       mul: 1.40, note: '+45% traffic density' },
  doubleDia:   { key: 'doubleDia',   name: 'Double Diamonds', mul: 0.90, note: '2× Vault diamonds collected' },
  glassCannon: { key: 'glassCannon', name: 'Glass Cannon',    mul: 1.65, note: '0 starting shields · 2× blast power' }
};

export const TROPHIES = [
  { id: 's_rank',     name: 'First S-Rank',    icon: 'fa-crown',          desc: 'Score 9,000+ in a single run' },
  { id: 'gate_chain', name: '5-Gate Master',   icon: 'fa-dungeon',        desc: 'Clear 5 checkpoint gates' },
  { id: 'all_biomes', name: 'World Traveler',  icon: 'fa-earth-asia',     desc: 'Visit all 14 worlds' },
  { id: 'ten_km',     name: '10 km Marathon',  icon: 'fa-road',           desc: 'Drive 10,000 m in one run' },
  { id: 'farm_bloom', name: 'Harvest Witness', icon: 'fa-wheat-awn',      desc: 'Pass 5 blooming seasonal farms' },
  { id: 'eclipse',    name: 'Eclipse Chaser',  icon: 'fa-sun',            desc: 'Drive through a Solar Eclipse or Blood Moon' },
  { id: 'duel_win',   name: 'Duel Champion',   icon: 'fa-flag-checkered', desc: 'Beat a named AI Rival' },
  { id: 'boss_kill',  name: 'Giant Slayer',    icon: 'fa-skull-crossbones',desc: 'Destroy a Juggernaut Convoy' }
];

const KEY = 'velozaar_prog_prefs';

export class ProgressionSocialManager {
  constructor(game) {
    this.g = game;
    this.data = this._load();
    this.mutators = { noBrakes: false, highTraffic: false, doubleDia: false, glassCannon: false };
    this.replayBuf = [];        // 10s ring buffer of {t, px, py, speed, combo}
    this.replayPlaying = false;
    this.replayIdx = 0;
    this.telemetry = [];        // speed & combo samples for post-run sparkline
    this._telT = 0;
    this.customGhost = null;
    this.customWave = null;
    this.screensaver = false;
    this.tournamentBots = [];
    this._checkDailyStreak();
    this._ensurePaceGauge();
  }

  _load() {
    const def = {
      trophies: [],
      visitedBiomes: [],
      biomeBests: {},
      modeBests: { car: 0, balloon: 0, boat: 0 },
      vehicleDist: {},
      leaderboard: [],
      streakDays: 0,
      lastDay: 0,
      weeklyKm: 0,
      weeklyWeek: 0,
      weeklyContracts: null,
      waveCode: ''
    };
    const saved = store.getJSON(KEY, null);
    return Object.assign(def, saved || {});
  }

  save() { store.setJSON(KEY, this.data); }

  _checkDailyStreak() {
    const today = dateSeed();
    if (this.data.lastDay !== today) {
      const yesterday = dateSeed(new Date(Date.now() - 86400000));
      this.data.streakDays = this.data.lastDay === yesterday ? this.data.streakDays + 1 : 1;
      this.data.lastDay = today;
      const bonus = Math.min(25, 3 + this.data.streakDays * 2);
      Vault.addDiamonds(bonus);
      this.save();
      setTimeout(() => {
        this.g.ui && this.g.ui.toast && this.g.ui.toast(`Day ${this.data.streakDays} Streak Bonus: +${bonus} 💎`, 'fa-fire');
      }, 2200);
    }
    // Weekly contract rotation
    const wk = Math.floor(Date.now() / (7 * 86400000));
    if (this.data.weeklyWeek !== wk || !this.data.weeklyContracts) {
      this.data.weeklyWeek = wk;
      this.data.weeklyKm = 0;
      this.data.weeklyContracts = [
        { id: 'w1', label: 'Travel 15 km this week', target: 15000, have: 0, reward: 20, done: false },
        { id: 'w2', label: 'Collect 80 diamonds', target: 80, have: 0, reward: 25, done: false },
        { id: 'w3', label: 'Complete 6 runs', target: 6, have: 0, reward: 15, done: false }
      ];
      this.save();
    }
  }

  _ensurePaceGauge() {
    const hc = document.querySelector('.hud-center .hud-world');
    if (hc && !document.getElementById('vz-pace-pill')) {
      const sp = document.createElement('span');
      sp.id = 'vz-pace-pill';
      sp.className = 'chip';
      sp.hidden = true;
      hc.appendChild(sp);
      this._paceEl = sp;
    }
  }

  unlockTrophy(id) {
    if (this.data.trophies.includes(id)) return;
    const t = TROPHIES.find(x => x.id === id);
    if (!t) return;
    this.data.trophies.push(id);
    Vault.addDiamonds(10);
    this.save();
    this.g.ui && this.g.ui.toast && this.g.ui.toast(`Trophy Unlocked: ${t.name} (+10 💎)`, t.icon);
  }

  toggleMutator(key) {
    if (!(key in this.mutators)) return;
    this.mutators[key] = !this.mutators[key];
    this.g.ui.setActive && this.g.ui.setActive('mut_' + key, this.mutators[key] ? 'on' : 'off');
    this.g.ui.toast && this.g.ui.toast(`${MUTATORS[key].name}: ${this.mutators[key] ? 'ON' : 'OFF'}`, 'fa-sliders');
  }

  mutatorScoreMul() {
    let m = 1;
    Object.keys(this.mutators).forEach(k => { if (this.mutators[k]) m *= MUTATORS[k].mul; });
    return m;
  }

  /** Daily 3-Biome Mini-Tour Playlist */
  launchDailyPlaylist() {
    const g = this.g;
    const seed = dateSeed();
    const picks = [];
    for (let i = 0; i < 3; i++) picks.push(REAL_BIOMES[(seed + i * 5) % REAL_BIOMES.length]);
    if (g.ui && g.ui.odyssey) {
      g.ui.odyssey.setList([picks[0], picks[1], picks[2], picks[0]]);
      g.ui.odyssey.setEnabled(true);
    } else {
      g.setBiome('tour', true);
    }
    g.ui.toast && g.ui.toast(`Daily Playlist: ${picks.map(k => BIOMES[k].name).join(' → ')}`, 'fa-route');
    g.launch({ keepBiome: true });
  }

  /** Import Ghost Challenge seed string */
  importGhostSeed(str) {
    const parts = (str || '').trim().split(',').map(Number).filter(n => !isNaN(n));
    if (parts.length < 2) { this.g.ui.toast && this.g.ui.toast('Paste format: avgSpeed,totalDist (e.g. 62,3400)', 'fa-ghost'); return; }
    this.customGhost = { avgSpeed: Math.max(25, Math.min(130, parts[0])), targetDist: parts[1] };
    this.g.ui.toast && this.g.ui.toast(`Ghost Pace Loaded: ${Math.round(this.customGhost.avgSpeed * 2.6)} KM/H`, 'fa-ghost');
  }

  /** Mini Track / Wave Editor: encode/decode VZW- codes */
  applyWaveCode(code) {
    const clean = (code || '').trim().toUpperCase();
    const m = /^VZW-([BCRLG]{3,8})$/.exec(clean);
    if (!m) { this.g.ui.toast && this.g.ui.toast('Wave code format: VZW-BRLGC (B=Boost,R=Ramp,L=Laser,G=Diamonds,C=Crate)', 'fa-code'); return; }
    this.customWave = m[1].split('');
    this.data.waveCode = clean;
    this.save();
    this.g.ui.toast && this.g.ui.toast(`Custom Wave Loaded: ${clean}`, 'fa-wand-magic-sparkles');
  }

  onLaunch() {
    this.replayBuf = [];
    this.replayPlaying = false;
    this.telemetry = [];
    this._telT = 0;
    this._waveT = 4;
    this._waveIdx = 0;
    if (this.mutators.glassCannon) this.g.shields = 0;
  }

  /** 10-Second Slow-Motion Highlight Replay Playback */
  playSlowMoReplay() {
    if (this.replayBuf.length < 10) {
      this.g.ui.toast && this.g.ui.toast('Drive a few seconds first to capture a highlight!', 'fa-film');
      return;
    }
    this.replayPlaying = true;
    this.replayIdx = 0;
    this.g.ui.toast && this.g.ui.toast('Playing 0.5× Slow-Mo Highlight…', 'fa-film');
  }

  /** Downloadable Shareable Replay PNG Card with Velozaar crest & stats */
  exportShareCard() {
    const g = this.g;
    g.renderer.render(g.scene, g.camera);
    const cv = document.createElement('canvas');
    cv.width = 1200; cv.height = 675;
    const x = cv.getContext('2d');
    x.drawImage(g.canvas, 0, 0, 1200, 675);
    // Obsidian bottom banner
    const grad = x.createLinearGradient(0, 460, 0, 675);
    grad.addColorStop(0, 'rgba(9,11,18,0)');
    grad.addColorStop(0.35, 'rgba(9,11,18,0.88)');
    grad.addColorStop(1, 'rgba(9,11,18,0.97)');
    x.fillStyle = grad; x.fillRect(0, 450, 1200, 225);
    // Minimal Velozaar Crest badge
    x.fillStyle = '#0d1017'; x.fillRect(36, 535, 96, 96);
    x.strokeStyle = 'rgba(255,255,255,0.22)'; x.lineWidth = 2; x.strokeRect(36, 535, 96, 96);
    x.strokeStyle = '#3d8bff'; x.lineWidth = 6; x.lineCap = 'round';
    x.beginPath(); x.moveTo(46, 598); x.lineTo(68, 598); x.stroke();
    x.strokeStyle = '#ffc233';
    x.beginPath(); x.moveTo(100, 598); x.lineTo(122, 598); x.stroke();
    x.strokeStyle = '#e8eef8'; x.lineWidth = 10; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(58, 560); x.lineTo(84, 606); x.lineTo(110, 560); x.stroke();
    // Stats & Callsign
    x.fillStyle = '#ffffff'; x.font = '800 44px sans-serif';
    x.fillText(`VELOZAAR · ${Math.floor(g.score).toLocaleString()} PTS`, 154, 582);
    x.fillStyle = '#ffc233'; x.font = '600 24px monospace';
    const veh = g.vehicleSpec() ? g.vehicleSpec().name : g.mode;
    const bName = (g.world && g.world.biome && g.world.biome.name) || 'World';
    const handle = (g.features && g.features.identity && g.features.identity.name) || (g.prefs.garage.plate || 'VELOZ').toUpperCase();
    x.fillText(`@${handle} · ${veh} · ${bName} · ${Math.round(g.dist)}m · ${g.progress.circuit().code}`, 154, 622);
    cv.toBlob(blob => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `velozaar-card-${Math.floor(g.score)}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    g.ui.toast && g.ui.toast('Replay Card PNG saved!', 'fa-camera');
  }

  /** Toggle Zen Screensaver / Title Showcase */
  toggleScreensaver() {
    const g = this.g;
    this.screensaver = !this.screensaver;
    if (this.screensaver) {
      g.prefs.auto = true; g.prefs.zen = true;
      g.setBiome('tour', true); g.setTimeMode('cycle'); g.setSeason('cycle');
      g.launch({ keepBiome: true });
      g.ui.toggleZen && g.ui.toggleZen(true);
      g.ui.toast && g.ui.toast('Zen Screensaver Active (Esc to pause)', 'fa-tv');
    } else {
      g.ui.toggleZen && g.ui.toggleZen(false);
    }
  }

  /** Spectator AI Tournament (3 bots racing through a random biome) */
  launchSpectatorTournament() {
    const g = this.g;
    g.prefs.auto = true; g.prefs.zen = true;
    this.clearBots();
    const biome = REAL_BIOMES[(Math.random() * REAL_BIOMES.length) | 0];
    g.setBiome(biome, true);
    g.launch({ keepBiome: true });
    const cols = [[0xff3b4e, 0x15181e, 0xffc233], [0x25e39a, 0x15181e, 0xffffff], [0x3d8bff, 0xf1f5f9, 0xffc233]];
    cols.forEach((c, i) => {
      const rig = g.kit.buildRig(g.mode, g.vehicleKey(), c, 'metallic', 'ice');
      rig.root.position.set((i - 1) * 9, g.mode === 'balloon' ? 6.5 : 0, -18 - i * 8);
      const botName = `BOT-${i + 1}`;
      if (g.features && g.features.identity) {
        g.features.identity.attachBotTag(rig.root, botName, g.mode === 'balloon' ? 5.2 : 3.0, ['#ff4a5c', '#25e39a', '#3d8bff'][i]);
      }
      g.scene.add(rig.root);
      this.tournamentBots.push({ rig, x: (i - 1) * 9, z: -18 - i * 8, name: botName });
    });
    g.ui.popup && g.ui.popup('AI SPECTATOR TOURNAMENT LIVE!', 'gold');
  }

  clearBots() {
    this.tournamentBots.forEach(b => { this.g.scene.remove(b.rig.root); b.rig.dispose(); });
    this.tournamentBots = [];
  }

  /** Draw post-run speed & combo telemetry sparkline on Game Over card */
  renderPostRunSparkline(canvas) {
    if (!canvas) return;
    const x = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    x.clearRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,0.04)'; x.fillRect(0, 0, W, H);
    const pts = this.telemetry;
    if (pts.length < 2) return;
    const drawLine = (fn, col) => {
      x.strokeStyle = col; x.lineWidth = 2; x.beginPath();
      pts.forEach((p, i) => {
        const px = (i / (pts.length - 1)) * (W - 8) + 4;
        const py = H - 6 - Math.min(1, fn(p)) * (H - 12);
        if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
      });
      x.stroke();
    };
    drawLine(p => p.s / 130, '#3d8bff');
    drawLine(p => p.c / 10, '#ffc233');
  }

  onRunEnd() {
    const g = this.g;
    if (g.sandboxMode) return;
    const sc = Math.floor(g.score), dist = Math.round(g.dist), bKey = g.world.palKey || g.prefs.biome;
    const vKey = g.vehicleKey();
    // Visited biomes & mastery
    if (!this.data.visitedBiomes.includes(bKey)) this.data.visitedBiomes.push(bKey);
    this.data.biomeBests[bKey] = Math.max(this.data.biomeBests[bKey] || 0, sc);
    this.data.modeBests[g.mode] = Math.max(this.data.modeBests[g.mode] || 0, sc);
    this.data.vehicleDist[vKey] = (this.data.vehicleDist[vKey] || 0) + dist;
    this.data.weeklyKm = +(this.data.weeklyKm + dist / 1000).toFixed(2);
    // Weekly contracts progress
    if (this.data.weeklyContracts) {
      const adds = [dist, g.runCredits || 0, 1];
      this.data.weeklyContracts.forEach((c, idx) => {
        if (!c.done) {
          c.have += adds[idx] || 0;
          if (c.have >= c.target) { c.done = true; Vault.addDiamonds(c.reward); g.ui.toast && g.ui.toast(`Weekly Contract Clear! +${c.reward} 💎`, 'fa-award'); }
        }
      });
    }
    // Top-10 Local Hot-Seat Leaderboard
    const gamer = (g.features && g.features.identity && g.features.identity.name) || (g.prefs.garage.plate || 'RIDER');
    this.data.leaderboard.push({
      gamer,
      score: sc,
      dist,
      veh: g.vehicleSpec() ? g.vehicleSpec().name : vKey,
      biome: (BIOMES[bKey] && BIOMES[bKey].name) || bKey,
      date: new Date().toLocaleDateString()
    });
    this.data.leaderboard.sort((a, b) => b.score - a.score);
    this.data.leaderboard = this.data.leaderboard.slice(0, 10);
    // Trophies
    if (sc >= 9000) this.unlockTrophy('s_rank');
    if (dist >= 10000) this.unlockTrophy('ten_km');
    if (this.data.visitedBiomes.length >= 14) this.unlockTrophy('all_biomes');
    this.save();
  }

  update(dt) {
    const g = this.g;
    // Slow-motion highlight replay
    if (this.replayPlaying && this.replayBuf.length) {
      const f = this.replayBuf[Math.floor(this.replayIdx)];
      if (f && g.rig) {
        g.px = f.px; g.py = f.py;
        g.rig.root.position.set(f.px, g.mode === 'balloon' ? 6.5 + f.py : f.py, 0);
      }
      this.replayIdx += dt * 15; // 0.5x playback of 30Hz capture
      if (this.replayIdx >= this.replayBuf.length) { this.replayPlaying = false; }
      return;
    }

    if (g.state !== 'PLAYING') {
      if (this._paceEl) this._paceEl.hidden = true;
      return;
    }

    // Record 10s ring buffer (~30Hz) & telemetry sparkline (~2Hz)
    this._telT += dt;
    if (this._telT >= 0.033) {
      this.replayBuf.push({ t: g.runTime, px: g.px, py: g.py, speed: g.speed, combo: g.combo });
      if (this.replayBuf.length > 300) this.replayBuf.shift();
      if (this.replayBuf.length % 15 === 0) {
        this.telemetry.push({ s: g.speed, c: g.combo });
        if (this.telemetry.length > 80) this.telemetry.shift();
      }
      this._telT = 0;
    }

    // Ghost Pace Delta Gauge
    if (this._paceEl) {
      const gs = this.customGhost
        ? { dist: this.customGhost.avgSpeed * g.runTime * 0.35 }
        : (g.prefs.ghost && g.progress ? g.progress.ghostAt(g.runTime) : null);
      if (gs) {
        const delta = Math.round(g.dist - gs.dist);
        this._paceEl.textContent = `👻 ${delta >= 0 ? '+' : ''}${delta}m`;
        this._paceEl.style.color = delta >= 0 ? '#34e5a0' : '#ff6b7a';
        this._paceEl.hidden = false;
      } else {
        this._paceEl.hidden = true;
      }
    }

    // Custom Wave Editor spawning
    if (this.customWave && this.customWave.length) {
      this._waveT -= dt;
      if (this._waveT <= 0) {
        this._waveT = 4.2;
        const sym = this.customWave[this._waveIdx % this.customWave.length];
        this._waveIdx++;
        if (sym === 'B') g.enc.spawnPad('boost', (Math.random() - 0.5) * 24, -290);
        else if (sym === 'R') g.enc.spawnPad('ramp', (Math.random() - 0.5) * 24, -290);
        else if (sym === 'L') g.enc.spawnGate('laser');
        else if (sym === 'G') g.collectibles.line(g.mode, (Math.random() - 0.5) * 22, -280, 6, 7);
        else if (sym === 'C') g.obstacles.spawn(g.mode, -290, { cls: 'crate', tag: 'crate', color: 0xffc233 });
      }
    }

    // Spectator AI Tournament Bots
    if (this.tournamentBots.length) {
      this.tournamentBots.forEach((b, i) => {
        b.x = Math.sin(g.time * (0.7 + i * 0.25) + i * 2) * 14;
        b.z = -18 + Math.sin(g.time * 0.5 + i * 1.9) * 16;
        b.rig.root.position.set(b.x, g.mode === 'balloon' ? 6.5 : 0, b.z);
        b.rig.tick(dt, g.time, { speed: g.speed, nitro: 0.4, night: 1 - g.world.n.daylight });
      });
    }
  }
}
