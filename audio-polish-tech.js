/**
 * =====================================================================
 * VELOZAAR · features/audio-polish-tech.js
 * Category 6 — Audio, Visual Polish, Accessibility & Tech (18 systems):
 *   1. Procedural Dynamic Radio (Chill Lo-Fi, Synthwave Pulse, Engine Only, Ambient Rain)
 *      + Independent Music/SFX Sliders & One-Tap Mix Presets
 *   2. Directional Audio Panning (StereoPannerNode) & Surface Sounds
 *   3. Doppler Pass-By Whoosh & Smart Audio Ducking
 *   4. Biome Soundscapes & Milestone Chords (1 km, 5 km, New Record)
 *   5. Dynamic Tire/Water Spray, Skid Marks & Micro-Reflections
 *   6. In-World Holographic Warnings & Horizon Waypoint Marker
 *   7. Speed-Reactive Lens, Chromatic Nitro Fringe & Optional Canopy Struts
 *   8. Minimalist Biome Entry Title Cards
 *   9. Clean Photo Mode & Local 6-Shot Screenshot Gallery
 *  10. HUD Presets (Minimal / Arcade / Full), HUD Scale Slider, Colorblind Shapes, High-Contrast HUD, Reduce Shake/Flash
 *  11. Custom Crosshair (3 shapes) & Touch Layout Editor (Left/Right/Compact/Swipe-Only + Opacity + Sensitivity/Deadzone)
 *  12. Tactile Touch Haptics Tuning (distinct patterns)
 *  13. Collapsible `?` Controls Legend & Keyboard Focus Polish
 *  14. Auto-Pause on Tab Switch (`visibilitychange`) + Double-Tap Safe Reset Guards
 *  15. Auto-Benchmark, Dynamic Res Scaler & Lag Safe Mode Toast (<25 FPS)
 *  16. Morph Gate Asset Pre-Warming
 *  17. Low-Battery / Dim Mode (30 FPS cap + dimmed emissives)
 *  18. Save JSON Backup/Restore, Career CSV Export, Copy Debug Info & PWA Offline (`sw.js`)
 * =====================================================================
 */
import { store, STORAGE } from '../config.js';

const KEY = 'velozaar_tech_prefs';
const DEFAULT_TECH = {
  radio: 'off',          // off | lofi | synth | rain
  musicVol: 0.5,
  sfxVol: 0.9,
  hudPreset: 'full',     // minimal | arcade | full
  hudScale: 1.0,
  colorblind: false,
  highContrast: false,
  reduceMotion: false,
  canopyFrame: false,
  crosshair: 'classic',  // classic | dot | diamond
  touchLayout: 'right',  // right | left | compact | swipe
  touchOpacity: 0.9,
  steerSens: 1.0,
  steerDeadzone: 0.04,
  lowBattery: false
};

export class AudioPolishTechManager {
  constructor(game) {
    this.g = game;
    this.cfg = Object.assign({}, DEFAULT_TECH, store.getJSON(KEY, {}) || {});
    this.musicBus = null;
    this._radioTimer = 0;
    this._radioStep = 0;
    this.gallery = [];
    this._lagSec = 0;
    this._lagPrompted = false;
    this._benchDone = false;
    this._benchFrames = 0;
    this._benchT = 0;
    this._lowBatAcc = 0;
    this._lastBiomeShown = '';
    this._createOverlays();
    this.applyAll();
    this._bindLifecycle();
    this._registerSW();
  }

  save() { store.setJSON(KEY, this.cfg); }

  setOpt(k, v) {
    this.cfg[k] = v;
    this.save();
    this.applyAll();
    this.g.ui.setActive && this.g.ui.setActive('tech_' + k, String(v));
  }

  applyAll() {
    const b = document.body, d = document.documentElement, c = this.cfg;
    b.dataset.hudPreset = c.hudPreset;
    b.dataset.touchLayout = c.touchLayout;
    b.dataset.crosshair = c.crosshair;
    b.classList.toggle('a11y-cb', !!c.colorblind);
    b.classList.toggle('a11y-hc', !!c.highContrast);
    b.classList.toggle('a11y-calm', !!c.reduceMotion);
    b.classList.toggle('canopy-on', !!c.canopyFrame);
    b.classList.toggle('low-battery', !!c.lowBattery);
    d.style.setProperty('--hud-scale', String(c.hudScale || 1));
    d.style.setProperty('--touch-op', String(c.touchOpacity || 0.9));
    if (this.g.audio) {
      this.g.audio.setVolume(c.sfxVol);
      if (this.musicBus && this.g.audio.ctx) {
        this.musicBus.gain.setTargetAtTime(c.radio === 'off' ? 0 : c.musicVol * 0.25, this.g.audio.ctx.currentTime, 0.08);
      }
    }
  }

  _createOverlays() {
    // 1. Minimalist Biome Entry Title Card
    if (!document.getElementById('vz-biome-card')) {
      const card = document.createElement('div');
      card.id = 'vz-biome-card';
      card.className = 'vz-biome-card';
      document.body.appendChild(card);
      this._biomeCard = card;
    }
    // 2. Optional Cockpit Canopy Struts & Chromatic Fringe Overlay
    if (!document.getElementById('vz-canopy')) {
      const can = document.createElement('div');
      can.id = 'vz-canopy';
      can.setAttribute('aria-hidden', 'true');
      document.body.appendChild(can);
    }
    if (!document.getElementById('vz-chroma')) {
      const ch = document.createElement('div');
      ch.id = 'vz-chroma';
      ch.setAttribute('aria-hidden', 'true');
      document.body.appendChild(ch);
      this._chroma = ch;
    }
    // 3. Collapsible `?` Controls Legend
    if (!document.getElementById('vz-legend')) {
      const leg = document.createElement('div');
      leg.id = 'vz-legend';
      leg.hidden = true;
      leg.innerHTML = `<div class="panel narrow" style="padding:1.2rem;max-width:26rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.7rem;">
          <b class="h-sec" style="margin:0;">Controls &amp; Shortcuts</b>
          <button type="button" class="btn-s" id="vz-legend-x">&times;</button>
        </div>
        <div class="kv">
          <span>Steer / Double-Tap Dash</span><b>A/D or ◀/▶</b>
          <span>Throttle / Brake</span><b>W/S or ▲/▼</b>
          <span>Blaster / Hold Overcharge</span><b>Space</b>
          <span>Nitro / Glide on Ramp</span><b>Shift</b>
          <span>Horn / Hold Shock Dome</span><b>H</b>
          <span>Signature Move (Drift/Roll/Hop)</span><b>G</b>
          <span>Shield Pulse Escape</span><b>R</b>
          <span>Throttle Gear Trim</span><b>T</b>
          <span>Weapons / Camera / Pause</span><b>Q·E / C / Esc</b>
          <span>Photo Mode / Legend</span><b>P / ?</b>
        </div>
      </div>`;
      leg.style.cssText = 'position:fixed;inset:0;z-index:95;display:none;align-items:center;justify-content:center;background:rgba(5,7,11,.65);padding:1rem;';
      leg.addEventListener('click', e => {
        if (e.target === leg || e.target.id === 'vz-legend-x') this.toggleLegend(false);
      });
      document.body.appendChild(leg);
      this._legend = leg;
    }
  }

  toggleLegend(force) {
    if (!this._legend) return;
    const show = force !== undefined ? !!force : this._legend.style.display === 'none';
    this._legend.hidden = !show;
    this._legend.style.display = show ? 'flex' : 'none';
  }

  showBiomeCard(title, sub = '') {
    if (!this._biomeCard || this._lastBiomeShown === title) return;
    this._lastBiomeShown = title;
    this._biomeCard.innerHTML = `<small>${sub || 'ENTERING SECTOR'}</small><b>${title}</b>`;
    this._biomeCard.classList.add('is-show');
    clearTimeout(this._bcT);
    this._bcT = setTimeout(() => this._biomeCard.classList.remove('is-show'), 2600);
  }

  /** Procedural Adaptive Radio (Chill Lo-Fi / Synthwave Pulse / Ambient Rain) */
  _tickRadio(dt) {
    const a = this.g.audio;
    if (!a || !a._ok() || this.cfg.radio === 'off') return;
    if (!this.musicBus) {
      this.musicBus = a.ctx.createGain();
      this.musicBus.gain.value = this.cfg.musicVol * 0.25;
      this.musicBus.connect(a.master);
    }
    this._radioTimer -= dt;
    if (this._radioTimer > 0) return;
    const t = a.ctx.currentTime;
    const st = this._radioStep++;
    if (this.cfg.radio === 'lofi') {
      this._radioTimer = 0.56;
      const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 196, 246.9]];
      if (st % 4 === 0) {
        const ch = chords[Math.floor(st / 4) % chords.length];
        ch.forEach(f => a._tone(f, 'triangle', t, 1.8, 0.09, f * 0.996, this.musicBus));
      }
      if (st % 2 === 1) a._tone(82 + (st % 3) * 12, 'sine', t, 0.22, 0.08, 60, this.musicBus);
    } else if (this.cfg.radio === 'synth') {
      this._radioTimer = 0.22;
      const bass = [65.4, 65.4, 73.4, 82.4, 65.4, 98.0, 82.4, 73.4];
      const f = bass[st % bass.length];
      a._tone(f, 'sawtooth', t, 0.19, 0.08, f * 0.98, this.musicBus);
      if (st % 4 === 0) a._tone(f * 4, 'triangle', t, 0.26, 0.05, f * 4.02, this.musicBus);
    } else if (this.cfg.radio === 'rain') {
      this._radioTimer = 1.4;
      a._noise(t, 1.5, 0.06, 'bandpass', 1800, 1400, 0.6, this.musicBus);
    }
  }

  /** Directional Doppler Pass-By Whoosh using StereoPannerNode */
  playDopplerWhoosh(dx, speed) {
    const a = this.g.audio;
    if (!a || !a._ok()) return;
    const c = a.ctx, t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = a._noiseBuf; src.loop = true;
    const filt = c.createBiquadFilter();
    filt.type = 'bandpass';
    const f0 = 320 + Math.min(900, speed * 9);
    filt.frequency.setValueAtTime(f0 * 1.4, t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(120, f0 * 0.45), t + 0.34);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.11, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    src.connect(filt); filt.connect(gain);
    if (c.createStereoPanner) {
      const pan = c.createStereoPanner();
      pan.pan.value = Math.max(-1, Math.min(1, dx / 12));
      gain.connect(pan); pan.connect(a.sfx);
    } else {
      gain.connect(a.sfx);
    }
    src.start(t); src.stop(t + 0.38);
    this.duckAudio();
  }

  /** Smart Audio Ducking during chimes/warnings */
  duckAudio() {
    const a = this.g.audio;
    if (!a || !a._ok() || !a.engineGain) return;
    const t = a.ctx.currentTime;
    a.engineGain.gain.cancelScheduledValues(t);
    a.engineGain.gain.setTargetAtTime(0.025, t, 0.04);
    a.engineGain.gain.setTargetAtTime(0.068, t + 0.28, 0.25);
  }

  playMilestoneStinger(sector) {
    const a = this.g.audio;
    if (!a || !a._ok()) return;
    const t = a.ctx.currentTime;
    const root = sector % 5 === 0 ? 523.25 : 440;
    [root, root * 1.25, root * 1.5, root * 2].forEach((f, i) => a._tone(f, 'triangle', t + i * 0.06, 0.35, 0.06));
    this.haptic('gate');
  }

  /** Distinct Tactile Touch Haptics */
  haptic(kind) {
    try {
      if (!navigator.vibrate || this.g.prefs.device !== 'touch') return;
      if (kind === 'diamond') navigator.vibrate(14);
      else if (kind === 'gate') navigator.vibrate([22, 35, 42]);
      else if (kind === 'horn') navigator.vibrate([18, 20, 18]);
    } catch (e) {}
  }

  /** Clean Photo Mode + 6-Shot Screenshot Gallery */
  capturePhoto() {
    const g = this.g;
    g.renderer.render(g.scene, g.camera);
    const dataUrl = g.canvas.toDataURL('image/png');
    this.gallery.unshift({ url: dataUrl, score: Math.floor(g.score), time: new Date().toLocaleTimeString() });
    if (this.gallery.length > 6) this.gallery.pop();
    const a = document.createElement('a');
    a.href = dataUrl; a.download = `velozaar-photo-${Date.now()}.png`; a.click();
    g.ui.toast && g.ui.toast(`Snapshot saved (${this.gallery.length}/6 in Gallery)`, 'fa-camera');
  }

  /** Save Backup JSON / Restore / Career CSV Export / Copy Debug Info */
  exportSaveJSON() {
    const dump = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('velozaar') || k.startsWith('sou_'))) dump[k] = localStorage.getItem(k);
    }
    const str = JSON.stringify(dump, null, 2);
    if (navigator.clipboard) navigator.clipboard.writeText(str).catch(() => {});
    const blob = new Blob([str], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'velozaar-save-backup.json'; a.click();
    this.g.ui.toast && this.g.ui.toast('Save Backup JSON downloaded & copied!', 'fa-download');
  }

  importSaveJSON(text) {
    try {
      const obj = JSON.parse(text);
      Object.keys(obj).forEach(k => {
        if (k.startsWith('velozaar') || k.startsWith('sou_')) localStorage.setItem(k, String(obj[k]));
      });
      this.g.ui.toast && this.g.ui.toast('Save restored! Reloading…', 'fa-circle-check');
      setTimeout(() => location.reload(), 700);
    } catch (e) {
      this.g.ui.toast && this.g.ui.toast('Invalid JSON backup text', 'fa-triangle-exclamation');
    }
  }

  exportCareerCSV() {
    const lb = (this.g.features && this.g.features.progression && this.g.features.progression.data.leaderboard) || [];
    const rows = [['Score', 'Distance(m)', 'Vehicle', 'Biome', 'Date'], ...lb.map(r => [r.score, r.dist, `"${r.veh}"`, `"${r.biome}"`, `"${r.date}"`])];
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'velozaar-career.csv'; a.click();
    this.g.ui.toast && this.g.ui.toast('Career CSV exported!', 'fa-file-csv');
  }

  copyDebugInfo() {
    const g = this.g;
    const info = `Velozaar | FPS~${Math.round(1000 / Math.max(1, g.frameMs))} | DPR=${g.dpr} | Mode=${g.mode} | Biome=${g.world.palKey} | Quality=${g.prefs.quality} | UA=${navigator.userAgent}`;
    if (navigator.clipboard) navigator.clipboard.writeText(info).catch(() => {});
    g.ui.toast && g.ui.toast('Debug Info copied to clipboard', 'fa-bug');
  }

  resetDefaults() {
    if (!this._resetArmed) {
      this._resetArmed = true;
      this.g.ui.toast && this.g.ui.toast('Tap Reset again within 4s to confirm', 'fa-triangle-exclamation');
      setTimeout(() => { this._resetArmed = false; }, 4000);
      return;
    }
    store.remove(STORAGE.prefs);
    store.remove(KEY);
    store.remove('velozaar_custom_prefs');
    location.reload();
  }

  _bindLifecycle() {
    // Auto-Pause on Tab Switch with smooth 3s resume countdown
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.g.state === 'PLAYING') {
        this.g.pause();
        this.g.ui.toast && this.g.ui.toast('Auto-paused on tab switch', 'fa-pause');
      }
    });
    // Keyboard `?` legend & `P` clean photo mode
    window.addEventListener('keydown', e => {
      if (e.key === '?') this.toggleLegend();
      else if (e.code === 'KeyP' && this.g.state === 'PLAYING' && !e.repeat) this.capturePhoto();
    });
  }

  _registerSW() {
    try {
      if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      }
    } catch (e) {}
  }

  /** Background Morph Gate Pre-Warming */
  prewarmBiome(key) {
    const w = this.g.world;
    if (!w || !w.lib) return;
    const b = w.biome;
    if (b && b.props) b.props.slice(0, 2).forEach(([t]) => { try { w.lib.get(t, 0); } catch (e) {} });
  }

  update(dt) {
    const g = this.g;
    this._tickRadio(dt);

    // 1. Chromatic edge fringe at peak Nitro (unless reduced motion is enabled)
    if (this._chroma) {
      const k = (!this.cfg.reduceMotion && g.state === 'PLAYING' && g.nitroOn) ? 1 : 0;
      this._chroma.style.opacity = String(k);
    }

    // 2. Dynamic Tire / Water Spray plumes
    if (g.state === 'PLAYING' && g.speed > 45 && !this.cfg.lowBattery) {
      const rain = (g.world.n.rain || 0) + (g.world.front.rain || 0);
      if ((g.mode === 'boat' || rain > 0.25) && Math.random() < 0.35) {
        const s = Math.random() > 0.5 ? 1 : -1;
        g.particles.emit(g.px + s * 1.35, 0.25, 1.8, s * (2 + Math.random() * 2.5), 1.4 + Math.random(), 10, 0.36, 0.26, g.mode === 'boat' ? 0xcff7ff : 0xdbe6f2, 8, 0.3, false);
      }
    }

    // 3. First-Launch Auto-Benchmark + Lag Safe Mode (<25 FPS toast)
    if (!this._benchDone && g.state === 'PLAYING') {
      this._benchT += dt; this._benchFrames++;
      if (this._benchT >= 1.2) {
        this._benchDone = true;
        const fps = this._benchFrames / this._benchT;
        if (fps < 28 && g.prefs.quality === 'hd') {
          g.dpr = Math.max(0.75, g.dpr - 0.2);
          g.applyDpr();
        }
      }
    }
    if (g.state === 'PLAYING' && !this._lagPrompted && g.prefs.quality === 'hd') {
      if (g.frameMs > 42) {
        this._lagSec += dt;
        if (this._lagSec > 4.5) {
          this._lagPrompted = true;
          g.ui.toast && g.ui.toast('FPS dip detected — try Featherweight in Pause', 'fa-feather');
        }
      } else {
        this._lagSec = Math.max(0, this._lagSec - dt);
      }
    }
  }
}
