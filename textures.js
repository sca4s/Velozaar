/**
 * =====================================================================
 * VELOZAAR · textures.js
 * Procedural canvas textures. Pure 2D canvas (no WebGL), small and lazy
 * so they stay light on 2 GB phones. Each generator returns a canvas.
 * =====================================================================
 */

const mk = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** Small deterministic RNG (mulberry32). */
export function rngFrom(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const grad = (ctx, x0, y0, x1, y1, stops) => {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
};
const radial = (ctx, x, y, r0, r1, stops) => {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
};

/* ------------------------------ ROAD ------------------------------ */
/** Asphalt tile: 46 world units wide x 16 long. Neutral grey so material.color tints it. */
export function roadAsphalt(w = 512, h = 256) {
  const c = mk(w, h), x = c.getContext('2d'), R = rngFrom(11);
  x.fillStyle = '#cacdd4'; x.fillRect(0, 0, w, h);
  const img = x.getImageData(0, 0, w, h), d = img.data;
  for (let y = 0; y < h; y++) {
    for (let px = 0; px < w; px++) {
      const i = (y * w + px) * 4;
      /* Realistic longitudinal concrete/asphalt tining grooves + fine aggregate pebble grain */
      const groove = Math.sin(px * 1.45) * 6.5 + Math.sin(px * 0.42) * 3.5;
      const grit = (R() - 0.5) * 38;
      const spec = R() > 0.965 ? 18 : 0;
      const delta = groove + grit + spec;
      d[i] = Math.max(0, Math.min(255, d[i] + delta));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + delta));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + delta));
    }
  }
  x.putImageData(img, 0, 0);
  /* Concrete slab transverse expansion joints + bevel highlight */
  [0.02, 0.52].forEach(v => {
    const jy = Math.floor(v * h);
    x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(0, jy, w, 2);
    x.fillStyle = 'rgba(255,255,255,0.14)'; x.fillRect(0, jy + 2, w, 1);
  });
  /* Longitudinal concrete paving seams between lanes */
  [0.25, 0.5, 0.75].forEach(u => {
    x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(Math.floor(u * w) - 1, 0, 2, h);
  });
  /* Shoulder rumble-strip grooves */
  [0.028, 0.972].forEach(u => {
    const rx = Math.floor(u * w) - 4;
    for (let ry = 0; ry < h; ry += 10) {
      x.fillStyle = 'rgba(0,0,0,0.24)'; x.fillRect(rx, ry, 8, 4);
      x.fillStyle = 'rgba(255,255,255,0.10)'; x.fillRect(rx, ry + 4, 8, 1);
    }
  });
  /* Polished rubberized tyre tracks in all 4 lanes */
  [0.125, 0.375, 0.625, 0.875].forEach(u => {
    [-0.044, 0.044].forEach(o => {
      x.fillStyle = grad(x, (u + o - 0.032) * w, 0, (u + o + 0.032) * w, 0, [[0, 'rgba(0,0,0,0)'], [0.5, 'rgba(0,0,0,0.16)'], [1, 'rgba(0,0,0,0)']]);
      x.fillRect((u + o - 0.032) * w, 0, 0.064 * w, h);
    });
  });
  /* Hairline asphalt tar cracks + subtle repair patches */
  x.strokeStyle = 'rgba(0,0,0,0.18)'; x.lineWidth = 1.2;
  for (let i = 0; i < 10; i++) {
    let px = R() * w, py = R() * h; x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 6; k++) { px += (R() - 0.5) * 32; py += (R() - 0.3) * 20; x.lineTo(px, py); }
    x.stroke();
  }
  for (let i = 0; i < 5; i++) { x.fillStyle = 'rgba(0,0,0,0.06)'; x.fillRect(R() * w, R() * h, 28 + R() * 58, 16 + R() * 38); }
  return c;
}

/** Lane dashes + edge lines on transparent (tinted white). Same tile as the asphalt. */
export function roadDashes(w = 512, h = 256) {
  const c = mk(w, h), x = c.getContext('2d');
  x.fillStyle = '#fff';
  // 3 dashed lane dividers at u = .25,.5,.75 ; dash = 6.8/16 of the tile
  [0.25, 0.5, 0.75].forEach(u => x.fillRect(u * w - 3, h * 0.08, 6, h * 0.425));
  return c;
}
/** 2-Way Traffic road dashes: dashed dividers at u = .25 & .75 (centre u = .5 carries solid double divider). */
export function roadDashesTwoWay(w = 512, h = 256) {
  const c = mk(w, h), x = c.getContext('2d');
  x.fillStyle = '#fff';
  [0.25, 0.75].forEach(u => x.fillRect(u * w - 3, h * 0.08, 6, h * 0.425));
  return c;
}
/** Solid edge lines. */
export function roadEdges(w = 128, h = 8) {
  const c = mk(w, h), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); return c;
}

/** Neutral grain for ground planes (multiplied by ground colour). */
export function groundNoise(size = 256, amp = 18, seed = 7) {
  const c = mk(size), x = c.getContext('2d'), R = rngFrom(seed);
  x.fillStyle = '#e6e6e6'; x.fillRect(0, 0, size, size);
  const img = x.getImageData(0, 0, size, size), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * amp * 2; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  x.putImageData(img, 0, 0);
  // soft blotches so the tiling is not obvious
  for (let i = 0; i < 26; i++) {
    const px = R() * size, py = R() * size, r = 20 + R() * 46;
    x.fillStyle = radial(x, px, py, 0, r, [[0, R() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.09)'], [1, 'rgba(0,0,0,0)']]);
    x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  return c;
}

/** Overlay textures drawn on transparent so they cross-fade between worlds. */
export function synthGrid(size = 256) {
  const c = mk(size), x = c.getContext('2d');
  x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,0.95)';
  x.strokeRect(1.5, 1.5, size - 3, size - 3);
  x.lineWidth = 1.2; x.strokeStyle = 'rgba(255,255,255,0.35)';
  [0.5].forEach(t => { x.beginPath(); x.moveTo(t * size, 0); x.lineTo(t * size, size); x.moveTo(0, t * size); x.lineTo(size, t * size); x.stroke(); });
  return c;
}
export function deckPanels(size = 256) {
  const c = mk(size), x = c.getContext('2d');
  x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 2;
  x.strokeRect(1, 1, size - 2, size - 2);
  x.strokeStyle = 'rgba(255,255,255,0.28)'; x.lineWidth = 1;
  for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(i * size / 4, 0); x.lineTo(i * size / 4, size); x.stroke(); }
  x.fillStyle = 'rgba(255,255,255,0.5)';
  [[32, 32], [size - 32, 32], [32, size - 32], [size - 32, size - 32]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 3, 0, 7); x.fill(); });
  return c;
}
export function cobbles(size = 256, seed = 5) {
  const c = mk(size), x = c.getContext('2d'), R = rngFrom(seed);
  x.fillStyle = 'rgba(255,255,255,0.0)'; x.clearRect(0, 0, size, size);
  const rows = 8, rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 6, cw = size / cols, off = (r % 2) * cw / 2;
    for (let k = -1; k < cols; k++) {
      const px = k * cw + off + 2, py = r * rh + 2, shade = 0.16 + R() * 0.2;
      x.fillStyle = `rgba(255,255,255,${shade})`;
      x.beginPath(); x.roundRect ? x.roundRect(px, py, cw - 4, rh - 4, 6) : x.rect(px, py, cw - 4, rh - 4); x.fill();
    }
  }
  return c;
}

/* ------------------------------ SKY / FX ------------------------------ */
export function glowSprite(size = 128, inner = 0.0) {
  const c = mk(size), x = c.getContext('2d'), h = size / 2;
  x.fillStyle = radial(x, h, h, inner * h, h, [[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,255,255,0.55)'], [0.45, 'rgba(255,255,255,0.16)'], [1, 'rgba(255,255,255,0)']]);
  x.fillRect(0, 0, size, size);
  return c;
}
export function flareStar(size = 128) {
  const c = mk(size), x = c.getContext('2d'), h = size / 2;
  x.fillStyle = radial(x, h, h, 0, h, [[0, 'rgba(255,255,255,1)'], [0.12, 'rgba(255,255,255,0.5)'], [1, 'rgba(255,255,255,0)']]);
  x.fillRect(0, 0, size, size);
  x.fillStyle = grad(x, 0, h, size, h, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
  x.fillRect(0, h - 1.4, size, 2.8);
  x.fillStyle = grad(x, h, 0, h, size, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']]);
  x.fillRect(h - 1.2, 0, 2.4, size);
  return c;
}
/** Soft cumulus puff (white, alpha shaded so tinting looks volumetric). */
export function softCloud(size = 256, seed = 3) {
  const c = mk(size, size / 2), x = c.getContext('2d'), R = rngFrom(seed), w = size, h = size / 2;
  const blobs = 11;
  for (let i = 0; i < blobs; i++) {
    const t = i / (blobs - 1), bx = w * (0.14 + t * 0.72) + (R() - 0.5) * 16;
    const r = h * (0.26 + Math.sin(t * Math.PI) * 0.26 + R() * 0.07), by = h * 0.66 - Math.sin(t * Math.PI) * h * 0.16 + (R() - 0.5) * 10;
    x.fillStyle = radial(x, bx, by - r * 0.15, r * 0.1, r, [[0, 'rgba(255,255,255,0.95)'], [0.55, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);
    x.fillRect(bx - r, by - r, r * 2, r * 2);
  }
  // flat dark-ish base for realism
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = grad(x, 0, h * 0.3, 0, h, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(120,135,165,0.55)']]);
  x.fillRect(0, 0, w, h);
  return c;
}
export function moonDisc(size = 256, phase = 0.5) {
  const c = mk(size), x = c.getContext('2d'), h = size / 2, R = rngFrom(9);
  const draw = col => {
    x.fillStyle = col; x.beginPath(); x.arc(h, h, h * 0.94, 0, 7); x.fill();
  };
  x.fillStyle = radial(x, h * 0.9, h * 0.85, 4, h * 0.95, [[0, '#ffffff'], [1, '#c7d0e4']]);
  x.beginPath(); x.arc(h, h, h * 0.94, 0, 7); x.fill();
  x.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 16; i++) {
    const a = R() * 6.28, d = R() * h * 0.7, cx = h + Math.cos(a) * d, cy = h + Math.sin(a) * d, r = 5 + R() * 22;
    x.fillStyle = radial(x, cx, cy, 0, r, [[0, 'rgba(110,125,160,0.32)'], [1, 'rgba(110,125,160,0)']]);
    x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  // phase: 0 = new, .5 = full. Shadow = half disc + terminator ellipse, leaving faint earthshine.
  const f = Math.cos(phase * Math.PI * 2), waxing = phase < 0.5;
  if (Math.abs(phase - 0.5) > 0.03) {
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(8,12,26,0.93)';
    x.beginPath();
    const R2 = h * 0.95, sgn = waxing ? -1 : 1;          // shadow side
    x.arc(h, h, R2, -Math.PI / 2, Math.PI / 2, !waxing);   // half disc on the shadow side
    const ex = Math.abs(f) * R2;
    if (f > 0) x.ellipse(h, h, ex, R2, 0, Math.PI / 2, -Math.PI / 2, waxing);   // crescent: shadow grows
    else x.ellipse(h, h, ex, R2, 0, Math.PI / 2, -Math.PI / 2, !waxing);        // gibbous: shadow shrinks
    x.closePath(); x.fill();
  }
  return c;
}
export function sunDisc(size = 256) {
  const c = mk(size), x = c.getContext('2d'), h = size / 2;
  x.fillStyle = radial(x, h, h, 0, h, [[0, '#ffffff'], [0.62, '#fff6d8'], [0.7, 'rgba(255,238,190,0.9)'], [1, 'rgba(255,230,170,0)']]);
  x.fillRect(0, 0, size, size);
  return c;
}
export function rainbowArc(w = 512, h = 256) {
  const c = mk(w, h), x = c.getContext('2d'), cx = w / 2, cy = h;
  const bands = ['#ff4d4d', '#ff9a3d', '#ffe14d', '#5fe38a', '#4db8ff', '#6a6dff', '#9a5bff'];
  bands.forEach((col, i) => {
    x.strokeStyle = col; x.lineWidth = 10; x.globalAlpha = 0.7;
    x.beginPath(); x.arc(cx, cy, w * 0.46 - i * 9, Math.PI, 2 * Math.PI); x.stroke();
  });
  x.globalAlpha = 1;
  return c;
}

/* ------------------------------ PARTICLES ------------------------------ */
export function particle(kind = 'dot', size = 64) {
  const c = mk(size), x = c.getContext('2d'), h = size / 2;
  switch (kind) {
    case 'petal': {
      // Delicate 5-petal spring blossom flower with soft sunlit stamen center
      x.translate(h, h);
      for (let p = 0; p < 5; p++) {
        x.save(); x.rotate((p * Math.PI * 2) / 5);
        x.fillStyle = radial(x, 0, -h * 0.34, 1, h * 0.44, [[0, 'rgba(255,255,255,1)'], [0.78, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0.12)']]);
        x.beginPath(); x.ellipse(0, -h * 0.34, h * 0.22, h * 0.36, 0, 0, Math.PI * 2); x.fill();
        x.restore();
      }
      x.fillStyle = 'rgba(255,244,175,0.96)';
      x.beginPath(); x.arc(0, 0, h * 0.14, 0, Math.PI * 2); x.fill();
      break;
    }
    case 'springLeaf': {
      // Fresh curved young spring leaf with crisp pale midrib
      x.translate(h, h); x.rotate(-0.45);
      x.fillStyle = radial(x, -h * 0.1, -h * 0.1, 2, h * 0.78, [[0, 'rgba(255,255,255,1)'], [0.85, 'rgba(235,255,235,0.92)'], [1, 'rgba(220,255,220,0.45)']]);
      x.beginPath();
      x.moveTo(-h * 0.72, h * 0.08);
      x.quadraticCurveTo(-h * 0.05, -h * 0.62, h * 0.74, -h * 0.06);
      x.quadraticCurveTo(h * 0.02, h * 0.48, -h * 0.72, h * 0.08);
      x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.65)'; x.lineWidth = 1.6;
      x.beginPath(); x.moveTo(-h * 0.76, h * 0.09); x.quadraticCurveTo(0, -h * 0.04, h * 0.64, -h * 0.05); x.stroke();
      break;
    }
    case 'leaf': {
      // Realistic curled dry autumn leaf with organic lobed contour, stem & veins
      x.translate(h, h); x.rotate(0.55);
      x.fillStyle = radial(x, -h * 0.12, -h * 0.08, 2, h * 0.85, [[0, 'rgba(255,255,255,1)'], [0.75, 'rgba(242,232,218,0.96)'], [1, 'rgba(180,150,120,0.82)']]);
      x.beginPath();
      x.moveTo(-h * 0.78, h * 0.04);
      x.bezierCurveTo(-h * 0.42, -h * 0.54, -h * 0.12, -h * 0.68, h * 0.12, -h * 0.46);
      x.bezierCurveTo(h * 0.34, -h * 0.56, h * 0.58, -h * 0.32, h * 0.78, -h * 0.05);
      x.bezierCurveTo(h * 0.54, h * 0.34, h * 0.24, h * 0.56, -h * 0.06, h * 0.44);
      x.bezierCurveTo(-h * 0.36, h * 0.54, -h * 0.58, h * 0.28, -h * 0.78, h * 0.04);
      x.fill();
      x.strokeStyle = 'rgba(42,18,4,0.52)'; x.lineWidth = 2.2; x.lineCap = 'round';
      x.beginPath(); x.moveTo(-h * 0.88, h * 0.08); x.quadraticCurveTo(-h * 0.04, -h * 0.02, h * 0.68, -h * 0.04); x.stroke();
      x.lineWidth = 1.25;
      for (const vx of [-0.36, -0.06, 0.24]) {
        x.beginPath(); x.moveTo(h * vx, 0); x.lineTo(h * (vx + 0.22), -h * 0.28); x.stroke();
        x.beginPath(); x.moveTo(h * vx, 0); x.lineTo(h * (vx + 0.22), h * 0.26); x.stroke();
      }
      break;
    }
    case 'bubble': {
      x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 3; x.beginPath(); x.arc(h, h, h * 0.78, 0, 7); x.stroke();
      x.fillStyle = radial(x, h * 0.7, h * 0.65, 0, h * 0.9, [[0, 'rgba(255,255,255,0.28)'], [1, 'rgba(255,255,255,0.02)']]);
      x.beginPath(); x.arc(h, h, h * 0.78, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.9)'; x.beginPath(); x.arc(h * 0.68, h * 0.62, h * 0.12, 0, 7); x.fill(); break;
    }
    case 'spark': {
      x.fillStyle = radial(x, h, h, 0, h, [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']]); x.fillRect(0, 0, size, size);
      x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillRect(h - 1, 4, 2, size - 8); x.fillRect(4, h - 1, size - 8, 2); break;
    }
    case 'flake': {
      // Crisp 6-pointed crystalline winter snowflake with dendritic branches
      x.translate(h, h);
      x.strokeStyle = 'rgba(255,255,255,0.96)'; x.lineCap = 'round';
      for (let b = 0; b < 6; b++) {
        x.save(); x.rotate((b * Math.PI) / 3);
        x.lineWidth = 2.3;
        x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -h * 0.78); x.stroke();
        x.lineWidth = 1.5;
        for (const r of [0.36, 0.58]) {
          x.beginPath(); x.moveTo(0, -h * r); x.lineTo(-h * 0.19, -h * (r + 0.17)); x.stroke();
          x.beginPath(); x.moveTo(0, -h * r); x.lineTo(h * 0.19, -h * (r + 0.17)); x.stroke();
        }
        x.restore();
      }
      x.fillStyle = radial(x, 0, 0, 0, h * 0.36, [[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]);
      x.beginPath(); x.arc(0, 0, h * 0.36, 0, Math.PI * 2); x.fill();
      break;
    }
    case 'sand': {
      // Wind-whipped blazing dry sand piece with sunlit streak and sharp mineral grain
      x.translate(h, h); x.rotate(-0.12);
      const g = x.createLinearGradient(-h * 0.88, 0, h * 0.88, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.32, 'rgba(255,244,210,0.82)');
      g.addColorStop(0.74, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.beginPath(); x.ellipse(0, 0, h * 0.86, h * 0.17, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#fff';
      x.beginPath();
      x.moveTo(h * 0.10, -h * 0.18); x.lineTo(h * 0.34, -h * 0.06);
      x.lineTo(h * 0.26, h * 0.18); x.lineTo(h * 0.02, h * 0.10);
      x.closePath(); x.fill();
      break;
    }
    case 'heatMote': {
      // Shimmering hot desert grit / sunlit summer ember dust
      x.fillStyle = radial(x, h, h, 0, h * 0.72, [[0, 'rgba(255,255,240,1)'], [0.4, 'rgba(255,232,170,0.75)'], [1, 'rgba(255,200,120,0)']]);
      x.beginPath(); x.arc(h, h, h * 0.72, 0, Math.PI * 2); x.fill();
      break;
    }
    default: {
      x.fillStyle = radial(x, h, h, 0, h, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);
      x.fillRect(0, 0, size, size);
    }
  }
  return c;
}

/* ------------------------------ CITY / GOTHIC ------------------------------ */
/** Skyscraper facade: dark glass with randomly lit windows (white — tinted by material). */
export function windowFacade(w = 128, h = 256, seed = 1, density = 0.42, bg = '#10141c', off = 'rgba(40,52,74,0.85)') {
  const c = mk(w, h), x = c.getContext('2d'), R = rngFrom(seed);
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  const cols = 8, rows = 22, cw = w / cols, rh = h / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const on = R() < density;
    const warm = R();
    x.fillStyle = on ? (warm > 0.72 ? '#ffd9a0' : warm > 0.35 ? '#fff4dc' : '#bfe9ff') : off;
    x.fillRect(k * cw + cw * 0.18, r * rh + rh * 0.2, cw * 0.64, rh * 0.58);
  }
  return c;
}
/** Stained-glass rose window (colour — used on a glowing disc). */
export function roseWindow(size = 256) {
  const c = mk(size), x = c.getContext('2d'), h = size / 2;
  const cols = ['#e63946', '#2a6fdb', '#f4b942', '#1f9d6a', '#7a4ee0', '#ff7a1a'];
  x.fillStyle = '#0b0d14'; x.beginPath(); x.arc(h, h, h, 0, 7); x.fill();
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * 6.283, a1 = ((i + 1) / 12) * 6.283;
    x.fillStyle = cols[i % cols.length];
    x.beginPath(); x.moveTo(h, h); x.arc(h, h, h * 0.93, a0 + 0.02, a1 - 0.02); x.closePath(); x.fill();
  }
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * 6.283, px = h + Math.cos(a) * h * 0.58, py = h + Math.sin(a) * h * 0.58;
    x.fillStyle = cols[(i + 3) % cols.length]; x.beginPath(); x.arc(px, py, h * 0.17, 0, 7); x.fill();
    x.strokeStyle = '#0b0d14'; x.lineWidth = 3; x.stroke();
  }
  x.fillStyle = '#f9e9a8'; x.beginPath(); x.arc(h, h, h * 0.16, 0, 7); x.fill();
  x.strokeStyle = '#0b0d14'; x.lineWidth = 5;
  for (let r of [0.3, 0.62, 0.93]) { x.beginPath(); x.arc(h, h, h * r, 0, 7); x.stroke(); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; x.beginPath(); x.moveTo(h, h); x.lineTo(h + Math.cos(a) * h, h + Math.sin(a) * h); x.stroke(); }
  return c;
}
export function vinyl(size = 256) {
  const c = mk(size), x = c.getContext('2d'), h = size / 2;
  x.fillStyle = '#0a0a0c'; x.beginPath(); x.arc(h, h, h, 0, 7); x.fill();
  x.strokeStyle = 'rgba(255,255,255,0.07)'; x.lineWidth = 1;
  for (let r = h * 0.36; r < h * 0.97; r += 3.2) { x.beginPath(); x.arc(h, h, r, 0, 7); x.stroke(); }
  x.fillStyle = grad(x, 0, 0, size, size, [[0, 'rgba(255,255,255,0.0)'], [0.45, 'rgba(255,255,255,0.18)'], [0.55, 'rgba(255,255,255,0.0)'], [1, 'rgba(255,255,255,0.12)']]);
  x.beginPath(); x.arc(h, h, h * 0.97, 0, 7); x.fill();
  x.fillStyle = '#e0852b'; x.beginPath(); x.arc(h, h, h * 0.3, 0, 7); x.fill();
  x.fillStyle = '#251a10'; x.beginPath(); x.arc(h, h, h * 0.045, 0, 7); x.fill();
  x.fillStyle = 'rgba(255,240,210,0.9)'; x.fillRect(h - h * 0.2, h + h * 0.1, h * 0.4, 3);
  return c;
}
export function haloRings(size = 256) {
  const c = mk(size), x = c.getContext('2d'), h = size / 2;
  [[0.95, 8, 0.95], [0.78, 5, 0.75], [0.6, 4, 0.6], [0.42, 3, 0.5]].forEach(([r, lw, a]) => {
    x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = lw; x.beginPath(); x.arc(h, h, h * r, 0, 7); x.stroke();
  });
  x.fillStyle = radial(x, h, h, 0, h, [[0, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]); x.fillRect(0, 0, size, size);
  return c;
}
export function holoScan(size = 128) {
  const c = mk(size), x = c.getContext('2d');
  x.fillStyle = 'rgba(255,255,255,0.14)'; x.fillRect(0, 0, size, size);
  x.fillStyle = 'rgba(255,255,255,0.5)';
  for (let y = 0; y < size; y += 6) x.fillRect(0, y, size, 1.6);
  x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 4; x.strokeRect(2, 2, size - 4, size - 4);
  return c;
}
export function foamStreaks(size = 256, seed = 4) {
  const c = mk(size), x = c.getContext('2d'), R = rngFrom(seed);
  for (let i = 0; i < 46; i++) {
    const px = R() * size, py = R() * size, l = 10 + R() * 34;
    x.fillStyle = radial(x, px, py, 0, l, [[0, `rgba(255,255,255,${0.18 + R() * 0.3})`], [1, 'rgba(255,255,255,0)']]);
    x.save(); x.translate(px, py); x.scale(0.28, 1); x.translate(-px, -py); x.fillRect(px - l, py - l, l * 2, l * 2); x.restore();
  }
  return c;
}
/** Wooden walnut tabletop (lo-fi). */
export function walnut(size = 128, seed = 2) {
  const c = mk(size), x = c.getContext('2d'), R = rngFrom(seed);
  x.fillStyle = '#6b3f22'; x.fillRect(0, 0, size, size);
  for (let i = 0; i < 38; i++) {
    x.strokeStyle = `rgba(${40 + R() * 40},${20 + R() * 20},8,${0.12 + R() * 0.2})`; x.lineWidth = 1 + R() * 2;
    x.beginPath(); const y = R() * size; x.moveTo(0, y); x.bezierCurveTo(size * 0.3, y + R() * 12 - 6, size * 0.6, y + R() * 12 - 6, size, y + R() * 8 - 4); x.stroke();
  }
  return c;
}

/* ------------------------------ ENV CUBE ------------------------------ */
/** Faces for a tiny fake environment cube (reflections on paint / chrome / wet road). */
export function envFace(kind, top = '#6fa8ff', mid = '#dfe9f5', bottom = '#20252e', size = 64) {
  const c = mk(size), x = c.getContext('2d');
  if (kind === 'up') x.fillStyle = top;
  else if (kind === 'down') x.fillStyle = bottom;
  else x.fillStyle = grad(x, 0, 0, 0, size, [[0, top], [0.48, mid], [0.52, mid], [0.56, bottom], [1, bottom]]);
  x.fillRect(0, 0, size, size);
  if (kind === 'front') { x.fillStyle = radial(x, size * 0.6, size * 0.46, 0, size * 0.22, [[0, 'rgba(255,248,220,0.95)'], [1, 'rgba(255,248,220,0)']]); x.fillRect(0, 0, size, size); }
  return c;
}

/** Headlight pool on the road, drawn in front of the car (bright near the bumper). kind: flood | razor | cross | scan */
export function headPool(kind = 'flood', w = 128, h = 256) {
  const c = mk(w, h), x = c.getContext('2d');
  const cx = w / 2;
  if (kind === 'razor') {
    [-0.22, 0.22].forEach(o => { x.fillStyle = grad(x, 0, h, 0, 0, [[0, 'rgba(255,255,255,0.95)'], [0.5, 'rgba(255,255,255,0.3)'], [1, 'rgba(255,255,255,0)']]);
      x.beginPath(); x.moveTo(cx + o * w - 5, h); x.lineTo(cx + o * w + 5, h); x.lineTo(cx + o * w * 1.9 + 14, 0); x.lineTo(cx + o * w * 1.9 - 14, 0); x.fill(); });
  } else if (kind === 'cross') {
    x.fillStyle = grad(x, 0, h, 0, 0, [[0, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
    x.beginPath(); x.moveTo(cx - 6, h); x.lineTo(cx + 6, h); x.lineTo(cx + 22, 0); x.lineTo(cx - 22, 0); x.fill();
    x.fillStyle = grad(x, 0, h * 0.55, w, h * 0.55, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']]); x.fillRect(0, h * 0.5, w, 8);
  } else if (kind === 'scan') {
    x.fillStyle = grad(x, 0, h, 0, 0, [[0, 'rgba(255,255,255,0.85)'], [1, 'rgba(255,255,255,0)']]);
    x.beginPath(); x.moveTo(cx - 3, h); x.lineTo(cx + 3, h); x.lineTo(cx + 12, 0); x.lineTo(cx - 12, 0); x.fill();
  } else {
    const img = x.createImageData(w, h), d = img.data;       // two soft lobes, gaussian edges, fading with distance
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = 1 - j / (h - 1), u = i / (w - 1) - 0.5; const spread = 0.12 + v * 0.3; let a = 0; [-0.17, 0.17].forEach(o => { const z = (u - o * (1 - v * 0.4)) / spread; a += Math.exp(-z * z); });
      a *= Math.pow(1 - v, 1.5) * (1 - Math.exp(-(1 - v) * 18)); const k = (j * w + i) * 4; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.max(0, Math.min(255, a * 190)); }
    x.putImageData(img, 0, 0);
  }
  return c;
}
/** Soft vertical aurora curtain (white — tinted by the material). */
export function auroraCurtain(w = 256, h = 128, seed = 12) {
  const c = mk(w, h), x = c.getContext('2d'), R = rngFrom(seed);
  for (let i = 0; i < 46; i++) { const px = (i / 46) * w + R() * 4, hh = h * (0.45 + R() * 0.5);
    x.fillStyle = grad(x, 0, h, 0, h - hh, [[0, 'rgba(255,255,255,0)'], [0.35, `rgba(255,255,255,${0.25 + R() * 0.4})`], [1, 'rgba(255,255,255,0)']]); x.fillRect(px, h - hh, w / 46 + 1, hh); }
  return c;
}
/** License plate (callsign) texture. */
export function plate(text = 'VELOZ', w = 256, h = 96) {
  const c = mk(w, h), x = c.getContext('2d');
  x.fillStyle = '#e9eef5'; x.beginPath(); x.roundRect ? x.roundRect(2, 2, w - 4, h - 4, 10) : x.rect(2, 2, w - 4, h - 4); x.fill();
  x.strokeStyle = '#111'; x.lineWidth = 4; x.stroke();
  x.fillStyle = '#10141c'; x.font = '700 58px "Chakra Petch", "JetBrains Mono", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText((text || 'VELOZ').slice(0, 6).toUpperCase(), w / 2, h / 2 + 3);
  return c;
}

/** Target reticle (lock-on / sonar). */
export function reticle(size = 96) {
  const c = mk(size), x = c.getContext('2d'), h = size / 2; x.strokeStyle = '#fff'; x.lineWidth = 5; x.lineCap = 'round';
  x.beginPath(); x.arc(h, h, h * 0.62, 0, 7); x.stroke(); x.lineWidth = 6;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; x.beginPath(); x.moveTo(h + Math.cos(a) * h * 0.82, h + Math.sin(a) * h * 0.82); x.lineTo(h + Math.cos(a) * h * 0.98, h + Math.sin(a) * h * 0.98); x.stroke(); }
  x.fillStyle = '#fff'; x.beginPath(); x.arc(h, h, 4, 0, 7); x.fill(); return c;
}
export function ringTex(size = 128) { const c = mk(size), x = c.getContext('2d'), h = size / 2; x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.arc(h, h, h * 0.9, 0, 7); x.stroke(); x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 14; x.beginPath(); x.arc(h, h, h * 0.84, 0, 7); x.stroke(); return c; }

/** Soft headlight shaft: gaussian across, long fade along (u across, v along: 0 = lamp, 1 = far). */
export function beamTex(w = 64, h = 256) {
  const c = mk(w, h), x = c.getContext('2d'), img = x.createImageData(w, h), d = img.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = (i / (w - 1) - 0.5) / 0.26, v = j / (h - 1); const a = Math.exp(-u * u) * Math.pow(1 - v, 1.7) * (1 - Math.exp(-v * 24)); const k = (j * w + i) * 4; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.max(0, Math.min(255, a * 255)); }
  x.putImageData(img, 0, 0); return c;
}
/** Contact shadow blob. */
export function blobShadow(size = 128) {
  const c = mk(size), x = c.getContext('2d'), h = size / 2;
  x.fillStyle = radial(x, h, h, 0, h, [[0, 'rgba(0,0,0,0.85)'], [0.55, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]); x.fillRect(0, 0, size, size); return c;
}

/** Riverbank shoreline embankment texture: wet dark pebbles & damp silt at u=0 (waterline),
 *  grading into river sand, smooth stones and mossy turf up the bank (u=1). Tiles seamlessly along Y. */
export function riverBank(w = 256, h = 256, seed = 19) {
  const c = mk(w, h), x = c.getContext('2d'), R = rngFrom(seed);
  // Base cross-bank gradient: dark wet waterline -> warm damp gravel -> dry sand/earth -> outer turf edge
  x.fillStyle = grad(x, 0, 0, w, 0, [
    [0.0, '#44484d'],
    [0.18, '#6a6558'],
    [0.42, '#a89c86'],
    [0.72, '#c8bfa9'],
    [1.0, '#b5ba9e']
  ]);
  x.fillRect(0, 0, w, h);
  // Fine mineral grain
  const img = x.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (R() - 0.5) * 26;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  x.putImageData(img, 0, 0);
  // Smooth river pebbles & cobbles clustered near the waterline & mid-bank (wrapped along Y for seamless tiling)
  for (let i = 0; i < 190; i++) {
    const u = Math.pow(R(), 1.35) * 0.82;
    const px = u * w, py = R() * h;
    const rx = 2.5 + R() * 6.5, ry = 2.0 + R() * 5.0;
    const shade = u < 0.25 ? (55 + (R() * 45 | 0)) : (115 + (R() * 85 | 0));
    const col = `rgba(${shade},${Math.max(0, shade - 4)},${Math.max(0, shade - 12)},${(0.32 + R() * 0.35).toFixed(2)})`;
    const ang = R() * Math.PI;
    for (const oy of [-h, 0, h]) {
      x.save(); x.translate(px, py + oy); x.rotate(ang);
      x.fillStyle = col;
      x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, 6.283); x.fill();
      x.restore();
    }
  }
  // Subtle damp wave-wash streaks parallel to shore
  for (let i = 0; i < 14; i++) {
    const sx = (0.04 + R() * 0.26) * w;
    x.fillStyle = `rgba(20, 28, 36, ${(0.12 + R() * 0.14).toFixed(2)})`;
    x.fillRect(sx, 0, 2 + R() * 5, h);
  }
  return c;
}
