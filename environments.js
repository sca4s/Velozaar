/**
 * =====================================================================
 * VELOZAAR · environments.js
 * The living world: palette tween (biome × time of day × season), sky, terrain,
 * weather, props / landmarks / structures scatter, the randomised Grand Tour
 * with morph gates, tunnel enclosure maths and the boat-mode aqueduct valley.
 * =====================================================================
 */
import { getBiome, REAL_BIOMES, pickNextBiome, tourSegmentLength, waterStructures } from './biomes.js';
import { Climate, composePalette, celestialLight, lerp, clamp, smooth, lerpHex } from './climate.js';
import { PropLibrary, PROP_META, EDGE_TYPES, animateProp } from './props.js';
import { structureParts, STRUCT_META, aqueductProfile, AQ_DEPTH, AQ_HALF, fishBundle, jellyBundle, mantaBundle } from './structures.js';
import { buildBundle, groupFromBundle, TextureBank, disposeTree } from './geo-kit.js';
import * as TX from './textures.js';
import { Sky } from './sky.js';
import { Terrain } from './terrain.js';
import { Weather } from './weather.js';
import { mulHex } from './biomes.js';
const THREE = window.THREE;

const CK = ['zenith', 'mid', 'horizon', 'fog', 'ground', 'road', 'shoulder', 'line', 'rail', 'bank', 'shallow', 'water', 'hemiSky', 'hemiGround', 'sun', 'cloud'];
const tmpC = new THREE.Color();
const IGNITE = new Set(['streetLamp', 'gothicLamp', 'brazier']);

/** Real moon phase for a date: 0 = new, .5 = full. */
export function realMoonPhase(d = new Date()) {
  const SYN = 29.530588853, ref = Date.UTC(2000, 0, 6, 18, 14) / 86400000;
  return ((((d.getTime() / 86400000) - ref) / SYN) % 1 + 1) % 1;
}

export class World {
  constructor(scene, renderer, perf, dev) {
    this.scene = scene; this.renderer = renderer; this.perf = perf; this.dev = dev;
    this.mode = 'car'; this.cameraMode = 'chase'; this.time = 0; this.rand = Math.random;
    this.climate = new Climate(); this.moonPhase = realMoonPhase();
    this.biomeKey = 'cyberdrift'; this.palKey = 'cyberdrift'; this.spawnKey = 'cyberdrift'; this.tour = { on: false, remaining: 0, pending: null, recent: [], playlist: null, step: 0 };
    this.front = { rain: 0, snow: 0, dust: 0, embers: 0 }; this.flare = 0; this.enclosed = 0; this.glassK = 0; this.blockLift = false; this.frame = 0; this._tgtT = 0;
    this.onBiomeChange = null; this.onStructPass = null; this.onThunder = null; this.onStructSpawn = null;
    const aniso = renderer.capabilities && renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1;
    this.texBank = new TextureBank(Math.min(aniso, perf.key === 'ld' ? 2 : 8));
    this.tex = n => this._tex(n);
    this._buildEnvMap(); this._buildMats(); this._initEnv();
    scene.fog = new THREE.FogExp2(0x101a42, 0.0034);
    // lights
    this.hemi = new THREE.HemisphereLight(0x7f95d8, 0x0b1220, 0.5); scene.add(this.hemi);
    this.sunL = new THREE.DirectionalLight(0xbcd0ff, 0.6); scene.add(this.sunL); scene.add(this.sunL.target);
    /* Even, road-centered overhead tunnel ceiling lights — uniform illumination across all lanes */
    this.tunLightA = new THREE.PointLight(0xffd79e, 0, 115, 1.5); this.tunLightA.position.set(0, 12.5, -18); scene.add(this.tunLightA);
    this.tunLightB = new THREE.PointLight(0xaee6ff, 0, 130, 1.5); this.tunLightB.position.set(0, 12.5, -62); scene.add(this.tunLightB);
    const sc = this.sunL.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 420; this.sunL.shadow.bias = -0.0006;
    this._applyShadows();
    // systems
    this.sky = new Sky(scene, perf, this.tex);
    this.worldGroup = new THREE.Group(); scene.add(this.worldGroup);
    this.terrain = new Terrain(this.worldGroup, perf, this.tex, { envMap: this.envMap });
    this.terrain.glowMat = this.mats.glow; this.terrain.winMat = this.mats['tx:win'];
    this.weather = new Weather(scene, perf, this.tex);
    this.lib = new PropLibrary({ mats: this.mats, spriteMat: (c, k) => this._spriteMat(c, k), shadowProps: perf.shadowProps });
    this.pool = {}; this.props = []; this.marks = []; this.structs = []; this.structCache = new Map(); this.spriteMats = new Map();
    this.markDist = 0; this.nextMark = 300; this.structDist = 0; this.nextStruct = 500; this.lastEnclosedAt = -1e9;
    this.fishB = null; this.jellyB = null; this.mantaB = null;
    this.setBiome('cyberdrift', true); this.setMode('car');
  }

  /* ============================ resources ============================ */
  _tex(name) {
    const M = {
      asphalt: [() => TX.roadAsphalt(), { repeat: 1, aniso: 8 }], dashes: [() => TX.roadDashes(), { repeat: 1, aniso: 8 }], dashesTwoWay: [() => TX.roadDashesTwoWay(), { repeat: 1, aniso: 8 }], groundNoise: [() => TX.groundNoise(), { repeat: 1, aniso: 4 }], riverBank: [() => TX.riverBank(), { repeat: 1, aniso: 4 }],
      synthGrid: [() => TX.synthGrid(), { repeat: 1 }], deckPanels: [() => TX.deckPanels(), { repeat: 1 }], cobbles: [() => TX.cobbles(), { repeat: 1 }],
      glow: [() => TX.glowSprite()], sunDisc: [() => TX.sunDisc()], moonDisc: [() => TX.moonDisc(256, this.moonPhase)],
      dot: [() => TX.particle('dot')], petal: [() => TX.particle('petal')], springLeaf: [() => TX.particle('springLeaf')], flake: [() => TX.particle('flake')], leaf: [() => TX.particle('leaf')], sand: [() => TX.particle('sand')], heatMote: [() => TX.particle('heatMote')], bubble: [() => TX.particle('bubble')], spark: [() => TX.particle('spark')],
      cloud0: [() => TX.softCloud(256, 3)], cloud1: [() => TX.softCloud(256, 11)], cloud2: [() => TX.softCloud(256, 23)],
      win: [() => TX.windowFacade(128, 256, 3, 0.45, '#000', '#000'), { repeat: 1, aniso: 2 }], rose: [() => TX.roseWindow()], vinyl: [() => TX.vinyl()],
      pool_flood: [() => TX.headPool('flood')], pool_razor: [() => TX.headPool('razor')], pool_cross: [() => TX.headPool('cross')], pool_scan: [() => TX.headPool('scan')],
      aurora: [() => TX.auroraCurtain(256, 128, 12), { repeat: 1 }], rainbow: [() => TX.rainbowArc()], reticle: [() => TX.reticle()], ring: [() => TX.ringTex()], beam: [() => TX.beamTex()], blob: [() => TX.blobShadow()]
    };
    const e = M[name] || M.dot;
    return this.texBank.get(name, e[0], e[1] || {});
  }
  _buildEnvMap() {
    try {
      const f = k => TX.envFace(k, '#7fa8e8', '#dfe7f2', '#222831', 64);
      this.envMap = new THREE.CubeTexture([f('side'), f('side'), f('up'), f('down'), f('front'), f('side')]); this.envMap.needsUpdate = true;
    } catch (e) { this.envMap = null; }
  }
  _buildMats() {
    const M = {}, L = o => new THREE.MeshLambertMaterial(o);
    M.lit = L({ vertexColors: true }); M.leafA = L({ vertexColors: true }); M.leafB = L({ vertexColors: true }); M.leafE = L({ vertexColors: true }); M.ground = L({ vertexColors: true });
    M.roof = L({ vertexColors: true });
    M.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    M.trans = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
    M.add = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
    M.water = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
    M.portal = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
    M['tx:win'] = L({ vertexColors: true, emissive: 0xffffff, emissiveMap: this.tex('win'), emissiveIntensity: 1 });
    M['tx:rose'] = new THREE.MeshBasicMaterial({ map: this.tex('rose'), side: THREE.DoubleSide });
    M['tx:vinyl'] = new THREE.MeshBasicMaterial({ map: this.tex('vinyl'), side: THREE.DoubleSide });
    this.mats = M; this.glowMat = M.glow; this.addMat = M.add; this.transMat = M.trans;
  }
  _spriteMat(color, kind) {
    const key = kind + color; let m = this.spriteMats.get(key);
    if (!m) {
      m = new THREE.SpriteMaterial({ map: this.tex(kind === 'steam' ? 'dot' : 'glow'), color, transparent: true, depthWrite: false, blending: kind === 'steam' ? THREE.NormalBlending : THREE.AdditiveBlending, opacity: kind === 'steam' ? 0.4 : 0.85, fog: true });
      this.spriteMats.set(key, m);
    }
    return m;
  }
  _initEnv() {
    this.cur = {}; CK.forEach(k => { this.cur[k] = new THREE.Color(); }); this.cur.mountains = [0, 1, 2].map(() => new THREE.Color());
    this.n = { fogD: 0.0036, hemiI: 0.5, sunI: 0.6, cloudA: 0.5, wet: 0, rain: 0, snow: 0, leaves: 0, petals: 0, sand: 0, wind: 0.2, cloudCover: 0.4, snowCover: 0, daylight: 0, twilight: 0 };
    this.leaf = { A: new THREE.Color(0x4aa35a), B: new THREE.Color(0xffb3c6), E: new THREE.Color(0x2a6a3a) };
    this.sunCol = new THREE.Color(); this.moonCol = new THREE.Color(0xbcd0ff); this._first = true; this.P = null;
  }
  _applyShadows() {
    const on = !!this.perf.shadows; this.renderer.shadowMap.enabled = on; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; this.sunL.castShadow = on;
    const ms = this.sunL.shadow.mapSize; if (ms.x !== this.perf.shadowSize) { ms.set(this.perf.shadowSize, this.perf.shadowSize); if (this.sunL.shadow.map) { this.sunL.shadow.map.dispose(); this.sunL.shadow.map = null; } }
  }

  /* ============================ configuration ============================ */
  get biome() { return getBiome(this.palKey); }
  get spawnBiome() { return getBiome(this.spawnKey); }
  setTimeMode(m) { this.climate.setTimeMode(m); }
  setSeasonMode(m) { this.climate.setSeasonMode(m); }
  setCameraMode(id) { this.cameraMode = id; }
  setTwoWay(on) { this.twoWay = !!on; this.terrain && this.terrain.setTwoWay && this.terrain.setTwoWay(this.twoWay); }
  setRand(fn) { this.rand = fn || Math.random; }

  setMode(mode) {
    this.mode = mode; this.terrain.setLayout(mode, this.biome.ground === 'water' ? 'water' : this.biome.ground);
    this.structs.forEach(s => this._removeStruct(s)); this.structs = []; this.marks.forEach(m => this._releaseMark(m)); this.marks = [];
    this.structDist = 0; this.nextStruct = 380 + this.rand() * 300; this.markDist = 0; this.nextMark = 160;
    this._applyBiomeStatics(); this._rebuildProps(); this.terrain.setAqueducts();
  }

  /** key may be 'tour'. instant = no tween / sprout. */
  setBiome(key, instant = false) {
    this.biomeKey = key;
    if (key === 'tour') {
      const route = this.tour; route.on = true; route.recent = []; route.pending = null; route.step = 0; route.remaining = tourSegmentLength(this.rand) * 0.6;
      const customFirst = Array.isArray(route.playlist) && route.playlist.length >= 2 && REAL_BIOMES.includes(route.playlist[0]) ? route.playlist[0] : null;
      const first = customFirst || ((this.palKey && this.palKey !== 'tour' && REAL_BIOMES.includes(this.palKey)) ? this.palKey : pickNextBiome(null, [], this.rand));
      this.palKey = first; this.spawnKey = first;
    } else { this.tour.on = false; this.palKey = key; this.spawnKey = key; }
    this._applyBiomeStatics(); this._sproutProps(instant);
    if (instant || this._first) { this._targetNow(); this._tween(1, true); this._first = false; } else this._targetNow();
    if (this.onBiomeChange) this.onBiomeChange(this.palKey, this.biome.name, false);
  }
  _applyBiomeStatics() {
    const b = this.biome, sp = this.spawnBiome;
    this.terrain.setLayout(this.mode, b.ground === 'water' ? 'water' : b.ground);
    this.terrain.buildSkyline(b.skyline || 'cones', b.ground === 'snow' || b.key === 'alpine' || b.key === 'snow');
    const edge = (sp.props || []).map(p => p[0]).find(t => EDGE_TYPES.includes(t));
    this.terrain.setEdge(this.mode === 'car' ? edge || null : null);
    this.overlay = b.ground === 'grid' ? 'grid' : b.ground === 'deck' ? 'deck' : b.ground === 'cobble' ? 'cobble' : null;
    this.neon = new THREE.Color((b.neon && b.neon[0]) || b.glowAccent || 0x2fe8ff);
    this.weather.setAmbient(b.weather || 'none', 1); this.weather.setFireflies(b.weather === 'fireflies' ? 1 : 0);
  }

  setPerf(perf) {
    this.perf = perf; this._applyShadows(); this.sky.setQuality(perf); this.weather.setQuality(perf);
    this.terrain.perf = perf; this.terrain.waterU.uDetail.value = perf.waterDetail; this.lib.ctx.shadowProps = perf.shadowProps;
    this._rebuildProps(); this.terrain.buildSkyline(this.biome.skyline || 'cones', false);
  }

  /* ============================ palette ============================ */
  _targetNow() { this.P = composePalette(this.biome, this.climate); this.light = celestialLight(this.climate, this.P); this._tgtT = 0; }
  _tween(dt, instant) {
    const P = this.P, a = instant ? 1 : 1 - Math.exp(-dt * 2.6);
    CK.forEach(k => { tmpC.setHex(P[k]); this.cur[k].lerp(tmpC, a); });
    for (let i = 0; i < 3; i++) { tmpC.setHex(P.mountains[i]); this.cur.mountains[i].lerp(tmpC, a); }
    const n = this.n; ['fogD', 'hemiI', 'sunI', 'cloudA', 'wet', 'rain', 'snow', 'leaves', 'petals', 'sand', 'wind', 'cloudCover', 'snowCover', 'daylight', 'twilight'].forEach(k => { n[k] += ((P[k] === undefined ? n[k] : P[k]) - n[k]) * a; });
    const b = this.biome, ev = mulHex(b.leaf[0], 0.7);
    tmpC.setHex(P.leafA); this.leaf.A.lerp(tmpC, a); tmpC.setHex(P.leafB); this.leaf.B.lerp(tmpC, a);
    tmpC.setHex(lerpHex(ev, 0xe8f0f6, P.snowCover * 0.55)); this.leaf.E.lerp(tmpC, a);
  }

  /* ============================ scatter: props ============================ */
  _bands() { const boat = this.mode === 'boat'; return boat ? { near: [82, 112], mid: [112, 168], far: [168, 260] } : { near: [28, 56], mid: [56, 112], far: [112, 230] }; }
  _acquire(type, variant) {
    const key = type + variant, pl = this.pool[key];
    if (pl && pl.length) return pl.pop();
    let g = this.lib.make(type, variant);
    if (this.biome.ground === 'water' && PROP_META[type] && !PROP_META[type].landmark) {   // sand islet under props that would float on a lagoon
      const w = new THREE.Group(); const base = new THREE.Mesh(this._sandGeo || (this._sandGeo = (() => { const g = new THREE.CylinderGeometry(5, 6.4, 0.7, 12); g.userData = { shared: true }; return g; })()), this._sandMat || (this._sandMat = new THREE.MeshLambertMaterial({ color: 0xe8d6a8 })));
      base.position.y = -0.2; w.add(base); w.add(g); w.userData = g.userData; w.userData.wrapped = true; g = w;
    }
    g.userData.poolKey = key; return g;
  }
  _release(g) { if (!g) return; this.worldGroup.remove(g); const k = g.userData.poolKey; (this.pool[k] || (this.pool[k] = [])).push(g); }
  _pickType(biome) {
    const list = (biome.props || []).filter(p => !EDGE_TYPES.includes(p[0]) && this.lib.has(p[0]));
    if (!list.length) return 'bush';
    let tot = 0; list.forEach(p => { tot += p[1]; }); let r = this.rand() * tot;
    for (const p of list) { r -= p[1]; if (r <= 0) return p[0]; } return list[0][0];
  }
  _rebuildProps() {
    this.props.forEach(p => { if (p.obj) this._release(p.obj); }); this.props = [];
    const N = this.perf.props, span = 400;
    for (let i = 0; i < N; i++) { const p = { obj: null, type: null, x: 0, z: 30 - (i + this.rand()) * (span / N), s: 1, y: 0, grow: 1, state: 0, delay: 0 }; this._spawnProp(p, true); this.props.push(p); }
    this._trimLib();
  }
  _spawnProp(p, initial) {
    if (p.obj) this._release(p.obj);
    const type = this._pickType(this.spawnBiome), meta = PROP_META[type] || { z: 'near', s: [1, 1.4], r: 3 }, b = this._bands()[meta.z] || this._bands().near;
    p.type = type; p.s = meta.s[0] + this.rand() * (meta.s[1] - meta.s[0]); p.meta = meta;
    const minBoatX = this.mode === 'boat' ? 76 + (meta.r || 3) * p.s : 0;
    const lo = Math.max(b[0], minBoatX), hi = Math.max(b[1], lo + 24);
    p.x = (this.rand() > 0.5 ? 1 : -1) * (lo + this.rand() * (hi - lo));
    p.obj = this._acquire(type, (this.rand() * 3) | 0); p.obj.userData.ig = 1; p.obj.rotation.y = this.rand() * 6.283;
    if (EDGE_TYPES.includes(type)) { /* never */ }
    this.worldGroup.add(p.obj); p.grow = initial ? 1 : 1;
  }
  _sproutProps(instant) {
    if (instant || !this.props.length) { this._rebuildProps(); return; }
    this.props.forEach(p => { p.state = 1; p.delay = this.rand() * 0.8; });   // shrink → swap → grow
    this.lib.cache.size > 90 && this._trimLib();
  }
  _trimLib() {
    const keep = new Set(); [this.biome, this.spawnBiome].forEach(b => { (b.props || []).forEach(p => keep.add(p[0])); (b.landmarks || []).forEach(t => keep.add(t)); (b.islands || []).forEach(t => keep.add(t)); });
    this.props.forEach(p => keep.add(p.type)); this.marks.forEach(m => keep.add(m.type));
    this.lib.trim(keep);
    Object.keys(this.pool).forEach(k => { const t = k.replace(/\d+$/, ''); if (!keep.has(t)) { this.pool[k].forEach(g => disposeTree(g)); delete this.pool[k]; } });
  }

  /* ============================ landmarks ============================ */
  _releaseMark(m) { if (m.obj) this._release(m.obj); }
  _spawnMark() {
    const b = this.spawnBiome, list = this.mode === 'boat' ? b.islands : b.landmarks;
    if (!list || !list.length || !this.perf.landmarks) return;
    const type = list[(this.rand() * list.length) | 0]; if (!this.lib.has(type)) return;
    const meta = PROP_META[type], boat = this.mode === 'boat', side = this.rand() > 0.5 ? 1 : -1;
    const xr = type === 'streamBend' ? (boat ? 96 : 34) : boat ? Math.max(92, 76 + meta.r * 1.15) + this.rand() * 32 : meta.r + 36 + this.rand() * 44;
    const obj = this._acquire(type, 0); obj.userData.ig = 1; const s = meta.s[0] + this.rand() * (meta.s[1] - meta.s[0]);
    const m = { obj, type, x: side * xr, z: -420 - meta.r, s, r: meta.r * s }; obj.scale.setScalar(s); obj.rotation.y = type === 'roseWall' ? (side > 0 ? Math.PI : 0) : this.rand() * 0.6 - 0.3;
    if (type === 'roseWall' || type === 'turntable') obj.rotation.y = side > 0 ? Math.PI : 0;
    this.worldGroup.add(obj); this.marks.push(m);
  }

  /* ============================ structures ============================ */
  _structCandidates() {
    if (this.mode === 'balloon') return [];
    const b = this.spawnBiome; let list = this.mode === 'boat' ? waterStructures(b).slice() : (b.structures || []).slice();
    if (this.mode === 'car' && (b.landmarks || []).includes('stringLamps')) list.push('stringLamps');
    return list;
  }
  _structStyle(type, b) {
    if (type === 'rockTunnel' || type === 'crystalGrotto' || type === 'cavern') return 'stone';
    return b.flyStyle || 'concrete';
  }
  _spawnStruct(type, opts = {}) {
    const b = this.spawnBiome, style = opts.style || this._structStyle(type, b), boat = this.mode === 'boat';
    const sopt = { span: boat ? (type === 'bridge' ? 62 : 60) : 31, snow: !!(b.key === 'alpine' || b.key === 'snow' || this.n.snowCover > 0.4) };
    if (type === 'rockTunnel' || type === 'crystalGrotto' || type === 'cavern') sopt.span = boat ? 60 : 27;
    const key = `${type}:${style}:${sopt.span}:${sopt.snow ? 1 : 0}`; let e = this.structCache.get(key);
    if (!e) { const out = structureParts(type, style, sopt); e = { key, bundle: buildBundle(out.parts), out }; this.structCache.set(key, e); }
    const g = groupFromBundle(e.bundle, this.mats, {}); const meta = STRUCT_META[type];
    const s = { type, key, group: g, meta, z: -440 - meta.len / 2, passed: false, extras: [], data: opts.data || {} };
    this._structExtras(s, e);
    g.position.z = s.z; this.worldGroup.add(g); this.structs.push(s); e.used = performance.now();
    if (this.structCache.size > 6) this._trimStructCache();
    if (this.onStructSpawn) this.onStructSpawn(s);
    return s;
  }
  _structExtras(s, e) {
    const g = s.group, out = e.out, R = this.rand;
    if (out.fish) {
      const fb = this.fishB || (this.fishB = fishBundle()), mb = this.mantaB || (this.mantaB = mantaBundle()), n = this.perf.key === 'ld' ? 5 : out.fish;
      for (let i = 0; i < n; i++) { const manta = i % 5 === 0, m = new THREE.Mesh(manta ? mb.buckets.lit : fb.buckets.lit, this.mats.lit); const gb = manta ? mb.buckets.glow : fb.buckets.glow; if (manta) m.scale.setScalar(1.8);
        m.position.set((R() > 0.5 ? 1 : -1) * (30 + R() * 26), 3 + R() * 28, -50 + R() * 100); g.add(m); if (gb) { const gm = new THREE.Mesh(gb, this.mats.glow); gm.scale.copy(m.scale); m.add(gm); } s.extras.push({ t: 'fish', obj: m, dir: R() > 0.5 ? 1 : -1, sp: 3 + R() * 5, ph: R() * 6.28, y0: m.position.y }); }
    }
    if (out.jelly) { const jb = this.jellyB || (this.jellyB = jellyBundle()); for (let i = 0; i < out.jelly; i++) { const m = new THREE.Mesh(jb.buckets.glow, this.mats.glow); m.position.set((R() - 0.5) * 50, 3 + R() * 9, -48 + R() * 96); m.scale.setScalar(0.8 + R() * 1.2); g.add(m); s.extras.push({ t: 'jelly', obj: m, ph: R() * 6.28, y0: m.position.y, sp: 0.5 + R() }); } }
    if (out.sprites) out.sprites.forEach(sp => { const o = new THREE.Sprite(this._spriteMat(sp.color, sp.kind)); o.position.set(sp.at[0], sp.at[1], sp.at[2]); o.scale.set(sp.size, sp.size, 1); g.add(o); });
  }
  _trimStructCache() {
    const inUse = new Set(this.structs.map(s => s.key)); let n = 0;
    this.structCache.forEach((e, k) => { if (!inUse.has(k) && this.structCache.size - n > 4) { e.bundle.dispose(); this.structCache.delete(k); n++; } });
  }
  _removeStruct(s) { this.worldGroup.remove(s.group); s.group.traverse(n => { if (n.userData && n.userData.sprite) n.material && n.material.dispose && 0; }); }

  /** Spawn a Grand Tour morph gate that will swap the world when it reaches the player. */
  setOdysseyPlaylist(list) {
    if (Array.isArray(list) && list.length >= 2) {
      const valid = list.filter(k => REAL_BIOMES.includes(k));
      this.tour.playlist = valid.length >= 2 ? valid : null;
    } else {
      this.tour.playlist = null;
    }
    this.tour.step = 0;
  }
  _scheduleMorph() {
    let next, nextStep = this.tour.step;
    if (this.tour.playlist && this.tour.playlist.length >= 2) {
      nextStep = (this.tour.step + 1) % this.tour.playlist.length;
      next = this.tour.playlist[nextStep];
    } else {
      next = pickNextBiome(this.palKey, this.tour.recent, this.rand);
    }
    this.tour.pending = next; this.spawnKey = next;
    this._applyBiomeStatics.call({ ...this, biome: this.biome, spawnBiome: this.spawnBiome, terrain: this.terrain, mode: this.mode, weather: { setAmbient() {}, setFireflies() {} } });
    this._spawnStruct('morphGate', { data: { target: next, step: nextStep }, style: 'neon' });
    this._retypeFarProps();
  }
  /** After the gate spawns, props that are still far away adopt the next world. */
  _retypeFarProps() { this.props.forEach(p => { if (p.z < -150 && p.state === 0) { this._spawnProp(p, false); } }); }

  /* ============================ frame ============================ */
  /**
   * @param {number} dt seconds
   * @param {number} scroll world speed (0 in menus → nothing moves)
   * @param {number} px player x · @param {THREE.Camera} cam
   */
  update(dt, scroll, px, cam) {
    this.time += dt; this.frame++;
    const cl = this.climate; cl.update(dt);
    this._tgtT -= dt; if (this._tgtT <= 0 || this._first) { this._targetNow(); this._tgtT = cl.timeMode === 'cycle' || cl.seasonMode === 'cycle' ? 0.1 : 0.25; }
    this._tween(dt, false);
    this._updateStructs(dt, scroll);
    this._updateProps(dt, scroll);
    this._updateMarks(dt, scroll);
    this._updateTour(dt, scroll);
    this._applyEnv(dt, scroll, px, cam);
  }

  _updateProps(dt, scroll) {
    const T = this.time, boat = this.mode === 'boat', valley = boat && this.terrain.valleyOn;
    const blockers = this.structs.filter(s => s.meta.enclosed || s.meta.valley || s.type === 'underpass');
    for (const p of this.props) {
      p.z += scroll * dt;
      if (p.state === 1) { p.grow -= dt / 0.35; if (p.delay > 0) { p.delay -= dt; p.grow = 1; } else if (p.grow <= 0) { p.grow = 0; this._spawnProp(p, false); p.state = 2; } }
      else if (p.state === 2) { p.grow += dt / 0.6; if (p.grow >= 1) { p.grow = 1; p.state = 0; } }
      if (p.z > 34) { p.z = -360 - this.rand() * 24; this._spawnProp(p, false); p.state = 0; p.grow = 1; if (this.biomeKey === 'tour' && this.tour.pending) { /* spawn uses next world */ } }
      const o = p.obj; if (!o) continue;
      const gk = p.grow * p.grow * (3 - 2 * p.grow);
      o.scale.setScalar(Math.max(0.001, p.s * gk));
      o.position.set(p.x, valley ? this.terrain.groundHeight(p.z) : 0, p.z);
      let vis = true; for (let i = 0; i < blockers.length; i++) { const s = blockers[i], hw = s.meta.len / 2 + (p.meta ? p.meta.r : 4) + (s.meta.valley ? 24 : 0); if (Math.abs(p.z - s.z) < hw && Math.abs(p.x) < s.meta.halfW + 18) { vis = false; break; } }
      o.visible = vis;
      if (vis && p.z > -150) { if (IGNITE.has(p.type)) o.userData.ig = smooth(-100, -48, p.z) * (1 + this.flare * 0.8); const A = o.userData.anims; if (A && A.length) animateProp(o, T, dt); }
    }
  }
  _updateMarks(dt, scroll) {
    this.markDist += scroll * dt;
    if (this.markDist >= this.nextMark && this.marks.length < this.perf.landmarks) { this._spawnMark(); this.markDist = 0; this.nextMark = 340 + this.rand() * 360; }
    const valley = this.mode === 'boat' && this.terrain.valleyOn;
    const aqList = this.structs.filter(s => s.meta.valley || s.type === 'aqueduct');
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i]; m.z += scroll * dt;
      if (m.z - m.r > 70) { this._releaseMark(m); this.marks.splice(i, 1); continue; }
      let blocked = false;
      for (let j = 0; j < aqList.length; j++) {
        const s = aqList[j];
        if (Math.abs(m.z - s.z) < s.meta.len * 0.5 + m.r + 30 && Math.abs(m.x) < 132 + m.r) { blocked = true; break; }
      }
      m.obj.visible = !blocked;
      m.obj.position.set(m.x, valley ? this.terrain.groundHeight(m.z) : 0, m.z);
      if (!blocked && m.z > -170) animateProp(m.obj, this.time, dt);
    }
  }
  _updateStructs(dt, scroll) {
    const cands = this._structCandidates();
    this.structDist += scroll * dt;
    if (cands.length && this.structDist >= this.nextStruct && !this.tour.pending) {
      const busy = this.structs.some(s => s.z < 0 && s.z > -520 && s.meta.len > 40);
      if (!busy) { const type = cands[(this.rand() * cands.length) | 0]; const meta = STRUCT_META[type]; this._spawnStruct(type); this.structDist = 0; this.nextStruct = meta.gap * (0.7 + this.rand() * 0.8); }
    }
    let enc = 0, glass = 0, aq0, aq1;
    for (let i = this.structs.length - 1; i >= 0; i--) {
      const s = this.structs[i], prev = s.z; s.z += scroll * dt; s.group.position.z = s.z;
      if (!s.passed && prev < 0 && s.z >= 0) { s.passed = true; if (s.type === 'morphGate') this._commitMorph(s); if (this.onStructPass) this.onStructPass(s); }
      if (s.z - s.meta.len / 2 > 90) { this._removeStruct(s); this.structs.splice(i, 1); continue; }
      const d = Math.max(0, Math.abs(s.z) - s.meta.len / 2);
      if (s.meta.enclosed) { const k = clamp(1 - d / 28, 0, 1); enc = Math.max(enc, k); if (s.type === 'glassTunnel') glass = Math.max(glass, k); }
      if (s.type === 'aqueduct') { if (aq0 === undefined) aq0 = s.z; else aq1 = s.z; }
      for (let k = 0; k < s.extras.length; k++) this._animExtra(s.extras[k], dt);
    }
    this.enclosed += (enc - this.enclosed) * Math.min(1, dt * 6); this.glassK += (glass - this.glassK) * Math.min(1, dt * 6);
    this.blockLift = this.enclosed > 0.08; this.terrain.setAqueducts(aq0, aq1);
    this.inAqueduct = this.mode === 'boat' && ((aq0 !== undefined && aqueductProfile(-aq0) > 0.3) || (aq1 !== undefined && aqueductProfile(-aq1) > 0.3));
    this.inStone = this.inAqueduct || this.structs.some(s => (s.type === 'rockTunnel' || s.type === 'cavern' || s.type === 'crystalGrotto') && Math.abs(s.z) < s.meta.len / 2);
  }
  _animExtra(x, dt) {
    const o = x.obj, T = this.time;
    if (x.t === 'fish') { o.position.z += x.dir * x.sp * dt; if (o.position.z > 56) o.position.z = -56; if (o.position.z < -56) o.position.z = 56; o.position.y = x.y0 + Math.sin(T * 1.3 + x.ph) * 1.2; o.rotation.y = x.dir > 0 ? Math.PI : 0; o.rotation.z = Math.sin(T * 6 + x.ph) * 0.12; }
    else if (x.t === 'jelly') { o.position.y = x.y0 + Math.sin(T * x.sp + x.ph) * 1.6; const k = 1 + Math.sin(T * 2.2 + x.ph) * 0.12; o.scale.y = o.scale.x * k; }
  }
  _commitMorph(s) {
    const next = s.data.target; if (!next) return;
    this.tour.recent.push(this.palKey); if (this.tour.recent.length > 5) this.tour.recent.shift();
    this.palKey = next; this.tour.pending = null; if (typeof s.data.step === 'number') this.tour.step = s.data.step; this.tour.remaining = tourSegmentLength(this.rand);
    this._applyBiomeStatics(); this._targetNow(); this.terrain.buildSkyline(this.biome.skyline || 'cones', false);
    this._trimLib();
    if (this.onBiomeChange) this.onBiomeChange(this.palKey, this.biome.name, true);
  }
  _updateTour(dt, scroll) {
    if (!this.tour.on || this.tour.pending || scroll <= 0) return;
    this.tour.remaining -= scroll * dt;
    if (this.tour.remaining <= 0) this._scheduleMorph();
  }

  /** z (world) → ground height (valley under aqueducts in boat mode). */
  groundHeight(z) { return this.terrain.groundHeight(z); }

  /* ============================ apply palette to the scene ============================ */
  _applyEnv(dt, scroll, px, cam) {
    const c = this.cur, n = this.n, cl = this.climate, P = this.P, night = 1 - n.daylight, enc = this.enclosed, gk = this.glassK;
    // tunnel exposure + glass-tunnel water tint
    const fogCol = tmpC.copy(c.fog); const fogLit = enc > 0 ? lerpColor(fogCol, 0x07090e, enc * (this.glassK > 0.1 ? 0 : 0.78)) : fogCol;
    const scene = this.scene; scene.fog.color.copy(fogLit); if (gk > 0.01) scene.fog.color.lerp(tmpC.setHex(0x1aa9c8), gk * 0.9);
    scene.fog.density = n.fogD * (1 + enc * 0.9) * (1 + gk * 1.6);
    // lights
    const L = this.light, flash = this.weather.flash || 0;
    this.hemi.color.copy(c.hemiSky); this.hemi.groundColor.copy(c.hemiGround); this.hemi.intensity = Math.max(0.32, (n.hemiI * (1 - 0.38 * enc)) + flash * 1.25);
    const dy = Math.max(L.dir[1], 0.3), dl = Math.hypot(L.dir[0], dy, L.dir[2]) || 1;
    this.sunL.position.set(px + L.dir[0] / dl * 120, dy / dl * 120, L.dir[2] / dl * 120); this.sunL.target.position.set(px, 0, 0);
    this.sunL.color.copy(c.sun); this.sunL.intensity = L.intensity * (1 - 0.88 * enc) * (1 - 0.5 * n.rain);
    const tot = this.hemi.intensity + this.sunL.intensity * 0.85; if (tot > 1.15) { const k = 1.15 / tot; this.hemi.intensity *= k; this.sunL.intensity *= k; }   // exposure governor
    /* Even, centered overhead tunnel illumination (zero lopsided glare) */
    if (this.tunLightA && this.tunLightB) {
      const tunK = clamp(enc * 1.05, 0, 1);
      const tunCol = this.glassK > 0.2 ? 0x9eeeff : this.biome.key === 'alpine' || this.biome.key === 'snow' ? 0xc2ecff : this.biome.key.startsWith('cyber') ? 0x74eaff : 0xffe0b2;
      this.tunLightA.color.setHex(tunCol); this.tunLightB.color.setHex(tunCol);
      this.tunLightA.position.set(0, 12.5, -18);
      this.tunLightB.position.set(0, 12.5, -62);
      this.tunLightA.intensity = tunK * 0.82;
      this.tunLightB.intensity = tunK * 0.72;
    }
    // glow / emissive levels
    this.flare = Math.max(0, this.flare - dt * 0.9); const glowK = 0.42 + 0.58 * night + enc * 0.3 + this.flare * 0.4; this.mats.glow.color.setScalar(Math.min(1, glowK));
    this.mats['tx:win'].emissiveIntensity = 0.22 + 0.78 * night; this.mats['tx:win'].color.setScalar(1);
    // tintable materials
    this.mats.leafA.color.copy(this.leaf.A); this.mats.leafB.color.copy(this.leaf.B); this.mats.leafE.color.copy(this.leaf.E); this.mats.ground.color.copy(c.ground).multiplyScalar(1.08);
    this.mats.add.opacity = 0.35 + 0.35 * night; this.mats.trans.opacity = 0.2 + 0.1 * night; this.mats.water.opacity = 0.5;
    const topCam = this.cameraMode === 'top', r = this.mats.roof; const wantOp = topCam ? 0.1 : 1; r.opacity += (wantOp - r.opacity) * Math.min(1, dt * 6); const tr = r.opacity < 0.99; if (r.transparent !== tr) { r.transparent = tr; r.needsUpdate = true; } r.depthWrite = !tr;
    // sky
    this.sunCol.copy(c.sun); this.moonCol.setHex(0xbcd0ff);
    const camPos = cam ? cam.position : new THREE.Vector3(px, 6, 13);
    this.sky.update(dt, { zenith: c.zenith, mid: c.mid, horizon: c.fog, sunVis: cl.sunVis, moonVis: cl.moonVis, sunCol: this.sunCol, moonCol: this.moonCol, daylight: n.daylight, night, cloud: c.cloud, cover: n.cloudCover, cloudA: n.cloudA, starK: 1 - n.rain * 0.8 - n.cloudCover * 0.35, tod: cl.tod }, camPos, scroll, this.cameraMode);
    // terrain + skyline + edge
    const lightCol = tmpC.copy(c.sun);
    this.terrain.update(dt, scroll, { ground: c.ground, road: c.road, shoulder: c.shoulder, line: c.line, rail: c.rail, bank: c.bank, water: c.water, shallow: c.shallow, zenith: c.zenith, horizon: c.fog, fog: fogLit }, {
      overlay: this.overlay, neon: this.neon, wet: Math.max(n.wet, this.front.rain * 0.9), night, daylight: n.daylight, light: { dir: L.dir, I: L.intensity, col: lightCol }, fogD: scene.fog.density, time: this.time, px, highBeam: clamp(enc * 1.25, 0, 1) });
    this.terrain.updateSkyline(dt, scroll, c); this.terrain.updateEdge(dt, scroll);
    // weather (seasonal particles + biome-locked climate + live fronts)
    const b = this.biome, effSeason = cl.effectiveSeasonName(b);
    const nativeAmb = b.weather === 'petals' ? 'spring' : (b.weather === 'dust' && b.desertHeat ? 'sand' : (b.weather || 'none'));
    const seasonAmb = n.snow > 0.25 ? 'snow'
      : n.leaves > 0.25 ? 'leaves'
      : n.sand > 0.25 ? 'sand'
      : n.petals > 0.25 ? 'spring'
      : nativeAmb;
    const F = this.front;
    const rainAmt = (b.lockedSeason === 'summer' || b.lockedSeason === 'native' || b.lockedSeason === 'winter') ? 0 : Math.min(1, n.rain + F.rain);
    const snowAmt = b.snowK <= 0.15 ? 0 : Math.min(1, n.snow + F.snow);
    const amb2 = F.dust > 0.1 ? 'sand' : F.embers > 0.1 ? 'embers' : snowAmt > 0.25 ? 'snow' : seasonAmb;
    const ambAmt = F.dust > 0.1 ? Math.max(0.65, F.dust)
      : F.embers > 0.1 ? Math.max(0.5, F.embers)
      : amb2 === 'snow' ? Math.max(0.45, snowAmt)
      : amb2 === 'leaves' ? Math.max(0.55, n.leaves)
      : amb2 === 'sand' ? Math.max(b.desertHeat ? 0.82 : 0.52, n.sand)
      : amb2 === 'spring' ? Math.max(0.45, n.petals || 0.65)
      : 0.8;
    this.weather.setAmbient(amb2, ambAmt);
    this.weather.setRain(rainAmt); this.wetNow = rainAmt > 0.02 ? Math.max(n.wet, F.rain * 0.9) : n.wet;
    this.weather.setWind(n.wind);
    this.weather.setFireflies(b.weather === 'fireflies' ? Math.max(0.2, night) : (effSeason === 'summer' && !b.desertHeat && b.key !== 'underwater' ? 0.35 * night : 0));
    this.weather.update(dt, scroll, px, night); if (this.weather.thunder && this.onThunder) this.onThunder(this.weather.flash);
  }

  /** textures the VehicleKit needs for lights, beams and contact shadows */
  kitCtx() { return { envMap: this.envMap, glowMat: this.mats.glow, addMat: this.mats.add, transMat: this.mats.trans, glowTex: this.tex('glow'), poolTex: this.tex('pool_flood'), beamTex: this.tex('beam'), blobTex: this.tex('blob'), fancy: this.perf.skyFancy, pools: { flood: this.tex('pool_flood'), razor: this.tex('pool_razor'), cross: this.tex('pool_cross'), scan: this.tex('pool_scan') } }; }
  hudInfo() { const cl = this.climate, b = this.biome; return { biome: b.name, biomeKey: this.palKey, season: cl.effectiveSeasonName(b), lockedSeason: b.lockedSeason || null, timeLabel: cl.timeLabel(), timeIcon: cl.timeIcon(), daylight: this.n.daylight, rain: this.n.rain, snow: this.n.snow, sand: this.n.sand, wet: this.n.wet, moonPhase: this.moonPhase, enclosed: this.enclosed }; }

  dispose() {
    this.sky.dispose(); this.terrain.dispose(); this.weather.dispose(); this.lib.dispose(); this.texBank.dispose();
    Object.values(this.mats).forEach(m => m.dispose()); this.structCache.forEach(e => e.bundle.dispose());
  }
}
function lerpColor(col, hex, t) { return col.lerp(tmpC2.setHex(hex), t); }
const tmpC2 = new THREE.Color();
