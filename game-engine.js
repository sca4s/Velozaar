/**
 * =====================================================================
 * VELOZAAR · game-engine.js
 * The Game: renderer, camera rig, state machine, player physics, scoring,
 * collisions, crash / revive / glider, saved runs and the HUD feed.
 * Public method names from the original code base are kept as aliases.
 * =====================================================================
 */
import { TUNING, MODES, CAMERA_VIEWS, DIFFICULTIES, CARS, CRAFTS, BOATS, PALETTE_RIDER, PALETTE_PASTEL, ALL_PAINTS, DEFAULT_PAINT, RIDER_CODES, hexToRgbTriplet,
  store, STORAGE, Vault, detectDevice, perfProfile, rankFor } from './config.js';
import { BIOME_ORDER, REAL_BIOMES, getBiome } from './biomes.js';
import { World } from './environments.js';
import { VehicleKit } from './vehicles.js';
import { Particles, ObstacleField, Collectibles, Projectiles } from './entities.js';
import { Arsenal, WEAPONS } from './arsenal.js';
import { Encounters } from './encounters.js';
import { Progress, circuitFor, dateSeed, weekendMod } from './progress.js';
import { Input } from './input.js';
import { rngFrom, plate as plateCanvas } from './textures.js';
import { RainLens } from './rain-lens.js';
const THREE = window.THREE;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const SMALL = new Set(['motorcycle', 'hatchback', 'log', 'buoy', 'bird', 'drone', 'crate', 'racer', 'rival']);
const KIND = { car: 'car', balloon: 'balloon', boat: 'boat' };

export const DEFAULT_PREFS = {
  quality: 'hd', device: null, theme: 'dark', rider: 'cobalt', skin: 'obsidian', blur: 0, contrast: 1, fov: 54, difficulty: 'street', biome: 'cyberdrift', time: 'night', season: 'native', mode: 'car',
  camera: 0, randomize: true, adaptive: true, zen: false, auto: false, gyro: false, twoWay: false, hornPreset: 1, engineVoice: 1, radio: 'off',
  garage: { car: 'coupe', balloon: 'balloon', boat: 'speedboat', paint: DEFAULT_PAINT.slice(), finish: 'metallic', glow: 'ice', beam: 'flood', plate: 'VELOZ', trail: 'ember', drone: 'none', livery: 'none', archetype: 'balanced', tune: { speed: 0.5, handling: 0.5, recharge: 0.5 }, intro: 'drop', weapon: 'plasma' },
  audio: { volume: 0.9, muted: false }
};
function mergeDeep(a, b) { const o = Array.isArray(a) ? a.slice() : { ...a }; if (b && typeof b === 'object') Object.keys(b).forEach(k => { o[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') ? mergeDeep(a[k], b[k]) : b[k]; }); return o; }

export class Game {
  /** @param {{canvas:HTMLCanvasElement, ui:Object, audio:Object}} o */
  constructor(o) {
    this.canvas = o.canvas; this.ui = o.ui; this.audio = o.audio; this.dev = detectDevice();
    const _savedPrefs = store.getJSON(STORAGE.prefs, {});
    if (_savedPrefs && _savedPrefs.blur === 1 && !_savedPrefs.blurUserSet) _savedPrefs.blur = 0;
    this.prefs = mergeDeep(DEFAULT_PREFS, _savedPrefs);
    const legacyGfx = store.get(STORAGE.gfx, null); if (legacyGfx && !store.getJSON(STORAGE.prefs, null)) this.prefs.quality = legacyGfx === 'ld' ? 'ld' : 'hd';
    if (!this.prefs.device) this.prefs.device = this.dev.coarse ? 'touch' : 'keyboard';
    this.perf = perfProfile(this.prefs.quality, this.dev); this.state = 'BOOT'; this.prevState = null; this.mode = this.prefs.mode; this.modeCfg = MODES[this.mode];
    this.diff = DIFFICULTIES[this.prefs.difficulty] || DIFFICULTIES.street; this.rnd = Math.random; this.time = 0; this.runTime = 0; this.running = false;
    this.zero();
    // renderer + scene + camera
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.perf.antialias, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x05070c, 1);
    if (THREE.ACESFilmicToneMapping !== undefined) { this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.0; }
    if (THREE.sRGBEncoding !== undefined) this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.dpr = this.perf.dprMax; this.applyDpr();
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.5, 650); this.camera.position.set(0, 5.8, 13);
    this.camLook = new THREE.Vector3(0, 2.2, -30); this.camPos = new THREE.Vector3(0, 5.8, 13); this._tmpV = new THREE.Vector3();
    this.world = new World(this.scene, this.renderer, this.perf, this.dev);
    this.kit = new VehicleKit(this.world.kitCtx());
    this.particles = new Particles(this.scene, Math.max(40, this.perf.voxels * 2));
    this.obstacles = new ObstacleField(this.scene, this.kit, this); this.collectibles = new Collectibles(this.scene, this.kit, this); this.projectiles = new Projectiles(this.scene, this, this.kit);
    this.arsenal = new Arsenal(this); this.enc = new Encounters(this); this.progress = new Progress(this); this.input = new Input(this);
    this.rainLens = new RainLens(document.getElementById('rain-lens'));
    /* Opt-in Ghost Replay mesh — strictly invisible unless prefs.ghost is enabled */
    this.ghostMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 1.25, 4.5),
      new THREE.MeshBasicMaterial({ color: 0x39d7ff, wireframe: true, transparent: true, opacity: 0.28 })
    );
    this.ghostMesh.visible = false;
    this.scene.add(this.ghostMesh);
    this.input.gyro = false;
    this.world.onBiomeChange = (key, name, gate) => this._onBiome(key, name, gate); this.world.onStructPass = s => this._onStruct(s); this.world.onThunder = f => { this.audio.playThunder(); this.ui.flash && this.ui.flash('lightning'); };
    this.rigs = {}; this.rig = null; this.iceGeo = new THREE.BoxGeometry(1, 1, 1); this.iceMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.42, depthWrite: false });
    this.totalCredits = Vault.getBalance();
    this.twoWayMode = Boolean(this.prefs.twoWay || this.prefs.runMode === 'twoway');
    this.world.setMode(this.mode); this.world.setTwoWay(this.twoWayMode); if (this.prefs.odysseyEnabled) this.world.setOdysseyPlaylist(this.prefs.odysseyPlaylist); this.world.setBiome(this.prefs.odysseyEnabled ? 'tour' : this.prefs.biome, true); this.world.setTimeMode(this.prefs.time); this.world.setSeasonMode(this.prefs.season);
    this.audio.setVolume(this.prefs.audio.volume); this.audio.setMuted(this.prefs.audio.muted); this.audio.hornPreset = this.prefs.hornPreset;
    this.applyGarage(true); this.arsenal.setDrone(this.prefs.garage.drone); this.arsenal.weapon = this.prefs.garage.weapon || 'plasma';
    this.resize(); window.addEventListener('resize', () => this.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.state === 'PLAYING') this.pause(); this.audio.suspend(); } else this.audio.resume(); });
    this.frameMs = 16; this._lastT = performance.now(); this._acc = 0; this._dprT = 0; this._fi = 0; this._hudT = 0; this._engT = 0;
    this.sessionSaved = !!store.getJSON(STORAGE.session, null);
  }

  /** reset all per-run state */
  zero() {
    this.px = 0; this.py = 0; this.vx = 0; this.speed = TUNING.baseSpeed; this.dist = 0; this.score = 0; this.level = 1; this.combo = 0; this.comboT = 0; this.bestCombo = 0; this.runCredits = 0; this.blastsFired = 0; this.hornsUsed = 0; this.kills = 0; this.parryCount = 0;
    this.shields = 0; this.nitro = TUNING.nitroMax * 0.5; this.nitroOn = false; this.nitroDelay = 0; this.surge = 0; this.jumpVy = 0; this.jumpY = 0; this.liftY = 0; this.ventY = 0; this.ventT = 0; this.thermalT = 0; this.spinT = 0; this.conveyorT = 0;
    this.detourT = 0; this.creditMul = 1; this.ascendT = 0; this.graceT = 0; this.slow = 1; this.kickFov = 0; this.magnetR = 0; this.hitStopT = 0; this.shakeK = 0; this.glanceT = 0; this.driftT = 0; this.driftDir = 0; this.brake = 0; this._prevSpeed = this.speed;
    this.noBlaster = true; this.cleanSector = true; this.nextSector = 1000; this.nextMile = 1000; this.crashedThisFrame = false; this.goT = 0; this._shownGO = false; this._goReadyAt = 0; if (this._goTimer) { clearTimeout(this._goTimer); this._goTimer = null; } this.crashSpeed = 0; this.gliderUsed = false; this.introT = 0; this.pending = null; this.wager = 0; this.circuitRun = false; this.runCreditsFlush = 0;
  }

  /* =============================== setup helpers =============================== */
  applyDpr() { this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(window.innerWidth, window.innerHeight, false); }
  resize() {
    const w = Math.max(240, window.innerWidth), h = Math.max(200, window.innerHeight), aspect = w / h;
    this.camera.aspect = aspect; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    const root = document.documentElement;
    root.dataset.orient = aspect < 1 ? 'portrait' : aspect > 1.85 ? 'ultrawide' : 'landscape';
    root.style.setProperty('--aspect', aspect.toFixed(3));
    this.showroom && this.showroom.resize();
  }
  get paintKeys() { return this.prefs.garage.paint; }
  paintHexes() { return this.paintKeys.map(k => (ALL_PAINTS.find(p => p.key === k) || PALETTE_RIDER[0]).hex); }
  playerPaint() { return this.paintHexes(); }
  riderColor() { return parseInt((RIDER_CODES[this.prefs.rider] || RIDER_CODES.cobalt).a.slice(1), 16); }
  get perks() { const sp = this.vehicleSpec(), p = Object.assign({ speed: 1, steer: 1, nitroRegen: 1, nearMiss: 1, shields: 0, pickup: 1, diamondNitro: 1 }, sp.perks || {}), t = this.prefs.garage.tune || {}; p.speed *= 0.9 + (t.speed === undefined ? 0.5 : t.speed) * 0.2; p.steer *= 0.9 + (t.handling === undefined ? 0.5 : t.handling) * 0.2; p.nitroRegen *= 0.7 + (t.recharge === undefined ? 0.5 : t.recharge) * 0.6; return p; }
  get tune() { return { speed: 1, handling: 1 }; }
  vehicleSpec(mode = this.mode) { const g = this.prefs.garage; return mode === 'car' ? CARS[g.car] : mode === 'boat' ? BOATS[g.boat] : CRAFTS[g.balloon]; }
  vehicleKey(mode = this.mode) { const g = this.prefs.garage; return mode === 'car' ? g.car : mode === 'boat' ? g.boat : g.balloon; }
  save() { store.setJSON(STORAGE.prefs, this.prefs); store.set(STORAGE.gfx, this.prefs.quality); }

  /** (re)build the player rig for the current mode + garage choices */
  applyGarage(force) {
    const g = this.prefs.garage, mode = this.mode, key = this.vehicleKey(), id = mode + ':' + key;
    let rig = this.rigs[mode];
    if (!rig || rig.key !== key || force) {
      if (rig) { this.scene.remove(rig.root); rig.dispose(); }
      rig = this.rigs[mode] = this.kit.buildRig(KIND[mode], key, this.paintHexes(), g.finish, g.glow); this.scene.add(rig.root);
    }
    Object.keys(this.rigs).forEach(m => { this.rigs[m].root.visible = (m === mode); });
    rig.setPaint(this.paintHexes()); rig.setFinish(g.finish); rig.setGlow(g.glow); rig.setBeam(g.beam); this.rig = rig; this.applyPlate(); this.showroom && this.showroom.refresh();
    this.progress && this.shields === 0 && (this.shields = 0);
  }
  applyPlate() {
    const rig = this.rig; if (!rig) return; if (rig.plateMesh) { rig.body.remove(rig.plateMesh); rig.plateMesh.material.map.dispose(); rig.plateMesh.material.dispose(); rig.plateMesh.geometry.dispose(); rig.plateMesh = null; }
    const txt = (this.prefs.garage.plate || '').trim(); if (!txt || this.mode === 'balloon' && this.vehicleKey() !== 'aircraft') return;
    const tex = new THREE.CanvasTexture(plateCanvas(txt)), sz = rig.spec.size || [2.4, 4.6], m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.36), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    if (this.mode === 'balloon') { m.position.set(0.08, 1.9, 2.3); m.rotation.y = Math.PI / 2; m.scale.setScalar(0.8); } else { m.position.set(0, this.mode === 'boat' ? 0.62 : 0.6, sz[1] / 2 + 0.02); } rig.body.add(m); rig.plateMesh = m;
  }

  /* =============================== settings =============================== */
  setQuality(q) {
    if (q === this.prefs.quality) return; this.prefs.quality = q; this.perf = perfProfile(q, this.dev); this.dpr = this.perf.dprMax; this.applyDpr(); this.world.setPerf(this.perf);
    this.particles.dispose(); this.particles = new Particles(this.scene, Math.max(40, this.perf.voxels * 2)); this.save(); this.ui.setActive && this.ui.setActive('quality', q); this.ui.setQuality && this.ui.setQuality(q);
  }
  toggleQuality() { this.setQuality(this.prefs.quality === 'hd' ? 'ld' : 'hd'); this.audio.playUITap(); }
  setDevice(d) { this.prefs.device = d; this.save(); this.ui.setActive && this.ui.setActive('device', d); this.ui.setDevice && this.ui.setDevice(d); }
  toggleDevice() { this.setDevice(this.prefs.device === 'touch' ? 'keyboard' : 'touch'); }
  setDifficulty(k) { this.prefs.difficulty = k; this.diff = DIFFICULTIES[k] || DIFFICULTIES.street; this.save(); this.ui.setActive && this.ui.setActive('difficulty', k); }
  setBiome(key, instant) { this.prefs.biome = key; this.world.setBiome(key, !!instant); this.save(); this.ui.setActive && this.ui.setActive('biome', key); }
  cycleBiome() { const i = BIOME_ORDER.indexOf(this.prefs.biome); this.setBiome(BIOME_ORDER[(i + 1) % BIOME_ORDER.length]); this.audio.playUITap(); }
  setTimeMode(m) { this.prefs.time = m; this.world.setTimeMode(m); this.save(); this.ui.setActive && this.ui.setActive('time', m); }
  cycleTime() { const o = ['night', 'day', 'cycle'], i = o.indexOf(this.prefs.time); this.setTimeMode(o[(i + 1) % 3]); this.audio.playUITap(); }
  setSeason(m) { this.prefs.season = m; this.world.setSeasonMode(m); this.save(); this.ui.setActive && this.ui.setActive('season', m); }
  setCamera(i) { this.prefs.camera = ((i % CAMERA_VIEWS.length) + CAMERA_VIEWS.length) % CAMERA_VIEWS.length; this.world.setCameraMode(CAMERA_VIEWS[this.prefs.camera].id === 'top' ? 'top' : 'other'); this.save(); this.ui.setActive && this.ui.setActive('camera', String(this.prefs.camera)); this.ui.setBind && this.ui.setBind('cameraName', CAMERA_VIEWS[this.prefs.camera].short); }
  cycleCamera() { this.setCamera(this.prefs.camera + 1); this.audio.playUITap(); }
  toggleMute() { const m = this.audio.toggleMute(); this.prefs.audio.muted = m; this.save(); this.ui.setMuted && this.ui.setMuted(m); }
  setVolume(v) { this.prefs.audio.volume = v; this.audio.setVolume(v); this.save(); }
  setFov(v) { this.prefs.fov = clamp(Number(v) || 54, 42, 80); this.save(); }
  setBlur(v) { this.prefs.blur = clamp(Number(v) || 0, 0, 2); document.documentElement.style.setProperty('--blur-k', this.prefs.blur); this.save(); }
  setContrast(v) { this.prefs.contrast = clamp(Number(v) || 1, 0.75, 1.45); document.documentElement.style.setProperty('--ui-contrast', this.prefs.contrast); this.save(); }
  setTwoWay(on) {
    this.prefs.twoWay = !!on;
    this.twoWayMode = Boolean(this.prefs.twoWay || this.prefs.runMode === 'twoway');
    this.world && this.world.setTwoWay && this.world.setTwoWay(this.twoWayMode);
    this.save();
    this.ui && this.ui.setActive && this.ui.setActive('twoWay', this.twoWayMode ? 'on' : 'off');
  }
  setGarage(patch) { Object.assign(this.prefs.garage, patch); this.save(); this.applyGarage(false); }

  /* =============================== state machine =============================== */
  setState(s) { this.prevState = this.state; this.state = s; this.ui.setState && this.ui.setState(s); }
  goDevice() { this.setState('DEVICE_SELECT'); this.ui.go && this.ui.go('device'); }
  chooseDevice(d) { this.setDevice(d); this.audio.init(); this.audio.playUITap(); this.goMode(); }
  goMode() { this.setState('MODE_SELECT'); this.world.setMode(this.mode); this.arsenal.reset(); this.ui.go && this.ui.go('mode'); this.ui.refreshMode && this.ui.refreshMode(); }
  chooseMode(m) { this.mode = m; this.modeCfg = MODES[m]; this.prefs.mode = m; this.world.setMode(m); this.applyGarage(false); this.save(); this.audio.playUITap(); this.openGarage(); }
  openGarage() { this.setState('GARAGE'); this.ui.go && this.ui.go('garage'); this.ui.refreshStudio && this.ui.refreshStudio(); this.showroom && this.showroom.show(); if (this.rig) this.rig.root.visible = false; }
  /** original name kept */
  selectDeviceAndGoToStep2(d) { this.chooseDevice(d); } selectModeAndGoToStep3(m) { this.chooseMode(m); } backToStep1() { this.goDevice(); } backToStep2() { this.goMode(); }

  launch(opts = {}) {
    this.audio.init(); this.audio.playUITap(900); this.showroom && this.showroom.hide();
    this.zero(); this.circuitRun = !!opts.circuit; this.rnd = this.circuitRun ? rngFrom(this.circuitSeed || dateSeed()) : Math.random; this.world.setRand(this.rnd);
    if (opts.circuit) { const c = this.progress.circuit(); this.mode = c.mode; this.modeCfg = MODES[this.mode]; this.world.setMode(this.mode); this.prefs.season = c.season; this.world.setSeasonMode(c.season); this.world.setTimeMode(c.time); this.world.setBiome(c.biome, true); this.applyGarage(false); }
    const wk = weekendMod(); if (wk && wk.creditMul) this.weekendMul = wk.creditMul; else this.weekendMul = 1;
    this.shields = (this.perks.shields || 0); this.nitro = TUNING.nitroMax * 0.6; this.runTime = 0; this.progress.startRun(); this.arsenal.reset(); this.arsenal.setDrone(this.prefs.garage.drone); this.arsenal.weapon = this.prefs.garage.weapon || 'plasma';
    this.twoWayMode = Boolean(this.prefs.twoWay || this.prefs.runMode === 'twoway');
    this.world && this.world.setTwoWay && this.world.setTwoWay(this.twoWayMode);
    this.obstacles.clear(); this.collectibles.clear(); this.projectiles.clear(); this.particles.clear(); this.enc.reset(); this.input.reset();
    if (this.wagerOn && Vault.spendDiamonds(5)) { this.wager = 5; this.totalCredits = Vault.getBalance(); }
    if (this.prefs.randomize && !opts.keepBiome && !opts.circuit && this.prefs.biome !== 'tour') { /* keep the chosen world: respawn randomisation happens in respawn() */ }
    this.rig.root.visible = true; this.introT = 1.1; this.introKind = this.prefs.garage.intro;
    this.enc.reset(); this.setState('PLAYING'); this.ui.go && this.ui.go(null); this.audio.startEngineSound(this.mode); this.running = true; this.ui.hudShow && this.ui.hudShow(true); this._syncHud(true); this.ui.popup && this.ui.popup(this.progress.title().toUpperCase(), 'gold');
    if (this.arsenal.droneType === 'aegis') this.arsenal.aegisT = 0;
    this.obstacles.topUp(this.mode, Math.floor(this.perf.obstacles * this.diff.traffic)); this.collectibles.topUp(this.mode, 10);
  }
  startGame() { this.launch(); }

  pause() {
    if (this.state !== 'PLAYING') return; this.setState('PAUSED'); this.audio.stopEngineSound(); this.audio.setRainLevel(0); this.saveSession(); this.ui.go && this.ui.go('pause'); this.input.reset();
  }
  togglePause() { if (this.state === 'PLAYING') this.pause(); else if (this.state === 'PAUSED') this.resume(); else if (this.state === 'GARAGE') { this.goMode(); } else if (this.state === 'MODE_SELECT') this.goDevice(); }
  resume() {
    if (this.state !== 'PAUSED') return; this.setState('COUNTDOWN'); this.countdownT = 3.0; this._cdLast = 4; this.ui.go && this.ui.go('countdown'); this.audio.init();
  }
  resumeGameWithCountdown() { this.resume(); }
  restart() { this.audio.playUITap(); this.launch({ keepBiome: true }); }
  saveLeave() { this.saveSession(); this.audio.stopEngineSound(); this.running = false; this.sessionSaved = true; this.goMode(); }
  toStudio() { this.audio.stopEngineSound(); this.running = false; this.openGarage(); }

  saveSession() {
    const s = { score: Math.floor(this.score), runTime: Math.floor(this.runTime), dist: Math.floor(this.dist), level: this.level, shields: this.shields, nitro: this.nitro, mode: this.mode, biome: this.prefs.biome, credits: this.runCredits, paint: this.paintKeys, season: this.prefs.season, time: this.prefs.time, vehicle: this.vehicleKey() };
    store.setJSON(STORAGE.session, s); this.sessionSaved = true; this.progress.saveCareer(); this.flushCredits();
  }
  resumeSavedSession() {
    const s = store.getJSON(STORAGE.session, null); if (!s) return false;
    this.mode = s.mode || 'car'; this.modeCfg = MODES[this.mode]; this.prefs.mode = this.mode; this.world.setMode(this.mode); this.setBiome(s.biome || this.prefs.biome, true); if (s.vehicle) { const g = this.prefs.garage; if (this.mode === 'car') g.car = s.vehicle; else if (this.mode === 'boat') g.boat = s.vehicle; else g.balloon = s.vehicle; } if (s.paint) this.prefs.garage.paint = s.paint; this.applyGarage(true);
    this.launch({ keepBiome: true }); this.score = s.score || 0; this.runTime = s.runTime || 0; this.dist = s.dist || 0; this.level = s.level || 1; this.shields = s.shields || 0; this.nitro = s.nitro === undefined ? 60 : s.nitro; this.runCredits = s.credits || 0; this.state = 'PLAYING'; return true;
  }
  clearSavedSession() { store.remove(STORAGE.session); this.sessionSaved = false; }

  /* =============================== run events =============================== */
  addScore(n) { this.score += n * this.diff.score; }
  addCombo(n) { this.combo += n; this.comboT = TUNING.comboWindow; this.bestCombo = Math.max(this.bestCombo, this.combo); }
  resetCombo() { this.combo = 0; this.comboT = 0; }
  comboMul() { return 1 + Math.min(this.combo, 10) * 0.12; }
  collectCredit(n = 1, silent) {
    const k = n * this.creditMul * (this.weekendMul || 1); this.runCredits += k; this.runCreditsFlush += k; this.score += 50 * k * this.diff.score; this.progress.event('credits', n);
    this.nitro = Math.min(TUNING.nitroMax, this.nitro + 2 * (this.perks.diamondNitro || 1)); if (!silent) { this.audio.playCreditChime(); this.vibrate(10); }
  }
  flushCredits() { if (this.runCreditsFlush > 0) { Vault.addDiamonds(Math.floor(this.runCreditsFlush)); this.runCreditsFlush -= Math.floor(this.runCreditsFlush); this.totalCredits = Vault.getBalance(); this.ui.setBind && this.ui.setBind('vault', this.totalCredits); } }
  shake(k) { this.shakeK = Math.max(this.shakeK, k); }
  hitStop(s) { this.hitStopT = Math.max(this.hitStopT, s); }
  vibrate(ms) { try { if (navigator.vibrate && this.prefs.device === 'touch') navigator.vibrate(ms); } catch (e) {} }
  invuln() { return this.prefs.zen || this.ascendT > 0 || this.arsenal.blinkT > 0 || this.graceT > 0 || this.introT > 0.35; }
  startAscend(dur, kind) {
    this.ascendT = Math.max(this.ascendT, dur); this.audio.playAscend(); this.ui.flash && this.ui.flash('ascend'); this.kickFov = 14; const M = this.modeCfg;
    this.ui.popup && this.ui.popup(kind === 'lift' ? 'LIFT' : kind === 'glider' ? 'EMERGENCY GLIDER' : this.mode === 'car' ? 'SKYWARD LIFT' : this.mode === 'boat' ? 'HYDROFOIL LIFT' : 'PHASE SHIFT', 'gold'); this.collectibles.line(this.mode, 0, -36, 8, 9, 14, M.pickupY + M.lift * 0.8);
    this.particles.burst(this.px, M.hitY + this.py, 0, 26, [0xffd45a, 0xfff1b8, 0xffffff], 14, 0.5, 1.0, -2, true);
  }
  nearMiss(o, dx) {
    const pb = dx < o.hx + 1.15 + 0.9; const oncoming2W = this.twoWayMode && o.dir === 1 && o.tag === 'traffic';
    this.progress.event('near', 1); this.progress.run.scrapPts += 40; this.addCombo(1);
    const pts = Math.round(20 * Math.min(this.combo, 10) * (oncoming2W ? 1.5 : 1));
    this.addScore(pts); this.arsenal.addCap(pb ? 14 : oncoming2W ? 11 : 8);
    const label = pb ? 'POINT-BLANK ×' : oncoming2W ? 'ONCOMING DODGE ×' : 'CLOSE CALL ×';
    this.ui.popup && this.ui.popup(label + this.combo, (pb || oncoming2W) ? 'gold' : 'cyan'); this.audio.playCombo(this.combo); this.vibrate(14); this.ui.edgePulse && this.ui.edgePulse(o.x > this.px ? 'right' : 'left', 0.7);
    this.nitro = Math.min(TUNING.nitroMax, this.nitro + (oncoming2W ? 5 : 3));
  }
  onObstaclePassed(o) { if (o.tag === 'convoy' || o.tag === 'interceptor') { /* missed bounty */ } }
  _onBiome(key, name, gate) { this.ui.setBind && this.ui.setBind('biome', name); this.ui.setActive && this.ui.setActive('biomeNow', key); if (this.state === 'PLAYING' || this.state === 'PAUSED') { this.ui.popup && this.ui.popup(name.toUpperCase(), 'gold'); this.audio.playPortal(); if (gate) { this.ui.ripple && this.ui.ripple(); this.kickFov = 16; this.shake(0.3); } } }
  _onStruct(s) {
    if (this.state !== 'PLAYING') return;
    if (['underpass', 'rockTunnel', 'cavern', 'crystalGrotto', 'glassTunnel', 'stormDrain'].includes(s.type)) { this.progress.event('tunnels', 1); this.ui.popup && this.ui.popup('ENTERING TUNNEL', 'cyan'); }
    else if (s.type === 'aqueduct') { this.progress.event('aqueducts', 1); this.ui.popup && this.ui.popup('AQUEDUCT', 'cyan'); } else if (s.type === 'portal') { this.nitro = Math.min(TUNING.nitroMax, this.nitro + 10); this.audio.playPortal(); this.addScore(40); this.ui.popup && this.ui.popup('PORTAL +NITRO', 'cyan'); }
  }

  /* =============================== combat resolution =============================== */
  freezeVisual(o, on) { if (!o.ice && on) { const m = new THREE.Mesh(this.iceGeo, this.iceMat); m.scale.set(o.hx * 2 + 0.5, 2.8, o.hz * 2 + 0.5); m.position.y = 1.35; o.obj.add(m); o.ice = m; } if (o.ice) o.ice.visible = !!on; }
  arcFx(a, b) { for (let i = 0; i <= 8; i++) { const t = i / 8; this.particles.emit(a.x + (b.x - a.x) * t + (this.rnd() - 0.5), a.y + 1.2 + Math.sin(t * 3.14) * 1.2, a.z + (b.z - a.z) * t, 0, 0, 0, 0.22, 0.32, 0xbff4ff, 0, 1, true); } }
  beamFx(x, y, o) { for (let i = 0; i <= 10; i++) { const t = i / 10; this.particles.emit(x + (o.x - x) * t, y + (o.y + 1 - y) * t, (o.z) * t, 0, 0, 0, 0.18, 0.3, 0xffd45a, 0, 1, true); } }
  scatterBird(o) { o.yieldT = 1.6; o.yieldV = (this.rnd() > 0.5 ? 1 : -1) * 14; o.lift = (o.lift || 0) + 2.5; }
  damageObstacle(o, dmg, type) {
    if (o.dead) return false; if (o.cls === 'train') { this.particles.burst(o.x, 2, o.z, 6, [0xffd45a, 0xffffff], 8, 0.2, 0.4, 8, true); return false; }
    o.hp -= dmg;
    if (o.tag === 'convoy') { if (o.hp === 2) { this.ui.popup && this.ui.popup('SHIELD BROKEN', 'cyan'); this.particles.burst(o.x, 3, o.z, 18, [0x39d7ff, 0xffffff], 12, 0.3, 0.7, 4, true); this.audio.playShieldDeflect(); } else if (o.hp === 1) { this.ui.popup && this.ui.popup('CORE CRACKED', 'gold'); this.audio.playShieldDeflect(); } }
    if (o.hp > 0) return false;
    o.dead = true; this.kills++; this.progress.event('kills', 1); this.addScore(50 + (o.tag === 'interceptor' ? 120 : 0)); this.progress.run.scrapPts += 24;
    const col = o.obj.userData.color || 0xff5577; this.particles.burst(o.x, o.y + 1, o.z, Math.min(22, this.perf.voxels * 0.3), [col, 0xffffff, 0x222831, 0xffd45a], 14, 0.55, 0.9, 16);
    this.audio.playVoxelExplosion(false); this.vibrate(18); this.shake(0.12);
    if (o.tag === 'convoy') { this.ui.popup && this.ui.popup('DIAMOND SHOWER', 'gold'); for (let i = 0; i < 12; i++) this.collectibles.spawn(this.mode, o.z - i * 3.5 - 6, { kind: 'credit', x: o.x + (i % 2 ? 1 : -1) * ((i % 4) * 2.4) }); }
    else if (o.tag === 'interceptor') { this.ui.popup && this.ui.popup('BOUNTY  +3 💎', 'gold'); this.collectCredit(3, false); }
    return true;
  }
  /** returns true if the player survived */
  playerHit(o, kind) {
    if (this.invuln()) return true; const A = this.arsenal;
    if (o) {
      if (o.frozenT > 0) { o.dead = true; this.addScore(80); this.particles.burst(o.x, o.y + 1, o.z, 20, [0x9fe8ff, 0xffffff], 14, 0.4, 0.8, 12, true); this.ui.popup && this.ui.popup('SHATTERED +80', 'cyan'); this.audio.playShieldDeflect(); this.collectCredit(1, true); return true; }
      if (o.tag === 'crate') { o.dead = true; this.addScore(25); this.addCombo(1); this.particles.burst(o.x, 1, o.z, 14, [0xd9824a, 0xffd45a], 10, 0.35, 0.7, 14); this.audio.playVoxelExplosion(false); this.ui.popup && this.ui.popup('SMASH ×' + this.combo, 'gold'); return true; }
      if (A.tryParry(o)) return true;
    }
    if (A.aegisBlock()) { if (o) o.ghost = 1; return true; }
    if (o && o.hx < 8 && this.glanceT <= 0) { const depth = (o.hx + 1.15) - Math.abs(o.x - this.px); if (depth < 0.5) { this.glanceT = 8; o.ghost = 0.6; this.particles.burst(this.px + Math.sign(o.x - this.px) * 1.2, 1, 0, 16, [0xffd45a, 0xffffff], 10, 0.25, 0.5, 10, true); this.audio.playShieldDeflect(); this.ui.popup && this.ui.popup('GLANCE SAVE', 'cyan'); this.shake(0.15); return true; } }
    if (o && this.nitroOn && SMALL.has(o.cls)) { this.damageObstacle(o, 99, 'ram'); this.addScore(60); this.ui.popup && this.ui.popup('PHASE RAM', 'gold'); this.shake(0.2); return true; }
    if (this.shields > 0) { this.shields--; if (o) { o.dead = true; this.particles.burst(o.x, o.y + 1, o.z, 20, [0x2dff9a, 0xffffff], 12, 0.4, 0.8, 8, true); } this.graceT = 0.8; this.audio.playShieldDeflect(); this.ui.flash && this.ui.flash('shield'); this.shake(0.4); this.vibrate(40); this.resetCombo(); this.ui.popup && this.ui.popup('SHIELD ABSORBED', 'emerald'); return true; }
    this.crash(o); return false;
  }

  crash(o) {
    if (this.state !== 'PLAYING') return;
    // one-time emergency glider when a full revive is out of reach
    if (!this.gliderUsed && Vault.getBalance() < this.progress.reviveCost() && this.runTime > 10) { this.gliderUsed = true; this.graceT = 3.6; this.dist += 100; this.startAscend(3.2, 'glider'); this.obstacles.list.forEach(q => { if (q.z > -90) q.dead = true; }); return; }
    this.crashedThisFrame = true; this._shownGO = false; this._goReadyAt = 0; this.hitStopT = 0;
    this.setState('GAMEOVER'); this.crashSpeed = this.speed; this.slow = 0.35; this.goT = 0.85;
    try { this.audio.stopEngineSound(); this.audio.playVoxelExplosion(true); this.audio.setRainLevel(0); } catch (e) {}
    try {
      const M = this.modeCfg, col = this.paintHexes();
      this.particles.burst(this.px, M.hitY + this.py, 0, Math.min(46, this.perf.voxels * 0.55), [...col, 0x222831, 0xffd45a, 0xffffff], 22, 0.75, 1.3, 18);
      this.particles.burst(this.px, M.hitY + this.py, 0, 16, [0xff8a1f, 0xffd45a], 18, 0.5, 0.9, -2, true);
    } catch (e) {}
    if (this.rig) this.rig.root.visible = false;
    this.shake(1); this.vibrate([60, 40, 90]); this.ui.flash && this.ui.flash('hit');
    this.resetCombo(); this.arsenal.reset(); this.flushCredits(); this.arsenal.focusT = 0;
    if (o && this.ui.setBind) this.ui.setBind('crashBy', o.cls || 'obstacle');
    // Failsafe watchdog: guarantees the Game Over drawer ALWAYS pops up even if rAF throttles or skips
    if (this._goTimer) clearTimeout(this._goTimer);
    this._goTimer = setTimeout(() => {
      this._goTimer = null;
      if (this.state === 'GAMEOVER') {
        if (!this._shownGO) this.finishRun();
        else if (this.ui && this.ui.screens && this.ui.screens.gameover && !this.ui.screens.gameover.classList.contains('is-on')) {
          this.ui.go('gameover', { quick: true, force: true });
        }
      }
    }, 1150);
  }
  finishRun() {
    if (this._goTimer) { clearTimeout(this._goTimer); this._goTimer = null; }
    this._shownGO = true;
    this._goReadyAt = performance.now() + 280;
    this.slow = 1;
    const secs = this.runTime;
    let out = { newBest: false, newBestTime: false, scrap: 0, rank: rankFor(this.score), newTitles: [], wager: 0, title: 'Fresh Tyres', circuitBonus: 0 };
    try { out = this.progress.endRun(this.score, secs, {}) || out; } catch (e) { console.warn('endRun error:', e); }
    this.running = false;
    try { this.clearSavedSession(); this.flushCredits(); } catch (e) {}
    const revCost = this.progress ? this.progress.reviveCost() : 5;
    const vaultNow = Vault.getBalance();
    const data = {
      score: Math.floor(this.score), time: Math.floor(secs), blasts: this.blastsFired, kills: this.kills,
      credits: Math.floor(this.runCredits), dist: Math.floor(this.dist), combo: this.bestCombo,
      rank: out.rank || rankFor(this.score), newBest: !!out.newBest, newBestTime: !!out.newBestTime,
      scrap: out.scrap || 0, wager: out.wager || 0, title: out.title || 'Fresh Tyres', newTitles: out.newTitles || [],
      canRevive: vaultNow >= revCost, reviveCost: revCost,
      best: (this.progress && this.progress.records && this.progress.records.highScore) || Math.floor(this.score),
      bestTime: (this.progress && this.progress.records && this.progress.records.bestTime) || Math.floor(secs),
      circuitBonus: out.circuitBonus || 0, vault: vaultNow, parries: this.parryCount,
      near: (this.progress && this.progress.run && this.progress.run.near) || 0
    };
    try { this.ui.showGameOver && this.ui.showGameOver(data); } catch (e) { console.warn('showGameOver error:', e); }
    this.ui.go && this.ui.go('gameover', { quick: true, force: true });
  }
  revive() {
    if (this.state !== 'GAMEOVER') return; const cost = this.progress.reviveCost();
    if (!Vault.spendDiamonds(cost)) { this.audio.playErrorBuzz(); this.ui.popup && this.ui.popup('NOT ENOUGH 💎', 'warn'); return; }
    if (this._goTimer) { clearTimeout(this._goTimer); this._goTimer = null; }
    this._shownGO = false; this._goReadyAt = 0;
    this.totalCredits = Vault.getBalance(); this.progress.revives++; this.audio.playReviveFanfare(); this.slow = 1; this.goT = 0; this.graceT = 3.0; this.setState('PLAYING'); this.ui.go && this.ui.go(null, { quick: true }); this.rig.root.visible = true; this.speed = TUNING.baseSpeed;
    this.obstacles.list.forEach(o => { if (o.z > -90) o.dead = true; }); this.audio.startEngineSound(this.mode); this.running = true; this.ui.popup && this.ui.popup('SECOND WIND  3s', 'emerald'); this.ui.setBind && this.ui.setBind('vault', this.totalCredits);
  }
  respawn() {
    if (this.state !== 'GAMEOVER') return;
    if (this._goTimer) { clearTimeout(this._goTimer); this._goTimer = null; }
    this._shownGO = false; this._goReadyAt = 0;
    if (this.prefs.randomize && this.prefs.biome !== 'tour') { this.setBiome(REAL_BIOMES[(Math.random() * REAL_BIOMES.length) | 0], false); }
    this.launch({ keepBiome: true });
  }

  /* =============================== frame loop =============================== */
  start() { this._raf = requestAnimationFrame(t => this.loop(t)); }
  loop(t) {
    this._raf = requestAnimationFrame(tt => this.loop(tt));
    let dt = Math.min(0.05, (t - this._lastT) / 1000); this._lastT = t; if (dt <= 0) return; this.frameMs += ((dt * 1000) - this.frameMs) * 0.08;
    const live = this.state === 'PLAYING' || this.state === 'GAMEOVER' || this.state === 'COUNTDOWN';
    if (!live && this.perf.key === 'ld') { this._acc += dt; if (this._acc < 1 / 45 && this.state !== 'GARAGE') return; dt = this._acc; this._acc = 0; }
    try { this.update(dt); this.renderer.render(this.scene, this.camera); this.showroom && this.state === 'GARAGE' && this.showroom.render(dt); } catch (e) { console.error(e); this._errs = (this._errs || 0) + 1; if (this._errs > 30) { this.ui.fatal && this.ui.fatal(e); this._errs = -9999; } }
    this._adaptive(dt);
  }
  _adaptive(dt) {
    if (!this.prefs.adaptive || this.state !== 'PLAYING') return; this._dprT += dt; if (this._dprT < 2.2) return; this._dprT = 0;
    const ms = this.frameMs, lo = this.perf.dprMin, hi = this.perf.dprMax;
    if (ms > 24 && this.dpr > lo + 0.01) { this.dpr = Math.max(lo, +(this.dpr - 0.15).toFixed(2)); this.applyDpr(); } else if (ms < 15 && this.dpr < hi - 0.01) { this.dpr = Math.min(hi, +(this.dpr + 0.08).toFixed(2)); this.applyDpr(); }
  }

  update(rdt) {
    this.time += rdt; this.crashedThisFrame = false; let dt = rdt;
    if (this.hitStopT > 0) { this.hitStopT -= rdt; dt = 0; }
    const wdt = dt * this.slow, st = this.state, playing = st === 'PLAYING';
    if (st === 'COUNTDOWN') this._countdown(rdt);
    let inp = null; if (playing) { inp = this.input.read(rdt); if (this.prefs.auto) inp = this._autopilot(inp); this._player(rdt, wdt, inp); }
    if (st === 'GAMEOVER') { this.crashSpeed *= Math.exp(-2.0 * rdt); this.goT -= rdt; if (this.goT <= 0 && !this._shownGO) { this.finishRun(); } }
    else this._shownGO = false;
    const scroll = playing ? this.speed : st === 'GAMEOVER' ? this.crashSpeed : 0;
    this.world.update(wdt, scroll, this.px, this.camera);
    const rainLv = this.state === 'GARAGE' && this.showroom && this.showroom.preset === 'rain' ? 0.55 : Math.min(1, (this.world.n.rain || 0) + (this.world.front.rain || 0));
    const speedN = clamp((this.speed - 24) / 80, 0, 1);
    if (this.rainLens) {
      this.rainLens.setIntensity(rainLv);
      this.rainLens.update(rdt, playing ? speedN : 0.15, playing ? clamp(this.vx / 28, -1, 1) : 0, this.perf.key === 'ld');
    }
    /* Ghost car ONLY renders when explicitly toggled ON in Play Style or Share Code run */
    if (this.ghostMesh) {
      if (playing && this.prefs.ghost && this.progress) {
        const gs = this.progress.ghostAt(this.runTime);
        const dz = gs ? this.dist - gs.dist : 999;
        if (gs && Math.abs(dz) < 150) {
          this.ghostMesh.visible = true;
          this.ghostMesh.position.set(gs.x, this.mode === 'balloon' ? 6.5 : 0.85, dz);
        } else this.ghostMesh.visible = false;
      } else {
        this.ghostMesh.visible = false;
      }
    }
    if (playing || st === 'GAMEOVER') {
      this.particles.update(wdt, scroll); if (playing) { this.obstacles.update(wdt, scroll, this.px); this.collectibles.update(wdt, scroll, this.px, this.py, this.magnetR); this.projectiles.update(wdt, scroll); this.arsenal.update(rdt, inp); this.enc.update(wdt, scroll); if (this.state === 'PLAYING') this._collide(wdt); if (this.state === 'PLAYING') { this.progress.update(rdt); this._trail(rdt); this._topUp(); } }
    } else { this.particles.update(wdt, 0); }
    this._rigUpdate(rdt, scroll); this._camera(rdt); this._audioTick(rdt); if (playing) this._syncHud(false, rdt);
    this.ui.tick && this.ui.tick(rdt);
  }

  /* =============================== player =============================== */
  _player(rdt, wdt, inp) {
    const T = TUNING, M = this.modeCfg, perk = this.perks;
    this.runTime += rdt; this.glanceT -= rdt; this.graceT -= rdt; this.introT -= rdt;
    // level
    const lvl = 1 + Math.floor(this.runTime / T.levelEvery); if (lvl > this.level) { this.level = lvl; this.audio.playLevelUp(); this.ui.popup && this.ui.popup('LEVEL ' + lvl, 'gold'); }
    // speed target
    let target = T.baseSpeed; if (inp.throttle > 0) target = T.maxSpeed * perk.speed; else if (inp.throttle < 0) target = T.minSpeed;
    const wantN = inp.nitro && this.nitro > 2; if (wantN && !this.nitroOn) { this.audio.playNitro(); this.kickFov = 10; } this.nitroOn = !!wantN;
    if (wantN) { target = T.nitroSpeed * perk.speed; this.nitro -= T.nitroDrain * rdt; this.nitroDelay = T.nitroRegenDelay; this.shake(0.05); } else { this.nitroDelay -= rdt; if (this.nitroDelay <= 0) this.nitro = Math.min(T.nitroMax, this.nitro + T.nitroRegen * perk.nitroRegen * rdt); }
    if (this.surge > 0) { this.surge -= rdt; target = Math.max(target, T.nitroSpeed * perk.speed * 0.95); }
    if (this.conveyorT > 0) target *= 1.2; if (this.spinT > 0) { this.spinT -= rdt; target *= 0.6; }
    const rate = wantN ? 5 : target > this.speed ? 3.6 : inp.throttle < 0 ? 4.6 : 2.4; this._prevSpeed = this.speed; this.speed = damp(this.speed, target, rate, rdt);
    const dv = (this._prevSpeed - this.speed) / Math.max(rdt, 1e-3); this.brake = damp(this.brake, inp.throttle < 0 ? 1 : clamp(dv / 40, 0, 1), 12, rdt);
    // steering (wet roads slide a little)
    const wet = this.world.wetNow !== undefined ? this.world.wetNow : this.world.n.wet, grip = 1 - 0.3 * wet; let steerIn = inp.steer; if (inp.swipeX !== null && inp.swipeX !== undefined) steerIn = clamp((inp.swipeX - this.px) * 0.35, -1, 1);
    const tv = steerIn * T.steerSpeed * perk.steer * (this.spinT > 0 ? -0.6 : 1); this.vx = damp(this.vx, tv, 10.5 * grip + 1.5, rdt); this.px += this.vx * rdt;
    // drift-to-boost: long committed carves charge a capacitor that fires when you straighten out
    const dir = Math.abs(steerIn) > 0.6 ? Math.sign(steerIn) : 0; if (dir && dir === this.driftDir) this.driftT += rdt; else { if (this.driftT > 1.1 && this.speed > 50) { this.nitro = Math.min(T.nitroMax, this.nitro + 14); this.surge = Math.max(this.surge, 0.7); this.ui.popup && this.ui.popup('DRIFT BOOST', 'cyan'); this.audio.playNitro(); } this.driftT = dir ? 0 : 0; this.driftDir = dir; }
    if (Math.abs(this.px) > T.WORLD_HALF) { this.px = -Math.sign(this.px) * (T.WORLD_HALF - 0.6); this.audio.playWrapChime(); this.world._sproutProps(false); this.ui.popup && this.ui.popup('TERRAIN SHUFFLED', 'cyan'); this.particles.burst(this.px, 1, 0, 10, [0xffffff, this.riderColor()], 8, 0.3, 0.6, 6, true); }
    // vertical: lift (ascension) + vents + jumps
    const liftTarget = this.ascendT > 0 && !this.world.blockLift ? M.lift : 0; this.liftY = damp(this.liftY, liftTarget, 3.2, rdt);
    if (this.ventT > 0) this.ventT -= rdt; if (this.thermalT > 0) this.thermalT -= rdt; const ventTarget = this.ventT > 0 ? 4.5 : this.thermalT > 0 ? 6 : 0; this.ventY = damp(this.ventY, ventTarget, 5, rdt);
    if (this.jumpVy !== 0 || this.jumpY > 0) { this.jumpVy -= 30 * rdt; this.jumpY += this.jumpVy * rdt; if (this.jumpY <= 0) { this.jumpY = 0; if (this.jumpVy < -8) { this.shake(0.25); this.particles.burst(this.px, 0.2, 0, 12, [0xffffff, 0x8a92a0], 8, 0.3, 0.5, 14); } this.jumpVy = 0; } }
    this.py = this.liftY + this.ventY + this.jumpY;
    if (this.ascendT > 0) { this.ascendT -= rdt; if (this.ascendT <= 0) { this.graceT = Math.max(this.graceT, T.ascendGrace); this.audio.playAscendEnd(); this.ui.popup && this.ui.popup('LANDING', 'cyan'); } }
    // score, distance, combo decay, milestones, sectors
    this.dist += this.speed * rdt * 0.35; this.score += this.speed * rdt * 0.45 * this.diff.score * this.comboMul() * (this.ascendT > 0 ? 2 : 1) * (this.nitroOn ? 1.5 : 1);
    if (this.comboT > 0) { this.comboT -= rdt; if (this.comboT <= 0) this.resetCombo(); }
    if (this.dist >= this.nextMile) { this.nextMile += 1000; this.particles.burst(this.px, 6, -14, 28, [0xffd45a, 0xffffff, this.riderColor()], 16, 0.5, 1.3, 4, true); this.ui.popup && this.ui.popup(Math.round(this.dist) + ' m', 'gold'); this.audio.playLevelUp(); }
    if (this.dist >= this.nextSector) { this.nextSector += 1000; if (this.cleanSector) { this.collectCredit(3, false); this.ui.popup && this.ui.popup('CLEAN SECTOR  +3 💎', 'gold'); } this.cleanSector = true; }
    this.runCreditsFlush >= 1 && this._flushT !== undefined && (this._flushT = this._flushT); this._flushT = (this._flushT || 0) + rdt; if (this._flushT > 2) { this._flushT = 0; this.flushCredits(); }
  }
  _autopilot(inp) {
    let best = 0, bestD = 1e9; const px = this.px; const lane = [-16, -8, 0, 8, 16].map(x => { let d = 1e9; this.obstacles.list.forEach(o => { if (o.z < -4 && o.z > -90) d = Math.min(d, Math.abs(o.x - x) / Math.max(1, 1 + (o.z / -90))); }); return { x, d }; }).sort((a, b) => b.d - a.d)[0];
    return { ...inp, steer: clamp((lane.x - px) * 0.4, -1, 1), throttle: 0, swipeX: null, fire: false };
  }

  /* =============================== collisions + pickups =============================== */
  _collide(wdt) {
    const M = this.modeCfg, px = this.px, perk = this.perks, list = this.obstacles.list, P = this.projectiles.list;
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i]; if (o.dead) continue;
      // projectiles
      for (let j = P.length - 1; j >= 0; j--) { const p = P[j]; if (p.hits.has(o)) continue; const near = Math.abs(p.x - o.x) < o.hx + 0.95 && ((p.prevZ >= o.z - o.hz - 0.6 && p.z <= o.z + o.hz + 0.6) || Math.abs(p.z - o.z) < o.hz + 0.6); const vy = this.mode !== 'balloon' || Math.abs((p.y) - (o.y + 1)) < 2.8; if (near && vy) { p.hits.add(o); const killed = this.arsenal.onHit(p, o); if (p.type !== 'rail') this.projectiles.release(p); if (killed && o.dead) break; } }
      if (o.dead) continue; if (o.ghost > 0) continue;
      // crossing the player's plane
      const dx = Math.abs(o.x - px);
      if (!o.passed && o.prevZ < 0 && o.z >= 0) { o.passed = true; if (dx < o.hx + 1.15 + 3.4 * perk.nearMiss && dx >= o.hx + 1.15 && this.py < 4 && o.tag !== 'crate') this.nearMiss(o, dx); }
      const zhit = (o.prevZ <= o.hz + 1.8 && o.z >= -o.hz - 1.8), xhit = dx < o.hx + 1.15; if (!zhit || !xhit) continue;
      let vhit; if (this.mode === 'balloon') vhit = Math.abs(o.y - (M.hitY + this.py)) < 2.5; else if (o.falling > 0.05) vhit = false; else vhit = this.py < (o.cls === 'train' ? 5.5 : 3.0) + (o.lift || 0) * 0;
      if (!vhit) continue;
      this.playerHit(o, 'obstacle'); if (this.state !== 'PLAYING') return;
    }
    for (const p of [...P]) { if (this.enc.tryHitGate(p)) this.projectiles.release(p); }
    // collectibles
    const C = this.collectibles.list, pr = 2.7 * perk.pickup * (this.magnetR ? 1.3 : 1);
    for (let i = C.length - 1; i >= 0; i--) { const c = C[i]; if (Math.abs(c.z) > 3.4) continue; const dxx = Math.abs(c.x - px), dyy = Math.abs(c.y - (M.pickupY + this.py)); if (dxx < pr && dyy < (this.py > 1 ? 4.2 : 3.4)) this._pick(c); }
  }
  _pick(c) {
    const kind = c.kind; this.collectibles.release(c); const M = this.modeCfg;
    this.particles.burst(c.x, c.y, 0, 8, [0xffffff, 0x39d7ff], 7, 0.25, 0.5, 6, true);
    if (kind === 'credit') this.collectCredit(1, false);
    else if (kind === 'shield') { this.shields = Math.min(TUNING.maxShields, this.shields + 1); this.audio.playShieldPowerup(); this.ui.popup && this.ui.popup('SHIELD ×' + this.shields, 'emerald'); }
    else if (kind === 'nitro') { this.nitro = Math.min(TUNING.nitroMax, this.nitro + 35); this.arsenal.addCap(15); this.audio.playNitro(); this.ui.popup && this.ui.popup('NITRO CELL', 'orange'); }
    else if (kind === 'ascend') this.startAscend(TUNING.ascendDuration, 'ascend');
  }
  _topUp() {
    if (this.detourT <= 0) this.obstacles.topUp(this.mode, Math.floor(this.perf.obstacles * this.diff.traffic * (1 + this.level * 0.04)) + (this.level > 4 ? 2 : 0));
    this.collectibles.topUp(this.mode, 10);
  }
  _trail(dt) {
    // Realistic boat bow-spray & stern rooster-tail mist on the river
    if (this.mode === 'boat' && this.speed > 14 && this.py < 2.2) {
      const spK = clamp((this.speed - 14) / 70, 0.2, 1.3);
      this._wkT = (this._wkT || 0) + dt;
      if (this._wkT >= 0.032 / (0.6 + spK * 0.8)) {
        this._wkT = 0;
        const sz = (this.rig && this.rig.spec && this.rig.spec.size) || [2.2, 6];
        const hw = sz[0] * 0.48, bowZ = -sz[1] * 0.22, sternZ = sz[1] * 0.46;
        const sprayCols = [0xffffff, 0xd8f4ff, 0x9ce2f5];
        // Twin bow spray arcs fanning outward from the hull
        [-1, 1].forEach(s => {
          const carve = s * Math.sign(this.vx) < 0 ? 1.35 : 0.85;
          this.particles.emit(
            this.px + s * hw, 0.50, bowZ,
            s * (2.8 + this.rnd() * 2.6) * spK * carve, 1.4 + this.rnd() * 1.6 * spK, 4.5 + this.rnd() * 3.5,
            0.34 + this.rnd() * 0.16, 0.22 + this.rnd() * 0.14, sprayCols[(this.rnd() * 3) | 0], 11, 0.78, false
          );
        });
        // Stern rooster-tail wake mist
        this.particles.emit(
          this.px + (this.rnd() - 0.5) * 0.7, 0.54, sternZ,
          (this.rnd() - 0.5) * 1.6, 1.2 + this.rnd() * 1.4 * spK, 7 + this.rnd() * 4,
          0.42, 0.30, sprayCols[(this.rnd() * 2) | 0], 9, 0.72, false
        );
      }
    }
    const style = this.prefs.garage.trail; if (!style || style === 'off' || this.speed < 24 || this.py > 6) return;
    const P = { ember: [0xff8a1f, 0xffd45a], mercury: [0xdfe6f1, 0xffffff], grid: [0x39d7ff, 0x7a6cff], petals: [0xffc2d2, 0xffffff], cryo: [0x9fe8ff, 0xffffff] }[style] || [0xffffff]; const tier = this.combo >= 6 ? 2 : this.combo >= 3 ? 1 : 0;
    const rate = (0.35 + tier * 0.35) * this.perf.particles; this._trT = (this._trT || 0) + dt; if (this._trT < 0.05 / (rate + 0.01)) return; this._trT = 0;
    const sz = this.rig.spec.size || [2.4, 4.6], M = this.modeCfg, y = (this.mode === 'balloon' ? 4.4 : this.mode === 'boat' ? 0.3 : 0.5) + this.py, z = sz[1] / 2 + 0.6, ph = this.time * 9;
    const offs = tier === 0 ? [0] : tier === 1 ? [-0.5, 0.5] : [Math.sin(ph) * 0.7, -Math.sin(ph) * 0.7];
    offs.forEach(o => this.particles.emit(this.px + o, y, z, (this.rnd() - 0.5) * 1.5, 0.6 + this.rnd(), 4 + this.rnd() * 3, 0.55, style === 'grid' ? 0.34 : 0.28, P[(this.rnd() * P.length) | 0], -0.5, 1, true));
  }

  /* =============================== presentation =============================== */
  _rigUpdate(dt, scroll) {
    const rig = this.rig, M = this.modeCfg, mode = this.mode, T = this.time, st = this.state; if (!rig) return;
    const showRig = st === 'PLAYING' || st === 'PAUSED' || st === 'COUNTDOWN' || st === 'MODE_SELECT' || st === 'DEVICE_SELECT';
    rig.root.visible = showRig && st !== 'GARAGE' && !(st === 'GAMEOVER');
    let y = 0, wavePitch = 0; if (mode === 'balloon') y = 4.2 + Math.sin(T * 1.6) * 0.28; else if (mode === 'boat') { const w1 = Math.sin(T * 2.2 + this.px * 0.16), w2 = Math.cos(T * 3.1 - this.px * 0.22); y = 0.38 + w1 * 0.13 + w2 * 0.07; wavePitch = w2 * 0.028 + clamp((this.speed - 36) / 140, 0, 0.06); }
    let intro = 0; if (this.introT > 0) { const k = Math.max(0, this.introT / 1.1), e = k * k; intro = this.introKind === 'drop' ? e * 16 : this.introKind === 'burst' ? 0 : e * 6; }
    const playing = st === 'PLAYING'; const px = playing || st === 'PAUSED' || st === 'COUNTDOWN' ? this.px : 0;
    rig.root.position.set(px, y + this.py + intro, 0);
    const roll = clamp(-this.vx * 0.012, -0.3, 0.3), yaw = clamp(-this.vx * 0.006, -0.18, 0.18), pitch = clamp((this.py > 1 ? -0.1 : 0) - (this.speed - 46) * 0.0006 + (this.nitroOn ? 0.03 : 0), -0.2, 0.2);
    rig.body.rotation.set(pitch + wavePitch, yaw, roll + (mode === 'boat' ? Math.sin(T * 2.0 + this.px * 0.12) * 0.045 : 0)); rig.root.rotation.y = 0;
    const night = 1 - this.world.n.daylight; if (rig.setEnvLevel) rig.setEnvLevel(0.3 + 0.7 * this.world.n.daylight);
    rig.tick(dt, T, { speed: scroll * 0.7, throttle: clamp((this.speed - 24) / 72, 0, 1), nitro: this.nitroOn ? 1 : 0, night, enclosed: this.world.enclosed, fog: this.world.n.fogD, brake: this.brake, lift: this.py, glowK: 1, headlights: true });
    const lv = this.prefs.garage.livery; if (lv === 'thermal' && rig.paintMats.p0) { const k = clamp((this.speed - 60) / 50, 0, 1); rig.paintMats.p0.emissive.setRGB(1.0 * k * 0.6, 0.6 * k * 0.5, 0.1 * k * 0.3); } else if (lv === 'pulse' && rig.paintMats.p0) { const k = Math.max(0, 1 - (this.time - (this._pulseT || -9)) * 2.2); rig.paintMats.p0.emissive.setRGB(0.0, 0.8 * k * 0.5, 0.7 * k * 0.5); }
    if (this.drone) this.drone = null;
  }
  _camera(dt) {
    const cam = this.camera, M = this.modeCfg, mode = this.mode, v = CAMERA_VIEWS[this.prefs.camera].id, st = this.state, T = this.time;
    const aspect = cam.aspect || 1.6, portrait = aspect < 1, narrow = aspect < 1.38;
    const pull = portrait ? (1 + (1 - aspect) * 0.95) : narrow ? (1 + (1.38 - aspect) * 0.28) : aspect > 1.9 ? Math.max(0.88, 1 - (aspect - 1.9) * 0.08) : 1;
    const base = { car: { chase: [5.8, 13, 2.2, -30], hood: [1.95, -0.6, 1.7, -60], top: [28, 6, 0, -18], action: [3.4, 10, 1.8, -25] }, balloon: { chase: [9.5, 15, 6.2, -30], hood: [6.4, -1, 6.1, -60], top: [34, 8, 4, -18], action: [7.4, 11, 5.8, -25] }, boat: { chase: [5.4, 12.5, 1.6, -30], hood: [2.3, -1.4, 1.4, -60], top: [28, 6, 0, -18], action: [3, 9.5, 1.4, -25] } }[mode][v];
    let cx = this.px * 0.5, cy = base[0], cz = base[1], ly = base[2], lz = base[3]; if (v === 'action') cx += 7.5 * (this.vx >= 0 ? 1 : -1) * 0.7 + 3; if (v === 'top' || v === 'hood') cx = this.px * (v === 'hood' ? 0.9 : 0.8);
    cz *= pull; cy *= (portrait && v === 'chase') ? 1 + (1 - aspect) * 0.52 : (narrow && v === 'chase') ? 1 + (1.38 - aspect) * 0.14 : 1;
    const calm = st === 'GARAGE' || st === 'MODE_SELECT' || st === 'DEVICE_SELECT' || st === 'PAUSED';
    if (calm) { cx += Math.sin(T * 0.12) * 3.2; cy += Math.sin(T * 0.09) * 0.5 + 0.2; cz += Math.cos(T * 0.1) * 0.8; }
    const liftK = this.py * (v === 'hood' ? 0.9 : 0.6); cy += liftK; ly += this.py * 0.8; cz += this.nitroOn ? 0.6 : 0;
    const k = 1 - Math.exp(-6 * dt); this.camPos.x += (cx - this.camPos.x) * k; this.camPos.y += (cy - this.camPos.y) * k; this.camPos.z += (cz - this.camPos.z) * k;
    this.shakeK = Math.max(0, this.shakeK - dt * 2.2); const sk = this.shakeK * this.shakeK;
    const rx = (this.rnd() - 0.5) * sk * 1.4, ry = (this.rnd() - 0.5) * sk * 1.1; cam.position.set(this.camPos.x + rx, this.camPos.y + ry, this.camPos.z);
    this.camLook.x += (this.px * 0.8 - this.camLook.x) * k; this.camLook.y += (ly - this.camLook.y) * k; this.camLook.z = lz; cam.lookAt(this.camLook);
    cam.rotateZ(clamp(this.vx * 0.0016, -0.05, 0.05) + (calm ? 0 : 0));
    const ratioFov = portrait ? 10 : narrow ? (1.38 - aspect) * 12 : aspect > 1.9 ? -Math.min(5, (aspect - 1.9) * 6) : 0; const baseFov = Number(this.prefs.fov) || 54; const fovT = baseFov + ratioFov + (this.speed - 46) * 0.12 + (this.nitroOn || this.surge > 0 ? 9 : 0) + this.kickFov; this.kickFov = Math.max(0, this.kickFov - dt * 22); cam.fov += (fovT - cam.fov) * (1 - Math.exp(-6 * dt)); cam.updateProjectionMatrix();
  }
  _audioTick(dt) {
    this._engT -= dt; if (this._engT > 0) return; this._engT = 0.06;
    if (this.state === 'PLAYING') { this.audio.updateEnginePitch(this.speed / TUNING.maxSpeed, this.mode, this.nitroOn ? 1 : 0, this.world.enclosed + (this.world.inStone ? 0.5 : 0)); this.audio.setRainLevel(Math.min(1, this.world.n.rain + this.world.front.rain)); }
  }
  _countdown(dt) {
    this.countdownT -= dt; const n = Math.ceil(this.countdownT); if (n !== this._cdLast && n > 0) { this._cdLast = n; this.ui.setBind && this.ui.setBind('count', String(n)); this.ui.pulseCount && this.ui.pulseCount(); this.audio.playUITap(520 + (3 - n) * 140); }
    if (this.countdownT <= 0) { this.setState('PLAYING'); this.ui.go && this.ui.go(null); this.audio.startEngineSound(this.mode); this.audio.playReady(); this.input.reset(); }
  }
  _syncHud(force, dt = 0) {
    this._hudT -= dt; if (this._hudT > 0 && !force) return; this._hudT = 0.07; const u = this.ui, M = this.modeCfg; if (!u.setBind) return;
    const t = Math.floor(this.runTime), mm = String(Math.floor(t / 60)).padStart(2, '0'), ss = String(t % 60).padStart(2, '0'), hi = this.world.hudInfo();
    u.setBind('score', Math.floor(this.score).toLocaleString()); u.setBind('time', `${mm}:${ss}`); u.setBind('speed', Math.round(this.speed * M.speedMul)); u.setBind('speedUnit', M.unit); u.setBind('blasts', this.kills); u.setBind('credits', Math.floor(this.runCredits)); u.setBind('shield', this.shields);
    u.setBind('level', 'LV ' + this.level); u.setBind('combo', this.combo > 1 ? '×' + this.combo : ''); u.setBind('best', this.progress.records.highScore.toLocaleString()); u.setBind('vault', this.totalCredits); u.setBind('distance', Math.round(this.dist) + ' m');
    u.setBind('biome', hi.biome); u.setBind('season', hi.season === 'native' ? '' : hi.season); u.setBind('tod', hi.timeLabel); u.setTodIcon && u.setTodIcon(hi.timeIcon);
    u.setBar('nitro', this.nitro / TUNING.nitroMax); u.setBar('speedK', clamp((this.speed - 20) / 110, 0, 1)); u.setBar('ascend', this.ascendT > 0 ? this.ascendT / TUNING.ascendDuration : 0); u.setBar('combo', this.comboT / TUNING.comboWindow);
    const hiOn = Boolean(this.rig && this.rig.highBeam > 0.35);
    u.setBind('highBeam', hiOn ? 'HI-BEAM' : '');
    u.setState2 && u.setState2({ nitro: this.nitroOn, ascend: this.ascendT > 0, enclosed: this.world.enclosed > 0.3, highBeam: hiOn, focus: this.arsenal.focusT > 0, detour: this.detourT > 0, rain: (this.world.n.rain + this.world.front.rain) > 0.3 });
    u.speedFx && u.speedFx(clamp((this.speed - 52) / 70, 0, 1) + (this.nitroOn ? 0.35 : 0));
    // radar blips + bezel: nearest hazards
    if (u.radar) { const r = []; this.obstacles.list.forEach(o => { if (o.z < 0 && o.z > -140) { const rt = (this.twoWayMode && o.tag === 'traffic') ? (o.dir === -1 ? 'same' : 'oncoming') : o.tag; r.push([o.x / 26, -o.z / 140, rt]); } }); u.radar(r); }
    if (u.edgeDanger) { let l = 0, rr = 0; this.obstacles.list.forEach(o => { if (o.z < -8 && o.z > -60) { const dx = o.x - this.px; if (dx > -9 && dx < 0) l = Math.max(l, 1 - Math.abs(o.z + 8) / 52); else if (dx >= 0 && dx < 9) rr = Math.max(rr, 1 - Math.abs(o.z + 8) / 52); } }); u.edgeDanger(l, rr); }
  }
}
