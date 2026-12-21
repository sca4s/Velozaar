/**
 * =====================================================================
 * VELOZAAR · audio.js
 * Fully procedural Web Audio: master compressor + buses, engine with nitro,
 * horn per vehicle, rain / thunder ambience, tunnel echo and every original
 * sound effect (names unchanged).
 * =====================================================================
 */
export class AudioEngine {
  constructor() {
    this.ctx = null; this.muted = false; this.volume = 0.9;
    this.master = null; this.sfx = null; this.amb = null; this.echoSend = null;
    this.engineOsc = null; this.engineSub = null; this.engineGain = null; this.engineFilter = null;
    this.engineNoise = null; this.engineNoiseGain = null; this.nitroNoise = null; this.nitroGain = null;
    this.rainNode = null; this.rainGain = null; this._noiseBuf = null; this._engineMode = 'car';
    this._pitchT = 0;
  }

  /* ---------------------------- plumbing ---------------------------- */
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : this.volume;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
      this.master.connect(comp); comp.connect(c.destination);
      this.sfx = c.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
      this.amb = c.createGain(); this.amb.gain.value = 0.55; this.amb.connect(this.master);
      // tunnel echo: feedback delay that is only fed while enclosed
      this.echoSend = c.createGain(); this.echoSend.gain.value = 0;
      const dly = c.createDelay(0.5); dly.delayTime.value = 0.085;
      const fb = c.createGain(); fb.gain.value = 0.38;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
      this.echoSend.connect(dly); dly.connect(lp); lp.connect(fb); fb.connect(dly); lp.connect(this.master);
      this._noiseBuf = this._makeNoise(2);
    } catch (e) { this.ctx = null; }
  }
  _makeNoise(sec) {
    const c = this.ctx, len = Math.floor(c.sampleRate * sec), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  _ok() { return !!this.ctx && this.ctx.state !== 'closed'; }
  /** Oscillator one-shot. */
  _tone(freq, type, t0, dur, vol, slideTo, bus) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(bus || this.sfx); o.start(t0); o.stop(t0 + dur + 0.05);
    return { o, g };
  }
  /** Filtered noise one-shot. */
  _noise(t0, dur, vol, type, f0, f1, q, bus) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this._noiseBuf; s.loop = true;
    f.type = type || 'lowpass'; f.frequency.setValueAtTime(f0, t0); if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    f.Q.value = q || 0.8;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.03, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(bus || this.sfx); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
  }

  /* ---------------------------- original effects ---------------------------- */
  playUITap(freq = 580) {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._tone(freq, 'sine', t, 0.09, 0.07, freq * 1.5); this._tone(freq * 2, 'triangle', t + 0.01, 0.06, 0.03, freq * 2.6);
  }
  playLaserPew() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._tone(1180, 'sawtooth', t, 0.16, 0.06, 210); this._tone(1760, 'square', t, 0.07, 0.025, 500);
  }
  playCreditChime() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._tone(880, 'sine', t, 0.18, 0.09); this._tone(1318, 'sine', t + 0.07, 0.3, 0.08); this._tone(1760, 'triangle', t + 0.14, 0.22, 0.04);
  }
  playShieldPowerup() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._tone(330, 'triangle', t, 0.5, 0.09, 990); this._tone(495, 'sine', t + 0.08, 0.45, 0.06, 1320);
  }
  playShieldDeflect() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._tone(180, 'sawtooth', t, 0.22, 0.1, 60); this._noise(t, 0.2, 0.09, 'bandpass', 2400, 600, 2);
  }
  playReviveFanfare() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => this._tone(f, 'triangle', t + i * 0.09, 0.4, 0.08));
  }
  playErrorBuzz() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._tone(130, 'square', t, 0.2, 0.07); this._tone(98, 'square', t + 0.1, 0.22, 0.07);
  }
  playVoxelExplosion(isBig = false) {
    if (!this._ok()) return; const t = this.ctx.currentTime, d = isBig ? 0.95 : 0.4;
    this._noise(t, d, isBig ? 0.38 : 0.2, 'lowpass', isBig ? 1700 : 1200, 70, 0.7);
    this._tone(isBig ? 110 : 160, 'sawtooth', t, d, isBig ? 0.22 : 0.1, 34);
    if (isBig) this._tone(55, 'sine', t, 1.2, 0.3, 28);
  }
  playWrapChime() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._tone(660, 'sine', t, 0.18, 0.06, 990); this._tone(990, 'sine', t + 0.08, 0.24, 0.05, 1480);
  }

  /* ---------------------------- new effects ---------------------------- */
  /** Horn that suits the vehicle + 3-note presets (1=Stock, 2=Train, 3=Cathedral, 4=Synth). */
  playHorn(mode = 'car', preset = 1) {
    if (!this._ok()) return; const t = this.ctx.currentTime, c = this.ctx;
    const p = preset || this.hornPreset || 1;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = (mode === 'boat' || p === 2) ? 950 : 2600;
    lp.connect(this.sfx); if (this.echoSend) lp.connect(this.echoSend);
    const mk = (f, type, vol, dur, att, delay = 0) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f * (this._hornPitch || 1);
      const t0 = t + delay;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + att);
      g.gain.setValueAtTime(vol, t0 + dur * 0.62); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(lp); o.start(t0); o.stop(t0 + dur + 0.05);
    };
    if (p === 2) { mk(110, 'sawtooth', 0.2, 0.95, 0.09); mk(138.6, 'sawtooth', 0.16, 0.95, 0.11); mk(164.8, 'sine', 0.18, 0.95, 0.09); return; }
    if (p === 3) { this.playBell(); return; }
    if (p === 4) { mk(261.6, 'triangle', 0.11, 0.56, 0.02); mk(329.6, 'triangle', 0.09, 0.56, 0.02, 0.025); mk(392.0, 'sine', 0.08, 0.56, 0.02, 0.05); return; }
    if (mode === 'boat') { mk(110, 'sawtooth', 0.22, 1.05, 0.12); mk(138, 'sawtooth', 0.17, 1.05, 0.14); mk(55, 'sine', 0.2, 1.05, 0.1); }
    else if (mode === 'balloon') { mk(392, 'square', 0.07, 0.5, 0.02); mk(523, 'square', 0.06, 0.5, 0.02); mk(784, 'triangle', 0.05, 0.4, 0.02); }
    else { mk(392, 'square', 0.1, 0.55, 0.015); mk(494, 'square', 0.09, 0.55, 0.015); mk(196, 'sawtooth', 0.05, 0.55, 0.015); }
  }
  /** Gothic cathedral bell resonance chime. */
  playBell() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    const bus = this.echoSend || this.sfx;
    this._tone(196.0, 'sine', t, 1.65, 0.15, 195.0, this.sfx);
    this._tone(293.7, 'triangle', t, 1.3, 0.09, 292.5, bus);
    this._tone(392.0, 'sine', t + 0.015, 1.05, 0.07, 391.0, bus);
    this._tone(587.3, 'sine', t + 0.02, 0.65, 0.04, 586.0, this.sfx);
  }
  playNitro() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._noise(t, 0.7, 0.22, 'bandpass', 500, 3800, 1.2); this._tone(140, 'sawtooth', t, 0.5, 0.08, 420);
  }
  playAscend() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._tone(196, 'triangle', t, 1.3, 0.1, 1568);
    [523, 659, 784, 1047, 1319].forEach((f, i) => this._tone(f, 'sine', t + 0.18 + i * 0.1, 0.5, 0.06));
    this._noise(t, 1.1, 0.12, 'highpass', 600, 5000, 0.7);
  }
  playAscendEnd() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._tone(1047, 'triangle', t, 0.8, 0.07, 262); this._noise(t, 0.6, 0.1, 'lowpass', 3000, 300, 0.7);
  }
  playCombo(n = 1) {
    if (!this._ok()) return; const t = this.ctx.currentTime, f = 520 + Math.min(n, 12) * 55;
    this._tone(f, 'triangle', t, 0.16, 0.06, f * 1.25); this._tone(f * 1.5, 'sine', t + 0.05, 0.16, 0.04);
  }
  playLevelUp() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    [440, 554, 659, 880].forEach((f, i) => this._tone(f, 'square', t + i * 0.08, 0.22, 0.05));
  }
  playPortal() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._tone(300, 'sine', t, 0.5, 0.07, 1200); this._noise(t, 0.45, 0.07, 'bandpass', 1500, 4500, 1.5);
  }
  /** Burst limiter feedback: locked / ready again. */
  playCooldown() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._tone(300, 'square', t, 0.1, 0.05, 210); this._tone(220, 'square', t + 0.1, 0.14, 0.05, 150);
  }
  playReady() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._tone(740, 'sine', t, 0.12, 0.05); this._tone(1108, 'sine', t + 0.07, 0.16, 0.05);
  }
  playWhoosh() {
    if (!this._ok()) return; const t = this.ctx.currentTime;
    this._noise(t, 0.55, 0.06, 'bandpass', 380, 2400, 0.9);
  }
  playThunder() {
    if (!this._ok()) return; const t = this.ctx.currentTime + 0.12;
    this._noise(t, 2.6, 0.4, 'lowpass', 520, 60, 0.6, this.amb); this._tone(48, 'sine', t, 2.2, 0.3, 30, this.amb);
  }

  /* ---------------------------- engine ---------------------------- */
  startEngineSound(mode = 'car') {
    if (!this._ok()) return; this.stopEngineSound();
    const c = this.ctx; this._engineMode = mode;
    this.engineOsc = c.createOscillator(); this.engineSub = c.createOscillator();
    this.engineFilter = c.createBiquadFilter(); this.engineGain = c.createGain();
    this.engineOsc.type = (this._engineProfile && this._engineProfile.wave) || (mode === 'balloon' ? 'triangle' : 'sawtooth');
    this.engineSub.type = 'sine';
    this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = mode === 'balloon' ? 520 : 760; this.engineFilter.Q.value = 2.2;
    this.engineGain.gain.value = 0.0001;
    this.engineOsc.connect(this.engineFilter); this.engineSub.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.sfx); this.engineGain.connect(this.echoSend);
    this.engineOsc.frequency.value = 70; this.engineSub.frequency.value = 35;
    this.engineOsc.start(); this.engineSub.start();
    this.engineGain.gain.exponentialRampToValueAtTime(mode === 'balloon' ? 0.05 : 0.075, c.currentTime + 0.4);
    // wind / water rumble
    this.engineNoise = c.createBufferSource(); this.engineNoise.buffer = this._noiseBuf; this.engineNoise.loop = true;
    const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = mode === 'boat' ? 380 : 1300; nf.Q.value = 0.7;
    this.engineNoiseGain = c.createGain(); this.engineNoiseGain.gain.value = 0.0001;
    this.engineNoise.connect(nf); nf.connect(this.engineNoiseGain); this.engineNoiseGain.connect(this.sfx);
    this.engineNoise.start(); this._noiseFilter = nf;
    // nitro roar
    this.nitroNoise = c.createBufferSource(); this.nitroNoise.buffer = this._noiseBuf; this.nitroNoise.loop = true;
    const hf = c.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 1800; hf.Q.value = 0.9;
    this.nitroGain = c.createGain(); this.nitroGain.gain.value = 0.0001;
    this.nitroNoise.connect(hf); hf.connect(this.nitroGain); this.nitroGain.connect(this.sfx); this.nitroNoise.start();
  }
  /** normalizedSpeed 0..1.3 ; nitro 0..1 ; echo 0..1 (tunnel). Throttled internally. */
  updateEnginePitch(normalizedSpeed, mode = 'car', nitro = 0, echo = 0) {
    if (!this._ok() || !this.engineOsc) return;
    const now = performance.now(); if (now - this._pitchT < 45) return; this._pitchT = now;
    const t = this.ctx.currentTime, n = Math.max(0, normalizedSpeed);
    const ep = this._engineProfile; const base = ep ? ep.base : (mode === 'balloon' ? 90 : mode === 'boat' ? 48 : 58);
    const f = base + n * (mode === 'balloon' ? 70 : 150) + nitro * 36;
    this.engineOsc.frequency.setTargetAtTime(f, t, 0.08); this.engineSub.frequency.setTargetAtTime(f * 0.5, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(500 + n * 1200 + nitro * 700, t, 0.1);
    if (this.engineNoiseGain) this.engineNoiseGain.gain.setTargetAtTime(0.012 + n * 0.05, t, 0.12);
    if (this._noiseFilter) this._noiseFilter.frequency.setTargetAtTime((mode === 'boat' ? 300 : 900) + n * 1400, t, 0.12);
    if (this.nitroGain) this.nitroGain.gain.setTargetAtTime(nitro > 0.05 ? 0.1 * nitro : 0.0001, t, 0.07);
    if (this.echoSend) this.echoSend.gain.setTargetAtTime(echo * 0.9, t, 0.25);
  }
  stopEngineSound() {
    if (!this.ctx) return;
    const stop = n => { try { n && n.stop(); n && n.disconnect(); } catch (e) {} };
    [this.engineOsc, this.engineSub, this.engineNoise, this.nitroNoise].forEach(stop);
    [this.engineGain, this.engineFilter, this.engineNoiseGain, this.nitroGain].forEach(n => { try { n && n.disconnect(); } catch (e) {} });
    this.engineOsc = this.engineSub = this.engineNoise = this.nitroNoise = null;
    this.engineGain = this.engineFilter = this.engineNoiseGain = this.nitroGain = null;
    if (this.echoSend) this.echoSend.gain.value = 0;
  }

  /* ---------------------------- rain bed ---------------------------- */
  /** level 0..1 — fades the rain loop in / out. */
  setRainLevel(level) {
    if (!this._ok()) return;
    const t = this.ctx.currentTime;
    if (level > 0.03 && !this.rainNode) {
      const c = this.ctx; this.rainNode = c.createBufferSource(); this.rainNode.buffer = this._noiseBuf; this.rainNode.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.5;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
      this.rainGain = c.createGain(); this.rainGain.gain.value = 0.0001;
      this.rainNode.connect(bp); bp.connect(hp); hp.connect(this.rainGain); this.rainGain.connect(this.amb); this.rainNode.start();
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(Math.max(0.0001, level * 0.16), t, 0.6);
      if (level <= 0.03 && this.rainNode) {
        const n = this.rainNode, g = this.rainGain; this.rainNode = null; this.rainGain = null;
        setTimeout(() => { try { n.stop(); n.disconnect(); g.disconnect(); } catch (e) {} }, 1800);
      }
    }
  }

  /* ---------------------------- master ---------------------------- */
  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && !this.muted) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }
  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    return this.muted;
  }
  toggleMute() { return this.setMuted(!this.muted); }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); }
}
/** Backwards-compatible name from the original code base. */
export const PastelAudioSynth = AudioEngine;
