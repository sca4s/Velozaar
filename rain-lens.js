/**
 * =====================================================================
 * VELOZAAR · rain-lens.js
 * Physically inspired screen-space raindrops that land on the viewport
 * during rain (Monsoon, Midnight Drizzle front, Rainy Streetlamp),
 * coalesce when touching, roll down with stick-slip gravity & wobble,
 * and leave realistic beaded micro-droplet moisture trails.
 * Zero-allocation fixed pool for 60 FPS even on mobile.
 * =====================================================================
 */

const MAX_DROPS = 95;
const MAX_TRAIL = 140;

export class RainLens {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.w = 1;
    this.h = 1;
    this.dpr = 1;
    this.intensity = 0;
    this.target = 0;
    this.spawnAcc = 0;
    this.active = false;

    this.drops = Array.from({ length: MAX_DROPS }, () => ({
      on: false, x: 0, y: 0, r: 3, vy: 0, vx: 0,
      life: 0, maxLife: 6, stick: 0, trailAcc: 0, wobble: 0,
    }));
    this.trails = Array.from({ length: MAX_TRAIL }, () => ({
      on: false, x: 0, y: 0, r: 1.2, a: 0,
    }));
    this._tIdx = 0;

    if (this.cv) {
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }
  }

  resize() {
    if (!this.cv) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = Math.max(240, window.innerWidth);
    this.h = Math.max(160, window.innerHeight);
    this.cv.width = Math.floor(this.w * this.dpr);
    this.cv.height = Math.floor(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setIntensity(level) {
    this.target = Math.max(0, Math.min(1, Number(level) || 0));
  }

  _spawnDrop(budget) {
    for (let i = 0; i < budget; i++) {
      const d = this.drops[i];
      if (d.on) continue;
      d.on = true;
      d.x = Math.random() * this.w;
      d.y = Math.random() * this.h * 0.82;
      d.r = 2.0 + Math.pow(Math.random(), 1.9) * 6.8;
      d.vy = d.r > 4.6 ? (18 + Math.random() * 28) : 0;
      d.vx = 0;
      d.life = 0;
      d.maxLife = 4.5 + Math.random() * 5.5;
      d.stick = d.r > 4.6 ? 0.15 : (0.9 + Math.random() * 2.4);
      d.trailAcc = 0;
      d.wobble = Math.random() * 6.283;
      return;
    }
  }

  _spawnBead(x, y, r) {
    const t = this.trails[this._tIdx];
    this._tIdx = (this._tIdx + 1) % MAX_TRAIL;
    t.on = true;
    t.x = x + (Math.random() - 0.5) * 1.4;
    t.y = y;
    t.r = Math.max(0.85, Math.min(2.2, r * 0.28));
    t.a = 0.72;
  }

  /** @param {number} dt @param {number} speedNorm 0..1 @param {number} steer -1..1 @param {boolean} isLite */
  update(dt, speedNorm = 0.5, steer = 0, isLite = false) {
    if (!this.ctx) return;
    this.intensity += (this.target - this.intensity) * Math.min(1, dt * 1.8);

    const budget = isLite ? 28 : MAX_DROPS;
    const anyAlive = this.intensity > 0.02 || this.drops.some(d => d.on) || this.trails.some(t => t.on);
    if (!anyAlive) {
      if (this.active) {
        this.ctx.clearRect(0, 0, this.w, this.h);
        this.active = false;
      }
      return;
    }
    this.active = true;

    /* Spawn new droplets proportional to rain intensity */
    if (this.intensity > 0.04) {
      this.spawnAcc += dt * (8 + this.intensity * (isLite ? 14 : 38));
      while (this.spawnAcc >= 1) {
        this.spawnAcc -= 1;
        this._spawnDrop(budget);
      }
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    /* 1. Draw & fade moisture bead trails */
    for (let i = 0; i < MAX_TRAIL; i++) {
      const tr = this.trails[i];
      if (!tr.on) continue;
      tr.a -= dt * 0.22;
      if (tr.a <= 0.02) { tr.on = false; continue; }
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, tr.r, 0, 6.283);
      ctx.fillStyle = `rgba(215, 236, 255, ${(tr.a * 0.34).toFixed(3)})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tr.x - tr.r * 0.28, tr.y - tr.r * 0.28, tr.r * 0.35, 0, 6.283);
      ctx.fillStyle = `rgba(255, 255, 255, ${(tr.a * 0.62).toFixed(3)})`;
      ctx.fill();
    }

    /* 2. Step physics, coalescence & draw realistic refractive drops */
    for (let i = 0; i < budget; i++) {
      const d = this.drops[i];
      if (!d.on) continue;
      d.life += dt;
      d.wobble += dt * (4.5 + speedNorm * 4);

      /* Stick-slip surface tension: heavy drops break free and roll down */
      if (d.stick > 0) {
        d.stick -= dt * (0.7 + this.intensity * 0.9);
        if (d.r > 4.2 && Math.random() < dt * 1.4) d.stick = 0;
      } else {
        const grav = 42 + d.r * 24 + speedNorm * 45;
        d.vy = Math.min(460, d.vy + grav * dt);
        const lateral = Math.sin(d.wobble) * (14 + d.r * 2.2) - steer * 42;
        d.vx += (lateral - d.vx) * Math.min(1, dt * 6);
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        /* Leave beaded trail and slightly shrink as water smears behind */
        d.trailAcc += d.vy * dt;
        if (d.trailAcc > Math.max(9, d.r * 2.4)) {
          d.trailAcc = 0;
          this._spawnBead(d.x, d.y - d.r * 0.85, d.r);
          d.r = Math.max(1.8, d.r - 0.08);
          if (Math.random() < 0.14) {
            /* Brief stick-slip pause */
            d.vy *= 0.28;
            d.stick = 0.08 + Math.random() * 0.16;
          }
        }
      }

      /* Coalesce with nearby stationary drops (volume conservation r = cbrt(r1^3 + r2^3)) */
      if (d.vy > 25) {
        for (let j = 0; j < budget; j++) {
          if (i === j) continue;
          const o = this.drops[j];
          if (!o.on) continue;
          const dx = d.x - o.x, dy = d.y - o.y, dist = d.r + o.r;
          if (dx * dx + dy * dy < dist * dist * 0.9) {
            d.r = Math.min(10.5, Math.cbrt(d.r * d.r * d.r + o.r * o.r * o.r));
            d.vy = Math.max(d.vy, o.vy) + 18;
            d.stick = 0;
            o.on = false;
          }
        }
      }

      const fade = d.life > d.maxLife - 1 ? Math.max(0, d.maxLife - d.life) : Math.min(1, d.life * 4);
      if (d.y - d.r > this.h + 12 || d.life >= d.maxLife || (this.intensity < 0.02 && fade <= 0.02)) {
        d.on = false;
        continue;
      }

      /* Optical raindrop rendering: elongated teardrop when rolling, glossy spherical dome when resting */
      const stretch = 1 + Math.min(0.85, d.vy / 260);
      const rx = d.r * (1 / Math.sqrt(stretch));
      const ry = d.r * stretch;

      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.globalAlpha = fade * (0.72 + this.intensity * 0.28);

      /* Subtle contact shadow below drop */
      ctx.beginPath();
      ctx.ellipse(0.8, 1.4, rx * 1.05, ry * 1.04, 0, 0, 6.283);
      ctx.fillStyle = 'rgba(4, 10, 22, 0.24)';
      ctx.fill();

      /* Refractive body gradient (dark top refraction -> bright bottom caustic lens) */
      const grad = ctx.createRadialGradient(-rx * 0.25, -ry * 0.28, rx * 0.1, 0, ry * 0.18, ry * 1.15);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
      grad.addColorStop(0.45, 'rgba(165, 210, 245, 0.14)');
      grad.addColorStop(0.82, 'rgba(210, 240, 255, 0.42)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.62)');

      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, 6.283);
      ctx.fillStyle = grad;
      ctx.fill();

      /* Thin glossy rim */
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = 'rgba(220, 242, 255, 0.48)';
      ctx.stroke();

      /* Crisp upper-left sky specular highlight */
      ctx.beginPath();
      ctx.ellipse(-rx * 0.32, -ry * 0.34, rx * 0.26, ry * 0.18, -0.5, 0, 6.283);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.fill();

      /* Lower caustic glow crescent */
      ctx.beginPath();
      ctx.arc(0, ry * 0.28, rx * 0.56, 0.25, Math.PI - 0.25);
      ctx.lineWidth = Math.max(0.9, rx * 0.2);
      ctx.strokeStyle = 'rgba(235, 248, 255, 0.68)';
      ctx.stroke();

      ctx.restore();
    }
  }
}
