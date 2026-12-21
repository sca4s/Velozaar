/**
 * =====================================================================
 * VELOZAAR · structures.js
 * Big roadside / waterside structures as declarative parts:
 *   flyover · underpass (city) · rockTunnel (mountain) · glassTunnel (under water,
 *   glass walls + fish) · portal (cyber) · stringLamps (lo-fi) ·
 *   aqueduct + bridge (boat mode).
 * Buckets: lit / glow / trans / add / roof (fades for the top-down camera) / tx:win.
 * =====================================================================
 */
import { box, cyl, cone, ball, dodeca, torus, plane, disc, loft, quad, buildBundle } from './geo-kit.js';

export const STRUCT_STYLES = {
  concrete: { body: 0x8a8f99, dark: 0x5c616b, rail: 0xc9ced6, glow: 0xffd9a0, glow2: 0xffb35c },
  neon:     { body: 0x242a38, dark: 0x151922, rail: 0x2e3544, glow: 0x2fe8ff, glow2: 0xff8a1f },
  stone:    { body: 0x8d93a1, dark: 0x5d6370, rail: 0xb3b8c4, glow: 0xffb35c, glow2: 0xffd27a },
  pearl:    { body: 0xf1efe8, dark: 0xcfd3dc, rail: 0xffffff, glow: 0xffd27a, glow2: 0xfff1b8 },
  brick:    { body: 0x8a5a3c, dark: 0x5a3a28, rail: 0xb07a3a, glow: 0xffcf8a, glow2: 0xffb35c }
};

/** len = z extent · enclosed = ceiling above the road · halfW = x extent that hides props */
export const STRUCT_META = {
  flyover:    { len: 26,  enclosed: false, halfW: 36, gap: 360 },
  underpass:  { len: 64,  enclosed: true,  halfW: 70, gap: 760 },
  rockTunnel: { len: 96,  enclosed: true,  halfW: 90, gap: 980 },
  glassTunnel:{ len: 116, enclosed: true,  halfW: 70, gap: 980 },
  portal:     { len: 8,   enclosed: false, halfW: 32, gap: 520 },
  stringLamps:{ len: 6,   enclosed: false, halfW: 32, gap: 420 },
  aqueduct:   { len: 360, enclosed: false, halfW: 152, gap: 1500, valley: true },
  bridge:     { len: 22,  enclosed: false, halfW: 70, gap: 520 },
  crystalGrotto: { len: 96, enclosed: true, halfW: 90, gap: 1000 },
  stormDrain: { len: 80,  enclosed: true,  halfW: 70, gap: 860 },
  cavern:     { len: 110, enclosed: true,  halfW: 100, gap: 1050 },
  aqueductArch: { len: 12, enclosed: false, halfW: 40, gap: 700 },
  morphGate:  { len: 8,   enclosed: false, halfW: 36, gap: 99999 }
};

/** Smooth 0..1 profile along an aqueduct (z relative to its centre). */
export const AQ_HALF = 180, AQ_RAMP = 90, AQ_DEPTH = 13;
export function aqueductProfile(z) {
  const a = Math.abs(z);
  if (a >= AQ_HALF) return 0;
  if (a <= AQ_HALF - AQ_RAMP) return 1;
  const t = (AQ_HALF - a) / AQ_RAMP;
  return t * t * (3 - 2 * t);
}
/** Shared river & aqueduct channel half-width (total width = 116 units) so both maintain exact matching dimensions. */
export const RIVER_HALF = 58.0;
export const AQ_TROUGH = RIVER_HALF;

const R = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647);

/* ---------------------------- builders ---------------------------- */

/** Builds smooth left+right sloped approach/exit ramps + tapered piers + embankments */
function sideRamps(S, startX, deckY, deckL, rampLen = 88, segs = 5, withWater = false) {
  const o = [], step = rampLen / segs, railZ = deckL / 2 - 0.35;
  [-1, 1].forEach(s => {
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const x0 = s * (startX + t0 * rampLen), x1 = s * (startX + t1 * rampLen);
      const y0 = deckY * (1 - t0 * t0 * (3 - 2 * t0) * 0.92), y1 = deckY * (1 - t1 * t1 * (3 - 2 * t1) * 0.92);
      const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0;
      const segLen = Math.hypot(dx, dy) + 0.5, ang = Math.atan2(dy, dx);
      // Sloped deck slab + guardrails + under-edge glow
      o.push(
        box(xm, ym, 0, segLen, 1.25, deckL, S.body, { rot: [0, 0, ang] }),
        box(xm, ym + 0.95, railZ, segLen, 0.85, 0.45, S.rail, { rot: [0, 0, ang] }),
        box(xm, ym + 0.95, -railZ, segLen, 0.85, 0.45, S.rail, { rot: [0, 0, ang] })
      );
      if (withWater) {
        o.push(box(xm, ym + 0.72, 0, segLen, 0.35, deckL * 0.58, 0x39d7ff, { g: true, rot: [0, 0, ang] }));
      } else {
        o.push(box(xm, ym - 0.65, railZ, segLen * 0.9, 0.2, 0.22, S.glow, { g: true, rot: [0, 0, ang] }));
      }
      // Support piers stepping down cleanly into the ground (last segment = solid abutment embankment)
      if (i < segs - 1 && ym > 2.2) {
        o.push(
          box(x1, y1 / 2 - 0.2, 0, 2.2, Math.max(1.2, y1 - 0.4), deckL * 0.72, S.dark),
          box(x1, y1 - 0.85, 0, 3.0, 0.75, deckL * 0.82, S.body)
        );
      } else if (i === segs - 1) {
        const minX = Math.min(x0, x1), maxX = Math.max(x0, x1);
        o.push(loft(-0.4, Math.max(0.8, ym + 0.3), [minX - 2, maxX + 2, -deckL * 0.62, deckL * 0.62], [minX, maxX, -deckL * 0.52, deckL * 0.52], S.dark));
      }
    }
  });
  return o;
}
function flyover(S, span = 31, y = 9.6, L = 24) {
  const w = span * 2 + 4, o = [
    box(0, y, 0, w, 1.25, L, S.body), box(0, y + 1.0, L / 2 - 0.35, w, 0.9, 0.5, S.rail), box(0, y + 1.0, -L / 2 + 0.35, w, 0.9, 0.5, S.rail),
    box(0, y - 0.7, L / 2 - 0.4, w - 6, 0.25, 0.3, S.glow, { g: true }), box(0, y - 0.7, -L / 2 + 0.4, w - 6, 0.25, 0.3, S.glow, { g: true }),
    box(span - 3.5, y / 2 - 0.3, 0, 2.6, y - 0.6, L - 4, S.dark, { mx: true }), box(span - 3.5, y - 1.0, 0, 3.6, 0.9, L - 2, S.body, { mx: true }),
    box(0, y - 0.45, 0, w - 8, 0.2, L - 2, S.dark),
    ...sideRamps(S, span + 1.5, y, L, 84, 5, false)
  ];
  for (let i = -3; i <= 3; i++) o.push(box(i * (span * 0.3), y + 2.1, L / 2 - 0.35, 0.3, 1.1, 0.3, S.dark));
  return { parts: o };
}
function underpass(S, L = 64) {
  const r = R(7), o = [
    box(-26.2, 5.5, 0, 1.6, 11, L, S.body), box(26.2, 5.5, 0, 1.6, 11, L, S.body),
    box(0, 11.5, 0, 54, 1.2, L, S.dark, { bk: 'roof' }), box(0, 11.0, L / 2, 56, 2.2, 1.6, S.body), box(0, 11.0, -L / 2, 56, 2.2, 1.6, S.body),
    box(0, 12.4, L / 2 + 0.2, 56, 0.4, 0.4, S.glow, { g: true }), box(0, 12.4, -L / 2 - 0.2, 56, 0.4, 0.4, S.glow, { g: true })
  ];
  for (let i = 0; i < 6; i++) o.push(box(0, 10.75, -L / 2 + 6 + i * 10.4, 38, 0.1, 0.7, S.glow, { g: true }));
  [-1, 1].forEach(s => { o.push(box(s * 25.28, 3.6, 0, 0.1, 0.18, L - 4, S.glow2, { g: true })); for (let i = 0; i < 6; i++) o.push(box(s * 25.3, 5.5, -L / 2 + 5 + i * 10.6, 0.14, 7, 0.9, S.dark)); });
  // the town on top: lit blocks
  for (let i = 0; i < 11; i++) { const x = (r() - 0.5) * 60, z = (r() - 0.5) * (L - 8), w = 5 + r() * 8, d = 5 + r() * 8, h = 6 + r() * 20;
    o.push(box(x, 12.1 + h / 2, z, w, h, d, 0x3a4560, { bk: 'roof' })); o.push(box(x, 12.1 + h / 2, z, w + 0.1, h * 0.96, d + 0.1, 0x2a3552, { tx: 'win', uvs: [w / 4, h / 6] })); }
  return { parts: o };
}
function rockTunnel(S, span = 27, snow = false, L = 96) {
  const rock = 0x5b5a63, rockD = 0x44434b, hw = L / 2, out = span + 52, o = [
    loft(0, 40, [-out, -span, -hw, hw], [-span - 20, -span, -hw + 18, hw - 18], rock), loft(0, 40, [span, out, -hw, hw], [span, span + 20, -hw + 18, hw - 18], rock),
    loft(11.5, 44, [-out, out, -hw, hw], [-span - 10, span + 10, -hw + 20, hw - 20], rockD, { bk: 'roof' }),
    box(0, 11.8, hw + 0.2, span * 2 + 4, 1.6, 1.4, 0x2e2d33), box(-span - 1.2, 6, hw + 0.2, 2.4, 12, 1.4, 0x2e2d33), box(span + 1.2, 6, hw + 0.2, 2.4, 12, 1.4, 0x2e2d33),
    box(0, 11.8, -hw - 0.2, span * 2 + 4, 1.6, 1.4, 0x2e2d33), box(-span - 1.2, 6, -hw - 0.2, 2.4, 12, 1.4, 0x2e2d33), box(span + 1.2, 6, -hw - 0.2, 2.4, 12, 1.4, 0x2e2d33),
    cone(-out * 0.62, 36, -8, 22, 40, rock, { seg: 6 }), cone(out * 0.55, 34, 10, 26, 46, 0x65646e, { seg: 6 }), cone(0, 48, 0, 24, 36, 0x58575f, { seg: 6 }), cone(-out * 0.25, 40, 24, 16, 30, rock, { seg: 5 })
  ];
  if (snow) o.push(cone(-out * 0.62, 50, -8, 9, 14, 0xf7fbff, { seg: 6 }), cone(out * 0.55, 50, 10, 10, 16, 0xf7fbff, { seg: 6 }), cone(0, 60, 0, 10, 14, 0xf7fbff, { seg: 6 }));
  for (let i = 0; i < 7; i++) o.push(box(0, 10.8, -hw + 8 + i * 13.3, 30, 0.12, 0.8, 0xffa24a, { g: true }));
  [-1, 1].forEach(s => { o.push(box(s * (span - 0.4), 3.2, 0, 0.12, 0.2, L - 4, 0xff8a1f, { g: true })); for (let i = 0; i < 7; i++) o.push(box(s * (span - 0.5), 5, -hw + 7 + i * 13.3, 0.3, 0.3, 0.3, 0xffb35c, { g: true })); });
  return { parts: o };
}
function glassTunnel(S, L = 116) {
  const o = [], rx = 25.5, ry = 15, N = 10, hz = L / 2, pt = (k, z) => { const a = k / N * Math.PI; return [Math.cos(a) * rx, Math.sin(a) * ry, z]; };
  for (let k = 0; k < N; k++) { const a = pt(k, -hz), b = pt(k + 1, -hz), c = pt(k + 1, hz), d = pt(k, hz); o.push(quad(a, b, c, d, 0x9fe7ff, { a: 0.18, dbl: true }));
    const m = pt(k + 0.5, 0), ang = Math.atan2(pt(k + 1, 0)[1] - pt(k, 0)[1], pt(k + 1, 0)[0] - pt(k, 0)[0]);
    o.push(quad([-a[0], a[1], a[2]], [-b[0], b[1], b[2]], [-c[0], c[1], c[2]], [-d[0], d[1], d[2]], 0x9fe7ff, { a: 0.18, dbl: true }));
    for (let z = -hz; z <= hz + 0.1; z += 11.6) { o.push(box(m[0], m[1], z, Math.hypot(pt(k + 1, 0)[0] - pt(k, 0)[0], pt(k + 1, 0)[1] - pt(k, 0)[1]) + 0.4, 0.55, 0.7, 0xdfeaf2, { rot: [0, 0, ang] }), box(-m[0], m[1], z, Math.hypot(pt(k + 1, 0)[0] - pt(k, 0)[0], pt(k + 1, 0)[1] - pt(k, 0)[1]) + 0.4, 0.55, 0.7, 0xdfeaf2, { rot: [0, 0, -ang] })); } }
  for (let z = -hz; z <= hz + 0.1; z += 11.6) o.push(box(0, 0.3, z, 52, 0.5, 0.8, 0xdfeaf2), box(rx + 0.2, 0.3, z, 0.5, 0.6, 0.9, 0x39d7ff, { g: true, mx: true }));
  [-1, 1].forEach(s => o.push(box(s * (rx + 0.3), 0.1, 0, 1.2, 0.5, L, 0x2e3a46), box(s * (rx - 0.5), 0.45, 0, 0.12, 0.12, L, 0x39d7ff, { g: true })));
  o.push(box(0, 15.3, 0, 40, 0.1, L, 0x7fe8ff, { g: true, a: 0.999 }));
  // the lake around it (water volume, inner faces) + surface
  const W = 62, Hh = 42;
  o.push(quad([-W, -6, -hz - 10], [-W, Hh, -hz - 10], [-W, Hh, hz + 10], [-W, -6, hz + 10], 0x1aa9c8, { a: 0.55, dbl: true, bk: 'water' }), quad([W, -6, hz + 10], [W, Hh, hz + 10], [W, Hh, -hz - 10], [W, -6, -hz - 10], 0x1aa9c8, { a: 0.55, dbl: true, bk: 'water' }),
    quad([-W, Hh, hz + 10], [-W, Hh, -hz - 10], [W, Hh, -hz - 10], [W, Hh, hz + 10], 0x6fe8ff, { a: 0.5, dbl: true, bk: 'water' }));
  for (let i = 0; i < 6; i++) { const x = (i % 2 ? 1 : -1) * (34 + (i % 3) * 9), z = -44 + i * 17; o.push(quad([x - 0.7, 40, z], [x + 0.7, 40, z], [x + 4.2, 2, z + 4], [x + 2.8, 2, z + 4], 0x5fb8cc, { add: true, dbl: true })); }
  [-1, 1].forEach(s => { for (let i = 0; i < 5; i++) o.push(dodeca(s * (34 + (i * 7) % 20), 0.5, -45 + i * 22, 2.4 + (i % 3), 0x3f6f7a, { sc: [1.4, 0.7, 1.2] })); });
  return { parts: o, fish: 12 };
}
function portal(S) {
  const c = S.glow, c2 = S.glow2, o = [
    box(-27, 8, 0, 2, 16, 2, S.dark), box(27, 8, 0, 2, 16, 2, S.dark),
    box(0, 16.4, 0, 56, 1.4, 2, S.dark), box(0, 16.4, 1.05, 56, 0.22, 0.12, c, { g: true }),
    box(-27, 8, 1.05, 0.22, 15, 0.12, c, { g: true }), box(27, 8, 1.05, 0.22, 15, 0.12, c2, { g: true }),
    box(0, 15.2, 0, 52, 0.14, 0.14, c2, { g: true }),
    /* Translucent energy veil — oncoming traffic on the other side stays 100% visible */
    quad([-26, 0.2, 0], [26, 0.2, 0], [26, 15.2, 0], [-26, 15.2, 0], c, { bk: 'portal', dbl: true }),
    box(-25.8, 7.6, 0, 0.14, 14.8, 0.14, c, { g: true }), box(25.8, 7.6, 0, 0.14, 14.8, 0.14, c2, { g: true })
  ];
  return { parts: o };
}
function stringLamps(S) {
  const o = [box(-27.2, 6.5, 0, 0.5, 13, 0.5, 0x2a2420), box(27.2, 6.5, 0, 0.5, 13, 0.5, 0x2a2420)];
  for (let s = 0; s < 3; s++) { const z = (s - 1) * 2.2; let prev = [-27.2, 12.8 - s * 0.6];
    for (let i = 1; i <= 22; i++) { const t = i / 22, x = -27.2 + t * 54.4, y = 12.8 - s * 0.6 - Math.sin(t * Math.PI) * 2.6; o.push(box((prev[0] + x) / 2, (prev[1] + y) / 2, z, Math.hypot(x - prev[0], y - prev[1]) + 0.05, 0.06, 0.06, 0x2a2420, { rot: [0, 0, Math.atan2(y - prev[1], x - prev[0])] })); if (i % 2 === 0) o.push(ball(x, y - 0.35, z, 0.3, 0xffd27a, { g: true, seg: 5 })); prev = [x, y]; } }
  return { parts: o, sprites: [{ at: [-27.2, 13, 0], size: 6, color: 0xffc27a, kind: 'glow', anim: 'none' }, { at: [27.2, 13, 0], size: 6, color: 0xffc27a, kind: 'glow', anim: 'none' }] };
}
function bridge(S, span = 62) {
  const y = 16, L = 20, o = [box(0, y, 0, span * 2 + 8, 1.4, L, S.body), box(0, y + 1.3, L / 2 - 0.3, span * 2 + 8, 1.1, 0.5, S.rail), box(0, y + 1.3, -L / 2 + 0.3, span * 2 + 8, 1.1, 0.5, S.rail),
    box(0, y - 0.8, L / 2 - 0.4, span * 2, 0.25, 0.3, S.glow, { g: true }), box(0, y - 0.8, -L / 2 + 0.4, span * 2, 0.25, 0.3, S.glow, { g: true }),
    box(span - 2, y / 2, 0, 5, y, L - 4, S.dark, { mx: true }), box(span - 2, 40 / 2, 0, 3, 40, 3, S.dark, { mx: true }),
    ...sideRamps(S, span + 3.5, y, L, 92, 5, false)];
  [-1, 1].forEach(s => { for (let k = 1; k <= 5; k++) { const x1 = s * (span - 2), y1 = 38, x2 = s * (span - 2 - k * 9.5), y2 = y + 1.4, dx = x2 - x1, dy = y2 - y1; o.push(box((x1 + x2) / 2, (y1 + y2) / 2, 0, Math.hypot(dx, dy), 0.14, 0.14, S.glow2, { rot: [0, 0, Math.atan2(dy, dx)], g: true })); } });
  return { parts: o };
}
function aqueduct(S) {
  const o = [], step = 12, wallT = 4.2, topY = 3.2, halfW = AQ_TROUGH;
  // Solid submerged masonry trough floor slab holding the elevated river across the dipped valley
  o.push(box(0, -1.65, 0, (halfW + wallT) * 2, 1.8, AQ_HALF * 2 - AQ_RAMP * 0.45, S.dark));
  for (let z = -AQ_HALF; z < AQ_HALF; z += step) {
    const z2 = z + step, p1 = aqueductProfile(z), p2 = aqueductProfile(z2);
    // Maintain exact river half-width (AQ_TROUGH === RIVER_HALF = 58) all the way through
    const xin1 = halfW, xin2 = halfW;
    const bot1 = -AQ_DEPTH * p1 - 1.6, bot2 = -AQ_DEPTH * p2 - 1.6;
    [-1, 1].forEach(s => {
      const A = [s * xin1, topY, z], Bv = [s * xin2, topY, z2], Cv = [s * (xin2 + wallT), topY, z2], D = [s * (xin1 + wallT), topY, z];
      o.push(quad(...(s > 0 ? [A, D, Cv, Bv] : [A, Bv, Cv, D]), S.rail, { dbl: true }));                                    // top of wall
      o.push(quad(...(s > 0 ? [[s * xin1, bot1, z], [s * xin2, bot2, z2], Bv, A] : [[s * xin1, bot1, z], A, Bv, [s * xin2, bot2, z2]]), S.body, { dbl: true })); // inner face
      o.push(quad(...(s > 0 ? [[s * (xin1 + wallT), bot1, z], D, Cv, [s * (xin2 + wallT), bot2, z2]] : [[s * (xin1 + wallT), bot1, z], [s * (xin2 + wallT), bot2, z2], Cv, D]), S.dark, { dbl: true })); // outer face
    });
  }
  const wallMid = halfW + wallT * 0.5;
  for (let z = -AQ_HALF + AQ_RAMP; z <= AQ_HALF - AQ_RAMP; z += 18) {
    [-1, 1].forEach(s => {
      o.push(
        box(s * wallMid, -AQ_DEPTH / 2 - 0.6, z, wallT + 0.6, AQ_DEPTH + 1.8, 4.0, S.body),
        box(s * wallMid, topY + 0.15, z, wallT + 1.2, 0.9, 4.8, S.rail),
        torus(s * (halfW - 0.12), 0.35, z + 9, 3.4, 0.34, S.dark, { rot: [0, Math.PI / 2, 0], arc: Math.PI, ts: 10, rs: 4 }),
        box(s * (halfW - 0.1), 0.35, z + 9, 0.12, 0.42, 6.6, S.dark),
        torus(s * (halfW + wallT + 0.15), -AQ_DEPTH + 1.5, z + 9, 7.2, 0.9, S.dark, { rot: [0, Math.PI / 2, 0], arc: Math.PI, ts: 12, rs: 4 }),
        cyl(s * (halfW + 0.6), 5.2, z, 0.13, 0.16, 4.2, 0x23262e, { seg: 5 }),
        box(s * (halfW + 0.6), 7.6, z, 0.58, 0.78, 0.58, S.glow, { g: true })
      );
    });
  }
  // Monumental entrance & exit stone portals seated directly on the full-width ±60.1 aqueduct walls
  const gateSpan = (halfW + wallT) * 2 + 6;
  [-AQ_HALF + 6, AQ_HALF - 6].forEach(z => {
    o.push(
      box(0, 21.5, z, gateSpan, 2.6, 5.4, S.body),
      box(0, 23.2, z, gateSpan, 0.9, 5.8, S.rail),
      box(-wallMid, 10.5, z, 7.6, 21, 6.6, S.dark),
      box(wallMid, 10.5, z, 7.6, 21, 6.6, S.dark),
      box(0, 18.2, z + 2.8, 36, 0.38, 0.24, S.glow, { g: true }),
      box(0, 18.2, z - 2.8, 36, 0.38, 0.24, S.glow, { g: true })
    );
    [-1, 1].forEach(s => {
      for (let k = -2; k <= 2; k++) o.push(box(s * wallMid + k * 1.5, 22.8, z, 1.0, 1.2, 5.6, S.rail));
      // Wing-wall abutments tying seamlessly into the sculpted riverbanks
      o.push(box(s * (halfW + wallT + 4.5), 1.4, z, 9, 3.8, 5.4, S.dark));
    });
  });
  return { parts: o };
}

function crystalGrotto(S, span = 27, L = 96) {
  const base = rockTunnel(S, span, true, L).parts, hw = L / 2, o = base.filter(p => !(p.g && p.c === 0xffa24a) && !(p.g && p.c === 0xffb35c) && !(p.g && p.c === 0xff8a1f));
  const r = R(11), cols = [0x7ff0ff, 0xbff8ff, 0x9fd8ff, 0xc9b8ff];
  for (let i = 0; i < 34; i++) { const side = r() > 0.5 ? 1 : -1, z = -hw + 4 + r() * (L - 8), onCeil = r() > 0.45, c = cols[(r() * 4) | 0], h = 1.6 + r() * 3.2;
    if (onCeil) o.push(cone(side * r() * (span - 3), 10.9 - h / 2, z, 0.5 + r() * 0.5, h, c, { g: true, seg: 5, rot: [Math.PI, 0, 0] })); else o.push(cone(side * (span - 0.9), 0.4 + h / 2, z, 0.5 + r() * 0.6, h, c, { g: true, seg: 5, rot: [0, 0, side * 0.35] })); }
  for (let i = 0; i < 5; i++) { const x = -18 + i * 9, z = -hw + 12 + i * 17; o.push(quad([x, 10.8, z], [x + 3, 10.8, z], [x + 9, 0.2, z + 5], [x + 5, 0.2, z + 5], 0xbff6ff, { add: true, dbl: true })); }
  o.push(...[-1, 1].map(s => box(s * (span - 0.45), 3.4, 0, 0.14, 0.22, L - 4, 0x7ff0ff, { g: true })));
  return { parts: o };
}
function stormDrain(S, L = 80) {
  const o = [], rx = 26, ry = 13, N = 8, hz = L / 2, pt = (k, z) => { const a = k / N * Math.PI; return [Math.cos(a) * rx, Math.sin(a) * ry + 0.2, z]; };
  for (let k = 0; k < N; k++) { const a = pt(k, -hz), b = pt(k + 1, -hz), c = pt(k + 1, hz), d = pt(k, hz);
    o.push(quad(a, d, c, b, 0x2a303c, { dbl: true, bk: 'roof' }), quad([-a[0], a[1], a[2]], [-d[0], d[1], d[2]], [-c[0], c[1], c[2]], [-b[0], b[1], b[2]], 0x2a303c, { dbl: true, bk: 'roof' })); }
  for (let z = -hz + 4; z <= hz; z += 10) for (let k = 0; k < N; k++) { const a = pt(k, z), b = pt(k + 1, z), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), len = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.3;
    o.push(box(m[0], m[1], z, len, 0.28, 0.4, k % 2 ? 0x2fe8ff : 0xff8a1f, { g: true, rot: [0, 0, ang] }), box(-m[0], m[1], z, len, 0.28, 0.4, k % 2 ? 0x2fe8ff : 0xff8a1f, { g: true, rot: [0, 0, -ang] })); }
  [-1, 1].forEach(s => { o.push(box(s * 24.6, 0.18, 0, 2.6, 0.12, L - 2, 0x39d7ff, { g: true }), box(s * 24.6, 1.4, 0, 0.5, 0.5, L - 2, 0x20252e)); for (let z = -hz + 6; z < hz; z += 14) o.push(cyl(s * 22, 5, z, 0.3, 0.3, 10, 0x20252e, { seg: 6 })); });
  o.push(box(0, 13.5, hz + 0.3, 60, 0.4, 0.4, 0x2fe8ff, { g: true }), box(0, 13.5, -hz - 0.3, 60, 0.4, 0.4, 0xff8a1f, { g: true }));
  return { parts: o };
}
function cavern(S, span = 27, L = 110) {
  const rock = 0x4a4a55, hw = L / 2, out = span + 50, r = R(23), o = [
    loft(0, 44, [-out, -span, -hw, hw], [-span - 18, -span, -hw + 16, hw - 16], rock), loft(0, 44, [span, out, -hw, hw], [span, span + 18, -hw + 16, hw - 16], rock),
    loft(14, 50, [-out, out, -hw, hw], [-span - 8, span + 8, -hw + 18, hw - 18], 0x3a3a44, { bk: 'roof' }),
    cone(-out * 0.5, 34, -6, 24, 44, rock, { seg: 6 }), cone(out * 0.5, 38, 12, 26, 50, 0x55555f, { seg: 6 })
  ], cols = [0x2fffc8, 0x7a6cff, 0x39d7ff, 0x7dff9a];
  for (let i = 0; i < 46; i++) { const x = (r() * 2 - 1) * (span - 2), z = -hw + 3 + r() * (L - 6), h = 2 + r() * 5; o.push(cone(x, 14 - h / 2, z, 0.6 + r() * 1.3, h, 0x6a6a76, { seg: 5, rot: [Math.PI, 0, 0] })); if (r() > 0.55) o.push(cone(x, 14 - h - 0.2, z, 0.25, 0.8, cols[(r() * 4) | 0], { g: true, seg: 4, rot: [Math.PI, 0, 0] })); }
  for (let i = 0; i < 26; i++) { const side = r() > 0.5 ? 1 : -1, z = -hw + 3 + r() * (L - 6), c = cols[(r() * 4) | 0], h = 1.5 + r() * 3.4;
    o.push(cone(side * (span - 1.2), 0.2 + h / 2, z, 0.5 + r() * 0.7, h, c, { g: true, seg: 5, rot: [0, 0, side * 0.3] }), cone(side * (span - 1.9), 0.2 + h / 3, z + 0.7, 0.35, h * 0.7, c, { g: true, seg: 5 })); }
  for (let i = 0; i < 6; i++) o.push(disc(((i % 2) ? 1 : -1) * (span - 3 - r() * 4), 0.06, -hw + 10 + i * 18, 2 + r() * 2, cols[i % 4], { g: true, rot: [-Math.PI / 2, 0, 0], seg: 12 }));
  o.push(box(0, 13.4, hw + 0.2, span * 2 + 4, 1.2, 1.4, 0x2a2a32), box(0, 13.4, -hw - 0.2, span * 2 + 4, 1.2, 1.4, 0x2a2a32));
  return { parts: o, jelly: 8 };
}
function aqueductArch(S) {
  const o = [
    torus(0, 0.1, 0, 30, 2.6, S.body, { arc: Math.PI, ts: 22, rs: 5, sc: [1, 1, 2.4] }),
    torus(0, 0.1, 0, 25.5, 1.2, S.dark, { arc: Math.PI, ts: 22, rs: 4, sc: [1, 1, 2.7] }),
    box(-33, 17, 0, 6, 34, 6.2, S.body), box(33, 17, 0, 6, 34, 6.2, S.body),
    box(0, 35.2, 0, 78, 2.4, 6.2, S.body), box(0, 36.9, 0, 78, 1.0, 6.8, S.rail),
    box(0, 36.1, 0, 76, 0.4, 3.8, 0x39d7ff, { g: true }),
    box(0, 33.9, 3.2, 70, 0.3, 0.3, S.glow, { g: true }), box(0, 33.9, -3.2, 70, 0.3, 0.3, S.glow, { g: true }),
    /* Multi-bay aqueduct arcade + sloped viaduct approach ramps extending across the landscape */
    ...[-1, 1].flatMap(s => [
      torus(s * 54, 0.1, 0, 18, 2.0, S.body, { arc: Math.PI, ts: 16, rs: 4, sc: [1, 1, 2.2] }),
      box(s * 73, 15, 0, 5, 30, 6, S.body),
      box(s * 54, 34.4, 0, 42, 2.4, 6.2, S.body),
      box(s * 54, 35.9, 0, 42, 0.8, 6.6, S.rail),
      box(s * 54, 35.4, 0, 42, 0.35, 3.6, 0x39d7ff, { g: true })
    ]),
    ...sideRamps(S, 75, 34, 6.2, 78, 4, true)
  ];
  /* Subtle waterfall mist curtains flanking the outer piers so road center stays clear */
  [-24, 24].forEach(x => o.push(quad([x - 1.2, 34, 3.3], [x + 1.2, 34, 3.3], [x + 0.8, 1.5, 3.6], [x - 0.8, 1.5, 3.6], 0xcfefff, { bk: 'portal', dbl: true })));
  return { parts: o };
}
function morphGate(S) {
  /* Wide open translucent arch rings so oncoming traffic behind the Morph Gate is crystal clear */
  const g = portal(S).parts, o = [
    ...g,
    torus(0, 1.5, 0, 24.5, 0.55, 0xffd45a, { g: true, arc: Math.PI, ts: 40, rs: 5 }),
    torus(0, 1.5, 0, 22.0, 0.32, 0x39d7ff, { g: true, arc: Math.PI, ts: 36, rs: 4 }),
    torus(0, 1.5, 0, 19.8, 0.18, 0xffffff, { g: true, arc: Math.PI, ts: 32, rs: 4 })
  ];
  for (let i = 1; i < 11; i++) {
    const a = (i / 11) * Math.PI;
    o.push(ball(Math.cos(a) * 24.5, 1.5 + Math.sin(a) * 24.5, 0, 0.75, 0xfff1b8, { g: true, seg: 5 }));
  }
  return { parts: o };
}

/** Parts for a structure type. opts: {span, snow}. */
export function structureParts(type, styleKey = 'concrete', opts = {}) {
  const S = STRUCT_STYLES[styleKey] || STRUCT_STYLES.concrete;
  switch (type) {
    case 'flyover': return flyover(S, opts.span || 31);
    case 'underpass': return underpass(S);
    case 'rockTunnel': return rockTunnel(S, opts.span || 27, !!opts.snow);
    case 'glassTunnel': return glassTunnel(S);
    case 'portal': return portal(S);
    case 'stringLamps': return stringLamps(S);
    case 'bridge': return bridge(S, opts.span || 62);
    case 'aqueduct': return aqueduct(S);
    case 'crystalGrotto': return crystalGrotto(S, opts.span || 27);
    case 'stormDrain': return stormDrain(S);
    case 'cavern': return cavern(S, opts.span || 27);
    case 'aqueductArch': return aqueductArch(S);
    case 'morphGate': return morphGate(S);
    default: return flyover(S);
  }
}

/** Fish geometry (merged, vertex coloured) — instanced by the world. */
export function fishBundle() {
  return buildBundle([ball(0, 0, 0, 0.55, 0xffa94d, { sc: [0.55, 0.7, 1.5], seg: 6 }), cone(0, 0, 0.95, 0.4, 0.8, 0xff7a1a, { rot: [Math.PI / 2, 0, 0], seg: 4 }), ball(0, 0.15, -0.55, 0.12, 0x111111, { seg: 4 })]);
}
/** Jellyfish / manta (merged, glowing) for water caverns and glass tunnels. */
export function jellyBundle() { return buildBundle([ball(0, 0, 0, 0.7, 0x7affea, { g: true, seg: 6, sc: [1, 0.6, 1] }), ...[-0.3, 0, 0.3].map(x => cyl(x, -0.9, 0, 0.04, 0.04, 1.2, 0x39ffd0, { g: true, seg: 3 }))]); }
export function mantaBundle() { return buildBundle([quad([0, 0, -1.2], [-3.2, 0.1, 0.6], [0, 0, 0.9], [0, 0, -1.2], 0x2a3a52, { dbl: true }), quad([0, 0, -1.2], [0, 0, 0.9], [3.2, 0.1, 0.6], [0, 0, -1.2], 0x2a3a52, { dbl: true }), cyl(0, 0, 1.9, 0.04, 0.12, 1.8, 0x2a3a52, { seg: 3, rot: [Math.PI / 2, 0, 0] }), ball(0, 0.05, -0.8, 0.3, 0x39d7ff, { g: true, seg: 4 })]); }
export { buildBundle };
