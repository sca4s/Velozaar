/**
 * =====================================================================
 * VELOZAAR · vehicles.js
 * Declarative models for every player vehicle (6 cars · 5 sky craft · 4 boats),
 * traffic / river / sky obstacles and collectibles. Geometry is merged and shared;
 * paint, finish, underglow and headlights are applied live by the Rig.
 * All models face -Z (forward). Paint slots: p0 body · p1 stripes · p2 accents.
 * =====================================================================
 */
import { box, cyl, cone, ball, octa, dodeca, torus, plane, disc, loft, quad, sweep, buildBundle, groupFromBundle, MaterialCache } from './geo-kit.js';
import { FINISHES, GLOWS } from './config.js';
const THREE = window.THREE;

const K = { glass: 0x0d1624, trim: 0x15171c, chrome: 0xdde3ec, rubber: 0x14161a, head: 0xfff2c4, tail: 0xff2a3a, ice: 0x9fe7ff, steel: 0x2a2f3a };

/* ---------------------------- CARS ---------------------------- */
const wing = (z, y, w, post, slot = 'p2') => [box(0, y, z, w, 0.08, 0.55, slot), box(w / 2, y - 0.04, z, 0.06, 0.32, 0.62, slot, { mx: true }), box(post, y - 0.26, z, 0.1, 0.42, 0.14, K.trim, { mx: true })];
const tail = (z, y, w) => [box(0, y, z, w, 0.09, 0.08, K.tail, { g: true }), box(w / 2 - 0.2, y - 0.08, z - 0.01, 0.4, 0.15, 0.1, K.tail, { g: true, mx: true })];
const heads = (z, y, x, w) => [box(x, y, z, w, 0.11, 0.12, K.head, { g: true, mx: true }), box(x, y - 0.1, z - 0.02, w * 0.9, 0.03, 0.1, K.ice, { g: true, mx: true })];
const exhaust = (z, y, x) => [cyl(x, y, z, 0.1, 0.1, 0.24, K.chrome, { ax: 'z', seg: 8, mx: true })];

const CARS = {
  muscle: () => ({
    parts: [
      loft(0.3, 1.0, [-1.3, 1.3, -2.4, 2.4], [-1.28, 1.28, -2.2, 2.4], 'p0'),
      loft(1.0, 1.18, [-0.7, 0.7, -1.9, -0.2], [-0.55, 0.55, -1.7, -0.4], 'p0'),
      loft(1.0, 1.55, [-1.0, 1.0, -0.5, 1.5], [-0.85, 0.85, -0.1, 1.15], K.glass),
      loft(1.55, 1.62, [-0.86, 0.86, -0.12, 1.16], [-0.86, 0.86, -0.12, 1.16], 'p0'),
      box(0.36, 1.02, -0.4, 0.22, 0.03, 4.4, 'p1', { mx: true }), box(0, 1.34, -1.1, 0.9, 0.34, 0.7, K.chrome), box(0, 1.28, -0.74, 0.7, 0.2, 0.06, K.ice, { g: true }),
      box(0, 0.66, -2.42, 1.8, 0.36, 0.06, K.rubber), box(0, 0.32, -2.42, 2.4, 0.1, 0.18, K.trim),
      ...heads(-2.4, 0.8, 0.95, 0.5), ...tail(2.42, 0.82, 2.2), ...exhaust(2.5, 0.36, 0.65), box(0, 1.1, 2.36, 2.1, 0.05, 0.4, 'p1'),
      box(1.33, 0.42, 0, 0.12, 0.18, 3.4, K.trim, { mx: true })
    ], wheels: { xs: [1.34], zs: [-1.5, 1.55], y: 0.5, r: 0.5, w: 0.5 }, flames: [[0.65, 0.36, 2.7], [-0.65, 0.36, 2.7]], under: [2.6, 4.9], size: [2.7, 4.9]
  }),
  suv: () => ({
    parts: [
      loft(0.55, 1.45, [-1.3, 1.3, -2.3, 2.3], [-1.3, 1.3, -2.3, 2.3], 'p0'),
      loft(1.45, 2.1, [-1.2, 1.2, -1.3, 2.2], [-1.05, 1.05, -0.9, 2.15], K.glass), loft(2.1, 2.18, [-1.05, 1.05, -0.92, 2.17], [-1.05, 1.05, -0.92, 2.17], 'p1'),
      box(0, 2.28, -0.5, 1.8, 0.1, 0.18, K.ice, { g: true }), box(0, 0.6, -2.4, 2.4, 0.4, 0.2, K.trim), box(0, 0.5, -2.48, 1.4, 0.2, 0.14, K.chrome),
      box(1.35, 0.8, -1.4, 0.2, 0.2, 1.5, K.trim, { mx: true }), box(1.35, 0.8, 1.45, 0.2, 0.2, 1.5, K.trim, { mx: true }),
      cyl(0, 1.35, 2.5, 0.55, 0.55, 0.28, K.rubber, { ax: 'z', seg: 12 }), cyl(0, 1.35, 2.66, 0.26, 0.26, 0.04, 'p2', { ax: 'z', seg: 10 }),
      ...heads(-2.32, 1.05, 0.8, 0.5), ...tail(2.3, 1.1, 2.3), box(0, 1.5, -2.3, 2.5, 0.06, 0.1, 'p2'), box(1.0, 1.5, 0, 0.06, 0.06, 3.0, K.chrome, { mx: true })
    ], wheels: { xs: [1.34], zs: [-1.5, 1.5], y: 0.6, r: 0.6, w: 0.52 }, flames: [[0.7, 0.5, 2.7], [-0.7, 0.5, 2.7]], under: [2.6, 4.9], size: [2.7, 4.9]
  }),
  stealth: () => ({
    parts: [
      loft(0.25, 0.8, [-1.25, 1.25, -2.4, 2.2], [-1.0, 1.0, -1.6, 2.0], 'p0'), loft(0.8, 1.3, [-0.8, 0.8, -0.8, 1.4], [-0.55, 0.55, -0.2, 0.9], K.glass),
      loft(1.3, 1.36, [-0.56, 0.56, -0.22, 0.92], [-0.56, 0.56, -0.22, 0.92], 'p1'), box(0, 0.62, -2.43, 2.0, 0.05, 0.06, 'p2', { g: false }), box(0, 0.58, -2.46, 2.0, 0.04, 0.05, 0x39d7ff, { g: true }),
      box(0, 0.78, 0.4, 0.06, 0.5, 2.2, 'p1'), box(0.55, 0.6, 1.2, 0.5, 0.04, 0.9, K.trim, { rot: [0, 0.3, 0], mx: true }),
      box(0.9, 1.0, 2.1, 1.1, 0.06, 0.55, 'p2', { rot: [0, 0, 0.18], mx: true }), box(0.45, 0.8, 2.1, 0.08, 0.5, 0.2, K.trim, { mx: true }),
      box(0, 0.5, 2.25, 2.2, 0.06, 0.06, K.tail, { g: true }), box(0, 0.34, 2.18, 2.0, 0.16, 0.34, K.trim), box(0.9, 0.45, -1.2, 0.5, 0.05, 0.5, K.trim, { mx: true }),
      ...exhaust(2.28, 0.32, 0.4)
    ], wheels: { xs: [1.26], zs: [-1.45, 1.4], y: 0.46, r: 0.46, w: 0.44 }, flames: [[0.4, 0.34, 2.45], [-0.4, 0.34, 2.45]], under: [2.5, 4.8], size: [2.5, 4.8]
  }),
  rally: () => ({
    parts: [
      loft(0.38, 0.95, [-1.2, 1.2, -2.0, 2.1], [-1.18, 1.18, -1.8, 2.1], 'p0'), loft(0.95, 1.65, [-1.0, 1.0, -0.95, 2.0], [-0.85, 0.85, -0.5, 1.85], K.glass),
      loft(1.65, 1.72, [-0.86, 0.86, -0.52, 1.86], [-0.86, 0.86, -0.52, 1.86], 'p1'), box(0, 1.84, -0.2, 0.6, 0.18, 0.7, K.trim), box(0, 1.84, -0.55, 0.5, 0.1, 0.06, K.ice, { g: true }),
      box(0, 0.4, -2.05, 2.3, 0.14, 0.3, K.trim), ...[-0.8, -0.27, 0.27, 0.8].map(x => ball(x, 0.78, -2.02, 0.16, K.head, { g: true, seg: 5 })),
      ...wing(2.15, 1.9, 2.1, 0.5), box(1.22, 0.5, 0.1, 0.1, 0.14, 2.4, K.trim, { mx: true }), box(1.1, 0.46, 2.1, 0.08, 0.34, 0.4, K.rubber, { mx: true }),
      ...tail(2.1, 0.86, 2), ...exhaust(2.18, 0.42, 0.6), box(0, 0.95, -1.4, 1.4, 0.03, 1.0, 'p1')
    ], wheels: { xs: [1.26], zs: [-1.35, 1.4], y: 0.46, r: 0.46, w: 0.46 }, flames: [[0.6, 0.42, 2.35], [-0.6, 0.42, 2.35]], under: [2.4, 4.4], size: [2.5, 4.4]
  })
};

/* ---------------------------- SKY CRAFT ---------------------------- */
const CRAFTS = {
  balloon: () => ({
    parts: [
      cyl(0, 3.9, 0, 1.2, 0.8, 1.0, 'p0', { seg: 20 }), cyl(0, 4.9, 0, 2.2, 1.2, 1.0, 'p1', { seg: 20 }), cyl(0, 5.9, 0, 3.0, 2.2, 1.0, 'p2', { seg: 20 }),
      cyl(0, 6.9, 0, 3.1, 3.0, 1.0, 'p0', { seg: 20 }), cyl(0, 7.9, 0, 2.4, 3.1, 1.0, 'p1', { seg: 20 }), cyl(0, 8.8, 0, 1.1, 2.4, 0.9, 'p2', { seg: 20 }), cone(0, 9.5, 0, 1.0, 0.7, 'p0', { seg: 20 }),
      box(0, 0.6, 0, 1.7, 1.2, 1.7, 0x9a6a3a), box(0, 1.22, 0, 1.9, 0.12, 1.9, 0x7a4f26), cone(0, 2.2, 0, 0.45, 1.3, 0xff8a1f, { g: true, seg: 6 }),
      ...[[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].map(([x, z]) => cyl(x * 0.9, 2.4, z * 0.9, 0.03, 0.03, 2.5, 0x8a6a45, { seg: 4, rot: [z * 0.14, 0, -x * 0.14] })),
      box(0, 0.7, 0.86, 0.5, 0.4, 0.05, 'p2')
    ], flames: [[0, 2.5, 0]], size: [3.4, 10], under: [3, 3]
  }),
  blimp: () => ({
    parts: [
      ball(0, 2.3, 0, 1, 'p0', { sc: [1.9, 1.8, 5], seg: 14, flat: false }), ...[-2.6, -1.2, 0.2, 1.6, 3.0].map(z => torus(0, 2.3, z, 1.55 * Math.sqrt(Math.max(0.05, 1 - Math.pow(z / 5, 2))), 0.09, 'p1', { ts: 14, rs: 3 })),
      box(0, 2.3, 4.4, 0.12, 3.2, 1.2, 'p2', { rot: [0, 0, 0] }), box(0, 2.3, 4.4, 3.2, 0.12, 1.2, 'p2'), box(0, 0.35, -0.6, 1.2, 0.9, 2.2, K.trim), loft(0.4, 0.9, [-0.6, 0.6, -1.7, -0.9], [-0.5, 0.5, -2.1, -1.4], K.glass),
      box(0, 0.8, 0.5, 1.0, 0.05, 1.2, K.ice, { g: true }), ...[1].map(() => box(1.8, 1.3, 0.4, 0.3, 0.3, 0.9, K.steel, { mx: true }))
    ], spinners: [{ pos: [1.8, 1.3, 0.95], axis: 'z', speed: 30, parts: [box(0, 0, 0, 0.1, 1.5, 0.05, 0xdde3ec), box(0, 0, 0, 1.5, 0.1, 0.05, 0xdde3ec)], mx: true }], flames: [[0, 1.4, 4.1]], size: [3.8, 10], under: [3.4, 6]
  }),
  paperplane: () => ({
    parts: [
      quad([0, 1.0, -3.4], [-3.2, 1.0, 1.4], [0, 0.75, 1.2], [0, 1.0, -3.4], 'p0', { dbl: true }), quad([0, 1.0, -3.4], [0, 0.75, 1.2], [3.2, 1.0, 1.4], [0, 1.0, -3.4], 'p1', { dbl: true }),
      quad([0, 0.75, 1.2], [-3.2, 1.0, 1.4], [-1.6, 0.9, 1.6], [0, 0.7, 1.5], 'p2', { dbl: true }), quad([0, 0.75, 1.2], [0, 0.7, 1.5], [1.6, 0.9, 1.6], [3.2, 1.0, 1.4], 'p2', { dbl: true }),
      quad([0, 1.0, -3.4], [0, 0.2, 1.0], [0, 0.55, 1.4], [0, 1.0, -3.4], 'p2', { dbl: true }), box(0, 0.8, 0.6, 0.06, 0.4, 1.8, 'p1')
    ], flames: [[0, 0.8, 1.7]], size: [6.4, 5], under: [3, 5]
  }),
  jet: () => ({ style: 'smooth',
    parts: [
      sweep([
        [-4.1, 0.05, 0.96, 1.04, 2.2],
        [-3.2, 0.34, 0.82, 1.18, 2.6],
        [-1.9, 0.68, 0.72, 1.32, 3.0],
        [-0.4, 0.92, 0.68, 1.38, 3.2],
        [1.1,  0.96, 0.68, 1.36, 3.2],
        [2.35, 0.84, 0.72, 1.28, 3.0]
      ], 'p0'),
      sweep([
        [-2.0, 0.22, 1.26, 1.34, 2.6],
        [-1.3, 0.42, 1.28, 1.74, 2.8],
        [-0.3, 0.44, 1.28, 1.78, 2.8],
        [0.65, 0.34, 1.28, 1.56, 2.6],
        [1.2,  0.18, 1.26, 1.34, 2.4]
      ], K.glass),
      loft(0.88, 1.04, [-3.6, -0.45, 1.3, 2.35], [-0.55, -0.45, -1.55, 2.25], 'p1'),
      loft(0.88, 1.04, [0.45, 3.6, 1.3, 2.35], [0.45, 0.55, -1.55, 2.25], 'p1'),
      quad([-0.45, 1.02, -1.4], [-3.55, 0.98, 2.25], [-0.45, 0.98, 2.25], [-0.45, 1.02, -1.4], 'p1', { dbl: true }),
      quad([0.45, 1.02, -1.4], [0.45, 0.98, 2.25], [3.55, 0.98, 2.25], [0.45, 1.02, -1.4], 'p1', { dbl: true }),
      box(0.86, 0.95, -0.35, 0.46, 0.42, 2.2, K.trim, { mx: true }),
      box(0.88, 0.96, -1.46, 0.34, 0.26, 0.08, K.steel, { mx: true }),
      box(0.76, 1.62, 1.85, 0.09, 1.15, 1.05, 'p2', { rot: [0, 0, 0.28], mx: true }),
      cyl(0.46, 0.96, 2.46, 0.26, 0.3, 0.65, K.steel, { ax: 'z', seg: 10, mx: true }),
      box(1.85, 1.05, 1.15, 0.1, 0.05, 2.1, 0x39d7ff, { g: true, mx: true })
    ], flames: [[0.46, 0.96, 2.85], [-0.46, 0.96, 2.85]], size: [7.2, 6.6], under: [3.2, 6.2],
    lights: { nav: [[-3.5, 0.98, 2.15, 0xff2a3a], [3.5, 0.98, 2.15, 0x2dff7a], [0, 2.1, 1.9, 0xffffff]], tail: [[-0.46, 0.96, 2.75], [0.46, 0.96, 2.75]] }
  })
};

/* ---------------------------- BOATS (y = 0 is the waterline) ---------------------------- */
const BOATS = {
  longship: () => {
    const o = [
      sweep([
        [-4.8, 0.1,  0.2,  0.95, 2.4],
        [-3.4, 0.95, -0.18, 1.05, 2.8],
        [-1.8, 1.52, -0.2, 1.08, 3.0],
        [0.4,  1.58, -0.2, 1.08, 3.0],
        [2.6,  1.42, -0.2, 1.06, 3.0],
        [4.2,  0.75, -0.14, 1.02, 2.6],
        [5.2,  0.12, 0.25, 0.98, 2.4]
      ], 'p0'),
      box(0, 1.12, 0.1, 2.4, 0.1, 6.2, 0x8a6a45),
      cyl(0, 4.45, 0.4, 0.13, 0.16, 7.2, 0x6b4a2a, { seg: 8 }),
      box(0, 5.45, 0.36, 4.4, 4.0, 0.1, 'p1'),
      box(0, 5.45, 0.36, 1.45, 3.96, 0.18, 'p2'),
      box(0, 7.55, 0.36, 5.0, 0.14, 0.14, 0x6b4a2a),
      cyl(0, 1.45, -4.95, 0.16, 0.12, 2.4, 'p0', { seg: 8, rot: [0.46, 0, 0] }),
      ball(0, 2.75, -5.52, 0.38, 'p2', { seg: 8 }),
      cone(0, 3.05, -5.75, 0.14, 0.55, K.tail, { seg: 6, rot: [-Math.PI / 2, 0, 0] })
    ];
    for (let i = 0; i < 5; i++) {
      const z = -1.7 + i * 1.25;
      o.push(
        cyl(1.72, 0.95, z, 0.42, 0.42, 0.1, i % 2 ? 'p1' : 'p2', { ax: 'x', seg: 12 }),
        cyl(-1.72, 0.95, z, 0.42, 0.42, 0.1, i % 2 ? 'p2' : 'p1', { ax: 'x', seg: 12 }),
        box(2.35, 0.62, z + 0.35, 1.6, 0.06, 0.08, 0x6b4a2a, { rot: [0, 0, -0.28], mx: true })
      );
    }
    return { parts: o, flames: [], size: [3.6, 11], under: [3.6, 10], bobR: 1.6 };
  },
};


/* ---- smooth shells (swept superellipse sections: sleek vehicles) ---- */
CARS.coupe = () => ({ style: 'smooth',
  parts: [
    sweep([[-2.3, 0.5, 0.42, 0.5, 2.4], [-2.15, 0.95, 0.3, 0.74, 3], [-1.6, 1.18, 0.28, 0.86, 3.4], [-0.4, 1.24, 0.28, 0.92, 3.6], [0.9, 1.24, 0.28, 0.93, 3.6], [1.8, 1.16, 0.3, 0.9, 3.4], [2.2, 0.8, 0.38, 0.8, 2.8], [2.3, 0.4, 0.5, 0.7, 2.4]], 'p0'),
    sweep([[-0.95, 0.5, 0.9, 0.98, 2.6], [-0.55, 0.8, 0.9, 1.3, 2.8], [0.2, 0.86, 0.9, 1.5, 3], [0.95, 0.8, 0.9, 1.4, 2.8], [1.35, 0.5, 0.9, 1.0, 2.6]], K.glass),
    sweep([[-0.3, 0.45, 1.49, 1.52, 3], [0.25, 0.5, 1.5, 1.54, 3], [0.85, 0.42, 1.46, 1.5, 3]], 'p1'),
    sweep([[-2.1, 0.2, 0.745, 0.775, 3], [-1.6, 0.24, 0.865, 0.895, 3], [-0.95, 0.26, 0.9, 0.93, 3]], 'p1'), sweep([[1.4, 0.24, 0.9, 0.93, 3], [1.9, 0.22, 0.88, 0.91, 3], [2.2, 0.2, 0.8, 0.83, 3]], 'p1'),
    box(0, 0.3, -2.28, 2.2, 0.06, 0.4, K.trim), box(1.25, 0.4, 0, 0.1, 0.14, 2.4, K.trim, { mx: true }), box(0, 0.36, 2.26, 1.9, 0.1, 0.28, K.trim),
    ...wing(2.05, 1.3, 2.5, 0.6), box(1.1, 0.98, -0.72, 0.2, 0.1, 0.16, 'p0', { mx: true }),
    ...heads(-2.18, 0.7, 0.78, 0.5), ...tail(2.24, 0.78, 1.9), ...exhaust(2.34, 0.38, 0.5)
  ], wheels: { xs: [1.26], zs: [-1.45, 1.45], y: 0.46, r: 0.46, w: 0.42 }, flames: [[0.5, 0.38, 2.5], [-0.5, 0.38, 2.5]], under: [2.3, 4.4], size: [2.5, 4.6],
  lights: { head: [[-0.78, 0.7, -2.22], [0.78, 0.7, -2.22]], tail: [[-0.9, 0.78, 2.26], [0.9, 0.78, 2.26]] } });
CARS.formula = () => ({ style: 'smooth',
  parts: [
    sweep([[-2.2, 0.16, 0.42, 0.5, 2.2], [-1.6, 0.3, 0.34, 0.6, 2.6], [-0.4, 0.46, 0.3, 0.74, 3], [0.9, 0.5, 0.3, 0.8, 3], [1.5, 0.4, 0.32, 0.74, 2.6], [2.05, 0.18, 0.4, 0.6, 2.2]], 'p0'),
    cone(0, 0.5, -2.62, 0.3, 1.1, 'p0', { rot: [-Math.PI / 2, 0, 0], seg: 14 }),
    sweep([[-0.6, 0.12, 0.3, 0.7, 2.6], [0.4, 0.46, 0.3, 0.76, 3], [1.4, 0.4, 0.3, 0.7, 2.8]], 'p1', { dx: 0.72 }), sweep([[-0.6, 0.12, 0.3, 0.7, 2.6], [0.4, 0.46, 0.3, 0.76, 3], [1.4, 0.4, 0.3, 0.7, 2.8]], 'p1', { dx: -0.72 }),
    sweep([[0.5, 0.1, 0.74, 0.9, 2.6], [1.2, 0.22, 0.76, 1.02, 3], [1.9, 0.14, 0.7, 0.86, 2.6]], 'p0'),
    box(0, 0.86, 0.2, 0.5, 0.26, 0.9, K.trim), ball(0, 1.0, 0.3, 0.2, 'p2', { seg: 12 }), box(0, 1.14, -0.15, 0.5, 0.05, 0.08, K.trim),
    box(0, 0.3, -2.8, 2.3, 0.07, 0.5, 'p2'), box(1.15, 0.38, -2.8, 0.06, 0.28, 0.55, 'p2', { mx: true }),
    box(0, 1.5, 2.15, 1.9, 0.08, 0.6, 'p2'), box(0.95, 1.4, 2.15, 0.06, 0.4, 0.64, 'p2', { mx: true }), box(0, 1.1, 1.9, 0.12, 0.8, 0.14, K.trim),
    box(0.55, 0.52, -1.5, 0.7, 0.05, 0.05, K.trim, { mx: true }), box(0.55, 0.52, 1.3, 0.7, 0.05, 0.05, K.trim, { mx: true }),
    box(0, 0.6, 2.28, 0.4, 0.14, 0.06, K.tail, { g: true }), box(0.2, 0.7, -2.05, 0.2, 0.06, 0.06, K.head, { g: true, mx: true })
  ], wheels: { xs: [1.12], zs: [-1.6, 1.55], y: 0.52, r: 0.52, w: 0.62 }, flames: [[0, 0.7, 2.45]], under: [2.3, 5.2], size: [2.6, 5.2],
  lights: { head: [[-0.44, 0.66, -2.15], [0.44, 0.66, -2.15]], tail: [[0, 0.64, 2.3], [-0.24, 0.64, 2.3], [0.24, 0.64, 2.3]] } });
CRAFTS.aircraft = () => ({ style: 'smooth',
  parts: [
    sweep([[-2.9, 0.05, 1.0, 1.2, 2.2], [-2.4, 0.36, 0.78, 1.45, 2.4], [-1.2, 0.62, 0.5, 1.7, 2.4], [0.4, 0.66, 0.42, 1.78, 2.4], [1.8, 0.5, 0.6, 1.64, 2.4], [2.7, 0.08, 1.0, 1.3, 2.2]], 'p0'),
    sweep([[-2.35, 0.38, 1.1, 1.3, 2.4], [-1.5, 0.64, 0.96, 1.2, 2.4]], 'p1', { dy: -0.02 }),
    box(0, 1.0, -0.2, 7, 0.12, 1.3, 'p1'), box(3.6, 1.0, -0.2, 0.3, 0.3, 1.3, 'p2', { mx: true }), box(0, 1.15, 2.1, 2.6, 0.1, 0.8, 'p1'), box(0, 1.8, 2.15, 0.1, 1.4, 0.9, 'p2'),
    ball(0, 1.78, -0.45, 0.62, K.glass, { sc: [0.9, 0.7, 1.5], seg: 12 }), cyl(1.5, 0.75, -0.2, 0.18, 0.18, 1.2, 'p2', { ax: 'z', seg: 12, mx: true }), box(0, 0.4, -0.8, 0.12, 0.5, 0.12, K.trim), cyl(0, 0.1, -0.8, 0.3, 0.3, 0.14, K.rubber, { ax: 'x', seg: 12 })
  ], spinners: [{ pos: [0, 1.1, -3.05], axis: 'z', speed: 40, parts: [box(0, 0, 0, 0.16, 2.6, 0.05, 0xdde3ec), box(0, 0, 0, 2.6, 0.16, 0.05, 0xdde3ec), ball(0, 0, -0.05, 0.22, 0xff8a1f, { seg: 8 })] }], flames: [[0, 1.1, 2.6]], size: [7.2, 6], under: [4, 6],
  lights: { nav: [[-3.55, 1.06, -0.2, 0xff2a3a], [3.55, 1.06, -0.2, 0x2dff7a], [0, 2.5, 2.3, 0xffffff]], tail: [[0, 1.15, 2.7]] } });
BOATS.speedboat = () => ({ style: 'smooth',
  parts: [
    sweep([[-3.25, 0.08, -0.15, 0.26, 2.2], [-2.45, 0.56, -0.15, 0.66, 2.6], [-1.15, 0.98, -0.15, 0.9, 3], [0.45, 1.06, -0.15, 0.94, 3.2], [1.9, 1.02, -0.15, 0.94, 3.2], [2.65, 0.92, -0.1, 0.88, 3]], 'p0'),
    sweep([[-2.15, 0.44, 0.68, 0.84, 2.6], [-1.15, 0.84, 0.92, 1.08, 3], [0.45, 0.88, 0.96, 1.12, 3.2], [2.45, 0.8, 0.92, 1.06, 3]], 'p1'),
    sweep([[-0.65, 0.54, 1.08, 1.2, 2.8], [-0.2, 0.72, 1.1, 1.72, 2.8], [0.45, 0.68, 1.1, 1.68, 2.8], [0.85, 0.48, 1.08, 1.2, 2.8]], K.glass),
    box(0, 1.26, 1.55, 1.44, 0.26, 0.92, 'p2'),
    box(0, 1.08, -1.45, 0.28, 0.06, 1.75, 'p2'),
    box(1.06, 0.46, 0.35, 0.08, 0.1, 4.2, 'p2', { mx: true }),
    box(0.45, 0.74, 2.82, 0.48, 0.88, 0.42, K.steel, { mx: true }),
    ...[[0.45, 3.04], [-0.45, 3.04]].map(([x, z]) => cyl(x, 0.14, z, 0.1, 0.12, 0.6, K.chrome, { seg: 10 })),
    box(0, 1.12, -0.92, 0.5, 0.1, 0.06, K.head, { g: true }),
    box(0, 0.72, 2.68, 1.55, 0.08, 0.06, K.tail, { g: true })
  ], flames: [[0.45, 0.14, 3.16], [-0.45, 0.14, 3.16]], size: [2.2, 6], under: [2.4, 5.8], bobR: 1.0,
  lights: { head: [[-0.4, 0.98, -1.05], [0.4, 0.98, -1.05]], tail: [[-0.8, 0.72, 2.72], [0.8, 0.72, 2.72]], nav: [[-0.92, 1.04, -0.9, 0xff2a3a], [0.92, 1.04, -0.9, 0x2dff7a]] } });
BOATS.jetski = () => ({ style: 'smooth',
  parts: [
    sweep([[-2.05, 0.07, -0.1, 0.3, 2.2], [-1.2, 0.4, -0.1, 0.56, 2.6], [0.2, 0.54, -0.1, 0.62, 3], [1.5, 0.5, -0.1, 0.58, 3]], 'p0'),
    sweep([[-1.15, 0.24, 0.58, 0.76, 2.6], [-0.25, 0.4, 0.64, 0.86, 3], [1.38, 0.36, 0.6, 0.76, 3]], K.trim),
    box(0, 0.86, 0.85, 0.48, 0.2, 0.95, 'p1'),
    sweep([[-0.92, 0.14, 0.74, 1.06, 2.6], [-0.5, 0.26, 0.78, 1.3, 2.8], [-0.18, 0.2, 0.78, 1.14, 2.6]], 'p2'),
    box(0, 1.3, -0.5, 0.92, 0.07, 0.07, K.trim),
    box(0.52, 0.44, 0.1, 0.1, 0.12, 2.2, 'p1', { mx: true }),
    box(0, 0.66, -1.36, 0.3, 0.12, 0.06, K.head, { g: true }),
    box(0, 0.48, 1.54, 0.5, 0.22, 0.3, K.steel),
    box(0, 0.54, 1.68, 0.5, 0.07, 0.05, K.tail, { g: true })
  ], flames: [[0, 0.32, 1.78]], size: [1.1, 3.7], under: [1.4, 3.6], bobR: 0.7,
  lights: { head: [[0, 0.68, -1.38]], tail: [[-0.2, 0.54, 1.7], [0.2, 0.54, 1.7]] } });
BOATS.catamaran = () => ({ style: 'smooth',
  parts: [
    ...[1.15, -1.15].map(dx => sweep([[-3.3, 0.06, -0.2, 0.32, 2.2], [-2.4, 0.32, -0.2, 0.64, 2.6], [-0.8, 0.46, -0.2, 0.76, 3], [1.6, 0.48, -0.2, 0.76, 3], [2.8, 0.42, -0.15, 0.72, 3]], 'p0', { dx })),
    box(0, 0.82, 0.2, 3.3, 0.14, 4.3, K.trim),
    box(0, 0.94, 0.2, 2.45, 0.08, 3.5, 'p1'),
    box(0, 4.1, 0.2, 0.14, 6.2, 1.55, 'p2'),
    box(0, 1.48, 0.2, 0.4, 1.1, 0.58, K.steel),
    box(1.15, 0.28, -0.2, 0.08, 1.15, 0.8, 0x39d7ff, { g: true, mx: true }),
    box(0, 1.02, -1.96, 1.4, 0.09, 0.07, K.head, { g: true }),
    box(1.15, 0.54, 2.86, 0.5, 0.08, 0.06, K.tail, { g: true, mx: true })
  ], flames: [[1.15, 0.22, 3.0], [-1.15, 0.22, 3.0]], size: [3.4, 6.4], under: [3.6, 6], bobR: 1.2,
  lights: { head: [[-1.15, 0.82, -2.6], [1.15, 0.82, -2.6]], tail: [[-1.15, 0.54, 2.92], [1.15, 0.54, 2.92]], nav: [[-1.55, 0.94, -1.5, 0xff2a3a], [1.55, 0.94, -1.5, 0x2dff7a]] } });

export const VEHICLE_SPECS = { car: CARS, balloon: CRAFTS, boat: BOATS };

/* ---------------------------- TRAFFIC / OBSTACLES ---------------------------- */
const TR = {
  hatchback: () => ({ parts: [loft(0.35, 0.95, [-1.0, 1.0, -1.9, 1.9], [-0.98, 0.98, -1.7, 1.9], 'p0'), loft(0.95, 1.55, [-0.85, 0.85, -0.7, 1.7], [-0.72, 0.72, -0.35, 1.55], K.glass), box(0, 1.58, 0.6, 1.5, 0.06, 1.8, 'p0'),
    box(0, 0.55, -1.92, 1.5, 0.3, 0.06, K.rubber), ...heads(-1.9, 0.78, 0.65, 0.4), ...tail(1.9, 0.82, 1.7)], wheels: { xs: [1.0], zs: [-1.2, 1.2], y: 0.38, r: 0.38, w: 0.3 }, hx: 1.05, hz: 2.0 }),
  pickup: () => ({ parts: [loft(0.45, 1.0, [-1.05, 1.05, -2.3, 2.3], [-1.02, 1.02, -2.1, 2.3], 'p0'), loft(1.0, 1.65, [-0.9, 0.9, -1.2, 0.3], [-0.78, 0.78, -0.95, 0.15], K.glass), box(0, 1.68, -0.4, 1.6, 0.06, 1.1, 'p0'),
    box(0, 1.1, 1.4, 2.0, 0.16, 1.6, K.trim), box(1.03, 1.3, 1.4, 0.06, 0.4, 1.6, 'p0', { mx: true }), box(0, 0.62, -2.32, 1.7, 0.4, 0.08, K.rubber), ...heads(-2.3, 0.88, 0.72, 0.42), ...tail(2.3, 0.95, 1.9)],
    wheels: { xs: [1.05], zs: [-1.4, 1.4], y: 0.45, r: 0.45, w: 0.34 }, hx: 1.1, hz: 2.4 }),
  cityBus: () => ({ parts: [box(0, 1.9, 0, 2.5, 3.0, 9.6, 'p0'), box(0, 2.55, 0, 2.54, 1.0, 9.2, K.glass), box(0, 0.5, 0, 2.52, 0.5, 9.6, K.steel), box(0, 3.45, 0, 2.2, 0.08, 4, 0xe8edf5), box(0, 2.1, -4.82, 2.2, 1.7, 0.06, K.glass),
    ...heads(-4.82, 0.95, 0.8, 0.5), ...tail(4.82, 1.1, 2.2), box(0, 3.1, -4.85, 1.6, 0.3, 0.05, 0xffb02e, { g: true })], wheels: { xs: [1.26], zs: [-3.2, 3.2], y: 0.5, r: 0.5, w: 0.4 }, hx: 1.3, hz: 4.9 }),
  semiTruck: () => ({ parts: [box(0, 1.9, -3.4, 2.5, 2.8, 2.4, 'p0'), box(0, 2.6, -4.55, 2.2, 1.1, 0.06, K.glass), box(0, 0.9, -4.7, 2.5, 0.5, 0.3, K.trim), box(0, 3.4, -3.4, 2.0, 0.5, 1.4, 'p0'),
    box(0, 2.1, 2.4, 2.7, 3.4, 8.4, 0xe3e7ee), box(0, 0.6, 2.4, 2.6, 0.3, 8.4, K.steel), cyl(0.9, 3.9, -4.0, 0.08, 0.08, 1.6, K.chrome, { seg: 6, mx: true }), ...heads(-4.72, 1.05, 0.85, 0.5), ...tail(6.6, 1.0, 2.4)],
    wheels: { xs: [1.3], zs: [-3.8, 0.8, 4.4, 5.6], y: 0.55, r: 0.55, w: 0.45 }, hx: 1.45, hz: 6.6 }),
  motorcycle: () => ({ parts: [loft(0.5, 0.95, [-0.2, 0.2, -0.7, 0.6], [-0.18, 0.18, -0.5, 0.6], 'p0'), box(0, 1.0, 0.3, 0.3, 0.12, 0.9, K.trim), box(0, 1.35, -0.4, 0.5, 0.06, 0.06, K.chrome), ball(0, 1.45, 0.1, 0.24, 'p0', { seg: 6 }), box(0, 1.1, 0.1, 0.4, 0.5, 0.3, 0x2a2f3a),
    ...heads(-0.95, 0.95, 0.0, 0.2).slice(0, 1).map(p => ({ ...p, mx: false })), box(0, 0.8, 0.98, 0.3, 0.1, 0.05, K.tail, { g: true })], wheels: { xs: [0], zs: [-0.85, 0.85], y: 0.4, r: 0.4, w: 0.2 }, hx: 0.5, hz: 1.2 })
};
/* Boat-mode obstacles */
const WR = {
  rock: () => ({ parts: [dodeca(0, 0.4, 0, 1.6, 0x5d6370, { sc: [1.3, 1, 1.1] }), dodeca(1.6, 0.2, 0.8, 1.0, 0x4c515c, { }), dodeca(-1.4, 0.1, -0.6, 0.9, 0x6d7380, { }), ball(0, 1.5, 0, 0.8, 'p0', { seg: 5, sc: [1.1, 0.4, 1], flat: true })], hx: 1.7, hz: 1.7, bob: 0.05 }),
  log: () => ({ parts: [cyl(0, 0.1, 0, 0.5, 0.5, 6.4, 0x6b4a2a, { ax: 'z', seg: 8 }), cyl(0.3, 0.55, -1, 0.16, 0.2, 1.3, 0x5b3d22, { seg: 5, rot: [0, 0, -0.9] }), disc(0, 0.1, -3.22, 0.5, 0xc9a06a, { seg: 8 }), box(0, 0.62, 0.5, 0.6, 0.06, 1.4, 'p0')], hx: 0.7, hz: 3.2, bob: 0.12 }),
  buoy: () => ({ parts: [cyl(0, 0.3, 0, 0.8, 1.0, 0.9, 'p0', { seg: 10 }), cyl(0, 1.0, 0, 0.5, 0.8, 0.8, 0xf4f4f4, { seg: 10 }), cone(0, 2.0, 0, 0.5, 1.3, 'p0', { seg: 8 }), ball(0, 2.8, 0, 0.3, 0xffd25a, { g: true, seg: 5 })], hx: 0.9, hz: 0.9, bob: 0.2 }),
  barge: () => ({ parts: [loft(-0.1, 1.2, [-2.0, 2.0, -5.0, 5.0], [-1.9, 1.9, -5.0, 5.0], 0x2f3540), loft(-0.1, 1.2, [-2.0, 2.0, -5.0, -3.6], [-0.4, 0.4, -6.6, -6.0], 0x2f3540), box(0, 2.4, -1.6, 3.4, 2.4, 3.2, 'p0'), box(0, 2.6, 2.4, 3.4, 2.8, 3.2, 'p1'), box(0, 3.1, -4.2, 0.1, 0.5, 0.1, K.head, { g: true }), box(0, 1.5, 4.9, 2.4, 0.2, 0.05, K.tail, { g: true })], hx: 2.1, hz: 5.4, bob: 0.08 }),
  rivalBoat: () => ({ parts: BOATS.speedboat().parts.map(p => p), hx: 1.1, hz: 2.9, bob: 0.1 })
};
/* Sky obstacles */
const SK = {
  bird: () => ({ parts: [ball(0, 0, 0, 0.55, 'p0', { sc: [0.8, 0.8, 1.4], seg: 6 }), ball(0, 0.25, -0.7, 0.3, 'p0', { seg: 5 }), cone(0, 0.2, -1.1, 0.1, 0.4, 0xffb02e, { rot: [-Math.PI / 2, 0, 0], seg: 4 }), box(0, 0, 0.75, 0.1, 0.1, 0.5, 'p0')], wing: { geo: [0.9, 0.05, 0.5], x: 0.5 }, hx: 1.3, hz: 1.2 }),
  drone: () => ({ parts: [box(0, 0, 0, 0.9, 0.35, 0.9, 0x2a2f3a), box(0, 0.05, -0.5, 0.4, 0.2, 0.2, 'p0'), ball(0, -0.28, 0, 0.22, K.glass, { seg: 5 }), box(0, 0, 0, 2.4, 0.07, 0.1, 0x1b1f27, { rot: [0, 0.785, 0] }), box(0, 0, 0, 2.4, 0.07, 0.1, 0x1b1f27, { rot: [0, -0.785, 0] }),
    ...[[0.85, 0.85], [-0.85, 0.85], [0.85, -0.85], [-0.85, -0.85]].map(([x, z]) => cyl(x, 0.12, z, 0.08, 0.08, 0.2, 0x1b1f27, { seg: 5 })), ball(0, -0.05, -0.62, 0.1, K.tail, { g: true, seg: 4 })],
    spinners: [[0.85, 0.85], [-0.85, 0.85], [0.85, -0.85], [-0.85, -0.85]].map(([x, z]) => ({ pos: [x, 0.26, z], speed: 60 })), hx: 1.5, hz: 1.5 })
};

/* ---- special encounters ---- */
TR.train = () => ({ parts: [box(0, 2.3, 0, 27, 3.2, 3.4, 'p0'), box(0, 2.9, 1.72, 25, 1.0, 0.08, K.glass), box(0, 2.9, -1.72, 25, 1.0, 0.08, K.glass), box(0, 4.15, 0, 26, 0.25, 2.4, K.steel), box(0, 0.8, 0, 27.4, 0.4, 3.6, K.trim),
  box(13.8, 2.3, 0, 0.8, 2.6, 2.8, 'p1'), box(-13.8, 2.3, 0, 0.8, 2.6, 2.8, 'p1'), box(0, 2.9, 1.76, 25, 0.1, 0.05, 0xffe2a0, { g: true }), box(0, 2.9, -1.76, 25, 0.1, 0.05, 0xffe2a0, { g: true }), box(13.5, 2.0, 0, 0.1, 0.4, 1.6, K.head, { g: true }), box(-13.5, 2.0, 0, 0.1, 0.4, 1.6, K.tail, { g: true })], hx: 14, hz: 2.0 });
TR.convoy = () => ({ parts: [box(0, 1.9, 0, 6.4, 2.6, 9, 'p0'), box(0, 3.4, 0, 6.6, 0.4, 9.2, K.steel), box(0, 0.7, 0, 6.6, 0.8, 9.4, K.trim), octa(0, 5.0, 1, 1.05, 0x39d7ff, { g: true }), torus(0, 5.0, 1, 1.7, 0.1, 0xffffff, { g: true, rot: [Math.PI / 2, 0, 0], ts: 16, rs: 3 }),
  ...heads(-4.55, 1.2, 2.4, 0.9), ...tail(4.55, 1.5, 6), ball(0, 3.2, 0, 1, 0x39d7ff, { a: 0.22, sc: [4.2, 2.6, 6.4], seg: 10 })], wheels: { xs: [3.1], zs: [-3, 0, 3], y: 0.65, r: 0.65, w: 0.6 }, hx: 3.5, hz: 5.0 });
TR.racer = () => ({ parts: [loft(0.28, 0.8, [-1.0, 1.0, -2.1, 2.0], [-0.92, 0.92, -1.7, 1.9], 'p0'), loft(0.8, 1.3, [-0.78, 0.78, -0.7, 1.3], [-0.55, 0.55, -0.25, 0.85], K.glass), box(0, 0.82, 0.2, 0.3, 0.03, 3.2, 'p1'), box(0, 1.28, 1.95, 1.9, 0.07, 0.4, 'p1'),
  box(0, 0.24, -0.1, 2.05, 0.05, 4.2, 0xff3347, { g: true }), ...heads(-2.1, 0.62, 0.7, 0.45), ...tail(2.0, 0.7, 1.8)], wheels: { xs: [1.02], zs: [-1.25, 1.3], y: 0.4, r: 0.4, w: 0.34 }, hx: 1.1, hz: 2.2 });
TR.interceptor = () => ({ parts: [loft(0.35, 0.95, [-1.05, 1.05, -2.1, 2.1], [-1.0, 1.0, -1.9, 2.1], 'p0'), loft(0.95, 1.5, [-0.88, 0.88, -0.8, 1.4], [-0.72, 0.72, -0.4, 1.2], K.glass), box(0, 0.7, -0.4, 2.1, 0.5, 1.4, 0xf4f4f6), box(0, 1.56, 0.3, 1.7, 0.18, 0.4, K.steel),
  box(-0.55, 1.7, 0.3, 0.7, 0.2, 0.3, 0xff2a3a, { g: true }), box(0.55, 1.7, 0.3, 0.7, 0.2, 0.3, 0x2a6bff, { g: true }), ...heads(-2.1, 0.78, 0.72, 0.42), ...tail(2.1, 0.85, 1.8), box(0, 0.4, -2.12, 1.6, 0.4, 0.1, K.rubber)],
  wheels: { xs: [1.04], zs: [-1.3, 1.3], y: 0.4, r: 0.4, w: 0.3 }, hx: 1.15, hz: 2.2 });
TR.crate = () => ({ parts: [cyl(0, 0.75, 0, 0.75, 0.75, 1.5, 'p0', { seg: 10 }), cyl(0, 0.35, 0, 0.78, 0.78, 0.12, 0x2a2f3a, { seg: 10 }), cyl(0, 1.1, 0, 0.78, 0.78, 0.12, 0x2a2f3a, { seg: 10 }), cyl(1.1, 0.55, 0.9, 0.55, 0.55, 1.1, 'p0', { seg: 8 }), box(0, 1.55, 0, 0.5, 0.06, 0.5, 0xffd45a, { g: true })], hx: 1.5, hz: 1.4 });
WR.convoy = () => ({ parts: [loft(-0.1, 1.2, [-3.0, 3.0, -6.0, 6.0], [-2.9, 2.9, -6.0, 6.0], 0x2f3540), loft(-0.1, 1.2, [-3.0, 3.0, -6.0, -4.0], [-0.5, 0.5, -8.0, -7.2], 0x2f3540), box(0, 2.3, 1, 5, 2.4, 7, 'p0'), octa(0, 4.6, 1, 1.0, 0x39d7ff, { g: true }), torus(0, 4.6, 1, 1.6, 0.1, 0xffffff, { g: true, rot: [Math.PI / 2, 0, 0], ts: 16, rs: 3 }), ball(0, 2.6, 0, 1, 0x39d7ff, { a: 0.22, sc: [3.8, 2.8, 7.4], seg: 10 })], hx: 3.1, hz: 7, bob: 0.08 });
WR.patrol = () => ({ parts: [...BOATS.speedboat().parts, box(-0.4, 1.8, 0.2, 0.6, 0.18, 0.3, 0xff2a3a, { g: true }), box(0.4, 1.8, 0.2, 0.6, 0.18, 0.3, 0x2a6bff, { g: true })], hx: 1.1, hz: 2.9, bob: 0.1 });
WR.crate = () => ({ parts: [cyl(0, 0.3, 0, 0.75, 0.75, 1.3, 'p0', { seg: 10 }), cyl(0, 0.1, 0, 0.78, 0.78, 0.12, 0x2a2f3a, { seg: 10 }), cyl(0, 0.8, 0, 0.78, 0.78, 0.12, 0x2a2f3a, { seg: 10 }), box(0, 1.1, 0, 0.5, 0.06, 0.5, 0xffd45a, { g: true })], hx: 1.0, hz: 1.0, bob: 0.2 });
SK.zepp = () => ({ parts: [ball(0, 0, 0, 1, 'p0', { sc: [3, 2.4, 7], seg: 10 }), octa(0, -2.6, 1, 0.9, 0x39d7ff, { g: true }), box(0, 0, 6.8, 0.2, 3.4, 1.5, K.steel), box(0, 0, 6.8, 3.4, 0.2, 1.5, K.steel), ball(0, 0, 0, 1, 0x39d7ff, { a: 0.18, sc: [3.4, 2.8, 7.6], seg: 10 })], hx: 3.2, hz: 7 });
SK.crate = () => ({ parts: [box(0, 0, 0, 1.4, 1.4, 1.4, 'p0'), box(0, 0, 0, 1.5, 0.12, 1.5, 0xffd45a, { g: true })], hx: 1.4, hz: 1.4 });
export const OBSTACLE_SPECS = { car: TR, boat: WR, balloon: SK };
export const OBSTACLE_CLASSES = { car: ['semiTruck', 'cityBus', 'motorcycle', 'pickup', 'hatchback'], boat: ['rock', 'log', 'buoy', 'barge', 'rivalBoat'], balloon: ['bird', 'bird', 'drone'] };
/** Special encounter classes per mode. */
export const SPECIAL_CLASSES = { car: { train: 'train', convoy: 'convoy', racer: 'racer', interceptor: 'interceptor', crate: 'crate' }, boat: { train: 'barge', convoy: 'convoy', racer: 'rivalBoat', interceptor: 'patrol', crate: 'crate' }, balloon: { train: 'bird', convoy: 'zepp', racer: 'drone', interceptor: 'drone', crate: 'crate' } };

/* ---------------------------- COLLECTIBLES ---------------------------- */
const COL = {
  credit: () => ({ parts: [octa(0, 0, 0, 0.8, 0x39d7ff, { g: true, sc: [0.8, 1.25, 0.8] }), octa(0, 0, 0, 1.05, 0xcff4ff, { a: 0.35, sc: [0.8, 1.25, 0.8] }), torus(0, 0, 0, 1.25, 0.05, 0xffffff, { g: true, rot: [Math.PI / 2, 0, 0], ts: 20, rs: 3 })] }),
  shield: () => ({ parts: [octa(0, 0, 0, 0.9, 0x2dff9a, { g: true }), torus(0, 0, 0, 1.2, 0.07, 0xaaffd8, { g: true, ts: 6, rs: 3, rot: [Math.PI / 2, 0, 0] }), torus(0, 0, 0, 1.2, 0.07, 0xaaffd8, { g: true, ts: 6, rs: 3 })] }),
  nitro: () => ({ parts: [cyl(0, 0, 0, 0.55, 0.55, 1.5, 0xff7a1a, { g: true, seg: 6 }), cone(0, 1.0, 0, 0.55, 0.5, 0xffd45a, { g: true, seg: 6 }), cone(0, -1.0, 0, 0.55, 0.5, 0xffd45a, { g: true, seg: 6, rot: [Math.PI, 0, 0] }), torus(0, 0, 0, 0.8, 0.06, 0xffffff, { g: true, rot: [Math.PI / 2, 0, 0], ts: 10, rs: 3 })] }),
  ascend: () => ({ parts: [torus(0, 0, 0, 1.35, 0.14, 0xffd45a, { g: true, ts: 28, rs: 5 }), octa(0, 0, 0, 0.7, 0xfff4c2, { g: true }), quad([0.5, 0.1, 0], [2.4, 0.9, 0], [2.0, 0.1, 0], [0.6, -0.2, 0], 0xffe58a, { g: true, dbl: true }), quad([-0.5, 0.1, 0], [-0.6, -0.2, 0], [-2.0, 0.1, 0], [-2.4, 0.9, 0], 0xffe58a, { g: true, dbl: true }),
    quad([0.5, 0.0, 0], [2.2, 0.5, 0], [1.8, -0.2, 0], [0.6, -0.4, 0], 0xffc233, { g: true, dbl: true }), quad([-0.5, 0.0, 0], [-0.6, -0.4, 0], [-1.8, -0.2, 0], [-2.2, 0.5, 0], 0xffc233, { g: true, dbl: true })] })
};
export const COLLECTIBLE_SPECS = COL;

/* ---------------------------- PADS + GATES ---------------------------- */
const chev = (z, w, col, y = 0.12) => [quad([-w, y, z + 1.2], [0, y, z - 0.5], [0, y, z + 0.3], [-w * 0.6, y, z + 1.4], col, { g: true, dbl: true }), quad([0, y, z - 0.5], [w, y, z + 1.2], [w * 0.6, y, z + 1.4], [0, y, z + 0.3], col, { g: true, dbl: true })];
export const PAD_SPECS = {
  vent: () => ({ parts: [disc(0, 0.1, 0, 3.4, 0x2a1008, { rot: [-Math.PI / 2, 0, 0], seg: 14 }), disc(0, 0.12, 0, 2.6, 0xff6a1a, { g: true, rot: [-Math.PI / 2, 0, 0], seg: 14 }), disc(0, 0.14, 0, 1.4, 0xffd45a, { g: true, rot: [-Math.PI / 2, 0, 0], seg: 12 }), torus(0, 0.2, 0, 3.4, 0.16, 0xff8a1f, { g: true, rot: [Math.PI / 2, 0, 0], ts: 20, rs: 3 })], r: 3.4, kind: 'vent' }),
  boost: () => ({ parts: [box(0, 0.06, 0, 9, 0.1, 9, 0x10242e), ...chev(-2.4, 3.6, 0x39d7ff), ...chev(0, 3.6, 0x39d7ff), ...chev(2.4, 3.6, 0x39d7ff), box(4.4, 0.12, 0, 0.2, 0.14, 9, 0x39d7ff, { g: true, mx: true })], r: 4.5, kind: 'boost' }),
  conveyor: () => ({ parts: [box(0, 0.06, 0, 8, 0.1, 22, 0x1a1608), ...[-9, -6, -3, 0, 3, 6, 9].flatMap(z => chev(z, 3, 0xffc233)), box(3.9, 0.12, 0, 0.2, 0.14, 22, 0xffc233, { g: true, mx: true })], r: 4, len: 11, kind: 'conveyor' }),
  ramp: () => ({ parts: [loft(0, 1.8, [-4.5, 4.5, -3.5, 3.5], [-4.5, 4.5, -3.5, -2.8], 0x3a3f4c), ...chev(1, 3.2, 0xff8a1f, 0.9), box(4.6, 0.9, 0, 0.2, 0.2, 7, 0xff8a1f, { g: true, mx: true })], r: 4.6, kind: 'ramp' }),
  apex: () => ({ parts: [...chev(0, 5, 0xffb02e, 0.14), ...chev(-2, 5, 0xff7a1a, 0.14), box(0, 0.08, 0, 11, 0.08, 5, 0x1a1208)], r: 5.5, kind: 'apex' }),
  whirl: () => ({ parts: [...[3.8, 3.0, 2.2, 1.4].map((r, i) => torus(0, 0.12 + i * 0.02, 0, r, 0.18, i % 2 ? 0xffffff : 0x7fe8ff, { g: true, rot: [Math.PI / 2, 0, 0], ts: 22, rs: 3 })), disc(0, 0.1, 0, 4.2, 0x0a4a70, { rot: [-Math.PI / 2, 0, 0], seg: 16 })], r: 4.2, kind: 'whirl' }),
  thermal: () => ({ parts: [cyl(0, 6, 0, 2.6, 3.2, 12, 0xffd45a, { add: true, seg: 14, open: true }), ...[1, 3, 5, 7, 9].map(y => torus(0, y, 0, 2.9, 0.12, 0xfff1b8, { g: true, rot: [Math.PI / 2, 0, 0], ts: 18, rs: 3 })), disc(0, 0.1, 0, 3.4, 0xffd45a, { add: true, rot: [-Math.PI / 2, 0, 0], seg: 14 })], r: 3.2, kind: 'thermal' }),
  lift: () => ({ parts: [cyl(0, 0.15, 0, 3.6, 3.8, 0.3, 0x20242e, { seg: 16 }), torus(0, 0.34, 0, 3.4, 0.18, 0x39d7ff, { g: true, rot: [Math.PI / 2, 0, 0], ts: 24, rs: 3 }), disc(0, 0.34, 0, 2.8, 0x39d7ff, { add: true, rot: [-Math.PI / 2, 0, 0], seg: 16 })], r: 3.8, kind: 'lift' })
};
/** Gates span the whole road: frame (static) + barrier (animated open) + lock node. */
export const GATE_STYLES = {
  laser:      { color: 0xff3347, name: 'Laser checkpoint' }, portcullis: { color: 0xc8ced8, name: 'Portcullis' }, blast: { color: 0xffb02e, name: 'Blast door' },
  sluice:     { color: 0x7fd8ee, name: 'Sluice gate' },      toll: { color: 0x39d7ff, name: 'Tollgate' }, boss: { color: 0xffd45a, name: 'Milestone gate' }
};
export function gateParts(style, span = 26) {
  const c = (GATE_STYLES[style] || GATE_STYLES.toll).color, frame = [box(-span, 7, 0, 2, 14, 2, K.steel), box(span, 7, 0, 2, 14, 2, K.steel), box(0, 14.4, 0, span * 2 + 2, 1.6, 2.2, K.steel), box(0, 13.5, 1.15, span * 2, 0.16, 0.1, c, { g: true }), box(-span, 7, 1.15, 0.16, 13, 0.1, c, { g: true }), box(span, 7, 1.15, 0.16, 13, 0.1, c, { g: true }),
    octa(0, 12.2, 0, 1.3, c, { g: true }), torus(0, 12.2, 0, 2.1, 0.12, 0xffffff, { g: true, ts: 20, rs: 3 })];
  let bar = [];
  if (style === 'laser' || style === 'toll') for (let i = 0; i < 7; i++) bar.push(box(0, 1 + i * 1.7, 0, span * 2 - 2, 0.12, 0.12, c, { g: true }), quad([-span + 1, 0, 0], [span - 1, 0, 0], [span - 1, 12, 0], [-span + 1, 12, 0], c, { a: 0.1, dbl: true }));
  else if (style === 'portcullis') for (let i = -11; i <= 11; i++) bar.push(box(i * 2.3, 5.4, 0, 0.3, 10.8, 0.3, 0x9aa3b2), ...(i === 0 ? [box(0, 3, 0, span * 2 - 2, 0.3, 0.3, 0x9aa3b2), box(0, 8, 0, span * 2 - 2, 0.3, 0.3, 0x9aa3b2)] : []));
  else if (style === 'blast' || style === 'boss') bar.push(box(-span / 2, 6, 0, span - 0.4, 12, 1.2, 0x3a3f4c), box(span / 2, 6, 0, span - 0.4, 12, 1.2, 0x3a3f4c), box(-span / 2, 6, 0.65, span - 1, 0.3, 0.1, c, { g: true }), box(span / 2, 6, 0.65, span - 1, 0.3, 0.1, c, { g: true }));
  else bar.push(box(-span / 2, 5, 0, span - 0.4, 10, 1.6, 0x6a7080), box(span / 2, 5, 0, span - 0.4, 10, 1.6, 0x6a7080), box(0, 5, 0.9, 0.4, 10, 0.2, c, { g: true }));
  return { frame, bar };
}
export function secretArchParts() {
  const c = 0xffd45a; return [box(-6, 6, 0, 1.2, 12, 1.4, 0x2a2f3a), box(6, 6, 0, 1.2, 12, 1.4, 0x2a2f3a), torus(0, 11.5, 0, 6.4, 0.5, c, { g: true, arc: Math.PI, ts: 20, rs: 4 }), box(-6, 6, 0.75, 0.2, 11, 0.1, c, { g: true }), box(6, 6, 0.75, 0.2, 11, 0.1, c, { g: true }),
    quad([-5.4, 0, 0], [5.4, 0, 0], [5.4, 11, 0], [-5.4, 11, 0], 0xffe8a0, { a: 0.16, dbl: true }), octa(0, 13.4, 0, 0.8, c, { g: true })];
}

/* ---------------------------- KIT: materials + rigs ---------------------------- */
export class VehicleKit {
  /** @param {{envMap?:THREE.CubeTexture, glowMat, addMat, transMat, perf}} ctx */
  constructor(ctx) {
    this.ctx = ctx; this.cache = new Map(); this.mats = new MaterialCache();
    this.litMat = this.mats.get('lit', () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x555555, envMap: ctx.envMap || null, combine: THREE.MixOperation, reflectivity: 0.12 }));
    this.wheelMat = this.mats.get('wheel', () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: 0x333333 }));
    this.flameGeo = new THREE.ConeGeometry(0.28, 1.5, 7); this.flameGeo.rotateX(Math.PI / 2); this.flameGeo.translate(0, 0, 0.75); this.flameGeo.userData.shared = true;
    this.wheelBundles = new Map();
  }
  /** Merged bundle for a spec function (cached by kind:key). */
  bundleFor(kind, key) {
    const id = kind + ':' + key; let e = this.cache.get(id);
    if (!e) { const spec = VEHICLE_SPECS[kind][key](); e = { spec, bundle: buildBundle(spec.parts) }; this.cache.set(id, e); }
    return e;
  }
  wheelBundle(r, w) {
    const id = r + ':' + w; let b = this.wheelBundles.get(id);
    if (!b) {
      b = buildBundle([cyl(0, 0, 0, r, r, w, K.rubber, { ax: 'x', seg: 16 }), cyl(0, 0, 0, r * 0.62, r * 0.62, w + 0.03, 0xc8ced8, { ax: 'x', seg: 12 }), cyl(0, 0, 0, r * 0.2, r * 0.2, w + 0.06, 0x2a2f3a, { ax: 'x', seg: 8 }),
        ...[0, 1, 2, 3, 4].map(i => box(0, Math.sin(i * 1.2566) * r * 0.4, Math.cos(i * 1.2566) * r * 0.4, w + 0.05, r * 0.09, r * 0.5, 0x8a92a0, { rot: [i * 1.2566, 0, 0] }))]);
      this.wheelBundles.set(id, b);
    }
    return b;
  }
  /** Build a player rig of `kind` ('car' | 'balloon' | 'boat'). */
  buildRig(kind, key, paint, finishKey, glowKey) {
    const { spec, bundle } = this.bundleFor(kind, key), rig = new Rig(this, kind, key, spec, bundle);
    rig.setPaint(paint); rig.setFinish(finishKey); rig.setGlow(glowKey);
    return rig;
  }
  /** Shared-geometry group for traffic / obstacles. paintHex colours slot p0 (and p1). */
  buildObstacle(mode, cls, paintHex) {
    const id = 'o:' + mode + ':' + cls; let e = this.cache.get(id);
    if (!e) { const spec = OBSTACLE_SPECS[mode][cls](); e = { spec, bundle: buildBundle(spec.parts), wb: spec.wheels ? this.wheelBundle(spec.wheels.r, spec.wheels.w) : null }; this.cache.set(id, e); }
    const g = new THREE.Group(), spec = e.spec, meshes = {};
    Object.keys(e.bundle.buckets).forEach(name => {
      const mat = name === 'glow' ? this.ctx.glowMat : name === 'trans' ? this.ctx.transMat : name === 'add' ? this.ctx.addMat : name.startsWith('p') ? this.paintMat(paintHex, name) : this.litMat;
      if (!mat) return; const m = new THREE.Mesh(e.bundle.buckets[name], mat); m.castShadow = false; g.add(m); meshes[name] = m;
    });
    const wheels = [];
    if (spec.wheels) spec.wheels.xs.forEach(x => [-1, 1].forEach(sx => spec.wheels.zs.forEach(z => { const w = new THREE.Mesh(e.wb.buckets.lit, this.wheelMat); w.position.set(sx * x, spec.wheels.y, z); g.add(w); wheels.push(w); })));
    const spin = [];
    if (spec.spinners) spec.spinners.forEach(s => { const m = new THREE.Mesh(this.dronRotorGeo(), this.litMat); m.position.set(s.pos[0], s.pos[1], s.pos[2]); g.add(m); spin.push(m); });
    if (spec.wing) { /* bird wings */
      const wg = this.birdWingGeo();
      [-1, 1].forEach(s => { const piv = new THREE.Group(); piv.position.set(s * 0.45, 0.05, 0); const m = new THREE.Mesh(wg, this.paintMat(paintHex, 'p0')); m.position.x = s * 0.5; piv.add(m); g.add(piv); spin.push(piv); piv.userData.side = s; });
    }
    const blink = [];
    if (mode !== 'balloon') { const hx = spec.hx || 1.2, hz = spec.hz || 1.5; [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sz]) => { const sp = new THREE.Sprite(this.blinkMat()); sp.position.set(sx * hx * 0.85, mode === 'boat' ? 1.0 : 0.95, sz * hz * 0.9); sp.scale.set(1.5, 1.5, 1); sp.visible = false; g.add(sp); blink.push(sp); }); }
    g.userData = { cls, mode, hx: spec.hx || 1.2, hz: spec.hz || 1.5, wheels, spin, blink, paintMeshes: Object.keys(meshes).filter(n => n.startsWith('p')).map(n => meshes[n]), bob: spec.bob || 0 };
    return g;
  }
  sirenMat(hex) { return this.mats.get('siren' + hex, () => new THREE.SpriteMaterial({ map: this.ctx.glowTex || null, color: hex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); }
  blinkMat() { return this._blink || (this._blink = new THREE.SpriteMaterial({ map: this.ctx.glowTex || null, color: 0xffb02e, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); }
  dronRotorGeo() { if (!this._rotor) { this._rotor = buildBundle([box(0, 0, 0, 1.0, 0.03, 0.12, 0x1b1f27), box(0, 0, 0, 0.12, 0.03, 1.0, 0x1b1f27)]).buckets.lit; } return this._rotor; }
  birdWingGeo() { if (!this._wing) { this._wing = new THREE.BoxGeometry(1.0, 0.06, 0.55); this._wing.userData.shared = true; } return this._wing; }
  paintMat(hex, slot) { return this.mats.get('paint:' + hex + ':' + slot + ':lam', () => new THREE.MeshLambertMaterial({ color: hex })); }
  pad(kind) {
    const id = 'pad:' + kind; let e = this.cache.get(id); if (!e) { const sp = PAD_SPECS[kind](); e = { spec: sp, bundle: buildBundle(sp.parts) }; this.cache.set(id, e); }
    const g = new THREE.Group(); Object.keys(e.bundle.buckets).forEach(n => { const mat = n === 'glow' ? this.ctx.glowMat : n === 'add' ? this.ctx.addMat : this.litMat; const m = new THREE.Mesh(e.bundle.buckets[n], mat); g.add(m); });
    g.userData = { kind, r: e.spec.r, len: e.spec.len || e.spec.r }; return g;
  }
  gate(style) {
    const id = 'gate:' + style; let e = this.cache.get(id); if (!e) { const p = gateParts(style); e = { frame: buildBundle(p.frame), bar: buildBundle(p.bar) }; this.cache.set(id, e); }
    const g = new THREE.Group(), barrier = new THREE.Group(), mk = (b, parent) => Object.keys(b.buckets).forEach(n => { const mat = n === 'glow' ? this.ctx.glowMat : n === 'trans' ? this.ctx.transMat : this.litMat; parent.add(new THREE.Mesh(b.buckets[n], mat)); });
    mk(e.frame, g); mk(e.bar, barrier); g.add(barrier); g.userData = { style, barrier, open: 0 }; return g;
  }
  secretArch() {
    let e = this.cache.get('secretArch'); if (!e) { e = { bundle: buildBundle(secretArchParts()) }; this.cache.set('secretArch', e); }
    const g = new THREE.Group(); Object.keys(e.bundle.buckets).forEach(n => { const mat = n === 'glow' ? this.ctx.glowMat : n === 'trans' ? this.ctx.transMat : this.litMat; g.add(new THREE.Mesh(e.bundle.buckets[n], mat)); }); return g;
  }
  collectible(kind) {
    const id = 'c:' + kind; let e = this.cache.get(id);
    if (!e) { e = { bundle: buildBundle(COL[kind]().parts) }; this.cache.set(id, e); }
    const g = new THREE.Group();
    Object.keys(e.bundle.buckets).forEach(n => { const mat = n === 'glow' ? this.ctx.glowMat : n === 'trans' ? this.ctx.transMat : this.litMat; const m = new THREE.Mesh(e.bundle.buckets[n], mat); g.add(m); });
    g.userData.kind = kind; return g;
  }
  dispose() { this.cache.forEach(e => e.bundle && e.bundle.dispose()); this.wheelBundles.forEach(b => b.dispose()); this.mats.dispose(); this.flameGeo.dispose(); this.cache.clear(); }
}

export function lightsFor(spec, kind) {
  if (spec.lights) return spec.lights;
  const [w, l] = spec.size || [2.4, 4.6];
  if (kind === 'balloon') return { nav: [] };
  return { head: [[-w * 0.3, 0.74, -l / 2 + 0.05], [w * 0.3, 0.74, -l / 2 + 0.05]], tail: [[-w * 0.36, 0.82, l / 2 - 0.05], [w * 0.36, 0.82, l / 2 - 0.05]] };
}

/** A live player vehicle: recolour / finish / glow without rebuilding. */
export class Rig {
  constructor(kit, kind, key, spec, bundle) {
    this.kit = kit; this.kind = kind; this.key = key; this.spec = spec; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.paintMats = {}; this.meshes = {}; this.wheels = []; this.spinners = []; this.flames = []; this.envK = 1; this.finishKey = 'gloss';
    const ctx = kit.ctx;
    Object.keys(bundle.buckets).forEach(name => {
      let mat;
      if (name.length === 2 && name[0] === 'p') { mat = new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 90, specular: 0x777777, envMap: ctx.envMap || null, combine: THREE.MixOperation, reflectivity: 0.15 }); this.paintMats[name] = mat; }
      else mat = name === 'glow' ? ctx.glowMat : name === 'trans' ? ctx.transMat : name === 'add' ? ctx.addMat : kit.litMat;
      if (!mat) return;
      const m = new THREE.Mesh(bundle.buckets[name], mat); m.castShadow = !(name === 'glow' || name === 'add' || name === 'trans'); this.body.add(m); this.meshes[name] = m;
    });
    if (spec.wheels) {
      const wb = kit.wheelBundle(spec.wheels.r, spec.wheels.w);
      spec.wheels.xs.forEach(x => [-1, 1].forEach(sx => spec.wheels.zs.forEach(z => {
        const piv = new THREE.Group(); piv.position.set(sx * x, spec.wheels.y, z); const w = new THREE.Mesh(wb.buckets.lit, kit.wheelMat); w.castShadow = true; piv.add(w); this.body.add(piv); this.wheels.push({ piv, mesh: w, r: spec.wheels.r });
      })));
    }
    (spec.spinners || []).forEach(s => {
      const b = buildBundle(s.parts); this._spinBundles = (this._spinBundles || []).concat(b);
      const add = (x) => { const piv = new THREE.Group(); piv.position.set(x, s.pos[1], s.pos[2]); const m = new THREE.Mesh(b.buckets.lit || b.buckets.p2 || Object.values(b.buckets)[0], this.paintMats.p2 || kit.litMat); piv.add(m); this.body.add(piv); this.spinners.push({ piv, axis: s.axis || 'z', speed: s.speed }); };
      add(s.pos[0]); if (s.mx) add(-s.pos[0]);
    });
    (spec.flames || []).forEach(f => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
      const m = new THREE.Mesh(kit.flameGeo, mat); m.position.set(f[0], f[1], f[2]); m.scale.set(1, 1, 0.3); this.body.add(m); this.flames.push(m);
    });
    // underglow + (car/boat) headlight pool, both additive and only visible when enabled / at night
    const [uw, ul] = spec.under || [2.4, 4.6];
    this.glowMat = new THREE.MeshBasicMaterial({ map: ctx.glowTex || null, color: 0x39d7ff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.under = new THREE.Mesh(new THREE.PlaneGeometry(uw * 1.9, ul * 1.45), this.glowMat); this.under.rotation.x = -Math.PI / 2; this.under.position.set(0, kind === 'balloon' ? 0.2 : 0.06, 0); this.under.renderOrder = 3; this.root.add(this.under);
    this.poolMat = new THREE.MeshBasicMaterial({ map: ctx.poolTex || null, color: 0xfff0c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(spec.size ? spec.size[0] * 3.4 : 8, 30), this.poolMat); this.pool.rotation.x = -Math.PI / 2; this.pool.position.set(0, 0.12, -19); this.pool.renderOrder = 3; this.pool.visible = kind !== 'balloon'; this.root.add(this.pool);
    this.glowOn = false; this._buildLights(kit, ctx, kind, spec);
  }
  _buildLights(kit, ctx, kind, spec) {
    const L = lightsFor(spec, kind), fancy = ctx.fancy !== false; this.L = L; this.fancy = fancy; this.beamShape = 'flood'; this.beams = []; this.headSp = []; this.tailSp = []; this.navSp = []; this.highBeam = 0;
    /* Balanced, even forward illumination attached to level root (no uneven steering/roll skew) */
    if (kind !== 'balloon') {
      this.hiLight = new THREE.PointLight(0xfff4de, 0, 96, 1.75);
      this.hiLight.position.set(0, 3.1, -18);
      this.root.add(this.hiLight);
      this.hiFarLight = new THREE.PointLight(0xe4f0ff, 0, 130, 1.65);
      this.hiFarLight.position.set(0, 4.0, -46);
      this.root.add(this.hiFarLight);
    }
    const spr = (col, size, at, map) => { const m = new THREE.SpriteMaterial({ map: map || ctx.glowTex || null, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false }); const sp = new THREE.Sprite(m); sp.position.set(at[0], at[1], at[2]); sp.scale.set(size, size, 1); sp.renderOrder = 5; this.body.add(sp); return sp; };
    // soft, symmetrical volumetric headlight shafts (subtle atmospheric haze, never clipped white)
    (L.head || []).forEach(h => {
      this.headSp.push(spr(0xfff3d6, 1.9, h));
      if (!fancy || !ctx.beamTex) return;
      const mat = new THREE.MeshBasicMaterial({ map: ctx.beamTex, color: 0xfff4dc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true });
      const hw = 0.24, fw = 4.2, len = 40, drop = 0.38;
      const flat = new THREE.BufferGeometry(); flat.setAttribute('position', new THREE.Float32BufferAttribute([-hw, 0, 0, hw, 0, 0, fw, -drop, -len, -fw, -drop, -len], 3)); flat.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); flat.setIndex([0, 1, 2, 0, 2, 3]);
      const g = new THREE.Group(); g.position.set(h[0], h[1], h[2]);
      const m = new THREE.Mesh(flat, mat); m.frustumCulled = false; m.renderOrder = 4; g.add(m);
      g.userData.mat = mat; g.userData.geos = [flat]; this.root.add(g); this.beams.push(g);
    });
    // tail + brake lights (flare on braking) and a red wash on the road behind
    (L.tail || []).forEach(t => this.tailSp.push(spr(0xff2a3a, 1.5, t)));
    (L.nav || []).forEach(n => { const sp = spr(n[3], 1.1, n); sp.userData.strobe = n[3] === 0xffffff; this.navSp.push(sp); });
    if (kind !== 'balloon' && ctx.poolTex) { this.tailPoolMat = new THREE.MeshBasicMaterial({ map: ctx.poolTex, color: 0xff2a3a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); this.tailPool = new THREE.Mesh(new THREE.PlaneGeometry((spec.size ? spec.size[0] : 2.4) * 1.5, 9), this.tailPoolMat); this.tailPool.rotation.x = -Math.PI / 2; this.tailPool.rotation.z = Math.PI; this.tailPool.position.set(0, 0.11, (spec.size ? spec.size[1] : 4.6) / 2 + 4); this.tailPool.renderOrder = 3; this.root.add(this.tailPool); }
    // contact shadow (grounds the vehicle even without shadow maps)
    if (kind !== 'balloon' && ctx.blobTex) { this.blobMat = new THREE.MeshBasicMaterial({ map: ctx.blobTex, transparent: true, opacity: kind === 'boat' ? 0.22 : 0.5, depthWrite: false, fog: false }); const sz = spec.size || [2.4, 4.6]; this.blob = new THREE.Mesh(new THREE.PlaneGeometry(sz[0] * 1.55, sz[1] * 1.3), this.blobMat); this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = kind === 'boat' ? 0.04 : 0.065; this.blob.renderOrder = 2; this.root.add(this.blob); }
  }
  /** razor | flood | cross | scan — soft beam shape + pool texture */
  setBeam(shape) { this.beamShape = shape; const k = { flood: 1, razor: 0.55, cross: 0.8, scan: 0.7 }[shape] || 1; this.beams.forEach(g => g.scale.set(k, 1, 1)); const t = this.kit.ctx.pools && this.kit.ctx.pools[shape]; if (t) this.poolMat.map = t; this.poolMat.needsUpdate = true; }
  setPaint(hexes) { const k = Object.keys(this.paintMats); k.forEach((slot, i) => { const idx = parseInt(slot[1], 10); this.paintMats[slot].color.setHex(hexes[idx % hexes.length]); }); this.paint = hexes.slice(); }
  setFinish(key) {
    const f = FINISHES[key] || FINISHES.gloss; this.finishKey = f.key;
    if (this.paint) this.setPaint(this.paint);
    Object.values(this.paintMats).forEach(m => {
      m.shininess = f.shininess; m.specular.setHex(f.specular);
      m.userData.reflect = f.reflect; m.reflectivity = f.reflect * this.envK;
      if (f.key === 'chrome') m.color.lerp(new THREE.Color(0xe6ecf5), 0.42);
      m.needsUpdate = true;
    });
  }
  /** envK scales reflections (dim at night). */
  setEnvLevel(k) { this.envK = k; Object.values(this.paintMats).forEach(m => { m.reflectivity = (m.userData.reflect || 0) * k; }); }
  setGlow(key) { const g = GLOWS[key] || GLOWS.off; this.glowKey = g.key; this.glowOn = g.key !== 'off'; this.glowMat.color.setHex(g.hex); }
  /** Per-frame: spin wheels/props, scale flames, underglow pulse, headlight pool. */
  tick(dt, t, o) {
    const sp = o.speed || 0;
    this.wheels.forEach(w => { w.mesh.rotation.x -= (sp / w.r) * dt; });
    this.spinners.forEach(s => { s.piv.rotation[s.axis] += s.speed * dt; });
    const th = o.throttle === undefined ? 0.5 : o.throttle, nit = o.nitro || 0;
    this.flames.forEach((f, i) => { const k = 0.22 + th * 0.5 + nit * 1.3 + Math.sin(t * 40 + i) * 0.05; f.scale.set(1 + nit * 0.5, 1 + nit * 0.5, k); f.material.color.setHex(nit > 0.1 ? 0x6fc8ff : 0xff8a1f); f.material.opacity = 0.55 + th * 0.35; });
    this.glowMat.opacity = this.glowOn ? (0.55 + Math.sin(t * 3) * 0.08) * (o.glowK === undefined ? 1 : o.glowK) : 0;
    const night = o.night || 0, enc = o.enclosed || 0, fogK = Math.min(1, (o.fog || 0) * 260);
    /* Smooth automatic switch-over to High Beams inside tunnels or heavy fog */
    const wantHi = o.headlights === false ? 0 : Math.min(1, enc * 1.35 + (fogK > 0.55 ? (fogK - 0.55) * 1.2 : 0));
    this.highBeam += (wantHi - this.highBeam) * Math.min(1, dt * 3.4);
    const hi = this.highBeam;
    const headK = (o.headlights === false ? 0 : 1) * Math.min(1, night * 0.85 + enc * 0.8 + fogK * 0.32);
    this.poolMat.opacity = Math.min(0.42, night * 0.20 + enc * 0.12 + hi * 0.14) * (o.headlights === false ? 0 : 1);
    this.pool.scale.set(1.15 + hi * 0.32, 1.05 + hi * 0.48, 1);
    this.pool.position.z = -18 - hi * 8;
    this.headSp.forEach(sp => { sp.material.opacity = Math.min(0.85, 0.18 + headK * 0.62); const hs = (1.6 + headK * 0.9) * (1 + hi * 0.25); sp.scale.set(hs, hs, 1); });
    const flick = this.beamShape === 'scan' ? Math.sin(t * 1.7) * 0.18 : 0;
    const shapeW = { flood: 1, razor: 0.6, cross: 0.85, scan: 0.75 }[this.beamShape] || 1;
    this.beams.forEach(g => {
      g.userData.mat.opacity = Math.min(0.24, headK * (0.10 + enc * 0.06 + fogK * 0.05 + hi * 0.06));
      g.scale.set(shapeW * (1 + hi * 0.28), 1, 1 + hi * 0.45);
      g.rotation.y = flick;
    });
    if (this.hiLight) {
      this.hiLight.intensity = (o.headlights === false ? 0 : (night * 0.32 + hi * 0.78));
      this.hiFarLight.intensity = (o.headlights === false ? 0 : (hi * 0.62));
    }
    // brake + running lights: dim red at dusk/night, flare when braking
    const br = o.brake || 0, run = 0.28 + night * 0.4 + enc * 0.3;
    this.tailSp.forEach(sp => { sp.material.opacity = Math.min(1, run * (1 - br) + br * 1.0); const ts = 1.35 + br * 1.9; sp.scale.set(ts, ts, 1); });
    if (this.tailPoolMat) this.tailPoolMat.opacity = Math.min(0.7, (night * 0.16 + enc * 0.2) + br * 0.5);
    this.navSp.forEach(sp => { sp.material.opacity = sp.userData.strobe ? ((t % 1.3) < 0.1 ? 1 : 0.05) : 0.9; });
    if (this.blobMat) this.blobMat.opacity = (this.kind === 'boat' ? 0.2 : 0.55 - night * 0.2) * (o.lift ? Math.max(0, 1 - o.lift / 8) : 1);
  }
  dispose() { this.beams.forEach(g => { g.userData.mat.dispose(); g.userData.geos.forEach(x => x.dispose()); }); [...this.headSp, ...this.tailSp, ...this.navSp].forEach(sp => sp.material.dispose()); if (this.tailPoolMat) { this.tailPoolMat.dispose(); this.tailPool.geometry.dispose(); } if (this.blobMat) { this.blobMat.dispose(); this.blob.geometry.dispose(); } Object.values(this.paintMats).forEach(m => m.dispose()); this.glowMat.dispose(); this.poolMat.dispose(); this.under.geometry.dispose(); this.pool.geometry.dispose(); this.flames.forEach(f => f.material.dispose()); (this._spinBundles || []).forEach(b => b.dispose()); }
}
