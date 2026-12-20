/**
 * =====================================================================
 * VELOZAAR · props.js
 * Scenery recipes (data → merged geometry, 1–4 draw calls each) for every
 * world, landmarks, islands and edge dressings + the PropLibrary that builds,
 * caches and instantiates them. Foliage uses tintable channels so the
 * seasons can recolour trees without rebuilding anything.
 *   A = deciduous leaves · B = blossom/secondary · E = evergreen · G = ground tint
 * =====================================================================
 */
import { box, cyl, cone, ball, octa, dodeca, torus, plane, disc, loft, quad, buildBundle, groupFromBundle, place, disposeTree } from './geo-kit.js';
import { rngFrom } from './textures.js';
const THREE = window.THREE;

const C = {
  trunk: 0x5b4636, trunkD: 0x3f2f26, stone: 0x8d93a1, stoneD: 0x5d6370, stoneL: 0xb3b8c4, marble: 0xf1efe8, gold: 0xffc94a,
  wood: 0x7a4b2a, walnut: 0x6b3f22, warm: 0xffcf8a, cyan: 0x2fe8ff, orange: 0xff8a1f, red: 0xff3d4f, blue: 0x4aa8ff, lime: 0xb8ff3a,
  sand: 0xd9b26a, rust: 0xc4623a, dark: 0x1b2233, iron: 0x23262e, white: 0xf6f8fb
};
const NEON = [C.cyan, C.orange, C.lime, 0x7a6cff];

/** How each prop is placed: r = footprint radius, s = scale range, z = distance band */
export const PROP_META = {
  sakura: { r: 4, s: [0.9, 1.5], z: 'near' }, pine: { r: 3, s: [0.9, 1.6], z: 'near' }, bush: { r: 2, s: [0.9, 1.7], z: 'near' },
  snowPine: { r: 3, s: [0.9, 1.6], z: 'near' }, snowman: { r: 2, s: [1, 1.5], z: 'near' }, crystal: { r: 3, s: [1, 2.2], z: 'mid' },
  coral: { r: 3, s: [1, 2.2], z: 'near' }, kelp: { r: 2, s: [1, 2], z: 'near' }, seaArch: { r: 8, s: [1, 1.8], z: 'mid' },
  mesa: { r: 9, s: [1, 2.2], z: 'mid' }, cactus: { r: 2, s: [1, 1.8], z: 'near' }, arch: { r: 10, s: [1, 1.9], z: 'mid' },
  tower: { r: 8, s: [0.8, 1.5], z: 'far' }, neonRings: { r: 7, s: [1, 1.5], z: 'mid' }, neonPylon: { r: 1.5, s: [1, 1.7], z: 'near' },
  storefront: { r: 7, s: [1, 1.5], z: 'near' }, cafeSet: { r: 4, s: [1.2, 1.8], z: 'near' }, giantMug: { r: 4, s: [1.4, 2.2], z: 'mid' },
  streetLamp: { r: 1.5, s: [1, 1.4], z: 'near' }, lancetArch: { r: 8, s: [1, 1.6], z: 'near' }, roseWall: { r: 9, s: [1.1, 1.8], z: 'mid' },
  cathedralSpire: { r: 8, s: [1, 1.8], z: 'far' }, gothicLamp: { r: 1.5, s: [1, 1.5], z: 'near' }, pineDark: { r: 3, s: [1, 1.8], z: 'near' },
  ruinArch: { r: 7, s: [1, 1.6], z: 'near' }, brazier: { r: 1.5, s: [1.2, 1.8], z: 'near' }, mossBoulder: { r: 4, s: [1, 2.2], z: 'near' },
  palm: { r: 3, s: [1, 1.6], z: 'near' }, parasol: { r: 3, s: [1, 1.5], z: 'near' }, lagoonRock: { r: 4, s: [1, 2.2], z: 'near' },
  cloudPillow: { r: 8, s: [1, 2.2], z: 'mid' }, goldHalo: { r: 8, s: [1, 1.6], z: 'mid' }, pearlSpire: { r: 4, s: [1, 1.8], z: 'far' },
  templeColumn: { r: 6, s: [1, 1.5], z: 'near' }, tierPine: { r: 4, s: [1, 1.8], z: 'near' }, mushroom: { r: 3, s: [1.2, 2.4], z: 'near' },
  fernBush: { r: 2.5, s: [1, 2], z: 'near' }, redMesa: { r: 10, s: [1, 2], z: 'mid' }, sandArch: { r: 10, s: [1, 1.8], z: 'mid' },
  sandRock: { r: 3, s: [1, 2.4], z: 'near' }, dune: { r: 12, s: [1, 2], z: 'mid' }, hill: { r: 18, s: [1, 2], z: 'far' },
  alpPine: { r: 2.5, s: [1, 1.8], z: 'near' }, chalet: { r: 6, s: [1, 1.5], z: 'near' }, snowPeak: { r: 40, s: [1, 1.5], z: 'far' },
  /* landmarks */
  castle: { r: 40, s: [1, 1], z: 'mid', landmark: true }, pyramid: { r: 40, s: [1, 1.2], z: 'far', landmark: true },
  oasis: { r: 16, s: [1, 1.3], z: 'mid', landmark: true }, turntable: { r: 18, s: [1, 1], z: 'mid', landmark: true },
  streamBend: { r: 30, s: [1, 1], z: 'near', landmark: true }, atoll: { r: 24, s: [1, 1.4], z: 'mid', landmark: true },
  /* islands (boat mode) */
  isleGrass: { r: 22, s: [1, 1.6], z: 'mid', landmark: true }, isleAtoll: { r: 22, s: [1, 1.5], z: 'mid', landmark: true },
  isleSpires: { r: 22, s: [1, 1.5], z: 'mid', landmark: true }, isleCity: { r: 24, s: [1, 1.5], z: 'mid', landmark: true },
  isleLight: { r: 14, s: [1, 1.4], z: 'mid', landmark: true }, isleCastle: { r: 26, s: [1, 1.2], z: 'mid', landmark: true },
  isleIce: { r: 22, s: [1, 1.5], z: 'mid', landmark: true }, isleReef: { r: 20, s: [1, 1.5], z: 'mid', landmark: true },
  isleRock: { r: 20, s: [1, 1.6], z: 'mid', landmark: true }, isleTemple: { r: 24, s: [1, 1.4], z: 'mid', landmark: true }
};
export const EDGE_TYPES = ['balustrade', 'neonRail', 'battlement'];

/* ===================================================================== */
/*  RECIPES  (R = seeded rng, v = variant index)                          */
/* ===================================================================== */
const RC = {};

/* ---- original worlds ---- */
RC.sakura = R => [cyl(0, 2.1, 0, 0.34, 0.52, 4.2, C.trunk, { seg: 6 }), ball(0, 5.6, 0, 3.1, 'B', { sh: 0.95, seg: 7 }), ball(2.1, 4.7, 0.6, 2.2, 'B', { sh: 0.85, seg: 6 }),
  ball(-2, 5, -0.8, 2.3, 'B', { sh: 1, seg: 6 }), ball(0.4, 7.5, -0.2, 1.8, 'B', { sh: 0.9, seg: 6 }), ball(-0.6, 3.6, 1.3, 1.6, 'A', { sh: 0.8, seg: 6 })];
RC.pine = R => [cyl(0, 1.3, 0, 0.32, 0.5, 2.6, C.trunk, { seg: 6 }), cone(0, 4, 0, 2.7, 3.6, 'E', { sh: 1, seg: 7 }), cone(0, 6, 0, 2.1, 3.2, 'E', { sh: 0.92, seg: 7 }), cone(0, 7.9, 0, 1.4, 2.8, 'E', { sh: 0.85, seg: 7 })];
RC.bush = R => [ball(0, 0.9, 0, 1.5, 'A', { sh: 0.95, seg: 6 }), ball(1.3, 0.7, 0.4, 1.1, 'A', { sh: 0.85, seg: 6 }), ball(-1.1, 0.7, -0.5, 1.2, 'A', { sh: 1, seg: 6 })];
RC.snowPine = R => [cyl(0, 1.2, 0, 0.3, 0.45, 2.4, C.trunk, { seg: 6 }), cone(0, 3.9, 0, 2.6, 3.5, 'E', { sh: 0.95 }), cone(0, 5.9, 0, 2, 3.1, 'E', { sh: 0.9 }), cone(0, 7.7, 0, 1.3, 2.6, 'E', { sh: 0.85 }),
  cone(0, 4.5, 0, 2.05, 1.6, 0xffffff, { seg: 7 }), cone(0, 6.5, 0, 1.55, 1.4, 0xffffff, { seg: 7 }), cone(0, 8.4, 0, 0.9, 1.3, 0xffffff, { seg: 7 })];
RC.snowman = R => [ball(0, 1.1, 0, 1.25, 0xffffff, { seg: 8 }), ball(0, 2.9, 0, 0.95, 0xffffff, { seg: 8 }), ball(0, 4.3, 0, 0.68, 0xffffff, { seg: 8 }), cone(0, 4.3, 0.75, 0.12, 0.7, C.orange, { rot: [Math.PI / 2, 0, 0], seg: 5 }),
  ball(-0.22, 4.5, 0.58, 0.07, 0x111111, { seg: 4 }), ball(0.22, 4.5, 0.58, 0.07, 0x111111, { seg: 4 }), cyl(0, 4.95, 0, 0.5, 0.5, 0.1, 0x222831, { seg: 8 }), cyl(0, 5.35, 0, 0.36, 0.36, 0.7, 0x222831, { seg: 8 }),
  box(0, 3.3, 0, 1.2, 0.14, 0.8, C.red)];
RC.crystal = R => [cone(0, 2.2, 0, 1.1, 4.4, 0x9fe7ff, { seg: 5 }), cone(1.5, 1.5, 0.5, 0.8, 3, 0xcbf3ff, { seg: 5, rot: [0, 0, -0.3] }), cone(-1.4, 1.3, -0.4, 0.7, 2.6, 0x8edcff, { seg: 5, rot: [0, 0, 0.35] }),
  octa(0, 2.2, 0, 0.7, 0x7ff0ff, { g: true }), cone(0.2, 1, -1.6, 0.6, 2.2, 0xb7efff, { seg: 5, rot: [0.4, 0, 0] })];
RC.coral = (R, v) => { const col = [0xff6b81, 0xffa94d, 0xb197fc, 0x63e6be][v % 4]; const o = [cyl(0, 1, 0, 0.35, 0.5, 2, col, { seg: 6 })];
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + R(); o.push(cone(Math.cos(a) * 0.9, 2 + R() * 0.8, Math.sin(a) * 0.9, 0.38, 1.7 + R(), col, { seg: 5, rot: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5] })); o.push(ball(Math.cos(a) * 1.5, 3 + R(), Math.sin(a) * 1.5, 0.32, 0xffffff, { seg: 5, g: v % 2 === 0 })); } return o; };
RC.kelp = R => { const o = []; for (let i = 0; i < 3; i++) { const x = (i - 1) * 1.1, h = 6 + R() * 4; o.push(cyl(x, h / 2, R() - 0.5, 0.12, 0.18, h, 0x2f9e44, { seg: 5, rot: [0, 0, (R() - 0.5) * 0.25] })); for (let k = 1; k < 4; k++) o.push(box(x + 0.4, k * h / 4, 0, 0.9, 0.08, 0.5, 0x40c057, { rot: [0, 0, 0.5] })); } return o; };
RC.seaArch = R => [box(-4.5, 4, 0, 3, 8, 3.6, 0x3b6b75, { mx: true }), box(0, 8.6, 0, 12, 2.6, 3.4, 0x45808a), ball(-4.5, 8.4, 0, 2, 0xff6b81, { seg: 5 }), ball(4.6, 8.6, 0.4, 1.6, 0xffa94d, { seg: 5 }), octa(0, 10.2, 0, 0.8, 0x7ff0ff, { g: true })];
RC.mesa = (R, v) => { const bands = [0xc4623a, 0xd9824a, 0xa04a2c, 0xe08a4e]; const o = []; let y = 0, w = 9 + R() * 4; for (let i = 0; i < 4; i++) { const h = 2.4 + R() * 1.8; o.push(box(0, y + h / 2, 0, w, h, w * 0.85, bands[(i + v) % 4])); y += h; w *= 0.84; } o.push(box(0, y + 0.3, 0, w * 0.9, 0.6, w * 0.75, 0xcfa070)); return o; };
RC.cactus = R => [cyl(0, 2.2, 0, 0.5, 0.55, 4.4, 0x3f8f4a, { seg: 7 }), ball(0, 4.5, 0, 0.5, 0x3f8f4a, { seg: 6 }), cyl(1, 2.6, 0, 0.3, 0.3, 1.1, 0x3f8f4a, { seg: 6, ax: 'x' }), cyl(1.55, 3.5, 0, 0.3, 0.3, 1.8, 0x3f8f4a, { seg: 6 }), cyl(-1, 2.2, 0, 0.3, 0.3, 1.1, 0x3f8f4a, { seg: 6, ax: 'x' }), cyl(-1.55, 3, 0, 0.3, 0.3, 1.4, 0x3f8f4a, { seg: 6 })];
RC.arch = R => [box(-4.2, 3.6, 0, 3.2, 7.2, 3.6, 0xc4623a, { mx: true }), box(0, 7.6, 0, 11.4, 2.2, 3.4, 0xd9824a), box(0, 9, 0, 9, 0.8, 3, 0xe39a5f)];

/* ---- cyber ---- */
RC.tower = (R, v) => { const w = 6 + R() * 5, d = 6 + R() * 4, h = 26 + R() * 58, neon = NEON[v % 4], o = [];
  o.push(box(0, h / 2, 0, w, h, d, 0x2a3552, { tx: 'win', uvs: [Math.max(1, w / 4), Math.max(2, h / 6)] }));
  o.push(box(0, h + 2.5, 0, w * 0.7, 5, d * 0.7, 0x232c44, { tx: 'win', uvs: [w / 6, 1] }));
  o.push(cyl(0, h + 8, 0, 0.12, 0.2, 7, C.iron, { seg: 4 }), ball(0, h + 11.6, 0, 0.35, C.red, { g: true, seg: 4 }));
  [[w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]].forEach(([x, z]) => o.push(box(x, h / 2, z, 0.2, h, 0.2, neon, { g: true })));
  o.push(box(0, h * (0.55 + R() * 0.25), d / 2 + 0.05, w * 0.8, 0.35, 0.1, neon, { g: true })); return o; };
RC.neonRings = (R, v) => ({ parts: [cyl(0, 1.2, 0, 0.7, 1, 2.4, 0x20242e, { seg: 8 }), box(0, 5.2, 0, 0.5, 8, 0.5, 0x2a2f3a), ball(0, 9.4, 0, 0.55, C.cyan, { g: true, seg: 6 })],
  kids: [{ pos: [0, 10.5, 0], tilt: [1.05, 0, 0], axis: 'y', speed: 0.8, parts: ringParts(6.6, C.cyan) }, { pos: [0, 10.5, 0], tilt: [-0.9, 0, 0.75], axis: 'y', speed: -1.15, parts: ringParts(5, C.orange) }] });
const ringParts = (Rr, col) => { const o = [torus(0, 0, 0, Rr, 0.28, col, { g: true, ts: 40, rs: 6 })]; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; o.push(ball(Math.cos(a) * Rr, Math.sin(a) * Rr, 0, 0.55, 0xffffff, { g: true, seg: 5 })); } return o; };
RC.neonPylon = (R, v) => { const h = 14 + R() * 10, c = NEON[v % 3]; return [box(0, h / 2, 0, 1.1, h, 1.1, 0x1c2029), box(0.58, h / 2, 0, 0.1, h * 0.9, 0.3, c, { g: true }), box(-0.58, h / 2, 0, 0.1, h * 0.7, 0.3, NEON[(v + 1) % 3], { g: true }), ball(0, h + 0.6, 0, 0.5, c, { g: true, seg: 5 })]; };

/* ---- lo-fi ---- */
RC.storefront = (R, v) => { const col = [0x8a5a3c, 0x5b6b7a, 0x7a4b4b, 0x4a5a4a][v % 4], aw = [0xd9482b, 0x2a8f6a, 0xe0a82e, 0x2d6fc0][(v + 1) % 4], w = 10, d = 8, h = 9 + R() * 5, o = [];
  o.push(box(0, h / 2, 0, w, h, d, col), box(0, h + 0.3, 0, w + 0.6, 0.6, d + 0.6, 0x2a2420));
  o.push(box(0, 2, d / 2 + 0.05, w * 0.86, 3.2, 0.1, C.warm, { g: true }), loft(3.6, 4.6, [-w * 0.47, w * 0.47, d / 2, d / 2 + 2.2], [-w * 0.47, w * 0.47, d / 2, d / 2 + 0.3], aw));
  for (let r = 0; r < Math.floor((h - 5) / 3); r++) for (let c = -1; c <= 1; c++) o.push(box(c * 2.8, 6 + r * 3, d / 2 + 0.05, 1.4, 1.5, 0.1, R() > 0.35 ? C.warm : 0x2a3342, { g: R() > 0.35 }));
  o.push(box(0, 5, d / 2 + 0.2, 4.2, 0.9, 0.15, 0xffe7b0, { g: true }), box(3.6, h + 1.4, -1.5, 1.2, 2, 1.2, 0x3a302a)); return o; };
RC.cafeSet = R => { const o = [cyl(0, 0.55, 0, 0.12, 0.12, 1.1, 0x2a2420, { seg: 6 }), cyl(0, 1.15, 0, 1.4, 1.4, 0.16, C.walnut, { seg: 12 }), cyl(0, 0.05, 0, 0.8, 0.8, 0.1, 0x2a2420, { seg: 8 }),
  cyl(0.4, 1.55, 0.2, 0.22, 0.2, 0.34, C.white, { seg: 8 }), disc(0.4, 1.73, 0.2, 0.18, 0x3b2314, { seg: 8, rot: [-Math.PI / 2, 0, 0] }),
  box(-1.9, 0.6, 0, 0.9, 0.16, 0.9, 0x3b4452), box(-1.9, 1.2, 0.45, 0.9, 0.9, 0.12, 0x3b4452), box(1.9, 0.6, 0, 0.9, 0.16, 0.9, 0x3b4452), box(1.9, 1.2, -0.45, 0.9, 0.9, 0.12, 0x3b4452),
  cyl(0, 2.6, 0, 0.06, 0.06, 4.4, 0x2a2420, { seg: 5 }), cone(0, 4.5, 0, 2.5, 1, 0xd9482b, { seg: 10 })];
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; o.push(ball(Math.cos(a) * 2.2, 3.9 - Math.sin(i * 1.7) * 0.1, Math.sin(a) * 2.2, 0.13, C.warm, { g: true, seg: 4 })); } return o; };
RC.giantMug = R => ({ parts: [cyl(0, 2, 0, 2.6, 2.3, 4, 0xf4efe6, { seg: 14 }), disc(0, 3.95, 0, 2.4, 0x3b2314, { seg: 14, rot: [-Math.PI / 2, 0, 0] }), torus(2.55, 2, 0, 1.1, 0.34, 0xf4efe6, { rot: [0, 0, -Math.PI / 2], arc: Math.PI, ts: 12, rs: 6 }),
  cyl(0, 0.18, 0, 4.2, 4.2, 0.36, 0xece6da, { seg: 18 }), box(0, 2.2, 2.35, 2.2, 0.5, 0.1, C.warm, { g: true })], sprites: [{ at: [0, 5.6, 0], size: 3.2, color: 0xffffff, kind: 'steam', anim: 'steam' }, { at: [0.4, 7.2, 0], size: 2.6, color: 0xffffff, kind: 'steam', anim: 'steam', off: 0.45 }] });
RC.streetLamp = R => ({ parts: [cyl(0, 3.2, 0, 0.12, 0.18, 6.4, C.iron, { seg: 6 }), box(0.7, 6.4, 0, 1.5, 0.12, 0.12, C.iron), box(1.3, 6.2, 0, 0.7, 0.28, 0.45, C.warm, { g: true })], sprites: [{ at: [1.3, 6.1, 0], size: 3.6, color: 0xffc27a, kind: 'glow', anim: 'none' }] });
RC.turntable = R => ({ parts: [box(0, 1.2, 0, 22, 2.4, 22, C.walnut), box(0, 2.5, 0, 21, 0.2, 21, 0x2c1b10), cyl(0, 2.9, 0, 0.8, 0.8, 0.9, 0x9aa0a8, { seg: 10 }), box(8, 3.2, 8, 3, 1.4, 3, 0x1a1a1e), cyl(8, 4.6, 8, 0.25, 0.25, 2.4, 0xc7ccd4, { seg: 6 }), box(6, 5.3, 6.1, 0.3, 0.3, 5, 0xc7ccd4, { rot: [0, 0.78, 0] }), ball(7.9, 3.9, 7.9, 0.5, C.warm, { g: true, seg: 5 })],
  kids: [{ pos: [0, 2.7, 0], axis: 'y', speed: 0.9, parts: [disc(0, 0, 0, 9.4, 0xffffff, { tx: 'vinyl', rot: [-Math.PI / 2, 0, 0], seg: 36 })] }] });

/* ---- gothic ---- */
const lancet = (x, w, h, st) => [box(x - w / 2, h / 2, 0, 0.9, h, 1.6, st), box(x + w / 2, h / 2, 0, 0.9, h, 1.6, st),
  box(x - w / 4 + 0.1, h + 1.2, 0, 0.9, 3.4, 1.6, st, { rot: [0, 0, -0.5] }), box(x + w / 4 - 0.1, h + 1.2, 0, 0.9, 3.4, 1.6, st, { rot: [0, 0, 0.5] }), box(x, h * 0.55, -0.3, w - 0.9, h * 0.9, 0.3, C.warm, { g: true, sh: 1 })];
RC.lancetArch = R => { const o = [box(0, 0.35, 0, 14.5, 0.7, 2.4, C.stoneD)]; [-4.6, 0, 4.6].forEach(x => o.push(...lancet(x, 3.4, 8, C.stone))); o.push(box(0, 11.2, 0, 14.4, 0.8, 1.9, C.stoneL)); return o; };
RC.roseWall = R => [box(0, 9, 0, 2, 18, 15, 0x6a7080), disc(1.05, 11.4, 0, 4.4, 0xffffff, { tx: 'rose', rot: [0, Math.PI / 2, 0], seg: 40 }), torus(1.1, 11.4, 0, 4.5, 0.3, C.stoneL, { rot: [0, Math.PI / 2, 0], ts: 36 }),
  ...[-4.8, 0, 4.8].map(z => box(1.05, 3.6, z, 0.1, 6.2, 1.8, C.warm, { g: true })), ...[-7.2, 7.2].map(z => box(0.4, 8, z, 1.4, 16, 1.4, 0x565c6a)),
  loft(18, 23.5, [-1.1, 1.1, -7.7, 7.7], [-0.2, 0.2, -7.5, 7.5], 0x3a404d), box(0, 0.4, 0, 3, 0.8, 16, 0x4d535f)];
RC.cathedralSpire = (R, v) => { const h = 18 + R() * 12, o = [box(0, h / 2, 0, 9, h, 18, 0x6a7080), loft(h, h + 7, [-4.5, 4.5, -9, 9], [-0.2, 0.2, -8.8, 8.8], 0x3a404d), box(0, h + 8, -6, 5.4, 16, 5.4, 0x5d6370), cone(0, h + 20, -6, 3.5, 17 + R() * 8, 0x2f3542, { seg: 6 }), ball(0, h + 30, -6, 0.5, C.gold, { g: true, seg: 4 })];
  [[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]].forEach(([a, b]) => o.push(cone(a, h + 3, -6 + b, 0.7, 5, 0x3a404d, { seg: 5 })));
  for (let i = 0; i < 4; i++) o.push(box(4.55, h * 0.4 + 0.5, -6 + i * 4, 0.1, 5, 1.3, C.warm, { g: R() > 0.2 })); return o; };
RC.gothicLamp = R => ({ parts: [cyl(0, 2.6, 0, 0.1, 0.16, 5.2, C.iron, { seg: 6 }), box(0, 5.4, 0, 0.7, 0.9, 0.7, C.warm, { g: true }), cone(0, 6.15, 0, 0.55, 0.6, C.iron, { seg: 4 }), box(0, 0.3, 0, 0.7, 0.6, 0.7, C.iron)], sprites: [{ at: [0, 5.4, 0], size: 3.4, color: 0xffb35c, kind: 'glow', anim: 'flicker' }] });
RC.pineDark = R => [cyl(0, 1.7, 0, 0.35, 0.55, 3.4, C.trunkD, { seg: 6 }), cone(0, 5.5, 0, 2.5, 4.6, 'E', { sh: 0.62, seg: 7 }), cone(0, 8.4, 0, 1.9, 4, 'E', { sh: 0.55, seg: 7 }), cone(0, 11, 0, 1.2, 3.4, 'E', { sh: 0.5, seg: 7 })];
RC.ruinArch = R => [box(-3.6, 4, 0, 2.2, 8, 2.2, C.stone), box(3.6, 2.6, 0, 2.2, 5.2, 2.2, C.stoneD), box(-1.6, 8.6, 0, 6, 1.4, 2, C.stone, { rot: [0, 0, 0.12] }), ball(3.6, 5.5, 0.4, 1.1, 'A', { sh: 0.7, seg: 5 }), ball(-3.6, 1.2, 1.2, 1.2, 'A', { sh: 0.6, seg: 5 }), box(0, 0.25, 0, 10, 0.5, 3.4, C.stoneD)];
RC.brazier = R => ({ parts: [cyl(0, 1.1, 0, 0.55, 0.8, 2.2, C.stoneD, { seg: 7 }), cyl(0, 2.5, 0, 1.05, 0.62, 0.7, C.iron, { seg: 8 }), cone(0, 3.4, 0, 0.5, 1.3, C.orange, { g: true, seg: 5 }), cone(0.15, 3.3, 0.1, 0.32, 1.1, 0xffd45a, { g: true, seg: 5 })], sprites: [{ at: [0, 3.6, 0], size: 4.6, color: 0xff9a3c, kind: 'glow', anim: 'flicker' }] });
RC.battlementWall = R => [box(0, 1.6, 0, 1.6, 3.2, 14, C.stone), ...[-5, -2.5, 0, 2.5, 5].map(z => box(0, 3.7, z, 1.7, 1, 1.2, C.stoneL)), box(0, 3.2, 0, 1.9, 0.3, 14, C.stoneD)];
RC.castle = R => { const o = [], W = 52, T = 6, wallH = 13, k = 12.5;
  [[0, -W / 2, W, 0], [0, W / 2, W, 0], [-W / 2, 0, W, 1], [W / 2, 0, W, 1]].forEach(([x, z, len, rot]) => { const sx = rot ? 2.6 : len, sz = rot ? len : 2.6; o.push(box(x, wallH / 2, z, sx, wallH, sz, C.stone), box(x, wallH + 0.15, z, sx + 0.5, 0.35, sz + 0.5, C.stoneD));
    for (let i = -10; i <= 10; i += 2) o.push(box(rot ? x : x + i * 2.4, wallH + 1.1, rot ? z + i * 2.4 : z, rot ? 2.8 : 1.5, 1.6, rot ? 1.5 : 2.8, C.stoneL)); });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const x = a * W / 2, z = b * W / 2; o.push(cyl(x, 10.5, z, T, T + 0.6, 21, C.stone, { seg: 10 }), cyl(x, 21.4, z, T + 0.9, T + 0.9, 0.9, C.stoneD, { seg: 10 }));
    for (let i = 0; i < 10; i++) { const an = i / 10 * 6.283; o.push(box(x + Math.cos(an) * (T + 0.6), 22.6, z + Math.sin(an) * (T + 0.6), 1.5, 1.6, 1.5, C.stoneL)); }
    o.push(cone(x, 27.2, z, T - 0.6, 8, 0x3b4a66, { seg: 10 }), ball(x, 31.6, z, 0.4, C.gold, { g: true, seg: 4 }));
    [0, 1.57, 3.14, 4.71].forEach(an => o.push(box(x + Math.cos(an) * (T + 0.62), 13, z + Math.sin(an) * (T + 0.62), 0.12, 2.6, 0.9, C.warm, { g: true, rot: [0, -an, 0] }))); });
  o.push(box(0, 11, 0, 20, 22, 20, 0x7a808e), box(0, 23, 0, 22, 1.2, 22, C.stoneD), cone(0, 29, 0, 10, 12, 0x3b4a66, { seg: 4, rot: [0, 0.78, 0] }));
  for (let i = -3; i <= 3; i++) { o.push(box(i * 2.8, 14, 10.1, 1, 3.4, 0.1, C.warm, { g: Math.abs(i) !== 1 })); o.push(box(i * 2.8, 5, 10.1, 1, 3.4, 0.1, C.warm, { g: Math.abs(i) !== 2 })); }
  o.push(box(0, 6, W / 2 + 1.4, 11, 12, 4.6, 0x666c7a), box(0, 4, W / 2 + 3.8, 6, 8, 0.2, 0xffb35c, { g: true }), box(0, 0.4, W / 2 + 7, 9, 0.8, 10, C.stoneD));
  o.push(quad([-0.2, 28, 0], [0.2, 28, 0], [0.2, 20, 0], [-0.2, 20, 0], 0xd9382b, { dbl: true }));
  return { parts: o, sprites: [[-3.5, W / 2 + 8], [3.5, W / 2 + 8], [-W / 2 - 3, 0], [W / 2 + 3, 0]].map(([x, z]) => ({ at: [x, 3.3, z], size: 5.5, color: 0xff9a3c, kind: 'glow', anim: 'flicker' })) }; };

/* ---- lagoon / angelic ---- */
RC.palm = (R, v) => { const o = []; let x = 0; for (let i = 0; i < 5; i++) { x += 0.22 + R() * 0.12; o.push(cyl(x, 0.9 + i * 1.5, 0, 0.3 - i * 0.02, 0.36 - i * 0.02, 1.7, 0x8a6a45, { seg: 6, rot: [0, 0, -0.15] })); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; o.push(box(x + Math.cos(a) * 1.6, 8 - 0.4 * (i % 2), Math.sin(a) * 1.6, 3.4, 0.12, 0.9, 'A', { rot: [0, -a, -0.5 + (i % 2) * 0.2], sh: 0.85 + R() * 0.15 })); }
  o.push(ball(x, 7.7, 0, 0.5, 0x5b3a1f, { seg: 5 }), ball(x + 0.5, 7.5, 0.4, 0.4, 0x5b3a1f, { seg: 5 })); return o; };
RC.parasol = (R, v) => { const col = [0xff8fa3, 0x6fe0d0, 0xffd66b, 0x8ab6ff][v % 4]; return [cyl(0, 1.8, 0, 0.06, 0.06, 3.6, 0xf1efe8, { seg: 5 }), cone(0, 3.8, 0, 2.3, 0.9, col, { seg: 8 }), cone(0, 3.8, 0, 2.31, 0.5, 0xffffff, { seg: 8, rot: [0, 0.39, 0] }), box(2, 0.35, 0.4, 1.1, 0.35, 2.4, 0xf1efe8), box(2, 0.58, 0.4, 1.0, 0.1, 2.2, col)]; };
RC.lagoonRock = R => [dodeca(0, 0.9, 0, 1.6, 0x9a9484, { sc: [1.4, 0.8, 1.1] }), dodeca(2, 0.5, 0.8, 0.9, 0x857f70, {}), ball(0.4, 1.7, 0, 0.7, 'A', { sh: 0.55, seg: 5 })];
RC.atoll = R => { const o = [cyl(0, 0.2, 0, 18, 20, 0.9, 0xf0e0b8, { seg: 20 }), cyl(0, 0.6, 0, 11, 13, 0.6, 0xe8d6a8, { seg: 18 })]; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; o.push(...place(RC.palm(R, i), Math.cos(a) * 6.5, 0.8, Math.sin(a) * 6.5, 1.1)); } o.push(...place(RC.parasol(R, 1), 2, 0.8, -2, 1.3), ...place(RC.parasol(R, 2), -3, 0.8, 3, 1.3)); return o; };
RC.cloudPillow = R => { const o = []; for (let i = 0; i < 7; i++) { const a = R() * 6.28, d = R() * 4.5; o.push(ball(Math.cos(a) * d, 1.1 + R() * 1.4, Math.sin(a) * d, 2.2 + R() * 2.2, 0xf4f8ff, { seg: 8, sc: [1.15, 0.72, 1] })); } return o; };
RC.goldHalo = R => ({ parts: [cyl(0, 1.4, 0, 1.3, 1.8, 2.8, C.marble, { seg: 10 }), box(0, 4.8, 0, 0.5, 4, 0.5, C.marble)], kids: [4.2, 6.2, 8.2].map((Rr, i) => ({ pos: [0, 11, 0], axis: 'z', speed: i % 2 ? 0.5 : -0.4, parts: [torus(0, 0, 0, Rr, 0.22, C.gold, { g: true, ts: 44, rs: 5 }), ...Array.from({ length: 5 + i * 2 }, (_, k) => { const a = k / (5 + i * 2) * 6.283; return ball(Math.cos(a) * Rr, Math.sin(a) * Rr, 0, 0.4, 0xfff1b8, { g: true, seg: 4 }); })] })) });
RC.pearlSpire = R => [loft(0, 24, [-2.4, 2.4, -2.4, 2.4], [-0.5, 0.5, -0.5, 0.5], 0xf6f1e6), ball(0, 9, 0, 2.2, 0xfffaf0, { seg: 8 }), ball(0, 15, 0, 1.6, 0xfffaf0, { seg: 8 }), torus(0, 12, 0, 1.5, 0.16, C.gold, { rot: [Math.PI / 2, 0, 0], g: true }), cone(0, 26.2, 0, 0.3, 4, C.gold, { g: true, seg: 4 }), box(0, 0.5, 0, 6.4, 1, 6.4, C.marble)];
RC.templeColumn = R => { const o = [box(0, 0.4, 0, 13, 0.8, 8, 0xe7e2d6), box(0, 1.1, 0, 12, 0.6, 7, C.marble)]; [-4.5, -1.5, 1.5, 4.5].forEach(x => o.push(cyl(x, 6.4, 0, 0.85, 0.95, 10, C.marble, { seg: 10 }), box(x, 11.6, 0, 2.2, 0.7, 2.2, 0xe7e2d6))); o.push(box(0, 12.6, 0, 13, 1.1, 3.2, C.marble), loft(13.2, 16.2, [-6.6, 6.6, -2, 2], [-0.4, 0.4, -1.8, 1.8], 0xf4efe4), ball(0, 17, 0, 0.5, C.gold, { g: true, seg: 4 })); return o; };

/* ---- forest / desert / alpine ---- */
RC.tierPine = R => { const o = [cyl(0, 2, 0, 0.5, 0.8, 4, C.trunkD, { seg: 6 })]; for (let i = 0; i < 5; i++) o.push(cone(0, 4.2 + i * 2.5, 0, 3.8 - i * 0.62, 3.6, 'E', { sh: 1 - i * 0.07, seg: 8 })); return o; };
RC.mossBoulder = R => [dodeca(0, 1.2, 0, 2, 0x7d8088, { sc: [1.25, 0.85, 1.1] }), dodeca(2.4, 0.7, 1, 1.1, 0x6e7178, {}), ball(0, 2.3, 0, 1.5, 'A', { sh: 0.62, seg: 6, sc: [1.2, 0.5, 1] })];
RC.mushroom = (R, v) => { const cap = [0x2fd6a3, 0x6aa8ff, 0xb78bff, 0xff9a4d][v % 4]; return [cyl(0, 1.2, 0, 0.35, 0.5, 2.4, 0xf1ead8, { seg: 7 }), ball(0, 2.5, 0, 1.7, cap, { seg: 8, sc: [1, 0.55, 1] }), ...[0, 1.2, 2.4, 3.6, 4.8].map(a => ball(Math.cos(a) * 1.1, 2.9, Math.sin(a) * 1.1, 0.2, 0xffffff, { g: true, seg: 4 }))]; };
RC.fernBush = R => { const o = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; o.push(box(Math.cos(a) * 0.9, 0.9, Math.sin(a) * 0.9, 2.2, 0.08, 0.7, 'A', { rot: [0, -a, 0.7], sh: 0.8 + R() * 0.2 })); } return o; };
RC.streamBend = R => { const o = [], N = 10, L = 80; let prev = null; for (let i = 0; i <= N; i++) { const z = -L / 2 + i * L / N, cx = Math.sin(i * 0.9) * 5, hw = 3.2; const cur = [[cx - hw, 0.06, z], [cx + hw, 0.06, z]]; if (prev) o.push(quad(prev[0], cur[0], cur[1], prev[1], 0x3aa8c8, { dbl: true }), quad([prev[0][0] - 0.6, 0.07, prev[0][2]], [cur[0][0] - 0.6, 0.07, cur[0][2]], cur[0], prev[0], 0xdff7ff, { a: 0.5 })); prev = cur; }
  for (let i = 0; i < 7; i++) o.push(dodeca(Math.sin(i * 0.9 * 1.4) * 5 + (i % 2 ? 4 : -4), 0.5, -L / 2 + i * L / 7, 0.9 + R() * 0.6, 0x7d8088, { sc: [1.2, 0.7, 1] })); return o; };
RC.pyramid = R => [loft(0, 34, [-23, 23, -23, 23], [-0.7, 0.7, -0.7, 0.7], C.sand), cone(0, 35, 0, 0.9, 2.2, C.gold, { g: true, seg: 4, rot: [0, 0.78, 0] }), box(0, 0.3, 0, 52, 0.6, 52, 0xcfa968),
  ...place([loft(0, 17, [-12, 12, -12, 12], [-0.5, 0.5, -0.5, 0.5], 0xc9a05c)], 36, 0, 14, 1), ...place([loft(0, 11, [-8, 8, -8, 8], [-0.4, 0.4, -0.4, 0.4], 0xbf974f)], -34, 0, 20, 1)];
RC.redMesa = (R, v) => { const bands = [0xb8512f, 0xd9824a, 0x9a4326, 0xe39a5f, 0xc4623a]; const o = []; let y = 0, w = 14 + R() * 6; for (let i = 0; i < 6; i++) { const h = 3.4 + R() * 2.4; o.push(box(0, y + h / 2, 0, w, h, w * 0.8, bands[(i + v) % 5])); y += h; w *= (i === 2 ? 0.7 : 0.9); } return o; };
RC.sandArch = R => [box(-5, 5, 0, 4, 10, 4.4, 0xd6a468, { mx: true }), torus(0, 9, 0, 5.2, 1.7, 0xd6a468, { arc: Math.PI, ts: 14, rs: 6, sc: [1, 1, 2.2] }), box(0, 0.3, 0, 16, 0.6, 5, 0xc79356)];
RC.oasis = R => { const o = [disc(0, 0.04, 0, 15, 0xe6c88c, { rot: [-Math.PI / 2, 0, 0], seg: 22 }), disc(0, 0.09, 0, 10, 0x1fb6c8, { rot: [-Math.PI / 2, 0, 0], seg: 20, g: true })]; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.3; o.push(...place(RC.palm(R, i), Math.cos(a) * 11.5, 0, Math.sin(a) * 11.5, 1.2)); } return o; };
RC.dune = R => [ball(0, 0, 0, 1, 'G', { sc: [12, 3.4, 9], seg: 10 })];
RC.sandRock = R => [dodeca(0, 0.9, 0, 1.5, 0xa88460, { sc: [1.3, 0.8, 1.1] }), dodeca(1.9, 0.5, 0.7, 0.8, 0x96734f, {})];
RC.hill = (R, v) => [ball(0, 0, 0, 1, 'G', { sc: [18 + R() * 8, 6 + R() * 3, 14 + R() * 6], seg: 10, sh: 1.08 })];
RC.alpPine = R => [cyl(0, 1.5, 0, 0.28, 0.42, 3, C.trunk, { seg: 6 }), cone(0, 5, 0, 2.1, 4.4, 'E', { sh: 0.9, seg: 7 }), cone(0, 7.7, 0, 1.5, 3.8, 'E', { sh: 0.82, seg: 7 }), cone(0, 10, 0, 0.9, 3, 'E', { sh: 0.75, seg: 7 })];
RC.chalet = R => [box(0, 2.1, 0, 7, 4.2, 6, 0x8a5a35), loft(4.2, 7.4, [-4, 4, -3.6, 3.6], [-0.3, 0.3, -3.4, 3.4], 0x3b2a22), box(2, 6.4, -1.4, 0.9, 2.4, 0.9, 0x4a3a30), box(0, 2.2, 3.05, 1.4, 2.2, 0.1, C.warm, { g: true }), box(-2.3, 2.8, 3.05, 1.3, 1.3, 0.1, C.warm, { g: true }), box(2.3, 2.8, 3.05, 1.3, 1.3, 0.1, C.warm, { g: true })];
RC.snowPeak = R => [cone(0, 28, 0, 32, 56, 0x6f7787, { seg: 7 }), cone(0, 47, 0, 14.4, 18, 0xf7fbff, { seg: 7 }), cone(22, 16, 8, 16, 32, 0x7a8394, { seg: 6 }), cone(22, 28, 8, 7, 10, 0xf7fbff, { seg: 6 }), cone(-20, 14, -6, 14, 28, 0x657083, { seg: 6 }), cone(-20, 24, -6, 6, 9, 0xf7fbff, { seg: 6 })];

/* ---- islands (boat mode) ---- */
const base = (r, col, h = 2) => [cyl(0, h / 2 - 0.4, 0, r * 0.8, r, h, col, { seg: 14 }), cyl(0, -1.2, 0, r * 0.95, r * 1.15, 2.4, 0x6b6558, { seg: 14 })];
RC.isleGrass = R => [...base(16, 'G'), ...place(RC.pine(R), -4, 1.4, 2, 1.4), ...place(RC.pine(R), 3, 1.4, -4, 1.2), ...place(RC.bush(R), 5, 1.4, 4, 1.3)];
RC.isleAtoll = R => RC.atoll(R);
RC.isleLight = R => [...base(9, 0xe6d9b8), cyl(0, 9, 0, 1.6, 2.6, 14, 0xf4f1ea, { seg: 10 }), cyl(0, 6, 0, 1.9, 2.1, 3, 0xd9382b, { seg: 10 }), cyl(0, 11.2, 0, 1.75, 2, 3, 0xd9382b, { seg: 10 }), cyl(0, 16.6, 0, 1.4, 1.4, 1.6, C.warm, { seg: 8, g: true }), cone(0, 18.4, 0, 1.9, 2, 0x2a2f3a, { seg: 8 })];
RC.isleSpires = R => [...base(17, 'G'), ...place(RC.cathedralSpire(R, 0), -3, 1.4, 0, 0.7), ...place(RC.lancetArch(R), 6, 1.4, 8, 0.5)];
RC.isleCity = R => { const o = [...base(18, 0x5b6170)]; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + 0.5, d = 2 + (i % 3) * 5; o.push(...place(RC.tower(R, i), Math.cos(a) * d, 1.4, Math.sin(a) * d, 0.55)); } return o; };
RC.isleCastle = R => [...base(26, 'G', 2.4), ...place(RC.castle(R).parts, 0, 1.6, 0, 0.58)];
RC.isleIce = R => [...base(15, 0xeaf6ff), ...place(RC.crystal(R), -4, 1.4, 1, 2), ...place(RC.crystal(R), 4, 1.4, -2, 1.6), ...place(RC.snowPine(R), 0, 1.4, 6, 1.1)];
RC.isleReef = R => [...base(14, 0x2f7f86), ...place(RC.coral(R, 0), -3, 1.4, 0, 1.6), ...place(RC.coral(R, 1), 3, 1.4, 2, 1.8), ...place(RC.kelp(R), 0, 1.4, -4, 1)];
RC.isleRock = R => [...base(14, 0x8a7a68), ...place(RC.mesa(R, 1), 0, 1.4, 0, 0.8), ...place(RC.cactus(R), 8, 1.4, 3, 1.2)];
RC.isleTemple = R => [...RC.cloudPillow(R), ...place(RC.templeColumn(R), 0, 2.2, 0, 0.9), ...place(RC.pearlSpire(R), 8, 2.2, -2, 0.7)];

/* ---- edge dressings (tile length along z) ---- */
export const EDGE_TILE = 8;
export function edgeTile(type, i) {
  const o = [];
  if (type === 'balustrade') { o.push(box(0, 0.45, 0, 0.9, 0.9, EDGE_TILE, C.stoneD), box(0, 1.4, 0, 0.7, 0.3, EDGE_TILE, C.stoneL)); for (let k = 0; k < 4; k++) o.push(cyl(0, 0.95, -3 + k * 2, 0.17, 0.2, 0.95, C.stone, { seg: 6 })); o.push(box(0, 1.25, 0, 0.8, 0.9, 0.6, C.stone)); if (i % 3 === 0) o.push(ball(0, 2.2, 0, 0.32, C.stoneL, { seg: 5 })); }
  else if (type === 'neonRail') { for (let k = 0; k < 2; k++) o.push(box(0, 0.7, -2 + k * 4, 0.22, 1.4, 0.22, 0x1c2029)); o.push(box(0, 1.35, 0, 0.14, 0.14, EDGE_TILE, C.cyan, { g: true }), box(0, 0.75, 0, 0.12, 0.12, EDGE_TILE, C.orange, { g: true })); }
  else { o.push(box(0, 0.7, 0, 0.9, 1.4, EDGE_TILE, C.stone)); for (let k = 0; k < 2; k++) o.push(box(0, 1.7, -2 + k * 4, 1, 0.7, 1.4, C.stoneL)); }
  return o;
}

/* ===================================================================== */
/*  LIBRARY                                                               */
/* ===================================================================== */
export class PropLibrary {
  /** ctx: { mats: bucket→Material, spriteMat(color, kind), shadowProps:boolean } */
  constructor(ctx) { this.ctx = ctx; this.cache = new Map(); }
  has(type) { return !!RC[type]; }
  /** Build (or fetch) the merged bundle for a type/variant. */
  get(type, variant = 0) {
    const key = type + ':' + variant;
    let e = this.cache.get(key);
    if (e) { e.used = performance.now(); return e; }
    const fn = RC[type] || RC.bush;
    const R = rngFrom(hash(key));
    let out = fn(R, variant);
    if (Array.isArray(out)) out = { parts: out };
    const bundle = buildBundle(out.parts);
    const kids = (out.kids || []).map(k => ({ ...k, bundle: buildBundle(k.parts) }));
    e = { key, bundle, kids, sprites: out.sprites || [], meta: PROP_META[type] || { r: 3, s: [1, 1.5], z: 'near' }, used: performance.now(), radius: bundle.radius, height: bundle.height };
    this.cache.set(key, e);
    return e;
  }
  /** New instance (Group) that shares the cached geometry. */
  make(type, variant = 0) {
    const e = this.get(type, variant);
    const g = groupFromBundle(e.bundle, this.ctx.mats, { cast: this.ctx.shadowProps });
    const anims = [];
    e.kids.forEach(k => {
      const pivot = new THREE.Group(); pivot.position.set(k.pos[0], k.pos[1], k.pos[2]);
      const inner = groupFromBundle(k.bundle, this.ctx.mats);
      if (k.tilt) inner.rotation.set(k.tilt[0], k.tilt[1], k.tilt[2]);
      pivot.add(inner); g.add(pivot);
      anims.push({ t: 'spin', obj: pivot, axis: k.axis || 'y', speed: k.speed || 1 });
    });
    e.sprites.forEach(s => {
      const sp = new THREE.Sprite(this.ctx.spriteMat(s.color, s.kind));
      sp.position.set(s.at[0], s.at[1], s.at[2]); sp.scale.set(s.size, s.size, 1);
      g.add(sp); anims.push({ t: s.anim || 'none', obj: sp, base: s.size, phase: Math.random() * 6.283, off: s.off || 0, y0: s.at[1] });
    });
    g.userData = { anims, type, variant, meta: e.meta, radius: e.radius, height: e.height };
    return g;
  }
  /** Free cached geometry for types not in `keep`. */
  trim(keep) {
    this.cache.forEach((e, key) => {
      const type = key.split(':')[0];
      if (keep.has(type)) return;
      e.bundle.dispose(); e.kids.forEach(k => k.bundle.dispose()); this.cache.delete(key);
    });
  }
  dispose() { this.cache.forEach(e => { e.bundle.dispose(); e.kids.forEach(k => k.bundle.dispose()); }); this.cache.clear(); }
}
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Apply the per-frame animation of one instance (called only for nearby props). */
export function animateProp(g, t, dt) {
  const A = g.userData.anims; if (!A || !A.length) return;
  for (let i = 0; i < A.length; i++) {
    const a = A[i];
    if (a.t === 'spin') { a.obj.rotation[a.axis] += a.speed * dt; }
    else if (a.t === 'flicker') { const ig = g.userData.ig === undefined ? 1 : g.userData.ig, k = (1 + Math.sin(t * 11 + a.phase) * 0.08 + Math.sin(t * 23 + a.phase * 2) * 0.06) * ig; a.obj.scale.set(a.base * k, a.base * k, 1); a.obj.visible = ig > 0.02; }
    else if (a.t === 'steam') { const u = ((t * 0.22 + a.phase + a.off) % 1); a.obj.position.y = a.y0 + u * 4.5; const s = a.base * (0.6 + u * 0.9); a.obj.scale.set(s, s, 1); a.obj.material.opacity = Math.sin(u * Math.PI) * 0.5; }
  }
}
export { RC as PROP_RECIPES, rngFrom as seeded };
