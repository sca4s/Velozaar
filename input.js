/**
 * =====================================================================
 * VELOZAAR · input.js
 * One normalised input state per frame from: keyboard · on-screen touch holds ·
 * thumb-swipe steering · two-finger horn tap · optional gyro tilt · gamepad.
 * All original shortcuts are kept; new ones are additive.
 * =====================================================================
 */
const dead = (v, z = 0.18) => (Math.abs(v) < z ? 0 : (v - Math.sign(v) * z) / (1 - z));

export class Input {
  constructor(game) {
    this.g = game; this.keys = {}; this.touch = {}; this.pressedOnce = new Set(); this.pad = { connected: false, prev: {} };
    this.swipe = 0; this.swipeTarget = null; this.gyro = false; this.gyroVal = 0; this.hornHeldT = 0; this.lastFire = 0; this.lastUp = 0; this.doubleUp = false;
    this._bind();
  }
  _bind() {
    const kd = e => this._key(e, true), ku = e => this._key(e, false);
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    window.addEventListener('blur', () => { this.keys = {}; this.touch = {}; });
    // touch / mouse holds on any element with data-hold="left|right|up|down|fire|nitro|horn|weapon|blink|nova|focus"
    const down = e => { const el = e.target.closest && e.target.closest('[data-hold]'); if (!el) return; e.preventDefault(); const k = el.dataset.hold; this.touch[k] = true; el.classList.add('is-held'); if (['weapon', 'blink', 'nova', 'focus', 'visor'].includes(k)) this.pressedOnce.add(k); this.g.audio && this.g.audio.init(); };
    const up = e => { document.querySelectorAll('[data-hold].is-held').forEach(el => { if (!e.touches || !Array.from(e.touches).some(t => document.elementFromPoint(t.clientX, t.clientY) === el)) { this.touch[el.dataset.hold] = false; el.classList.remove('is-held'); } }); };
    document.addEventListener('touchstart', down, { passive: false }); document.addEventListener('touchend', up); document.addEventListener('touchcancel', up);
    document.addEventListener('mousedown', down); document.addEventListener('mouseup', up);
    // swipe steering + two-finger horn on the play field
    const cv = this.g.canvas; let sx = null, sp = 0;
    cv.addEventListener('touchstart', e => { if (this.g.state !== 'PLAYING') return; if (e.touches.length >= 2) { this.pressedOnce.add('horn'); return; } sx = e.touches[0].clientX; sp = this.g.px; }, { passive: true });
    cv.addEventListener('touchmove', e => { if (sx === null || this.g.state !== 'PLAYING' || e.touches.length !== 1) return; const w = window.innerWidth || 1; this.swipeTarget = Math.max(-23, Math.min(23, sp + (e.touches[0].clientX - sx) / w * 60)); }, { passive: true });
    cv.addEventListener('touchend', () => { sx = null; this.swipeTarget = null; }, { passive: true });
    window.addEventListener('wheel', e => { if (this.g.state === 'PLAYING' && this.g.ui && this.g.ui.hudWheel) this.g.ui.hudWheel(e.deltaY); }, { passive: true });
    window.addEventListener('gamepadconnected', () => { this.pad.connected = true; this.g.ui && this.g.ui.toast && this.g.ui.toast('Gamepad connected', 'fa-gamepad'); });
    window.addEventListener('gamepaddisconnected', () => { this.pad.connected = false; });
    window.addEventListener('deviceorientation', e => { if (!this.gyro || e.gamma === null) return; const land = window.innerWidth > window.innerHeight; this.gyroVal = Math.max(-1, Math.min(1, (land ? e.beta : e.gamma) / 28)); });
  }
  async setGyro(on) {
    if (!on) { this.gyro = false; return false; }
    try { if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') return false; } this.gyro = true; return true; } catch (e) { return false; }
  }
  _key(e, isDown) {
    const g = this.g, k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.target && /input|textarea|select/i.test(e.target.tagName) && !(e.target.type === 'range')) { return; }
    if (e.target && e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
    const playing = g.state === 'PLAYING';
    if (isDown && !e.repeat) {
      this._edge(k, e);
    }
    const map = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ' ': 'fire', Shift: 'nitro', h: 'horn' };
    const name = map[k]; if (!name) return;
    if (name === 'horn' && !playing && isDown) return;     // outside a run H still means "unhide HUD"
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k) && (playing || g.state === 'GAMEOVER')) e.preventDefault();
    if (isDown && name === 'up' && !e.repeat) { const now = performance.now(); this.doubleUp = now - this.lastUp < 260; this.lastUp = now; if (this.doubleUp && playing) this.pressedOnce.add('blink'); }
    this.keys[name] = isDown;
  }
  /** one-shot shortcuts (original ones preserved) */
  _edge(k, e) {
    const g = this.g, s = g.state;
    if (k === 'p' || k === 'Escape') { g.togglePause(); return; }
    if (s === 'GAMEOVER' && (k === 'r' || k === 'Enter' || k === ' ')) { if (g._shownGO && performance.now() >= (g._goReadyAt || 0)) g.respawn(); e.preventDefault(); return; }
    if (k === 'c') g.cycleCamera(); else if (k === 'b') g.cycleBiome(); else if (k === 'n') g.cycleTime(); else if (k === 't') g.ui && g.ui.toggleTheme && g.ui.toggleTheme();
    else if (k === 'g') g.toggleQuality(); else if (k === 'm') g.toggleMute(); else if (k === 'u' || (k === 'h' && s !== 'PLAYING')) g.ui && g.ui.unhideAll && g.ui.unhideAll();
    else if (s === 'PLAYING') {
      if (k === 'h') this.pressedOnce.add('horn'); else if (k === 'q') this.pressedOnce.add('weaponPrev'); else if (k === 'e') this.pressedOnce.add('weapon'); else if (k === 'v') this.pressedOnce.add('nova');
      else if (k === 'f') this.pressedOnce.add('blink'); else if (k === 'z') this.pressedOnce.add('focus'); else if (k === 'x') this.pressedOnce.add('visor'); else if (k === 'o') this.pressedOnce.add('decoy');
    }
  }
  consume(name) { if (this.pressedOnce.has(name)) { this.pressedOnce.delete(name); return true; } return false; }
  _pad() {
    const gps = navigator.getGamepads ? navigator.getGamepads() : []; let gp = null; for (let i = 0; i < gps.length; i++) if (gps[i]) { gp = gps[i]; break; }
    if (!gp) return null; const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), P = this.pad.prev, edge = (name, i) => { const v = b(i); if (v && !P[name]) this.pressedOnce.add(name); P[name] = v; };
    edge('weapon', 5 + 100 * 0); edge('weaponPrev', 4); edge('nova', 1); edge('blink', 3); edge('focus', 2 + 0);
    const st = b(9); if (st && !P.start) this.g.togglePause(); P.start = st; const bk = b(8); if (bk && !P.back) this.g.cycleCamera(); P.back = bk;
    return { steer: dead(gp.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), throttle: (b(7) || b(0) ? 1 : 0) - (b(6) ? 1 : 0) - (b(12) ? 0 : 0), fire: b(2) || b(7) && false, nitro: b(5), horn: b(3) };
  }
  /** Normalised state for this frame. */
  read(dt) {
    const K = this.keys, T = this.touch, gp = this._pad();
    let steer = (K.right || T.right ? 1 : 0) - (K.left || T.left ? 1 : 0), analog = false;
    if (gp && Math.abs(gp.steer) > 0.01) { steer = Math.max(-1, Math.min(1, gp.steer)); analog = true; }
    if (this.gyro) { steer = this.gyroVal; analog = true; }
    let throttle = (K.up || T.up ? 1 : 0) - (K.down || T.down ? 1 : 0); if (gp && gp.throttle) throttle = gp.throttle;
    const horn = !!(K.horn || T.horn || (gp && gp.horn)), fire = !!(K.fire || T.fire || (gp && gp.fire)), nitro = !!(K.nitro || T.nitro || (gp && gp.nitro));
    this.hornHeldT = horn ? this.hornHeldT + dt : 0;
    if (horn && !this._hornPrev) this.pressedOnce.add('horn'); this._hornPrev = horn;
    const swipeX = this.swipeTarget;
    return { steer, analog, throttle, fire, nitro, horn, hornHeld: this.hornHeldT, swipeX };
  }
  reset() { this.keys = {}; this.touch = {}; this.pressedOnce.clear(); this.hornHeldT = 0; this._hornPrev = false; document.querySelectorAll('.is-held').forEach(e => e.classList.remove('is-held')); }
}
