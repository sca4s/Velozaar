/**
 * =====================================================================
 * VELOZAAR · geo-kit.js
 * Tiny geometry toolkit: a part DSL, merge-by-bucket (1 draw call per
 * bucket), lofted boxes, shared material / texture caches and disposal.
 * Needs the global THREE (r128).
 * =====================================================================
 */
const THREE = window.THREE;

/* ---------------------------- PART DSL ---------------------------- */
/*  c  = hex number (vertex colour)  | 'p0'..'p5' (paint slot) | 'A' / 'B' (foliage channel)
 *  g  = glow (unlit)   a = alpha<1 (translucent)   add = additive glow
 *  rot = [rx,ry,rz]    sc = extra scale     flat = force flat / smooth normals
 *  mx = also add a mirrored copy across the X axis                            */
export const box   = (x, y, z, sx, sy, sz, c, o) => ({ k: 'box', p: [x, y, z], s: [sx, sy, sz], c, ...o });
export const cyl   = (x, y, z, rt, rb, h, c, o) => ({ k: 'cyl', p: [x, y, z], rt, rb, h, c, ...o });
export const cone  = (x, y, z, r, h, c, o) => ({ k: 'cyl', p: [x, y, z], rt: 0, rb: r, h, c, ...o });
export const ball  = (x, y, z, r, c, o) => ({ k: 'ball', p: [x, y, z], r, c, ...o });
export const octa  = (x, y, z, r, c, o) => ({ k: 'octa', p: [x, y, z], r, c, ...o });
export const dodeca = (x, y, z, r, c, o) => ({ k: 'dodeca', p: [x, y, z], r, c, ...o });
export const torus = (x, y, z, R, t, c, o) => ({ k: 'torus', p: [x, y, z], R, t, c, ...o });
export const plane = (x, y, z, w, h, c, o) => ({ k: 'plane', p: [x, y, z], w, h, c, ...o });
export const disc  = (x, y, z, r, c, o) => ({ k: 'circle', p: [x, y, z], r, c, ...o });
/** Lofted box: bottom rect `b` and top rect `t` = [x0,x1,z0,z1] between y0 and y1. */
export const loft  = (y0, y1, b, t, c, o) => ({ k: 'loft', y: [y0, y1], b, t, c, ...o });
/** Free quad (CCW seen from the front). */
export const quad  = (a, b, c2, d, c, o) => ({ k: 'quad', q: [a, b, c2, d], c, ...o });

/** Smooth swept body: sections [z, halfWidth, yBottom, yTop, squircleExponent] from -z (nose) to +z (tail). */
export const sweep = (secs, c, o) => ({ k: 'sweep', secs, c, ...o });
function sweepGeometry(p) {
  const M = p.m || 16, S = p.secs, pos = [], idx = [];
  const dx = p.dx || 0, dy = p.dy || 0;
  S.forEach(([z, hw, y0, y1, n]) => {
    const yc = (y0 + y1) / 2, h = (y1 - y0) / 2, ex = 2 / (n || 3);
    for (let j = 0; j <= M; j++) {
      const t = j / M * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      pos.push(dx + hw * Math.sign(c) * Math.pow(Math.abs(c), ex), dy + yc + h * Math.sign(s) * Math.pow(Math.abs(s), ex), z);
    }
  });
  for (let i = 0; i < S.length - 1; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j, b = a + 1, c2 = a + (M + 1), d = c2 + 1;
      idx.push(a, b, c2, b, d, c2);
    }
  }
  if (S.length >= 2) {
    const f0 = S[0], fcIdx = pos.length / 3;
    pos.push(dx, dy + (f0[2] + f0[3]) / 2, f0[0]);
    for (let j = 0; j < M; j++) idx.push(fcIdx, j + 1, j);
    const b0 = S[S.length - 1], bBase = (S.length - 1) * (M + 1), bcIdx = pos.length / 3;
    pos.push(dx, dy + (b0[2] + b0[3]) / 2, b0[0]);
    for (let j = 0; j < M; j++) idx.push(bcIdx, bBase + j, bBase + j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/* ---------------------------- helpers ---------------------------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _c = new THREE.Color();

export const shade = (hex, k) => {
  const c = v => Math.max(0, Math.min(255, Math.round(v * k)));
  return (c((hex >> 16) & 255) << 16) | (c((hex >> 8) & 255) << 8) | c(hex & 255);
};

/** Lofted box → non-indexed geometry with flat normals (auto-oriented outward). */
function loftGeometry(p) {
  const [y0, y1] = p.y, b = p.b, t = p.t || p.b;
  const P = [
    [b[0], y0, b[2]], [b[1], y0, b[2]], [b[1], y0, b[3]], [b[0], y0, b[3]],
    [t[0], y1, t[2]], [t[1], y1, t[2]], [t[1], y1, t[3]], [t[0], y1, t[3]]
  ];
  const cen = [0, 0, 0];
  P.forEach(v => { cen[0] += v[0] / 8; cen[1] += v[1] / 8; cen[2] += v[2] / 8; });
  const quads = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  const pos = [], nor = [];
  const tri = (A, B, C) => {
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-9) return; // degenerate (e.g. a ridge)
    nx /= len; ny /= len; nz /= len;
    const fx = (A[0] + B[0] + C[0]) / 3 - cen[0], fy = (A[1] + B[1] + C[1]) / 3 - cen[1], fz = (A[2] + B[2] + C[2]) / 3 - cen[2];
    if (nx * fx + ny * fy + nz * fz < 0) { const T = B; B = C; C = T; nx = -nx; ny = -ny; nz = -nz; }
    pos.push(...A, ...B, ...C); nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  };
  quads.forEach(([a, b2, c2, d]) => { tri(P[a], P[b2], P[c2]); tri(P[a], P[c2], P[d]); });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

function quadGeometry(q, dbl) {
  const [A, B, C, D] = q, pos = [], nor = [];
  const tri = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    pos.push(...a, ...b, ...c); nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    if (dbl) { pos.push(...a, ...c, ...b); nor.push(-nx, -ny, -nz, -nx, -ny, -nz, -nx, -ny, -nz); }
  };
  tri(A, B, C); tri(A, C, D);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Expand `mx` (mirror) flags. */
function expand(parts) {
  const out = [];
  parts.forEach(p => {
    if (!p) return;
    out.push(p);
    if (!p.mx) return;
    const m = { ...p, mx: false };
    if (p.k === 'loft') {
      m.b = [-p.b[1], -p.b[0], p.b[2], p.b[3]];
      if (p.t) m.t = [-p.t[1], -p.t[0], p.t[2], p.t[3]];
    } else if (p.k === 'quad') {
      m.q = p.q.map(v => [-v[0], v[1], v[2]]).reverse();
    } else {
      m.p = [-p.p[0], p.p[1], p.p[2]];
      if (p.rot) m.rot = [p.rot[0], -p.rot[1], -p.rot[2]];
    }
    out.push(m);
  });
  return out;
}

function partGeometry(p) {
  let g;
  switch (p.k) {
    case 'box': g = new THREE.BoxGeometry(1, 1, 1); break;
    case 'cyl': g = new THREE.CylinderGeometry(p.rt, p.rb, p.h, p.seg || 8, 1, !!p.open); break;
    case 'ball': g = new THREE.SphereGeometry(p.r, p.seg || 8, p.segV || Math.max(4, Math.round((p.seg || 8) * 0.75))); break;
    case 'octa': g = new THREE.OctahedronGeometry(p.r, 0); break;
    case 'dodeca': g = new THREE.DodecahedronGeometry(p.r, 0); break;
    case 'torus': g = new THREE.TorusGeometry(p.R, p.t, p.rs || 6, p.ts || 18, p.arc === undefined ? Math.PI * 2 : p.arc); break;
    case 'plane': g = new THREE.PlaneGeometry(p.w, p.h); break;
    case 'circle': g = new THREE.CircleGeometry(p.r, p.seg || 24); break;
    case 'loft': return loftGeometry(p);
    case 'quad': return quadGeometry(p.q, p.dbl);
    case 'sweep': return sweepGeometry(p);
    default: return null;
  }
  // transform
  const r = p.rot || [0, 0, 0];
  _e.set(r[0], r[1], r[2]); _q.setFromEuler(_e);
  if (p.k === 'cyl' && p.ax) {
    _e.set(p.ax === 'z' ? Math.PI / 2 : 0, 0, p.ax === 'x' ? -Math.PI / 2 : 0); _q2.setFromEuler(_e); _q.multiply(_q2);
  }
  _p.set(p.p[0], p.p[1], p.p[2]);
  if (p.k === 'box') _s.set(p.s[0], p.s[1], p.s[2]); else if (p.sc) _s.set(p.sc[0], p.sc[1], p.sc[2]); else _s.set(1, 1, 1);
  _m.compose(_p, _q, _s);
  g.applyMatrix4(_m);
  return g;
}

function wantsFlat(p) {
  if (p.flat !== undefined) return p.flat;
  if (p.k === 'ball' || p.k === 'octa' || p.k === 'dodeca') return true;
  if (p.k === 'cyl') return (p.seg || 8) <= 10;
  return false;
}

/** Bucket for a part. */
function bucketOf(p) {
  if (p.bk) return p.bk;
  if (p.tx) return 'tx:' + p.tx;
  if (p.add) return 'add';
  if (p.a !== undefined && p.a < 1) return 'trans';
  if (p.g) return 'glow';
  if (typeof p.c === 'string') {
    if (p.c === 'A') return 'leafA';
    if (p.c === 'B') return 'leafB';
    if (p.c === 'E') return 'leafE';
    if (p.c === 'G') return 'ground';
    return p.c; // 'p0'..'p5'
  }
  return 'lit';
}

/**
 * Build merged geometry buckets from parts.
 * @returns {{buckets:Object, radius:number, height:number, dispose:Function}}
 */
export function buildBundle(parts) {
  const lists = {};
  let maxR = 0, maxY = 0;
  expand(parts).forEach(p => {
    let g = partGeometry(p);
    if (!g) return;
    let ng = g.index ? g.toNonIndexed() : g;
    if (ng !== g) g.dispose();
    if (wantsFlat(p) && p.k !== 'box') ng.computeVertexNormals();
    const b = bucketOf(p);
    const useColor = !(b.length === 2 && b[0] === 'p'); // paint slots take colour from the material
    let r = 1, gr = 1, bl = 1;
    if (b === 'leafA' || b === 'leafB' || b === 'leafE' || b === 'ground') { const k = p.sh === undefined ? 1 : p.sh; r = gr = bl = k; }
    else if (useColor && typeof p.c === 'number') { _c.setHex(p.c); r = _c.r; gr = _c.g; bl = _c.b; }
    (lists[b] || (lists[b] = [])).push({ g: ng, col: useColor ? [r, gr, bl] : null, uvs: b.startsWith('tx:') ? (p.uvs || [1, 1]) : null });
    ng.computeBoundingBox();
    const bb = ng.boundingBox;
    maxR = Math.max(maxR, Math.hypot(Math.max(Math.abs(bb.min.x), Math.abs(bb.max.x)), Math.max(Math.abs(bb.min.z), Math.abs(bb.max.z))));
    maxY = Math.max(maxY, bb.max.y);
  });
  const buckets = {};
  Object.keys(lists).forEach(name => {
    const list = lists[name];
    let n = 0; list.forEach(it => { n += it.g.attributes.position.count; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    const col = list[0].col ? new Float32Array(n * 3) : null;
    const uv = list[0].uvs && list[0].g.attributes.uv ? new Float32Array(n * 2) : null;
    let o = 0;
    list.forEach(it => {
      const cnt = it.g.attributes.position.count;
      pos.set(it.g.attributes.position.array, o * 3);
      nor.set(it.g.attributes.normal.array, o * 3);
      if (col && it.col) for (let i = 0; i < cnt; i++) { const k = (o + i) * 3; col[k] = it.col[0]; col[k + 1] = it.col[1]; col[k + 2] = it.col[2]; }
      if (uv && it.g.attributes.uv) { const ua = it.g.attributes.uv.array; for (let i = 0; i < cnt; i++) { uv[(o + i) * 2] = ua[i * 2] * it.uvs[0]; uv[(o + i) * 2 + 1] = ua[i * 2 + 1] * it.uvs[1]; } }
      o += cnt; it.g.dispose();
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    geo.userData.shared = true;
    buckets[name] = geo;
  });
  return {
    buckets, radius: maxR, height: maxY,
    dispose() { Object.values(buckets).forEach(g => g.dispose()); }
  };
}

/* ---------------------------- caches ---------------------------- */
export class MaterialCache {
  constructor() { this.map = new Map(); }
  get(key, make) {
    let m = this.map.get(key);
    if (!m) { m = make(); m.userData = m.userData || {}; m.userData.shared = true; this.map.set(key, m); }
    return m;
  }
  dispose() { this.map.forEach(m => m.dispose()); this.map.clear(); }
}

/** Lazy named CanvasTextures (kept small, anisotropy-limited). */
export class TextureBank {
  constructor(maxAniso = 1) { this.map = new Map(); this.maxAniso = maxAniso; }
  get(name, makeCanvas, o = {}) {
    let t = this.map.get(name);
    if (t) return t;
    t = new THREE.CanvasTexture(makeCanvas());
    if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    if (o.wrapS) t.wrapS = o.wrapS;
    if (o.wrapT) t.wrapT = o.wrapT;
    if (o.aniso) t.anisotropy = Math.min(this.maxAniso, o.aniso);
    t.userData = { shared: true };
    this.map.set(name, t);
    return t;
  }
  dispose() { this.map.forEach(t => t.dispose()); this.map.clear(); }
}

/** Dispose everything under `obj` that is not flagged shared. */
export function disposeTree(obj) {
  obj.traverse(n => {
    if (n.geometry && !(n.geometry.userData && n.geometry.userData.shared)) n.geometry.dispose();
    const mats = Array.isArray(n.material) ? n.material : (n.material ? [n.material] : []);
    mats.forEach(m => { if (!(m.userData && m.userData.shared)) m.dispose(); });
  });
}

/** Instantiate a bundle as a Group using supplied materials (by bucket name). */
export function groupFromBundle(bundle, mats, opts = {}) {
  const grp = new THREE.Group();
  const meshes = {};
  Object.keys(bundle.buckets).forEach(name => {
    const mat = mats[name];
    if (!mat) return;
    const m = new THREE.Mesh(bundle.buckets[name], mat);
    m.castShadow = !!opts.cast && name !== 'glow' && name !== 'trans' && name !== 'add' && !name.startsWith('tx:rose');
    m.receiveShadow = !!opts.receive;
    if (name === 'trans' || name === 'add') m.renderOrder = 2;
    grp.add(m);
    meshes[name] = m;
  });
  grp.userData.meshes = meshes;
  return grp;
}

/** Translate + uniformly scale a list of parts (compose recipes). */
export function place(parts, dx = 0, dy = 0, dz = 0, k = 1) {
  return parts.map(p => {
    const o = { ...p };
    const P = v => [v[0] * k + dx, v[1] * k + dy, v[2] * k + dz];
    if (o.k === 'loft') {
      o.y = [o.y[0] * k + dy, o.y[1] * k + dy];
      o.b = [o.b[0] * k + dx, o.b[1] * k + dx, o.b[2] * k + dz, o.b[3] * k + dz];
      if (o.t) o.t = [o.t[0] * k + dx, o.t[1] * k + dx, o.t[2] * k + dz, o.t[3] * k + dz];
    } else if (o.k === 'quad') { o.q = o.q.map(P); }
    else {
      o.p = P(o.p);
      if (o.s) o.s = [o.s[0] * k, o.s[1] * k, o.s[2] * k];
      ['r', 'rt', 'rb', 'h', 'w', 'R', 't'].forEach(f => { if (typeof o[f] === 'number' && !(o.k === 'box')) o[f] *= k; });
      if (o.k === 'box') { /* size already scaled */ }
    }
    return o;
  });
}
