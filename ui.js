/**
 * =====================================================================
 * VELOZAAR · ui.js
 * Screens + transitions, data-binding, generated lists, event delegation for every
 * data-action, HUD feed (bars · pips · radar · popups), theme sweep, game-over card.
 * =====================================================================
 */
import { MODES, MODE_ORDER, CAMERA_VIEWS, DIFFICULTIES, CARS, CRAFTS, BOATS, PALETTE_RIDER, PALETTE_PASTEL, RIDER_WAYS, RIDER_CODES, FINISHES, GLOWS, ALL_PAINTS, hexToRgbTriplet, store, STORAGE, Vault, rankFor } from './config.js';
import { BIOME_ORDER, BIOMES } from './biomes.js';
import { SEASON_MODES, SEASON_INFO, TIME_MODES, TIME_INFO } from './climate.js';
import { WEAPONS, WEAPON_ORDER } from './arsenal.js';
import { SHOWROOM_PRESETS } from './showroom.js';
import { OdysseyBuilder } from './odyssey.js';
import { TITLES, shareCode, parseCode, circuitFor, dateSeed, weekendMod } from './progress.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const REDUCED = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const SKINS = { obsidian: 'Smoked obsidian', carbon: 'Carbon weave', frost: 'Frosted ice', etched: 'Cyber etched' };
const TRAILS = { off: ['Off', 'fa-ban'], ember: ['Obsidian ember', 'fa-fire'], mercury: ['Liquid mercury', 'fa-droplet'], grid: ['Cyber grid', 'fa-border-all'], petals: ['Petals', 'fa-seedling'], cryo: ['Cryo ice', 'fa-snowflake'] };
const LIVERIES = { none: ['Standard', 'fa-paint-roller'], thermal: ['Thermal forged', 'fa-temperature-high'], pulse: ['Abyssal pulse', 'fa-wave-square'] };
const DRONES = { none: ['None', 'fa-ban', 'No companion'], magnet: ['Magnet drone', 'fa-magnet', 'Pulls diamonds in'], recon: ['Recon drone', 'fa-binoculars', 'Marks hazards ahead'], aegis: ['Aegis drone', 'fa-shield-halved', 'Blocks one hit'], gunner: ['Gunner drone', 'fa-crosshairs', 'Auto-zaps small traffic'] };
const ARCHETYPES = { balanced: ['Balanced', 'fa-scale-balanced', { speed: 0.5, handling: 0.5, recharge: 0.5 }], interceptor: ['Interceptor', 'fa-gauge-high', { speed: 0.72, handling: 0.82, recharge: 0.4 }], cruiser: ['Heavy cruiser', 'fa-truck-monster', { speed: 0.4, handling: 0.45, recharge: 0.9 }], phantom: ['Phantom', 'fa-ghost', { speed: 0.66, handling: 0.6, recharge: 0.62 }] };
const INTROS = { drop: ['Warp drop', 'fa-arrow-down'], burst: ['Tunnel burst', 'fa-burst'], splash: ['Splash / cloud dive', 'fa-water'], ignite: ['Cold-start ignition', 'fa-key'] };
const HORNS = ['Classic horn', 'Train horn', 'Synth chord', 'Cathedral bell'];
const RADIOS = { off: ['Engine and waves', 'fa-volume-low'], synthwave: ['Midnight synthwave', 'fa-wave-square'], lofi: ['Rainy lo-fi vinyl', 'fa-record-vinyl'], gothic: ['Gothic organ and wind', 'fa-church'], pure: ['Pure ambience', 'fa-wind'] };

export class UI {
  constructor() { this.game = null; this.fx = null; this.binds = {}; this.bars = {}; this.last = {}; this.screens = {}; this.current = null; this.busy = false; this.navT = 0; this.lastClick = null; this.hidden = new Set(); this.popLast = ''; this.popT = 0; this.paintSlot = 0; this.paintTab = 'rider'; this._flashT = 0; this.compact = false; }

  /* ============================== boot ============================== */
  init(fx) {
    this.fx = fx; $$('[data-screen]').forEach(el => { this.screens[el.dataset.screen] = el; });
    $$('[data-bind]').forEach(el => { (this.binds[el.dataset.bind] = this.binds[el.dataset.bind] || []).push(el); });
    $$('[data-bar]').forEach(el => { (this.bars[el.dataset.bar] = this.bars[el.dataset.bar] || []).push(el); });
    this.radarEl = $('#radar'); this.radarCtx = this.radarEl && this.radarEl.getContext('2d'); this.popBox = $('#popups'); this.toastBox = $('#toasts'); this.flashEl = $('#fx-flash'); this.speedEl = $('#fx-speed'); this.edgeL = $('#fx-edge-l'); this.edgeR = $('#fx-edge-r');
    document.addEventListener('click', e => this._click(e)); document.addEventListener('input', e => this._input(e)); document.addEventListener('change', e => this._input(e));
    document.addEventListener('pointerdown', e => { this.lastClick = { x: e.clientX, y: e.clientY }; }, true);
    this._buildLists(); this._hudGestures();
    // 3D tilt hosts + wave titles are marked in HTML; prepare writing text now so first paint is not jumpy
    fx.text.prepareAll(document);
  }
  attach(game) {
    this.odyssey = new OdysseyBuilder(game, this);
    this.game = game; const p = game.prefs; this.syncAll();
    const blurVal = p.blur === undefined ? 0 : p.blur;
    const contrastVal = p.contrast === undefined ? 1 : p.contrast;
    document.documentElement.dataset.theme = p.theme; document.documentElement.dataset.skin = p.skin; this.setRiderCode(p.rider, true);
    document.documentElement.style.setProperty('--blur-k', blurVal);
    document.documentElement.style.setProperty('--ui-contrast', contrastVal);
    document.body.dataset.device = p.device; document.body.dataset.mode = game.mode; this.setFxLevel();
    this._syncRanges();
    ['tune-speed', 'tune-handling', 'tune-recharge'].forEach(id => { const el = document.getElementById(id); if (el) el.value = p.garage.tune[id.split('-')[1]]; });
    const pl = $('#plate-input'); if (pl) pl.value = p.garage.plate;
  }

  _syncRanges() {
    const g = this.game; if (!g) return;
    const p = g.prefs, tech = (g.features && g.features.audioPolish && g.features.audioPolish.cfg) || {};
    const blurVal = p.blur === undefined ? 0 : p.blur;
    const contrastVal = p.contrast === undefined ? 1 : p.contrast;
    const fovVal = p.fov === undefined ? 54 : p.fov;
    const hudVal = tech.hudScale === undefined ? 1 : tech.hudScale;
    const musVal = tech.musicVol === undefined ? 0.5 : tech.musicVol;
    const topVal = tech.touchOpacity === undefined ? 0.9 : tech.touchOpacity;
    $$('[data-range="volume"]').forEach(el => { el.value = p.audio.volume; });
    $$('[data-range="blur"]').forEach(el => { el.value = blurVal; });
    $$('[data-range="contrast"]').forEach(el => { el.value = contrastVal; });
    $$('[data-range="fov"]').forEach(el => { el.value = fovVal; });
    $$('[data-range="hudScale"]').forEach(el => { el.value = hudVal; });
    $$('[data-range="musicVol"]').forEach(el => { el.value = musVal; });
    $$('[data-range="touchOpacity"]').forEach(el => { el.value = topVal; });
    this.setBind('valFov', Math.round(fovVal) + '°');
    this.setBind('valBlur', Math.round(blurVal * 100) + '%');
    this.setBind('valContrast', Math.round(contrastVal * 100) + '%');
    this.setBind('valHud', Math.round(hudVal * 100) + '%');
  }
  isFull() { return document.documentElement.dataset.fx === 'full'; }
  setFxLevel() { const g = this.game, full = g && g.perf.fx === 'full' && !REDUCED(); document.documentElement.dataset.fx = full ? 'full' : 'lite'; this.fx && this.fx.cursor.enable(!!(this.fx.cursor.fine)); }
  hideSplash() { const s = $('#splash'); if (!s) return; s.classList.add('is-out'); setTimeout(() => s.remove(), 900); }
  fatal(err) { const f = $('#fatal'); if (!f) return; f.hidden = false; const m = f.querySelector('[data-bind-msg]'); if (m) m.textContent = String(err && err.message || err).slice(0, 240); }

  /* ============================== binding ============================== */
  setBind(k, v) { if (this.last[k] === v) return; this.last[k] = v; const els = this.binds[k]; if (!els) return; els.forEach(el => { el.textContent = v; if (el.dataset.hideEmpty !== undefined) el.hidden = (v === '' || v === 0 || v === '0'); }); }
  setBar(k, v) { const q = Math.round(v * 200) / 200, key = 'bar:' + k; if (this.last[key] === q) return; this.last[key] = q; const els = this.bars[k]; if (els) els.forEach(el => el.style.setProperty('--k', q)); }
  setActive(group, value) { $$(`[data-group="${group}"]`).forEach(el => { const on = el.dataset.value === String(value); el.classList.toggle('is-active', on); el.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }
  setPips(kind, n, lock) { const el = $(`[data-pips="${kind}"]`); if (!el) return; const key = 'pip:' + kind, v = n + ':' + Math.round(lock * 20); if (this.last[key] === v) return; this.last[key] = v; Array.from(el.children).forEach((i, k) => i.classList.toggle('on', k < n)); el.style.setProperty('--lock', lock.toFixed(2)); el.classList.toggle('is-locked', lock > 0); }
  setState(s) { document.body.dataset.state = s; if (this.fx) this.fx.cursor.setPlaying(s === 'PLAYING'); }
  setState2(o) { const b = document.body.classList; b.toggle('is-nitro', !!o.nitro); b.toggle('is-ascend', !!o.ascend); b.toggle('is-tunnel', !!o.enclosed); b.toggle('is-focus', !!o.focus); b.toggle('is-detour', !!o.detour); b.toggle('is-rain', !!o.rain); b.toggle('is-highbeam', !!o.highBeam); }
  setTodIcon(ic) { $$('[data-icon="tod"]').forEach(el => { el.className = 'fa-solid ' + ic; }); }
  setWeaponIcon(ic) { $$('[data-icon="weapon"]').forEach(el => { el.className = 'fa-solid ' + ic; }); }
  setQuality(q) { this.setFxLevel(); document.documentElement.dataset.gfx = q; }
  setDevice(d) { document.body.dataset.device = d; }
  setMuted(m) { $$('[data-icon="audio"]').forEach(el => { const u = el.querySelector('use'); if (u) u.setAttribute('href', m ? '#ico-sound-off' : '#ico-sound-on'); else el.className = 'fa-solid ' + (m ? 'fa-volume-xmark' : 'fa-volume-high'); }); this.setActive('mute', m ? 'on' : 'off'); }
  speedFx(k) { if (this.speedEl) this.speedEl.style.setProperty('--k', Math.min(1, k).toFixed(2)); }
  visor(on) { const v = $('#fx-visor'); if (v) v.classList.toggle('on', !!on); }
  edgePulse(side, k) { const el = side === 'left' ? this.edgeL : this.edgeR; if (!el) return; el.style.setProperty('--k', k); el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); }
  edgeDanger(l, r) { if (this.edgeL) this.edgeL.style.setProperty('--d', l.toFixed(2)); if (this.edgeR) this.edgeR.style.setProperty('--d', r.toFixed(2)); }
  flash(kind) { const f = this.flashEl; if (!f) return; f.dataset.k = kind; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  ripple() { this.fx && this.fx.veil.ripple(); }
  pulseCount() { const c = $('#countdown-n'); if (c) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } }
  hudShow(v) { document.body.classList.toggle('hud-on', !!v); }
  tick(dt) { /* reserved for equalizer etc. */ if (this.game && this.game.audio.level && this._eq) this._eq(this.game.audio.level()); }

  popup(text, kind = 'cyan') {
    if (!this.popBox) return; const now = performance.now(); if (text === this.popLast && now - this.popT < 500) return; this.popLast = text; this.popT = now;
    const el = document.createElement('div'); el.className = 'pop'; el.dataset.k = kind; el.textContent = text; this.popBox.appendChild(el);
    while (this.popBox.children.length > 4) this.popBox.firstChild.remove(); setTimeout(() => el.remove(), 1900);
  }
  toast(text, icon = 'fa-circle-info') { if (!this.toastBox) return; const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = `<i class="fa-solid ${esc(icon)}"></i><span>${esc(text)}</span>`; this.toastBox.appendChild(el); while (this.toastBox.children.length > 3) this.toastBox.firstChild.remove(); setTimeout(() => el.classList.add('out'), 2200); setTimeout(() => el.remove(), 2700); }
  radar(list) {
    const c = this.radarCtx; if (!c) return; const W = this.radarEl.width, H = this.radarEl.height; c.clearRect(0, 0, W, H); const rc = getComputedStyle(document.documentElement).getPropertyValue('--a-rgb').trim() || '61,139,255';
    c.strokeStyle = `rgba(${rc},0.28)`; c.lineWidth = 1; for (let i = 1; i <= 3; i++) { c.beginPath(); c.arc(W / 2, H - 4, (H - 8) * i / 3, Math.PI, 2 * Math.PI); c.stroke(); } c.beginPath(); c.moveTo(W / 2, H - 4); c.lineTo(W / 2, 4); c.stroke();
    list.forEach(([x, d, tag]) => { const ang = Math.PI + (x * 0.5 + 0.5) * Math.PI * 0.9 + Math.PI * 0.05, r = (1 - d) * (H - 10) + 4; const px = W / 2 + Math.cos(ang) * r * (W / H) * 0.5 * 2 * 0.5, py = H - 4 + Math.sin(ang) * r; c.fillStyle = tag === 'oncoming' ? '#ff4d63' : tag === 'same' ? '#39d7ff' : tag === 'traffic' ? `rgba(${rc},0.95)` : '#ffd45a'; c.beginPath(); c.arc(px, py, (tag === 'traffic' || tag === 'same' || tag === 'oncoming') ? 2.2 : 3, 0, 7); c.fill(); });
  }

  /* ============================== screens ============================== */
  async go(next, opts = {}) {
    const prev = this.current;
    const neNow = next && this.screens[next];
    const alreadyShown = prev === next && (!next || (neNow && neNow.classList.contains('is-on')));
    if (alreadyShown && !opts.force) return;
    this.current = next;
    const myT = ++this.navT;
    const fx = this.fx, full = fx && fx.isFull() && !REDUCED();
    const menus = ['device', 'mode', 'garage'];
    const useVeil = full && !opts.quick && !opts.force && ((menus.includes(prev) && (menus.includes(next) || next === null)) || (prev === 'pause' && (menus.includes(next) || next === null)) || (prev === 'gameover' && (menus.includes(next) || next === null)) || (prev === null && menus.includes(next)));
    const pe = prev && prev !== next && this.screens[prev];
    const ne = next && this.screens[next];
    this.busy = true;
    const guard = setTimeout(() => { if (myT === this.navT) this.busy = false; }, 2200);
    try {
      if (useVeil) {
        if (pe) this._leave(pe, true);
        await fx.veil.cover(opts.origin || this.lastClick);
        if (myT !== this.navT) return;
        this._swap(prev, next);
        fx.veil.reveal();
        if (ne) await this._enter(ne, true);
      } else {
        // Cancel any lingering veil if jumping directly (e.g. Game Over popup)
        if (opts.force && fx && fx.veil && fx.veil.on) { fx.veil._show(false); if (fx.veil.blur) fx.veil.blur.style.opacity = 0; }
        if (pe && !opts.force) await this._leave(pe, false);
        if (myT !== this.navT) return;
        this._swap(prev, next);
        if (ne) await this._enter(ne, false);
      }
    } catch (e) {
      console.warn(e);
      if (myT === this.navT) this._swap(prev, next);
    } finally {
      clearTimeout(guard);
      if (myT === this.navT) this.busy = false;
    }
  }
  _clearAnims(el) {
    if (!el) return;
    const p = el.querySelector('.panel'), body = p && p.querySelector('.panel-body');
    if (p) { try { p.getAnimations().forEach(a => a.cancel()); } catch (e) {} p.style.opacity = ''; p.style.transform = ''; }
    if (body) { try { body.getAnimations().forEach(a => a.cancel()); } catch (e) {} body.style.filter = ''; }
  }
  _swap(prev, next) {
    Object.entries(this.screens).forEach(([k, el]) => {
      if (!el) return;
      if (k === next) {
        this._clearAnims(el);
        el.classList.add('is-on');
      } else {
        el.classList.remove('is-on');
        this._clearAnims(el);
      }
    });
    document.body.dataset.screen = next || '';
    if (next && this.screens[next]) {
      const f = $('[data-autofocus]', this.screens[next]);
      if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    }
  }
  _leave(el, strong) {
    const p = el.querySelector('.panel'); if (!p || REDUCED()) return Promise.resolve(); const body = p.querySelector('.panel-body');
    if (body && this.isFull()) body.animate([{ filter: 'blur(0px)' }, { filter: 'blur(10px)' }], { duration: 240, easing: 'ease-in' });
    return p.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: el.dataset.screen === 'pause' || el.dataset.screen === 'gameover' || el.dataset.screen === 'settings' ? 'translateX(36px)' : 'translateY(-8px) scale(1.03)' }], { duration: 240, easing: 'cubic-bezier(.4,0,1,1)' }).finished.catch(() => {});
  }
  async _enter(el, strong) {
    this._clearAnims(el);
    const p = el.querySelector('.panel'), body = p && p.querySelector('.panel-body');
    if (this.fx && this.fx.text) this.fx.text.reset(el);
    const sc = el.querySelector('.screen-scroll'); if (sc) sc.scrollTop = 0;
    if (p && !REDUCED()) {
      const side = el.dataset.screen === 'pause' || el.dataset.screen === 'gameover' || el.dataset.screen === 'settings';
      if (body && this.isFull()) body.animate([{ filter: 'blur(10px)' }, { filter: 'blur(0px)', offset: 0.75 }, { filter: 'blur(0px)' }], { duration: 520, easing: 'ease-out' });
      p.animate([{ opacity: 0, transform: side ? 'translateX(40px)' : 'translateY(18px) scale(.965)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
    if (this.fx && this.fx.scroll) this.fx.scroll.attach(el);
    if (this.fx && this.fx.text) this.fx.text.playIn(el);
  }
  syncAll() {
    const g = this.game, p = g.prefs; this.setActive('quality', p.quality); this.setActive('device', p.device); this.setActive('theme', p.theme); this.setActive('rider', p.rider); this.setActive('skin', p.skin); this.setActive('difficulty', p.difficulty); this.setActive('biome', p.biome); this.setActive('time', p.time); this.setActive('season', p.season); this.setActive('camera', String(p.camera));
    this.setActive('randomize', p.randomize ? 'on' : 'off'); this.setActive('adaptive', p.adaptive ? 'on' : 'off'); this.setActive('zen', p.zen ? 'on' : 'off'); this.setActive('auto', p.auto ? 'on' : 'off'); this.setActive('gyro', p.gyro ? 'on' : 'off'); this.setActive('ghost', p.ghost ? 'on' : 'off'); this.setActive('horn', String(p.hornPreset)); this.setActive('engine', String(p.engineVoice)); this.setActive('radio', p.radio); this.setMuted(p.audio.muted);
    this.setActive('mode', g.mode); this.setBind('cameraName', CAMERA_VIEWS[p.camera].short);
  }

  /* ============================== lists ============================== */
  _tiles(list, group, action, fn, cls = 'tile') { return list.map(([key, ...rest]) => `<button type="button" class="${cls}" data-group="${group}" data-value="${esc(key)}" data-action="${action}" data-arg="${esc(key)}" aria-pressed="false">${fn(key, ...rest)}</button>`).join(''); }
  _fill(name, html) { $$(`[data-list="${name}"]`).forEach(el => { el.innerHTML = html; }); }
  _buildLists() {
    this._fill('biomes', BIOME_ORDER.map(k => { const b = BIOMES[k], sw = b.day; const c = n => '#' + (n & 0xffffff).toString(16).padStart(6, '0'); const lockNote = b.lockedSeason && b.lockedSeason !== 'native' ? ` · Always ${SEASON_INFO[b.lockedSeason]?.name || b.lockedSeason}` : (b.lockedSeason === 'native' ? ' · Submerged' : ''); return `<button type="button" class="tile biome" data-tilt="card" data-group="biome" data-value="${k}" data-action="setBiome" data-arg="${k}" aria-pressed="false" title="${esc(b.tag + lockNote)}"><span class="sw" style="background:linear-gradient(135deg,${c(sw.zenith)},${c(sw.horizon)} 60%,${c(sw.ground)})"></span><i class="fa-solid ${b.icon}"></i><b>${esc(b.name)}</b><small>${esc(b.tag + lockNote)}</small></button>`; }).join(''));
    this._fill('times', TIME_MODES.map(k => `<button type="button" class="seg-b" data-group="time" data-value="${k}" data-action="setTime" data-arg="${k}" title="${esc(TIME_INFO[k].note)}"><i class="fa-solid ${TIME_INFO[k].icon}"></i><span>${k === 'cycle' ? 'Dynamic Cycle' : TIME_INFO[k].name}</span></button>`).join(''));
    this._fill('seasons', SEASON_MODES.map(k => `<button type="button" class="seg-b" data-group="season" data-value="${k}" data-action="setSeason" data-arg="${k}" title="${esc(SEASON_INFO[k].note)}"><i class="fa-solid ${SEASON_INFO[k].icon}"></i><span>${k === 'cycle' ? 'Dynamic Seasons' : SEASON_INFO[k].name}</span></button>`).join(''));
    this._fill('diffs', Object.values(DIFFICULTIES).map(d => `<button type="button" class="seg-b" data-group="difficulty" data-value="${d.key}" data-action="setDifficulty" data-arg="${d.key}"><span>${d.name}</span><small>${d.blurb}</small></button>`).join(''));
    this._fill('cameras', CAMERA_VIEWS.map((c, i) => `<button type="button" class="seg-b" data-group="camera" data-value="${i}" data-action="setCamera" data-arg="${i}"><i class="fa-solid ${c.icon}"></i><span>${c.short}</span></button>`).join(''));
    this._fill('riders', Object.values(RIDER_CODES).map(r => `<button type="button" class="chip-rider" data-group="rider" data-value="${r.key}" data-action="setRider" data-arg="${r.key}" aria-label="${r.name}" title="${r.name}: ${r.note}" style="--ra:${r.a};--rb:${r.b}"><i></i><span>${r.name}</span></button>`).join(''));
    this._fill('skins', Object.entries(SKINS).map(([k, n]) => `<button type="button" class="seg-b" data-group="skin" data-value="${k}" data-action="setSkin" data-arg="${k}"><span>${n}</span></button>`).join(''));
    this._fill('ways', RIDER_WAYS.map((w, i) => { const hs = w.keys.map(k => ALL_PAINTS.find(p => p.key === k).css); return `<button type="button" class="tile way" data-tilt="card" data-action="applyWay" data-arg="${i}"><span class="dots">${hs.map(h => `<i style="background:${h}"></i>`).join('')}</span><b>${w.name}</b></button>`; }).join(''));
    this._fill('finishes', Object.values(FINISHES).map(f => `<button type="button" class="seg-b" data-group="finish" data-value="${f.key}" data-action="setFinish" data-arg="${f.key}"><span>${f.name}</span></button>`).join(''));
    this._fill('glows', Object.values(GLOWS).map(g => `<button type="button" class="dot-b" data-group="glow" data-value="${g.key}" data-action="setGlow" data-arg="${g.key}" aria-label="${g.name}" title="${g.name}" style="--c:${g.css}"></button>`).join(''));
    this._fill('beams', [['flood', 'Wide flood'], ['razor', 'Razor slits'], ['cross', 'Gothic cross-flare'], ['scan', 'Cyber scanner']].map(([k, n]) => `<button type="button" class="seg-b" data-group="beam" data-value="${k}" data-action="setBeam" data-arg="${k}"><span>${n}</span></button>`).join(''));
    this._fill('trails', Object.entries(TRAILS).map(([k, [n, ic]]) => `<button type="button" class="seg-b" data-group="trail" data-value="${k}" data-action="setTrail" data-arg="${k}"><i class="fa-solid ${ic}"></i><span>${n}</span></button>`).join(''));
    this._fill('liveries', Object.entries(LIVERIES).map(([k, [n, ic]]) => `<button type="button" class="seg-b" data-group="livery" data-value="${k}" data-action="setLivery" data-arg="${k}"><i class="fa-solid ${ic}"></i><span>${n}</span></button>`).join(''));
    this._fill('drones', Object.entries(DRONES).map(([k, [n, ic, d]]) => `<button type="button" class="tile mini" data-tilt="card" data-group="drone" data-value="${k}" data-action="setDrone" data-arg="${k}"><i class="fa-solid ${ic}"></i><b>${n}</b><small>${d}</small></button>`).join(''));
    this._fill('archetypes', Object.entries(ARCHETYPES).map(([k, [n, ic]]) => `<button type="button" class="seg-b" data-group="archetype" data-value="${k}" data-action="setArchetype" data-arg="${k}"><i class="fa-solid ${ic}"></i><span>${n}</span></button>`).join(''));
    this._fill('weapons', WEAPON_ORDER.map(k => { const w = WEAPONS[k]; return `<button type="button" class="tile mini" data-tilt="card" data-group="weapon" data-value="${k}" data-action="setWeapon" data-arg="${k}"><i class="fa-solid ${w.icon}"></i><b>${w.name}</b><small>${w.note}</small></button>`; }).join(''));
    this._fill('intros', Object.entries(INTROS).map(([k, [n, ic]]) => `<button type="button" class="seg-b" data-group="intro" data-value="${k}" data-action="setIntro" data-arg="${k}"><i class="fa-solid ${ic}"></i><span>${n}</span></button>`).join(''));
    this._fill('presets', Object.entries(SHOWROOM_PRESETS).map(([k, p]) => `<button type="button" class="seg-b" data-group="preset" data-value="${k}" data-action="setPreset" data-arg="${k}"><span>${p.name}</span></button>`).join(''));
    this._fill('horns', HORNS.map((n, i) => `<button type="button" class="seg-b" data-group="horn" data-value="${i + 1}" data-action="setHorn" data-arg="${i + 1}"><span>${n}</span></button>`).join(''));
    this._fill('radios', Object.entries(RADIOS).map(([k, [n, ic]]) => `<button type="button" class="seg-b" data-group="radio" data-value="${k}" data-action="setRadio" data-arg="${k}"><i class="fa-solid ${ic}"></i><span>${n}</span></button>`).join(''));
    this._fill('slots', [1, 2, 3, 4].map(n => `<div class="slot"><span>Slot ${n}</span><button type="button" class="btn-s" data-action="slotLoad" data-arg="${n}">Load</button><button type="button" class="btn-s" data-action="slotSave" data-arg="${n}">Save</button></div>`).join(''));
  }

  /** screens that depend on the game's current selections */
  refreshMode() {
    const g = this.game, p = g.progress, R = p.records, c = p.career; if (!g) return; this.syncAll();
    this.setBind('best', R.highScore.toLocaleString()); this.setBind('bestTime', this._fmt(R.bestTime)); this.setBind('vault', g.totalCredits); this.setBind('title', p.title());
    this.setBind('c_runs', c.runs); this.setBind('c_dist', (c.dist / 1000).toFixed(1) + ' km'); this.setBind('c_dia', c.diamonds); this.setBind('c_best', c.bestCombo); this.setBind('c_time', Math.floor(c.time / 60) + ' min');
    const saved = store.getJSON(STORAGE.session, null), sb = $('#saved-banner'); if (sb) { sb.hidden = !saved; if (saved) { this.setBind('savedScore', (saved.score || 0).toLocaleString()); this.setBind('savedTime', this._fmt(saved.runTime || 0)); } }
    const cir = p.circuit(), wk = weekendMod(); this.setBind('circuitCode', cir.code); this.setBind('circuitInfo', `${BIOMES[cir.biome].name}, ${SEASON_INFO[cir.season].name}, ${TIME_INFO[cir.time].name}, ${MODES[cir.mode].short}`); this.setBind('weekend', wk ? `${wk.name}: ${wk.note}` : '');
    const bl = $('#bounty-list'); if (bl) bl.innerHTML = p.daily.list.map(b => `<li class="${b.done ? 'done' : ''}"><span>${esc(b.text)}</span><b>${b.done ? 'Done' : Math.min(b.have, b.n) + '/' + b.n}</b><i class="fa-solid fa-gem"></i>${b.reward}</li>`).join('');
    const tl = $('#title-list'); if (tl) tl.innerHTML = TITLES.map(t => `<li class="${p.unlocked.has(t.id) ? 'got' : ''}"><i class="fa-solid ${p.unlocked.has(t.id) ? 'fa-circle-check' : 'fa-lock'}"></i>${esc(t.name)}</li>`).join('');
    $$('[data-mode-card]').forEach(el => el.classList.toggle('is-active', el.dataset.modeCard === g.mode)); document.body.dataset.mode = g.mode;
    if (this.odyssey) this.odyssey.render();
  }
  _fmt(s) { return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }

  refreshStudio() {
    const g = this.game; if (!g) return; const mode = g.mode, M = MODES[mode], gr = g.prefs.garage; document.body.dataset.mode = mode; this.syncAll();
    this.setBind('studioTitle', mode === 'car' ? 'Build your ride' : mode === 'boat' ? 'Outfit your boat' : 'Rig your craft'); this.setBind('launchLabel', M.verb); this.setBind('modeName', M.name);
    const table = mode === 'car' ? CARS : mode === 'boat' ? BOATS : CRAFTS, sel = g.vehicleKey();
    this._fill('vehicles', Object.values(table).map(v => `<button type="button" class="tile veh" data-tilt="card" data-group="vehicle" data-value="${v.key}" data-action="setVehicle" data-arg="${v.key}" aria-pressed="false"><i class="fa-solid ${v.icon}"></i><b>${esc(v.name)}</b><small>${esc(v.sub)}</small><span class="chip-s">${v.style === 'smooth' ? 'Smooth' : 'Edgy'}</span></button>`).join(''));
    this.setActive('vehicle', sel); const v = table[sel]; this.setBind('vName', v.name); this.setBind('vKlass', v.klass); this.setBind('vDesc', v.desc); this.setBind('vPerk', v.perk); this.setBind('vSpeed', v.speed); this.setBind('vHandling', v.handling); this.setBind('vPower', v.power); this.setBind('vStyle', (v.style === 'smooth' ? 'Smooth shell' : 'Edgy shell'));
    this.setBar('st_speed', v.bars.speed); this.setBar('st_handling', v.bars.handling); this.setBar('st_accel', v.bars.accel);
    this._renderPaint(); this.setActive('finish', gr.finish); this.setActive('glow', gr.glow); this.setActive('beam', gr.beam); this.setActive('trail', gr.trail); this.setActive('livery', gr.livery); this.setActive('drone', gr.drone); this.setActive('archetype', gr.archetype); this.setActive('weapon', gr.weapon); this.setActive('intro', gr.intro); this.setActive('preset', g.showroom ? g.showroom.preset : 'midnight');
    this.setBind('tuneBudget', Math.round((gr.tune.speed + gr.tune.handling + gr.tune.recharge) / 1.65 * 100) + '%');
    $$('[data-fleet]').forEach(el => { el.hidden = false; });
  }
  _renderPaint() {
    const g = this.game, keys = g.paintKeys; this.setBind('slotName', ['Body', 'Stripes', 'Accent'][this.paintSlot]);
    this._fill('slotsPaint', keys.map((k, i) => { const p = ALL_PAINTS.find(x => x.key === k) || PALETTE_RIDER[0]; return `<button type="button" class="slot-b ${i === this.paintSlot ? 'is-active' : ''}" data-action="paintSlot" data-arg="${i}"><i style="background:${p.css}"></i><span>${['Body', 'Stripes', 'Accent'][i]}</span></button>`; }).join(''));
    const pal = this.paintTab === 'rider' ? PALETTE_RIDER : PALETTE_PASTEL, cur = keys[this.paintSlot];
    this._fill('paints', pal.map(p => `<button type="button" class="swatch ${p.key === cur ? 'is-active' : ''}" data-action="pickPaint" data-arg="${p.key}" aria-label="${esc(p.name)}" title="${esc(p.name)}" style="--c:${p.css}"></button>`).join('')); this.setActive('paintTab', this.paintTab);
  }

  /* ============================== game over ============================== */
  showGameOver(d = {}) {
    const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
    const rank = d.rank || { tag: 'D', title: 'Fresh tyres' };
    const set = (k, v) => this.setBind(k, v);
    set('fScore', num(d.score).toLocaleString()); set('fTime', this._fmt(num(d.time))); set('fBlasts', num(d.kills)); set('fCredits', num(d.credits)); set('fDist', num(d.dist) + ' m'); set('fCombo', '×' + num(d.combo)); set('fBest', num(d.best).toLocaleString()); set('fBestTime', this._fmt(num(d.bestTime))); set('fRank', rank.tag || 'D'); set('fRankTitle', rank.title || 'Fresh tyres'); set('fTitle', d.title || 'Fresh Tyres'); set('fParry', num(d.parries)); set('fNear', num(d.near));
    const b = $('#go-badges'); if (b) { const items = []; if (d.newBest) items.push('<span class="badge gold"><i class="fa-solid fa-trophy"></i>New best score</span>'); if (d.newBestTime) items.push('<span class="badge"><i class="fa-solid fa-stopwatch"></i>Longest run</span>'); if (d.scrap) items.push(`<span class="badge"><i class="fa-solid fa-recycle"></i>Scrap +${d.scrap} diamonds</span>`); if (d.wager > 0) items.push(`<span class="badge gold"><i class="fa-solid fa-dice"></i>Wager won +${d.wager}</span>`); else if (d.wager < 0) items.push(`<span class="badge"><i class="fa-solid fa-dice"></i>Wager lost</span>`); if (d.circuitBonus) items.push(`<span class="badge gold"><i class="fa-solid fa-moon"></i>Nightly circuit +${d.circuitBonus}</span>`); (d.newTitles || []).forEach(t => items.push(`<span class="badge gold"><i class="fa-solid fa-crown"></i>${esc(t)}</span>`)); b.innerHTML = items.join(''); }
    const rv = $('#revive-btn'); if (rv) { rv.disabled = !d.canRevive; this.setBind('reviveCost', num(d.reviveCost || 5)); this.setBind('vault', num(d.vault)); }
    const t = $('#go-title');
    if (t) {
      const T = d.newBest ? 'New best' : rank.tag === 'S' ? 'Road legend' : 'Voxel impact';
      t.textContent = T; delete t.dataset.fx;
      try { this.fx && this.fx.text && this.fx.text.prepare(t); } catch (e) {}
    }
  }

  /* ============================== theme ============================== */
  async setTheme(theme, ev) {
    const g = this.game, root = document.documentElement; if (root.dataset.theme === theme) return;
    const apply = () => { root.dataset.theme = theme; g.prefs.theme = theme; g.save(); this.setActive('theme', theme); const m = $('meta[name="theme-color"]'); if (m) m.content = theme === 'dark' ? '#090a0f' : '#eef2f8'; };
    if (REDUCED() || !this.isFull()) { apply(); return; }
    let front = document.getElementById('theme-blur-front');
    if (!front) { front = document.createElement('div'); front.id = 'theme-blur-front'; front.setAttribute('aria-hidden', 'true'); document.body.appendChild(front); }
    const runBlurFrontier = (dur = 920) => {
      try { front.getAnimations().forEach(a => a.cancel()); } catch (e) {}
      front.classList.add('is-on');
      const anim = front.animate(
        [
          { maskPosition: '100% 100%', webkitMaskPosition: '100% 100%', opacity: 0.96 },
          { maskPosition: '48% 48%', webkitMaskPosition: '48% 48%', opacity: 1, offset: 0.5 },
          { maskPosition: '0% 0%', webkitMaskPosition: '0% 0%', opacity: 0 }
        ],
        { duration: dur, easing: 'cubic-bezier(.32,0,.18,1)', fill: 'forwards' }
      );
      anim.finished.catch(() => {}).finally(() => front.classList.remove('is-on'));
      setTimeout(() => front.classList.remove('is-on'), dur + 140);
    };
    if (document.startViewTransition) {
      try {
        const vt = document.startViewTransition(apply);
        await vt.ready;
        runBlurFrontier(920);
        root.animate(
          { maskPosition: ['100% 100%', '0% 0%'], webkitMaskPosition: ['100% 100%', '0% 0%'] },
          { duration: 920, easing: 'cubic-bezier(.32,0,.18,1)', pseudoElement: '::view-transition-new(root)', fill: 'forwards' }
        );
        return;
      } catch (e) { apply(); return; }
    }
    runBlurFrontier(920);
    this.fx.veil.sweep(theme === 'light' ? '238,242,248' : '5,7,11', apply);
  }
  toggleTheme() { this.setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); }
  setRiderCode(key, silent) { const r = RIDER_CODES[key] || RIDER_CODES.cobalt, root = document.documentElement; root.dataset.rider = r.key; root.style.setProperty('--a', r.a); root.style.setProperty('--b', r.b); root.style.setProperty('--a-rgb', hexToRgbTriplet(r.a)); root.style.setProperty('--b-rgb', hexToRgbTriplet(r.b)); if (!silent) { this.game.prefs.rider = key; this.game.save(); this.setActive('rider', key); this.game.showroom && this.game.showroom.refresh(); this.game.features && this.game.features.identity && this.game.features.identity.rebuildPlayerTag(); } this.setActive('rider', key); }
  setSkin(k) { document.documentElement.dataset.skin = k; this.game.prefs.skin = k; this.game.save(); this.setActive('skin', k); }

  /* ============================== HUD gestures ============================== */
  _hudGestures() {
    let sy = null; const top = $('.hud-top'); if (top) { top.addEventListener('touchstart', e => { sy = e.touches[0].clientY; }, { passive: true }); top.addEventListener('touchend', e => { if (sy !== null && sy - e.changedTouches[0].clientY > 38) this.toggleZen(true); else if (sy !== null && e.changedTouches[0].clientY - sy > 38) this.toggleZen(false); sy = null; }, { passive: true }); }
  }
  hudWheel(dy) { if (Math.abs(dy) < 4) return; const c = dy > 0; if (c !== this.compact) { this.compact = c; document.body.classList.toggle('hud-compact', c); } }
  toggleZen(on) { document.body.classList.toggle('hud-zen', on); this.toast(on ? 'Zen HUD on' : 'Zen HUD off', 'fa-eye-slash'); }
  hidePanel(k) { this.hidden.add(k); const el = $(`[data-panel="${k}"]`); el && el.classList.add('is-hidden'); document.body.classList.add('has-hidden'); }
  unhideAll() { this.hidden.clear(); $$('[data-panel].is-hidden').forEach(e => e.classList.remove('is-hidden')); document.body.classList.remove('has-hidden', 'hud-zen'); }

  /* ============================== events ============================== */
  _input(e) {
    const t = e.target, g = this.game; if (!g) return;
    if (t.matches('[data-range="volume"]')) { g.setVolume(parseFloat(t.value)); this._syncRanges(); }
    else if (t.matches('[data-range="blur"]')) { g.prefs.blurUserSet = true; g.setBlur(parseFloat(t.value)); this._syncRanges(); }
    else if (t.matches('[data-range="contrast"]')) { g.setContrast(parseFloat(t.value)); this._syncRanges(); }
    else if (t.matches('[data-range="fov"]')) { g.setFov(parseFloat(t.value)); this._syncRanges(); }
    else if (t.matches('[data-range="hudScale"]')) { g.features && g.features.audioPolish && g.features.audioPolish.setOpt('hudScale', parseFloat(t.value)); this._syncRanges(); }
    else if (t.matches('[data-range="musicVol"]')) { g.features && g.features.audioPolish && g.features.audioPolish.setOpt('musicVol', parseFloat(t.value)); this._syncRanges(); }
    else if (t.matches('[data-range="touchOpacity"]')) { g.features && g.features.audioPolish && g.features.audioPolish.setOpt('touchOpacity', parseFloat(t.value)); this._syncRanges(); }
    else if (t.dataset.tune) this._tune(t.dataset.tune, parseFloat(t.value));
    else if (t.id === 'plate-input') { t.value = t.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); g.prefs.garage.plate = t.value; g.save(); clearTimeout(this._pt); this._pt = setTimeout(() => { g.applyPlate(); g.showroom && g.showroom.refresh(); }, 250); }
    else if (t.id === 'code-input') { t.value = t.value.toUpperCase(); }
  }
  _tune(k, v) {
    const g = this.game, t = g.prefs.garage.tune; t[k] = v; const sum = t.speed + t.handling + t.recharge, cap = 1.65;
    if (sum > cap) { const others = ['speed', 'handling', 'recharge'].filter(x => x !== k), o = others.reduce((a, x) => a + t[x], 0), f = Math.max(0, (cap - v) / (o || 1)); others.forEach(x => { t[x] = +(t[x] * f).toFixed(3); const el = document.getElementById('tune-' + x); if (el) el.value = t[x]; }); }
    g.prefs.garage.archetype = 'custom'; this.setActive('archetype', 'custom'); g.save(); this.setBind('tuneBudget', Math.round((t.speed + t.handling + t.recharge) / cap * 100) + '%');
  }
  _click(e) {
    const el = e.target.closest && e.target.closest('[data-action]'); if (!el || !this.game) return; const act = this.actions[el.dataset.action]; if (!act) return;
    if (this.busy && el.dataset.nav !== undefined) return; e.preventDefault(); const g = this.game; g.audio.init(); if (!el.dataset.silent) g.audio.playUITap(); act.call(this, el.dataset.arg, el, e);
  }
}

/* ======================================================================== */
/*  ACTIONS (data-action → behaviour)                                        */
/* ======================================================================== */
UI.prototype.actions = {
  chooseDevice(a) { this.game.chooseDevice(a); }, goMode() { this.game.audio.init(); this.game.goMode(); }, quickPlay() { this.game.audio.init(); this.game.launch(); }, chooseMode(a) { this.game.chooseMode(a); }, backDevice() { this.game.goDevice(); }, backMode() { this.game.goMode(); }, launch() { this.game.launch(); },
  openSettings() {
    if (this.current === 'settings') { this.actions.closeSettings.call(this); return; }
    this._settingsReturn = { screen: this.current, wasPlaying: this.game.state === 'PLAYING' };
    if (this.game.state === 'PLAYING') { this.game.state = 'PAUSED'; this.setState('PAUSED'); this.game.audio.stopEngineSound(); }
    this.syncAll(); this._syncRanges();
    this.game.features && this.game.features.uiExt && this.game.features.uiExt.refreshAll();
    this.go('settings', { quick: true });
  },
  closeSettings() {
    const ret = this._settingsReturn || { screen: 'mode', wasPlaying: false };
    this._settingsReturn = null;
    if (ret.wasPlaying) { this.game.resume(); }
    else { this.go(ret.screen || 'mode', { quick: true }); }
  },
  launchCircuit() { const c = this.game.progress.circuit(); this.game.circuitSeed = c.seed; this.game.mode = c.mode; this.game.modeCfg = MODES[c.mode]; this.game.launch({ circuit: true }); },
  resumeSaved() { if (!this.game.resumeSavedSession()) this.toast('No saved run', 'fa-circle-info'); }, discardSaved() { this.game.clearSavedSession(); this.refreshMode(); },
  pause() { this.game.pause(); }, resume() { this.game.resume(); }, restart() { this.game.restart(); }, saveLeave() { this.game.saveLeave(); }, toStudio() { this.game.toStudio(); }, revive() { this.game.revive(); }, respawn() { this.game.respawn(); },
  setQuality(a) { this.game.setQuality(a); }, setTheme(a, el, e) { this.setTheme(a, e); }, toggleTheme() { this.toggleTheme(); }, setRider(a) { this.setRiderCode(a); }, setSkin(a) { this.setSkin(a); },
  setDifficulty(a) { this.game.setDifficulty(a); },
  setBiome(a) {
    if (this.current === 'mode' && this.odyssey && this.odyssey.isEnabled() && a !== 'tour') { this.odyssey.assignBiome(a); return; }
    if (a !== 'tour' && this.odyssey && this.odyssey.isEnabled()) { this.odyssey.setEnabled(false); }
    this.game.setBiome(a);
  },
  toggleOdyssey() { if (this.odyssey) this.odyssey.setEnabled(!this.odyssey.isEnabled()); },
  odysseySlot(a) { if (this.odyssey) this.odyssey.selectSlot(+a); },
  odysseyShuffle() { if (this.odyssey) this.odyssey.shuffle(); },
  odysseyDefault() { if (this.odyssey) this.odyssey.resetDefault(); },
  srAngle(a) {
    const s = this.game.showroom; if (!s) return;
    const map = { '34': [0.66, 0.22], front: [0, 0.16], side: [1.57, 0.16], top: [0, 1.02] };
    if (a === 'spin') s.toggleSpin(); else if (map[a]) s.setAngle(map[a][0], map[a][1]);
  },
  setTime(a) { this.game.setTimeMode(a); },
  setSeason(a) {
    this.game.setSeason(a);
    const b = this.game.world && this.game.world.biome;
    if (b && b.lockedSeason && a !== 'native' && a !== b.lockedSeason) {
      const lockLabel = b.lockedSeason === 'native' ? 'its native submerged climate' : (SEASON_INFO[b.lockedSeason]?.name || b.lockedSeason);
      this.toast(`${b.name} is always ${lockLabel} — selection applies to dynamic worlds`, 'fa-lock');
    }
  },
  setCamera(a) { this.game.setCamera(+a); },
  livingWorld() { this.game.setBiome('tour'); this.game.setTimeMode('cycle'); this.game.setSeason('cycle'); this.toast('Living world: tour, day cycle and seasons on', 'fa-earth-asia'); },
  toggle(a) { const g = this.game, p = g.prefs; p[a] = !p[a]; if (a === 'gyro') g.input.setGyro(p.gyro).then(ok => { if (!ok) { p.gyro = false; this.setActive('gyro', 'off'); this.toast('Gyro unavailable', 'fa-triangle-exclamation'); } }); g.save(); this.setActive(a, p[a] ? 'on' : 'off'); },
  toggleWager() { const g = this.game; g.wagerOn = !g.wagerOn; this.setActive('wager', g.wagerOn ? 'on' : 'off'); this.toast(g.wagerOn ? 'Wager: 5 diamonds, win 15 at 3000 points' : 'Wager off', 'fa-dice'); },
  toggleMute() { this.game.toggleMute(); }, setHorn(a) { const g = this.game; g.prefs.hornPreset = +a; g.audio.hornPreset = +a; g.save(); this.setActive('horn', a); g.audio.playHorn(g.mode, +a); },
  setEngine(a) { const g = this.game; g.prefs.engineVoice = +a; g.audio.engineVoice = +a; g.save(); this.setActive('engine', a); }, setRadio(a) { const g = this.game; g.prefs.radio = a; g.save(); this.setActive('radio', a); g.audio.setRadio && g.audio.setRadio(a); },
  fullscreen() { const d = document, r = d.documentElement; if (!d.fullscreenElement) (r.requestFullscreen || r.webkitRequestFullscreen || (() => {})).call(r); else (d.exitFullscreen || d.webkitExitFullscreen || (() => {})).call(d); },
  photo() { const g = this.game; g.renderer.render(g.scene, g.camera); g.canvas.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `velozaar-${Math.floor(g.score)}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); this.toast('Snapshot saved', 'fa-camera'); }); },
  share() { const g = this.game, t = `I scored ${Math.floor(g.score).toLocaleString()} on Velozaar. Can you beat it? ${location.origin}`; if (navigator.share) navigator.share({ title: 'Velozaar', text: t }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => this.toast('Copied to clipboard', 'fa-copy')); },
  hidePanel(a) { this.hidePanel(a); }, unhide() { this.unhideAll(); },
  loadCode() { const el = $('#code-input'), seed = parseCode(el && el.value); if (!seed) { this.toast('That code is not valid', 'fa-triangle-exclamation'); return; } const c = circuitFor(seed); this.game.circuitSeed = seed; this.game.mode = c.mode; this.game.modeCfg = MODES[c.mode]; this.toast('Seed loaded: ' + c.code, 'fa-key'); this.game.launch({ circuit: true }); },
  /* garage */
  setVehicle(a) { const g = this.game, k = g.mode === 'car' ? 'car' : g.mode === 'boat' ? 'boat' : 'balloon'; g.setGarage({ [k]: a }); this.refreshStudio(); },
  paintSlot(a) { this.paintSlot = +a; this._renderPaint(); }, paintTab(a) { this.paintTab = a; this._renderPaint(); },
  pickPaint(a) { const g = this.game, p = g.prefs.garage.paint.slice(); p[this.paintSlot] = a; g.setGarage({ paint: p }); this._renderPaint(); },
  applyWay(a) { const w = RIDER_WAYS[+a]; this.game.setGarage({ paint: w.keys.slice() }); this._renderPaint(); },
  setFinish(a) { this.game.setGarage({ finish: a }); this.setActive('finish', a); }, setGlow(a) { this.game.setGarage({ glow: a }); this.setActive('glow', a); }, setBeam(a) { this.game.setGarage({ beam: a }); this.setActive('beam', a); },
  setTrail(a) { this.game.setGarage({ trail: a }); this.setActive('trail', a); }, setLivery(a) { this.game.setGarage({ livery: a }); this.setActive('livery', a); },
  setDrone(a) { this.game.setGarage({ drone: a }); this.game.arsenal.setDrone(a); this.setActive('drone', a); }, setWeapon(a) { this.game.setGarage({ weapon: a }); this.game.arsenal.weapon = a; this.setActive('weapon', a); }, setIntro(a) { this.game.setGarage({ intro: a }); this.setActive('intro', a); },
  setArchetype(a) { const A = ARCHETYPES[a]; if (!A) return; this.game.setGarage({ archetype: a, tune: { ...A[2] } }); ['speed', 'handling', 'recharge'].forEach(k => { const el = document.getElementById('tune-' + k); if (el) el.value = A[2][k]; }); this.refreshStudio(); },
  setPreset(a) { const g = this.game; g.showroom && g.showroom.setPreset(a); }, testHorn() { this.game.showroom && this.game.showroom.testHorn(); }, testBlaster() { this.game.showroom && this.game.showroom.testBlaster(); },
  toggleDyno() { const s = this.game.showroom; if (s) s.setDyno(!s.dyno); },
  slotSave(a) { const g = this.game; g.prefs.fleet = g.prefs.fleet || {}; g.prefs.fleet[a] = JSON.parse(JSON.stringify({ mode: g.mode, garage: g.prefs.garage })); g.save(); this.toast('Saved to slot ' + a, 'fa-floppy-disk'); },
  slotLoad(a) { const g = this.game, s = g.prefs.fleet && g.prefs.fleet[a]; if (!s) { this.toast('Slot ' + a + ' is empty', 'fa-circle-info'); return; } g.prefs.garage = Object.assign(g.prefs.garage, JSON.parse(JSON.stringify(s.garage))); g.applyGarage(true); g.arsenal.setDrone(g.prefs.garage.drone); g.save(); this.refreshStudio(); this.toast('Loaded slot ' + a, 'fa-folder-open'); },
  cycleCamera() { this.game.cycleCamera(); },
  retry() { location.reload(); }
};
