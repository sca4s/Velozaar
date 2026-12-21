/**
 * =====================================================================
 * VELOZAAR · features/gamer-identity.js
 * Unique Multiplayer Gamer Name + Floating Overhead Nametag:
 *   · Live validation + randomizer in Setup, Settings & Pause
 *   · Case-insensitive uniqueness across reserved bot names, local
 *     profiles & live open browser tabs (BroadcastChannel + heartbeat)
 *   · Crisp dark translucent 3D floating nametag above player roof
 *     (auto-hidden in Hood/POV cam, toggleable in Settings) and above
 *     Rival AI & Spectator Tournament Bots
 *   · Stamps player handle onto Leaderboard & Replay Card PNG
 * =====================================================================
 */
import { store, CAMERA_VIEWS, RIDER_CODES } from '../config.js';
const THREE = window.THREE;

const NAME_KEY = 'velozaar_gamer_name';
const SHOW_KEY = 'velozaar_show_nametag';
const PROFILES_KEY = 'velozaar_gamer_profiles';
const ACTIVE_KEY = 'velozaar_active_gamers';
const CHANNEL_NAME = 'velozaar_gamer_identity';

const RESERVED_BOTS = new Set([
  'vex-09', 'kairo', 'nyx-gt', 'solaris', 'kronos', 'valkyrie',
  'bot-1', 'bot-2', 'bot-3', 'bot-4', 'ghost', 'rival',
  'admin', 'system', 'moderator', 'velozaar'
]);

const PREFIXES = [
  'APEX', 'DRIFT', 'NOVA', 'VOLT', 'KAZE', 'ORION', 'LYNX', 'PULSE',
  'TURBO', 'VORTEX', 'SPECTRE', 'ZENITH', 'NITRO', 'AETHER', 'SONIC', 'STRIKER'
];

function makeTabId() {
  try {
    const existing = sessionStorage.getItem('vz_tab_id');
    if (existing) return existing;
    const id = 't_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    sessionStorage.setItem('vz_tab_id', id);
    return id;
  } catch (e) {
    return 't_' + Math.random().toString(36).slice(2, 10);
  }
}

function drawNametagCanvas(label, accentCss = '#3d8bff', isBot = false) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);

  const text = String(label || 'RIDER').slice(0, 16);
  ctx.font = '700 42px "JetBrains Mono", "Barlow", system-ui, sans-serif';
  const tw = Math.min(390, Math.ceil(ctx.measureText(text).width));
  const pillW = Math.max(170, tw + 74);
  const pillH = 74;
  const px = (cv.width - pillW) * 0.5;
  const py = (cv.height - pillH) * 0.5;
  const rad = 37;

  // Rounded dark translucent obsidian pill
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(px + rad, py);
  ctx.lineTo(px + pillW - rad, py);
  ctx.quadraticCurveTo(px + pillW, py, px + pillW, py + rad);
  ctx.lineTo(px + pillW, py + pillH - rad);
  ctx.quadraticCurveTo(px + pillW, py + pillH, px + pillW - rad, py + pillH);
  ctx.lineTo(px + rad, py + pillH);
  ctx.quadraticCurveTo(px, py + pillH, px, py + pillH - rad);
  ctx.lineTo(px, py + rad);
  ctx.quadraticCurveTo(px, py, px + rad, py);
  ctx.closePath();

  ctx.fillStyle = isBot ? 'rgba(24, 10, 16, 0.80)' : 'rgba(9, 12, 20, 0.80)';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = isBot ? 'rgba(255, 74, 92, 0.85)' : accentCss;
  ctx.stroke();

  // Status indicator dot
  ctx.beginPath();
  ctx.arc(px + 30, py + pillH * 0.5, 8, 0, Math.PI * 2);
  ctx.fillStyle = isBot ? '#ff4a5c' : accentCss;
  ctx.fill();

  // Crisp handle text
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, px + 50, py + pillH * 0.5 + 2, pillW - 68);
  ctx.restore();
  return cv;
}

export class GamerIdentityManager {
  constructor(game) {
    this.g = game;
    this.tabId = makeTabId();
    this.peerNames = new Map(); // tabId -> { name, lower, ts }
    this.showTag = store.get(SHOW_KEY, '1') !== '0';
    this.name = '';
    this.sprite = null;
    this.lastSpriteKey = '';
    this._bc = null;
    this._hbTimer = null;

    this._initChannel();
    this._initInitialName();
    this._startHeartbeat();
  }

  _initChannel() {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this._bc = new BroadcastChannel(CHANNEL_NAME);
        this._bc.onmessage = ev => {
          const msg = ev && ev.data;
          if (!msg || msg.tabId === this.tabId) return;
          const now = Date.now();
          if (msg.type === 'claim' || msg.type === 'ping' || msg.type === 'pong') {
            if (msg.name) {
              this.peerNames.set(msg.tabId, { name: msg.name, lower: msg.name.toLowerCase(), ts: now });
            }
            if (msg.type === 'ping' || msg.type === 'who') {
              this._broadcast('pong');
            }
            // If another already-active tab holds our newly opened tab's name, auto-disambiguate ours cleanly
            if (msg.type === 'pong' && msg.name && this.name && msg.name.toLowerCase() === this.name.toLowerCase() && msg.tabId < this.tabId) {
              this._claimUniqueName(this.generateRandomName(), true);
            }
          } else if (msg.type === 'release') {
            this.peerNames.delete(msg.tabId);
          }
        };
        this._bc.postMessage({ type: 'who', tabId: this.tabId });
      }
    } catch (e) {}

    window.addEventListener('beforeunload', () => this._release());
    window.addEventListener('storage', e => {
      if (e.key === ACTIVE_KEY) this._pruneActiveStorage();
    });
  }

  _broadcast(type) {
    try {
      if (this._bc) this._bc.postMessage({ type, tabId: this.tabId, name: this.name });
    } catch (e) {}
  }

  _readActiveMap() {
    const raw = store.getJSON(ACTIVE_KEY, {}) || {};
    const now = Date.now();
    const out = {};
    Object.keys(raw).forEach(tid => {
      const entry = raw[tid];
      if (entry && entry.name && (now - (entry.ts || 0)) < 10000) out[tid] = entry;
    });
    return out;
  }

  _pruneActiveStorage() {
    const map = this._readActiveMap();
    if (this.name) map[this.tabId] = { name: this.name, lower: this.name.toLowerCase(), ts: Date.now() };
    store.setJSON(ACTIVE_KEY, map);
    return map;
  }

  _release() {
    this._broadcast('release');
    try {
      const map = this._readActiveMap();
      delete map[this.tabId];
      store.setJSON(ACTIVE_KEY, map);
    } catch (e) {}
  }

  _startHeartbeat() {
    this._pruneActiveStorage();
    this._broadcast('ping');
    this._hbTimer = setInterval(() => {
      const now = Date.now();
      this.peerNames.forEach((v, k) => { if (now - v.ts > 10000) this.peerNames.delete(k); });
      this._pruneActiveStorage();
      this._broadcast('ping');
    }, 3000);
  }

  _otherActiveLowers() {
    const set = new Set();
    const now = Date.now();
    this.peerNames.forEach((v, tid) => {
      if (tid !== this.tabId && v.lower && now - v.ts < 10000) set.add(v.lower);
    });
    const map = this._readActiveMap();
    Object.keys(map).forEach(tid => {
      if (tid !== this.tabId && map[tid] && map[tid].name) set.add(map[tid].name.toLowerCase());
    });
    return set;
  }

  _localProfileLowers() {
    const arr = store.getJSON(PROFILES_KEY, []) || [];
    const curLow = (this.name || '').toLowerCase();
    const set = new Set();
    arr.forEach(n => {
      const l = String(n || '').toLowerCase();
      if (l && l !== curLow) set.add(l);
    });
    return set;
  }

  _initInitialName() {
    const saved = (store.get(NAME_KEY, '') || '').trim();
    if (saved) {
      const res = this.validate(saved, true);
      if (res.ok) {
        this._claimUniqueName(res.clean, false);
        return;
      }
    }
    this._claimUniqueName(this.generateRandomName(), false);
  }

  generateRandomName() {
    for (let tries = 0; tries < 40; tries++) {
      const pre = PREFIXES[(Math.random() * PREFIXES.length) | 0];
      const num = 10 + ((Math.random() * 989) | 0);
      const cand = `${pre}-${num}`;
      if (this.validate(cand).ok) return cand;
    }
    return 'RIDER-' + String(Date.now()).slice(-4);
  }

  validate(raw, allowSavedSelf = false) {
    const clean = String(raw || '').trim().replace(/\s+/g, '-');
    if (clean.length < 3) return { ok: false, clean, reason: 'At least 3 characters required' };
    if (clean.length > 14) return { ok: false, clean: clean.slice(0, 14), reason: 'Max 14 characters' };
    if (!/^[A-Za-z0-9_-]+$/.test(clean)) return { ok: false, clean, reason: 'Use letters, numbers, - or _ only' };
    const low = clean.toLowerCase();
    if (RESERVED_BOTS.has(low)) return { ok: false, clean, reason: 'Reserved bot / system handle' };
    if (this._otherActiveLowers().has(low)) return { ok: false, clean, reason: 'Active in another open tab' };
    if (!allowSavedSelf && this._localProfileLowers().has(low)) return { ok: false, clean, reason: 'Already claimed by another local profile' };
    return { ok: true, clean, reason: 'Unique handle ready' };
  }

  _claimUniqueName(clean, notify) {
    this.name = clean;
    store.set(NAME_KEY, clean);
    // Keep up to 12 local historical profiles without locking out own current name
    const profs = (store.getJSON(PROFILES_KEY, []) || []).filter(p => String(p).toLowerCase() !== clean.toLowerCase());
    profs.unshift(clean);
    store.setJSON(PROFILES_KEY, profs.slice(0, 12));
    this._pruneActiveStorage();
    this._broadcast('claim');
    this.rebuildPlayerTag();
    this.syncUI();
    if (notify && this.g.ui && this.g.ui.toast) {
      this.g.ui.toast(`Gamer Name: ${clean}`, 'fa-id-badge');
    }
  }

  setName(raw, silent = false) {
    const res = this.validate(raw);
    if (!res.ok) {
      this._setStatusUI(res.reason, false);
      return res;
    }
    this._claimUniqueName(res.clean, !silent);
    this._setStatusUI('Unique handle locked', true);
    return res;
  }

  randomize(notify = true) {
    const next = this.generateRandomName();
    this._claimUniqueName(next, notify);
    this._setStatusUI('Unique handle locked', true);
    return next;
  }

  setShowTag(on) {
    this.showTag = !!on;
    store.set(SHOW_KEY, this.showTag ? '1' : '0');
    this.g.ui && this.g.ui.setActive && this.g.ui.setActive('showNametag', this.showTag ? 'on' : 'off');
    if (this.sprite) this.sprite.visible = this.showTag;
  }

  _setStatusUI(msg, ok) {
    document.querySelectorAll('[data-gamer-status]').forEach(el => {
      el.textContent = msg;
      el.classList.toggle('is-ok', !!ok);
      el.classList.toggle('is-err', !ok);
    });
  }

  syncUI() {
    document.querySelectorAll('[data-gamer-input]').forEach(el => {
      if (document.activeElement !== el) el.value = this.name;
    });
    this.g.ui && this.g.ui.setActive && this.g.ui.setActive('showNametag', this.showTag ? 'on' : 'off');
  }

  /** Build a crisp floating 3D sprite nametag (used for Player, Rival AI, and Tournament Bots). */
  createTagSprite(label, accentCss = '#3d8bff', isBot = false) {
    const cv = drawNametagCanvas(label, accentCss, isBot);
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      fog: false
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(4.6, 1.15, 1);
    sp.renderOrder = 14;
    sp.userData.isNametag = true;
    return sp;
  }

  attachBotTag(root, label, yOffset = 3.2, accentCss = '#ff4a5c') {
    if (!root) return null;
    const old = root.children.find(c => c.userData && c.userData.isNametag);
    if (old) {
      root.remove(old);
      old.material.map && old.material.map.dispose();
      old.material.dispose();
    }
    const sp = this.createTagSprite(label, accentCss, true);
    sp.position.set(0, yOffset, 0);
    root.add(sp);
    return sp;
  }

  _roofHeightForPlayer() {
    const g = this.g;
    if (g.mode === 'balloon') {
      const k = g.vehicleKey();
      if (k === 'balloon') return 11.4;
      if (k === 'blimp') return 5.4;
      return 3.4;
    }
    if (g.mode === 'boat') {
      const k = g.vehicleKey();
      if (k === 'longship') return 8.6;
      if (k === 'catamaran') return 7.8;
      return 2.85;
    }
    const k = g.vehicleKey();
    if (k === 'suv') return 3.25;
    return 2.65;
  }

  rebuildPlayerTag() {
    const g = this.g;
    if (!g || !g.rig || !g.rig.root) return;
    const rider = RIDER_CODES[g.prefs && g.prefs.rider] || RIDER_CODES.cobalt;
    const key = `${this.name}|${rider.a}|${g.mode}|${g.vehicleKey()}`;
    if (this.sprite && this.sprite.parent === g.rig.root && this.lastSpriteKey === key) return;
    if (this.sprite) {
      this.sprite.parent && this.sprite.parent.remove(this.sprite);
      this.sprite.material.map && this.sprite.material.map.dispose();
      this.sprite.material.dispose();
      this.sprite = null;
    }
    this.sprite = this.createTagSprite(this.name || 'RIDER', rider.a, false);
    this.sprite.position.set(0, this._roofHeightForPlayer(), 0);
    g.rig.root.add(this.sprite);
    this.lastSpriteKey = key;
  }

  update() {
    const g = this.g;
    if (!g || !g.rig) return;
    if (!this.sprite || this.sprite.parent !== g.rig.root) this.rebuildPlayerTag();
    if (!this.sprite) return;
    const camView = CAMERA_VIEWS[g.prefs.camera];
    const isHood = camView && camView.id === 'hood';
    const inRun = g.state === 'PLAYING' || g.state === 'PAUSED' || g.state === 'COUNTDOWN';
    this.sprite.visible = Boolean(this.showTag && inRun && !isHood && g.rig.root.visible);
    this.sprite.position.y = this._roofHeightForPlayer();
  }
}
