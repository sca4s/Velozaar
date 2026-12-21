/**
 * =====================================================================
 * VELOZAAR · cursor-and-fx.js
 *   Veil     – blob-fog screen transitions + the top-left → bottom-right "plague" sweep
 *   Cursor   – a dart that rotates toward where you move, torch-lit aura with blurred
 *              edges and a spark trail; morphs into lock-on / orbit / beam variants
 *   Tilt     – 3D card sway: the edge you rest on pushes back
 *   ScrollFX – panels pop in from the left and swipe away upward as they leave view;
 *              sticky headers collapse
 *   TextFX   – self-writing titles + gentle wave letters (cursor-reactive)
 * Everything degrades to plain fades on low-end devices / reduced motion.
 * =====================================================================
 */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - Math.pow(1 - t, 3), easeIO = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const REDUCED = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

/* ============================================================== */
/*  VEIL                                                           */
/* ============================================================== */
class Veil {
  constructor(root) {
    this.root = root; this.canvas = root.querySelector('canvas'); this.blur = root.querySelector('.veil-blur'); this.ctx = this.canvas.getContext('2d'); this.on = false; this.raf = 0; this.rgb = '5,7,11';
    this.resize(); window.addEventListener('resize', () => this.resize());
  }
  resize() { this.w = Math.max(160, Math.floor(window.innerWidth * 0.5)); this.h = Math.max(90, Math.floor(window.innerHeight * 0.5)); this.canvas.width = this.w; this.canvas.height = this.h; }
  _rgb() { const v = getComputedStyle(document.documentElement).getPropertyValue('--veil-rgb').trim(); return v || '5,7,11'; }
  _blobs(ox, oy, R, a, ph) {
    const c = this.ctx, col = this.rgb; c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      const cx = ox + Math.cos(ph + i * 2.1) * R * 0.14, cy = oy + Math.sin(ph * 1.3 + i * 1.7) * R * 0.14, r = Math.max(1, R * (1 - i * 0.1));
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.55, `rgba(${col},${a * 0.9})`); g.addColorStop(0.82, `rgba(${col},${a * 0.38})`); g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g; c.fillRect(0, 0, this.w, this.h);
    }
  }
  _run(dur, draw) {
    return new Promise(res => {
      cancelAnimationFrame(this.raf); const t0 = performance.now(); const step = now => { const k = clamp((now - t0) / dur, 0, 1); draw(k, now); if (k < 1) this.raf = requestAnimationFrame(step); else res(); }; this.raf = requestAnimationFrame(step);
      setTimeout(res, dur + 400);                               // never get stuck if rAF is throttled
    });
  }
  _show(v) { this.on = v; this.root.classList.toggle('on', v); if (!v) this.ctx.clearRect(0, 0, this.w, this.h); }
  /** Fog blob swells out from `o` (pixels) until the screen is covered. Resolves when covered. */
  async cover(o) {
    this.rgb = this._rgb(); this._show(true); const ox = (o ? o.x : innerWidth / 2) / innerWidth * this.w, oy = (o ? o.y : innerHeight / 2) / innerHeight * this.h, R = Math.hypot(Math.max(ox, this.w - ox), Math.max(oy, this.h - oy)) * 1.35;
    this._o = [ox, oy, R]; await this._run(360, (k, now) => { const p = ease(k); this.ctx.clearRect(0, 0, this.w, this.h); this._blobs(ox, oy, p * R, Math.min(1, p * 1.4), now / 700); this.blur.style.opacity = Math.min(1, p * 1.5); });
  }
  /** Fog thins out while the new screen sharpens. */
  async reveal() {
    const [ox, oy, R] = this._o || [this.w / 2, this.h / 2, this.w]; await this._run(560, (k, now) => { const p = easeIO(k); this.ctx.clearRect(0, 0, this.w, this.h); this._blobs(ox, oy, R * (1 + p * 0.35), 1 - p, now / 700); this.blur.style.opacity = 1 - p; });
    this._show(false); this.blur.style.opacity = 0;
  }
  /**
   * Theme change: the new theme "spreads like a plague" from the top-left corner towards the
   * bottom-right, edges blurred. `rgb` is the base colour of the incoming theme.
   */
  async sweep(rgb, swap) {
    this.rgb = rgb; this._show(true); const w = this.w, h = this.h, R = Math.hypot(w, h) * 1.2, c = this.ctx;
    await this._run(640, (k, now) => { const p = ease(k); c.clearRect(0, 0, w, h); this._blobs(0, 0, p * R, Math.min(1, p * 1.6), now / 600); this.blur.style.opacity = Math.min(0.9, p * 1.2); });
    c.fillStyle = `rgb(${rgb})`; c.fillRect(0, 0, w, h); swap && swap();
    await new Promise(r => setTimeout(r, 60));
    await this._run(820, (k, now) => { const p = easeIO(k), r = p * R * 1.05; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h); c.fillStyle = `rgb(${rgb})`; c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 3; i++) { const cx = Math.cos(now / 500 + i * 2) * r * 0.08, cy = Math.sin(now / 430 + i * 1.6) * r * 0.08, rr = Math.max(1, r * (1 - i * 0.08)); const g = c.createRadialGradient(cx, cy, 0, cx, cy, rr); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.62, 'rgba(0,0,0,0.95)'); g.addColorStop(0.86, 'rgba(0,0,0,0.4)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
      this.blur.style.opacity = 0.9 * (1 - p); });
    c.globalCompositeOperation = 'source-over'; this._show(false); this.blur.style.opacity = 0;
  }
  /** Quick radial ripple (Grand Tour morph gates). */
  async ripple() {
    this.rgb = '255,236,190'; this._show(true); const w = this.w, h = this.h, c = this.ctx, R = Math.hypot(w, h) * 0.7;
    await this._run(700, (k) => { const p = ease(k); c.clearRect(0, 0, w, h); const g = c.createRadialGradient(w / 2, h * 0.6, p * R * 0.7, w / 2, h * 0.6, p * R); g.addColorStop(0, 'rgba(255,236,190,0)'); g.addColorStop(0.7, `rgba(255,236,190,${0.35 * (1 - p)})`); g.addColorStop(1, 'rgba(255,236,190,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); this.blur.style.opacity = 0.5 * (1 - p); });
    this._show(false);
  }
}

/* ============================================================== */
/*  CURSOR + TORCH AURA                                            */
/* ============================================================== */
class Cursor {
  constructor(el, aura, getAccent) {
    this.el = el; this.aura = aura; this.ac = aura.getContext('2d'); this.getAccent = getAccent; this.x = innerWidth / 2; this.y = innerHeight / 2; this.tx = this.x; this.ty = this.y; this.angle = -2.3; this.speed = 0; this.idle = 0; this.heading = -2.3;
    this.trail = []; this.sparks = []; this.ripples = []; this.variant = 'vernier'; this.hover = null; this.down = false; this.running = false; this.touch = false; this.visible = false; this.on = false; this.hl = { x: 0, y: 0, w: 0, h: 0, a: 0 }; this.hide = false; this.last = performance.now(); this.spin = 0;
    this.fine = matchMedia('(hover: hover) and (pointer: fine)').matches; this.dart = el.querySelector('.c-vernier'); this.outerArc = el.querySelector('.v-outer'); this.innerArc = el.querySelector('.v-inner'); this.ring = el.querySelector('.c-ring'); this.hlEl = document.getElementById('cursor-hl') || el.querySelector('.c-hl');
    this.resize(); window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointermove', e => this._move(e), { passive: true }); window.addEventListener('pointerdown', e => this._down(e), { passive: true }); window.addEventListener('pointerup', e => this._up(e), { passive: true });
    window.addEventListener('scroll', () => this._onScroll(), { passive: true, capture: true });
    const hideAll = () => { this.visible = false; el.style.opacity = 0; if (this.hlEl) this.hlEl.style.opacity = 0; }; window.addEventListener('pointerleave', hideAll); document.addEventListener('mouseleave', hideAll);
    window.addEventListener('touchstart', e => { this.touch = true; this._touch(e, true); }, { passive: true }); window.addEventListener('touchmove', e => this._touch(e, true), { passive: true }); window.addEventListener('touchend', () => { this.touchGlow = 0.0; }, { passive: true });
    this.touchGlow = 0; this.enable(this.fine);
  }
  enable(on) { this.on = on; document.documentElement.classList.toggle('cursor-fx', on); if (!on) this.el.style.opacity = 0; this._kick(); }
  resize() { this.aw = Math.max(200, Math.floor(innerWidth * 0.5)); this.ah = Math.max(120, Math.floor(innerHeight * 0.5)); this.aura.width = this.aw; this.aura.height = this.ah; }
  _kick() { if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(t => this._loop(t)); } }
  _touch(e, move) { const t = e.touches && e.touches[0]; if (!t) return; this.tx = t.clientX; this.ty = t.clientY; this.touchGlow = 1; this.idle = 0; this._kick(); }
  _move(e) {
    if (e.pointerType === 'touch') return; this.touch = false; this.tx = e.clientX; this.ty = e.clientY; this.idle = 0; if (!this.visible && this.on) { this.visible = true; this.x = this.tx; this.y = this.ty; this.el.style.opacity = 1; }
    this._target(e.target); this._kick();
  }
  _down(e) { this.down = true; this.el.classList.add('is-down'); this.ripples.push({ x: e.clientX, y: e.clientY, r: 8, life: 1 }); for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28, s = 55 + Math.random() * 125; this.sparks.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, c: i % 3 }); } this._kick(); }
  _up() { this.down = false; this.el.classList.remove('is-down'); }
  /** choose the cursor variant from what we are over */
  _target(t) {
    const hit = t && t.closest ? t.closest('[data-cursor],button,[data-action],a,input,.tile,.seg button,[data-hold]') : null; let v = 'vernier', el = null;
    if (hit) { const c = hit.dataset.cursor; if (c) v = c; else if (hit.matches('input[type=range]')) v = 'slider'; else v = 'lock'; el = hit; }
    else if (t && t.closest && t.closest('h1,h2,h3,[data-write]')) v = 'text';
    if (v !== this.variant) { this.variant = v; this.el.dataset.v = v; } this.hover = (v === 'lock') ? el : null;
  }
  _onScroll() {
    if (!this.on || !this.visible) return;
    this._justScrolled = 0.14;
    const under = document.elementFromPoint(this.tx, this.ty);
    this._target(under);
    this._kick();
  }
  /** Visible bounding box of el intersected with every overflow-clipping ancestor and viewport. */
  _clippedBox(el) {
    if (!el || !el.isConnected) return null;
    const scr = el.closest && el.closest('.screen');
    if (scr && !scr.classList.contains('is-on')) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    const pad = 3;
    let l = r.left - pad, t = r.top - pad, ri = r.right + pad, b = r.bottom + pad;
    let cl = 2, ct = 2, cr = innerWidth - 2, cb = innerHeight - 2;
    let anc = el.parentElement;
    while (anc && anc !== document.body && anc !== document.documentElement) {
      const cs = getComputedStyle(anc);
      const ov = cs.overflow + ' ' + cs.overflowX + ' ' + cs.overflowY;
      if (/(auto|scroll|hidden|clip)/.test(ov)) {
        const ar = anc.getBoundingClientRect();
        const isScroller = anc.classList && anc.classList.contains('screen-scroll');
        cl = Math.max(cl, ar.left + 1);
        ct = Math.max(ct, ar.top + (isScroller ? 4 : 1));
        cr = Math.min(cr, ar.right - 1);
        cb = Math.min(cb, ar.bottom - (isScroller ? 4 : 1));
      }
      anc = anc.parentElement;
    }
    const nl = Math.max(l, cl), nt = Math.max(t, ct), nr = Math.min(ri, cr), nb = Math.min(b, cb);
    const w = nr - nl, h = nb - nt;
    if (w < 16 || h < 16) return null;
    // If the pointer is no longer inside the clipped visible box (e.g. cursor sits on panel-head or panel-foot), don't highlight the obscured element
    if (this.tx < cl || this.tx > cr || this.ty < ct || this.ty > cb) return null;
    const baseR = (parseFloat(getComputedStyle(el).borderRadius) || 12) + pad;
    const clipT = nt > t + 1, clipB = nb < b - 1, clipL = nl > l + 1, clipR = nr < ri - 1;
    const tl = (clipT || clipL) ? 3 : baseR;
    const tr = (clipT || clipR) ? 3 : baseR;
    const br = (clipB || clipR) ? 3 : baseR;
    const bl = (clipB || clipL) ? 3 : baseR;
    return { l: nl, t: nt, w, h, clip: { l: cl, t: ct, r: cr, b: cb }, rad: `${tl}px ${tr}px ${br}px ${bl}px` };
  }
  _loop(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; const reduced = REDUCED();
    // follow (dart sticks to the pointer; aura lags slightly)
    const k = 1 - Math.exp(-(reduced ? 40 : 28) * dt); const px = this.x, py = this.y; this.x += (this.tx - this.x) * k; this.y += (this.ty - this.y) * k;
    const vx = (this.x - px) / Math.max(dt, 1e-3), vy = (this.y - py) / Math.max(dt, 1e-3); this.speed += (Math.hypot(vx, vy) - this.speed) * Math.min(1, dt * 12);
    if (this.speed > 60) { const want = Math.atan2(vy, vx); let d = want - this.heading; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; this.heading += d * Math.min(1, dt * 14); this.idle = 0; } else this.idle += dt;
    if (this.idle > 1.2 && this.variant !== 'lock') { let d = -2.3 - this.heading; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; this.heading += d * Math.min(1, dt * 2.4); }
    this.spin += dt * (1.2 + clamp(this.speed / 280, 0, 5.5));
    const stretch = 1 + clamp(this.speed / 1350, 0, 0.58), a = this.heading;
    if (this.on && this.visible) {
      this.el.style.transform = `translate3d(${this.x.toFixed(1)}px,${this.y.toFixed(1)}px,0)`;
      if (this.dart) this.dart.style.transform = `rotate(${a.toFixed(3)}rad) scale(${stretch.toFixed(2)},${(1 / Math.sqrt(stretch)).toFixed(2)})`;
      if (this.outerArc) this.outerArc.style.transform = `rotate(${(this.spin * 42).toFixed(1)}deg)`;
      if (this.innerArc) this.innerArc.style.transform = `rotate(${(-this.spin * 68).toFixed(1)}deg)`;
      // magnetic highlight around hovered controls — strictly clipped inside scroll/panel bounds
      const h = this.hl;
      const box = this._clippedBox(this.hover);
      if (box) {
        const snap = h.a < 0.08 || this._justScrolled > 0;
        const t = snap ? 1 : 0.35;
        h.x = lerp(h.x, box.l, t);
        h.y = lerp(h.y, box.t, t);
        h.w = lerp(h.w, box.w, t);
        h.hh = lerp(h.hh || box.h, box.h, t);
        // Hard-clamp interpolated box inside scroll/panel clip bounds so lerp can never bleed over header/footer
        if (box.clip) {
          const cl = Math.max(h.x, box.clip.l);
          const ct = Math.max(h.y, box.clip.t);
          const cr = Math.min(h.x + h.w, box.clip.r);
          const cb = Math.min(h.y + h.hh, box.clip.b);
          h.x = cl; h.y = ct; h.w = Math.max(0, cr - cl); h.hh = Math.max(0, cb - ct);
        }
        h.a = lerp(h.a, 1, 0.35);
        this.hlEl.style.borderRadius = box.rad;
      } else {
        h.a = lerp(h.a, 0, 0.42);
        if (h.a < 0.02) h.a = 0;
      }
      if (this._justScrolled > 0) this._justScrolled = Math.max(0, this._justScrolled - dt);
      // Snap settled highlight to integer pixels so border never shimmers or vibrates
      if (box) {
        if (Math.abs(h.x - box.l) < 0.6) h.x = box.l;
        if (Math.abs(h.y - box.t) < 0.6) h.y = box.t;
        if (Math.abs(h.w - box.w) < 0.6) h.w = box.w;
        if (Math.abs((h.hh || 0) - box.h) < 0.6) h.hh = box.h;
      }
      const hs = this.hlEl.style;
      hs.opacity = h.a.toFixed(2);
      hs.width = Math.max(0, Math.round(h.w)) + 'px';
      hs.height = Math.max(0, Math.round(h.hh || 0)) + 'px';
      hs.transform = `translate3d(${Math.round(h.x)}px,${Math.round(h.y)}px,0)`;
    }
    this._aura(dt, reduced, a);
    const active = (this.on && this.visible && (this.speed > 4 || this.idle < 2.6 || this.hl.a > 0.02)) || this.sparks.length || this.trail.length || this.ripples.length || this.touchGlow > 0.01;
    if (active) requestAnimationFrame(t => this._loop(t)); else this.running = false;
  }
  _aura(dt, reduced, a) {
    const c = this.ac, W = this.aw, H = this.ah, sx = W / innerWidth, sy = H / innerHeight; c.clearRect(0, 0, W, H);
    const rgb = this.getAccent(), lite = document.documentElement.dataset.fx !== 'full'; if (lite || reduced) { this.trail.length = 0; if (this.touchGlow <= 0.01) { this.sparks.length = 0; return; } }
    c.globalCompositeOperation = 'lighter';
    /* Tapered liquid-chroma plasma ribbon trail (unique Aether Vernier wake) */
    const rgb2 = getComputedStyle(document.documentElement).getPropertyValue('--b-rgb').trim() || '255,194,51';
    if (this.on && this.visible && this.speed > 26 && !lite && !reduced) { this.trail.push({ x: this.x, y: this.y, life: 1 }); if (this.trail.length > 24) this.trail.shift(); }
    for (let i = this.trail.length - 1; i >= 0; i--) { const t = this.trail[i]; t.life -= dt * 2.8; if (t.life <= 0) this.trail.splice(i, 1); }
    if (this.trail.length > 2 && !lite && !reduced) {
      for (let i = 1; i < this.trail.length; i++) {
        const p0 = this.trail[i - 1], p1 = this.trail[i], u = i / this.trail.length, lf = p1.life;
        c.beginPath(); c.moveTo(p0.x * sx, p0.y * sy); c.lineTo(p1.x * sx, p1.y * sy);
        c.lineCap = 'round';
        c.lineWidth = Math.max(0.8, u * 5.2 * lf);
        c.strokeStyle = i % 2 ? `rgba(${rgb},${(0.45 * u * lf).toFixed(3)})` : `rgba(${rgb2},${(0.32 * u * lf).toFixed(3)})`;
        c.stroke();
      }
    }
    /* Concentric acoustic sonar ripples on click */
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i]; rp.life -= dt * 2.1; rp.r += dt * 135;
      if (rp.life <= 0) { this.ripples.splice(i, 1); continue; }
      c.beginPath(); c.arc(rp.x * sx, rp.y * sy, rp.r * sx, 0, 6.283);
      c.lineWidth = Math.max(0.6, 2.2 * rp.life);
      c.strokeStyle = `rgba(${rgb},${(0.55 * rp.life).toFixed(3)})`;
      c.stroke();
    }
    // torch: a soft, blurred cone of warm light thrown ahead of the dart
    if (this.on && this.visible && !lite && !reduced) {
      const k = clamp(0.35 + this.speed / 900, 0.35, 1) * (this.variant === 'lock' ? 1.25 : 1), cx = this.x * sx, cy = this.y * sy;
      c.save(); c.translate(cx, cy); c.rotate(a);
      for (let i = 0; i < 6; i++) { const d = (14 + i * 26) * sx * 1.7, r = (16 + i * 21) * sx * 1.7, al = (0.26 - i * 0.04) * k; const g = c.createRadialGradient(d, 0, 0, d, 0, r); g.addColorStop(0, `rgba(255,214,150,${al})`); g.addColorStop(0.45, `rgba(255,186,110,${al * 0.45})`); g.addColorStop(1, 'rgba(255,170,90,0)'); c.save(); c.scale(1, 0.62); c.fillStyle = g; c.fillRect(d - r, -r, r * 2, r * 2); c.restore(); }
      const gg = c.createRadialGradient(0, 0, 0, 0, 0, 26 * sx * 1.7); gg.addColorStop(0, `rgba(${rgb},${0.32 * k})`); gg.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = gg; c.fillRect(-60, -60, 120, 120); c.restore();
    }
    // sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) { const s = this.sparks[i]; s.life -= dt * 2.2; if (s.life <= 0) { this.sparks.splice(i, 1); continue; } s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.94; s.vy *= 0.94; const r = 7 * s.life * sx * 2, g = c.createRadialGradient(s.x * sx, s.y * sy, 0, s.x * sx, s.y * sy, r); g.addColorStop(0, s.c === 0 ? `rgba(255,210,130,${s.life})` : `rgba(${rgb},${s.life})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(s.x * sx - r, s.y * sy - r, r * 2, r * 2); }
    // finger glow on touch screens
    if (this.touchGlow > 0.01) { this.touchGlow *= 0.93; const cx = this.tx * sx, cy = this.ty * sy, r = 54 * sx * 2, g = c.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(255,214,150,${0.3 * this.touchGlow})`); g.addColorStop(0.5, `rgba(${rgb},${0.12 * this.touchGlow})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(cx - r, cy - r, r * 2, r * 2); }
    c.globalCompositeOperation = 'source-over';
  }
  /** keep the cursor hidden during a run after a short idle */
  setPlaying(p) { this.hide = p; this.el.classList.toggle('is-play', p); if (this.hlEl) this.hlEl.classList.toggle('is-play', p); }
}

/* ============================================================== */
/*  TILT — smooth gravity dip where the pointer rests (0 vibration)*/
/* ============================================================== */
class Tilt {
  constructor(isOn) {
    this.isOn = isOn;
    this.map = new Map();
    this.running = false;
    this.cur = null;
    this.last = performance.now();
    const resolveEl = (target) => {
      if (!target || !target.closest) return null;
      return target.closest('[data-tilt="card"]') || target.closest('[data-tilt="panel"]');
    };
    const mv = (x, y, target) => {
      if (!this.isOn() || REDUCED() || document.body.dataset.state === 'PLAYING') {
        if (this.cur) { this._rest(this.cur); this.cur = null; }
        return;
      }
      const el = resolveEl(target);
      if (el !== this.cur) {
        if (this.cur) this._rest(this.cur);
        this.cur = el;
        if (el) this._snapshotRect(el);
      }
      if (el) this._aim(el, x, y);
    };
    window.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') mv(e.clientX, e.clientY, e.target); }, { passive: true });
    window.addEventListener('scroll', () => { if (this.cur) this._snapshotRect(this.cur); }, { passive: true, capture: true });
    window.addEventListener('resize', () => { this.map.forEach((s, el) => this._snapshotRect(el)); }, { passive: true });
    document.addEventListener('pointerleave', () => { if (this.cur) { this._rest(this.cur); this.cur = null; } });
  }
  _st(el) {
    let s = this.map.get(el);
    if (!s) {
      const isPanel = el.dataset.tilt === 'panel';
      s = { rx: 0, ry: 0, z: 0, tx: 0, ty: 0, tz: 0, k: isPanel ? 2.6 : 6.0, depth: isPanel ? 12 : 8, persp: isPanel ? 1600 : 750, rect: null };
      this.map.set(el, s);
    }
    return s;
  }
  _snapshotRect(el) {
    const s = this._st(el);
    const ref = (el.dataset.tilt === 'panel' && el.parentElement && el.parentElement.classList.contains('tilt-wrap')) ? el.parentElement : el;
    const prev = ref === el ? el.style.transform : null;
    if (prev) el.style.transform = '';
    const r = ref.getBoundingClientRect();
    if (prev) el.style.transform = prev;
    if (r.width >= 4 && r.height >= 4) s.rect = { left: r.left, top: r.top, width: r.width, height: r.height };
  }
  _aim(el, x, y) {
    const s = this._st(el);
    if (!s.rect) this._snapshotRect(el);
    const r = s.rect;
    if (!r || r.width < 4) return;
    const nx = clamp((x - r.left) / r.width * 2 - 1, -1, 1);
    const ny = clamp((y - r.top) / r.height * 2 - 1, -1, 1);
    const curve = v => Math.sign(v) * Math.pow(Math.abs(v), 1.35);
    const edge = Math.min(1, Math.hypot(nx, ny));
    s.ty = curve(nx) * s.k;
    s.tx = -curve(ny) * s.k;
    s.tz = -s.depth * (edge * edge);
    el.style.setProperty('--mx', ((nx * 0.5 + 0.5) * 100).toFixed(0) + '%');
    el.style.setProperty('--my', ((ny * 0.5 + 0.5) * 100).toFixed(0) + '%');
    this._kick();
  }
  _rest(el) { const s = this._st(el); s.tx = 0; s.ty = 0; s.tz = 0; this._kick(); }
  _kick() { if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(t => this._loop(t)); } }
  _loop(now) {
    const dt = Math.min(0.04, (now - this.last) / 1000); this.last = now;
    const alpha = 1 - Math.exp(-11 * dt);
    let any = false;
    this.map.forEach((s, el) => {
      if (!el.isConnected) { this.map.delete(el); return; }
      s.rx += (s.tx - s.rx) * alpha;
      s.ry += (s.ty - s.ry) * alpha;
      s.z  += (s.tz - s.z)  * alpha;
      const done = Math.abs(s.rx - s.tx) < 0.015 && Math.abs(s.ry - s.ty) < 0.015 && Math.abs(s.z - s.tz) < 0.05;
      if (done) {
        s.rx = s.tx; s.ry = s.ty; s.z = s.tz;
        if (s.tx === 0 && s.ty === 0 && s.tz === 0) { el.style.transform = ''; this.map.delete(el); return; }
      } else { any = true; }
      el.style.transform = `perspective(${s.persp}px) rotateX(${s.rx.toFixed(2)}deg) rotateY(${s.ry.toFixed(2)}deg) translateZ(${s.z.toFixed(1)}px)`;
    });
    if (any) requestAnimationFrame(t => this._loop(t)); else this.running = false;
  }
}

/* ============================================================== */
/*  SCROLL FX — smooth bi-directional reveal & collapse            */
/* ============================================================== */
class ScrollFX {
  constructor(text) { this.text = text; }
  attach(screen) {
    const sc = screen.querySelector('.screen-scroll'); if (!sc) return; sc.__scrollFx = true;
    const syncReveal = () => {
      const sr = sc.getBoundingClientRect();
      if (sr.height < 20) return;
      sc.querySelectorAll('[data-reveal]').forEach(el => {
        el.classList.add('rv');
        const r = el.getBoundingClientRect();
        const inView = r.top < sr.bottom - 10 && r.bottom > sr.top + 10;
        if (inView) { el.classList.remove('rv-below', 'rv-above'); el.classList.add('rv-in'); }
        else if (r.bottom <= sr.top + 10) { el.classList.remove('rv-in', 'rv-below'); el.classList.add('rv-above'); }
        else { el.classList.remove('rv-in', 'rv-above'); el.classList.add('rv-below'); }
      });
    };
    if (!sc.__onscroll) {
      let raf = 0;
      sc.__onscroll = () => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const p = clamp(sc.scrollTop / 120, 0, 1);
          screen.style.setProperty('--sp', p.toFixed(3));
          syncReveal();
          this.text.scrollUpdate(sc);
        });
      };
      sc.addEventListener('scroll', sc.__onscroll, { passive: true });
    }
    sc.__syncReveal = syncReveal;
    syncReveal();
    this.text.scrollUpdate(sc);
  }
}

/* ============================================================== */
/*  TEXT FX — smooth self-writing & scroll-collapsing headings     */
/* ============================================================== */
class TextFX {
  constructor(isFull) { this.isFull = isFull; }
  prepare(el) {
    if (el.dataset.fx === 'ready') return;
    const label = el.textContent.trim();
    el.setAttribute('aria-label', label);
    let i = 0;
    const walk = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(tok => {
            if (!tok) return;
            if (/^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span');
            w.className = 'w'; w.setAttribute('aria-hidden', 'true');
            Array.from(tok).forEach(ch => {
              const c = document.createElement('span');
              c.className = 'ch'; c.style.setProperty('--i', i++); c.textContent = ch;
              w.appendChild(c);
            });
            frag.appendChild(w);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    el.style.setProperty('--n', i); el.dataset.n = i; el.dataset.fx = 'ready'; el.style.setProperty('--p', 1);
    el.classList.remove('is-wave');
  }
  prepareAll(root) { root.querySelectorAll('[data-write]').forEach(el => this.prepare(el)); }
  playIn(root) {
    root.querySelectorAll('[data-write="enter"]').forEach((el, k) => {
      this.prepare(el);
      this._tween(el, 0, 1, 520 + (+el.dataset.n || 8) * 28, k * 85);
    });
    this.scrollUpdate(root.querySelector('.screen-scroll') || root);
  }
  reset(root) {
    root.querySelectorAll('[data-write="enter"]').forEach(el => {
      if (el.dataset.fx === 'ready') { el.style.setProperty('--p', 0); el.classList.add('is-writing'); }
    });
  }
  _tween(el, from, to, dur, delay = 0) {
    if (!this.isFull() || REDUCED()) { el.style.setProperty('--p', 1); el.classList.remove('is-writing'); return; }
    el.classList.add('is-writing');
    const t0 = performance.now() + delay;
    const step = now => {
      const k = clamp((now - t0) / dur, 0, 1);
      el.style.setProperty('--p', (from + (to - from) * easeIO(k)).toFixed(3));
      if (k < 1) requestAnimationFrame(step);
      else { el.style.setProperty('--p', 1); el.classList.remove('is-writing'); }
    };
    requestAnimationFrame(step);
    setTimeout(() => { el.style.setProperty('--p', to); if (to >= 1) el.classList.remove('is-writing'); }, dur + delay + 260);
  }
  scrollUpdate(sc) {
    if (!sc || !sc.querySelectorAll) return;
    const isDoc = sc === document;
    const rb = isDoc ? { top: 0, bottom: innerHeight, height: innerHeight } : sc.getBoundingClientRect();
    if (rb.height < 20) return;
    const st = isDoc ? (window.scrollY || 0) : (sc.scrollTop || 0);
    const band = Math.max(64, Math.min(130, rb.height * 0.22));
    sc.querySelectorAll('[data-write="scroll"]').forEach((el, idx) => {
      this.prepare(el);
      if (!this.isFull() || REDUCED()) { el.style.setProperty('--p', 1); el.classList.remove('is-writing'); return; }
      const r = el.getBoundingClientRect();
      const fromBottom = clamp((rb.bottom - r.top) / band, 0, 1);
      // Topmost headings stay 100% written before scrolling; only collapse letter-by-letter once scrolled past the top edge
      let fromTop = 1;
      if (st > 2 && r.top < rb.top + 4) {
        const span = Math.max(26, r.height + 10);
        fromTop = clamp((r.bottom - rb.top + 4) / span, 0, 1);
      }
      const p = (idx === 0 && st <= 2 && r.top < rb.bottom) ? 1 : Math.min(fromBottom, fromTop);
      el.style.setProperty('--p', p.toFixed(3));
      el.classList.toggle('is-writing', p < 0.995);
    });
  }
}

export function initFX({ root, getAccent, isFull }) {
  const text = new TextFX(isFull), scroll = new ScrollFX(text), tilt = new Tilt(isFull);
  const veil = new Veil(root.querySelector('#veil')), cursor = new Cursor(root.querySelector('#cursor'), root.querySelector('#aura'), getAccent);
  return { veil, cursor, tilt, scroll, text, isFull };
}
export { Veil, Cursor, Tilt, ScrollFX, TextFX };
