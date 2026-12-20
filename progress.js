/**
 * =====================================================================
 * VELOZAAR · progress.js
 * Records + career · daily bounties + mid-run contracts · prestige titles ·
 * ghost recorder · daily seeded "Nightly Circuit" + share codes · wager ·
 * scrap converter · escalating revive cost.  (Original storage keys preserved.)
 * =====================================================================
 */
import { store, STORAGE, Vault, TUNING, rankFor } from './config.js';
import { REAL_BIOMES } from './biomes.js';
import { SEASON_MODES } from './climate.js';
import { rngFrom } from './textures.js';

const DAILY_KEY = 'velozaar_daily', GHOST_KEY = 'velozaar_ghost', TITLE_KEY = 'velozaar_titles';
const TPL = [
  { id: 'blast', text: 'Blast {n} vehicles', stat: 'kills', n: [6, 10, 14], reward: 3 },
  { id: 'honk', text: 'Honk at {n} vehicles', stat: 'honked', n: [8, 12, 18], reward: 2 },
  { id: 'near', text: 'Land {n} close calls', stat: 'near', n: [8, 14, 20], reward: 3 },
  { id: 'dia', text: 'Collect {n} diamonds', stat: 'credits', n: [15, 25, 40], reward: 3 },
  { id: 'tunnel', text: 'Drive through {n} tunnels', stat: 'tunnels', n: [2, 3, 4], reward: 3 },
  { id: 'parry', text: 'Land {n} perfect parries', stat: 'parries', n: [2, 3, 5], reward: 4 },
  { id: 'gate', text: 'Break {n} gates', stat: 'gates', n: [1, 2, 3], reward: 4 },
  { id: 'dist', text: 'Travel {n} m in a single run', stat: 'dist', n: [2500, 4000, 6000], reward: 4, best: true }
];
const MID = [
  { text: 'Graze 3 cars in 15 s', stat: 'near', n: 3, sec: 15, reward: 2 }, { text: 'Blast 3 vehicles in 12 s', stat: 'kills', n: 3, sec: 12, reward: 2 },
  { text: 'Collect 5 diamonds in 12 s', stat: 'credits', n: 5, sec: 12, reward: 2 }, { text: 'Honk 4 times in 10 s', stat: 'honked', n: 4, sec: 10, reward: 1 }
];
export const TITLES = [
  { id: 'fresh', name: 'Fresh Tyres', test: c => true }, { id: 'night', name: 'Nightfall Drifter', test: c => (c.nightRuns || 0) >= 10 },
  { id: 'tunnel', name: 'Tunnel Runner', test: c => (c.tunnels || 0) >= 25 }, { id: 'aq', name: 'Aqueduct Phantom', test: c => (c.aqueducts || 0) >= 10 },
  { id: 'gate', name: 'Lockbreaker', test: c => (c.gates || 0) >= 12 }, { id: 'dia', name: 'Diamond Baron', test: c => (c.diamonds || 0) >= 500 },
  { id: 'quiet', name: 'Quiet Storm', test: c => (c.pacifist || 0) >= 3 }, { id: 'apex', name: 'Apex Sovereign', test: c => (c.rankS || 0) >= 1 }
];

export const dateSeed = (d = new Date()) => d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function shareCode(seed) { let n = (seed * 2654435761) >>> 0, s = ''; for (let i = 0; i < 8; i++) { s += B32[n & 31]; n = (n >>> 5) | ((n & 31) << 27); } return 'VLZ-' + s.slice(0, 4) + '-' + s.slice(4); }
export function parseCode(code) { const m = /^VLZ-([0-9A-Z]{4})-([0-9A-Z]{4})$/i.exec((code || '').trim()); if (!m) return null; let h = 2166136261; for (const ch of (m[1] + m[2]).toUpperCase()) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 99999999; }
export function circuitFor(seed) {
  const R = rngFrom(seed);
  return { seed, code: shareCode(seed), biome: REAL_BIOMES[(R() * REAL_BIOMES.length) | 0], season: SEASON_MODES[(R() * SEASON_MODES.length) | 0], time: ['night', 'night', 'day', 'cycle'][(R() * 4) | 0], mode: ['car', 'car', 'boat', 'balloon'][(R() * 4) | 0] };
}
export function weekendMod(d = new Date()) { const w = d.getDay(); if (w === 6) return { key: 'neon', name: 'Midnight Neon Surge', note: 'Double diamonds tonight', creditMul: 2 }; if (w === 0) return { key: 'fog', name: 'Silent Fog Run', note: 'Thick fog, glowing lane beacons', fog: 1.5 }; return null; }

export class Progress {
  constructor(g) {
    this.g = g;
    this.records = { highScore: parseInt(store.get(STORAGE.highScore || 'velozaar_high_score', '0'), 10) || 0, bestTime: parseInt(store.get(STORAGE.bestTime, '0'), 10) || 0, lastScore: parseInt(store.get(STORAGE.lastScore, '0'), 10) || 0, lastTime: parseInt(store.get(STORAGE.lastTime, '0'), 10) || 0 };
    this.career = Object.assign({ runs: 0, dist: 0, diamonds: 0, blasts: 0, horns: 0, time: 0, near: 0, parries: 0, bestCombo: 0, tunnels: 0, aqueducts: 0, gates: 0, nightRuns: 0, pacifist: 0, rankS: 0 }, store.getJSON(STORAGE.career, {}));
    this.daily = this._loadDaily(); this.run = this._blankRun(); this.mid = null; this.midT = 45; this.ghostSamples = null; this.ghostBest = store.getJSON(GHOST_KEY, null); this.unlocked = new Set(store.getJSON(TITLE_KEY, ['fresh']));
  }
  _blankRun() { return { kills: 0, honked: 0, near: 0, credits: 0, tunnels: 0, parries: 0, gates: 0, dist: 0, aqueducts: 0, scrapPts: 0 }; }
  _loadDaily() {
    const seed = dateSeed(), saved = store.getJSON(DAILY_KEY, null);
    if (saved && saved.seed === seed) return saved;
    const R = rngFrom(seed), pool = TPL.slice(), picks = [];
    for (let i = 0; i < 3; i++) { const t = pool.splice((R() * pool.length) | 0, 1)[0], tier = [0, 1, 2][i]; picks.push({ id: t.id, text: t.text.replace('{n}', t.n[tier]), stat: t.stat, n: t.n[tier], reward: t.reward, best: !!t.best, have: 0, done: false }); }
    const d = { seed, list: picks, circuitDone: false }; store.setJSON(DAILY_KEY, d); return d;
  }
  circuit() { return circuitFor(dateSeed()); }

  /* ---------------------------- run lifecycle ---------------------------- */
  startRun() {
    this.run = this._blankRun(); this.mid = null; this.midT = 40; this.ghostSamples = { d: [], x: [], t: 0 };
    const gb = this.ghostBest; this.ghostPlay = gb && gb.d && gb.d.length > 20 ? gb : null;
  }
  /** Stat event from the game (kills, honked, near, credits, tunnels, parries, gates). */
  event(stat, n = 1) {
    if (this.run[stat] !== undefined) this.run[stat] += n;
    this.daily.list.forEach(c => { if (c.stat === stat && !c.done && !c.best) { c.have += n; this._chk(c); } });
    if (this.mid && this.mid.stat === stat) { this.mid.have += n; if (this.mid.have >= this.mid.n) this._midDone(); }
    if (stat === 'tunnels') this.career.tunnels += n; if (stat === 'aqueducts') this.career.aqueducts += n; if (stat === 'gates') this.career.gates += n;
  }
  _chk(c) { if (c.have >= c.n && !c.done) { c.done = true; Vault.addDiamonds(c.reward); this.g.totalCredits = Vault.getBalance(); this.g.ui.popup && this.g.ui.popup('BOUNTY DONE  +' + c.reward + ' 💎', 'gold'); this.g.audio.playReviveFanfare(); this.g.ui.setBind && this.g.ui.setBind('vault', this.g.totalCredits); store.setJSON(DAILY_KEY, this.daily); } }
  _midDone() { const m = this.mid; this.mid = null; this.midT = 50; this.g.collectCredit(m.reward, false); this.g.ui.popup && this.g.ui.popup('CONTRACT DONE  +' + m.reward + ' 💎', 'gold'); this.g.ui.setBind && this.g.ui.setBind('contract', ''); }
  update(dt) {
    const g = this.g; if (g.state !== 'PLAYING') return;
    this.run.dist = Math.max(this.run.dist, g.dist); this.daily.list.forEach(c => { if (c.best && !c.done) { c.have = Math.max(c.have, g.dist); this._chk(c); } });
    if (this.mid) { this.mid.t -= dt; if (this.mid.t <= 0) { this.mid = null; this.midT = 40; g.ui.setBind && g.ui.setBind('contract', ''); g.ui.popup && g.ui.popup('CONTRACT EXPIRED', 'warn'); } else g.ui.setBind && g.ui.setBind('contract', `${this.mid.text}  ${this.mid.have}/${this.mid.n}  ${Math.ceil(this.mid.t)}s`); }
    else { this.midT -= dt; if (this.midT <= 0) { const t = MID[(g.rnd() * MID.length) | 0]; this.mid = { ...t, have: 0, t: t.sec }; g.ui.popup && g.ui.popup('CONTRACT: ' + t.text, 'cyan'); g.audio.playLevelUp(); } }
    // ghost recording 10 Hz
    const gs = this.ghostSamples; if (gs) { gs.t += dt; if (gs.t >= 0.1) { gs.t = 0; gs.d.push(Math.round(g.dist)); gs.x.push(Math.round(g.px * 4)); if (gs.d.length > 2400) { gs.d.shift(); gs.x.shift(); } } }
  }
  /** Ghost position for run-time `t`: {dist, x} or null. */
  ghostAt(t) {
    const gb = this.ghostPlay; if (!gb) return null; const i = Math.floor(t / 0.1); if (i >= gb.d.length - 1) return null; const f = t / 0.1 - i;
    return { dist: gb.d[i] + (gb.d[i + 1] - gb.d[i]) * f, x: (gb.x[i] + (gb.x[i + 1] - gb.x[i]) * f) / 4 };
  }

  /* ---------------------------- end of run ---------------------------- */
  revives = 0;
  reviveCost() { return TUNING.reviveCost + 3 * this.revives; }
  endRun(score, seconds, flags) {
    const g = this.g, c = this.career, R = this.records, out = { newBest: false, newBestTime: false, scrap: 0, rank: rankFor(score), newTitles: [], wager: 0 };
    c.runs++; c.dist += Math.round(g.dist); c.diamonds += g.runCredits || 0; c.blasts += g.blastsFired; c.horns += g.hornsUsed; c.time += Math.round(seconds); c.near += this.run.near; c.parries += this.run.parries; c.bestCombo = Math.max(c.bestCombo, g.bestCombo || 0);
    if (g.world.climate.daylight < 0.4) c.nightRuns++; if (g.blastsFired === 0 && g.dist > 1500) c.pacifist++; if (out.rank.tag === 'S') c.rankS++;
    if (score > R.highScore) { R.highScore = Math.floor(score); out.newBest = true; store.set('velozaar_high_score', R.highScore); if (this.ghostSamples && this.ghostSamples.d.length > 20) { this.ghostBest = { score: R.highScore, d: this.ghostSamples.d, x: this.ghostSamples.x }; store.setJSON(GHOST_KEY, this.ghostBest); } }
    if (seconds > R.bestTime) { R.bestTime = Math.floor(seconds); out.newBestTime = true; store.set(STORAGE.bestTime, R.bestTime); }
    R.lastScore = Math.floor(score); R.lastTime = Math.floor(seconds); store.set(STORAGE.lastScore, R.lastScore); store.set(STORAGE.lastTime, R.lastTime);
    out.scrap = Math.floor(this.run.scrapPts / 400); if (out.scrap) { Vault.addDiamonds(out.scrap); }
    if (g.wager) { if (score >= 3000) { Vault.addDiamonds(15); out.wager = 10; } else out.wager = -5; g.wager = 0; }
    if (g.circuitRun && !this.daily.circuitDone && score >= 1500) { this.daily.circuitDone = true; Vault.addDiamonds(5); store.setJSON(DAILY_KEY, this.daily); out.circuitBonus = 5; }
    g.totalCredits = Vault.getBalance();
    TITLES.forEach(t => { if (!this.unlocked.has(t.id) && t.test(c)) { this.unlocked.add(t.id); out.newTitles.push(t.name); } }); store.setJSON(TITLE_KEY, [...this.unlocked]); store.setJSON(STORAGE.career, c);
    out.title = this.title(); this.revives = 0; this.mid = null; return out;
  }
  title() { let best = TITLES[0]; TITLES.forEach(t => { if (this.unlocked.has(t.id)) best = t; }); return best.name; }
  saveCareer() { store.setJSON(STORAGE.career, this.career); }
}
