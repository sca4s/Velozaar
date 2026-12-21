/**
 * =====================================================================
 * VELOZAAR · config.js
 * Constants, storage, cross-game Diamond Vault, rider colour codes,
 * device profiling and vehicle / palette data.
 * © 2026 Sourish Paul (@sca4s / Sou.) — All rights reserved.
 * =====================================================================
 */

export const VERSION = 'release';
export const SIGNATURE = 'MADE BY SOU.';

/* ------------------------------------------------------------------ */
/* SAFE STORAGE                                                        */
/* ------------------------------------------------------------------ */
const ls = (() => {
  try {
    const k = '__vz_probe';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return localStorage;
  } catch (e) {
    return null;
  }
})();

export const store = {
  get(key, fallback = null) {
    try {
      const v = ls ? ls.getItem(key) : null;
      return v === null || v === undefined ? fallback : v;
    } catch (e) { return fallback; }
  },
  set(key, value) { try { if (ls) ls.setItem(key, String(value)); } catch (e) {} },
  remove(key) { try { if (ls) ls.removeItem(key); } catch (e) {} },
  getJSON(key, fallback = null) {
    try {
      const v = ls ? ls.getItem(key) : null;
      return v ? JSON.parse(v) : fallback;
    } catch (e) { return fallback; }
  },
  setJSON(key, obj) { try { if (ls) ls.setItem(key, JSON.stringify(obj)); } catch (e) {} }
};

/* ------------------------------------------------------------------ */
/* UNIVERSAL CROSS-GAME DIAMOND VAULT  (public API unchanged)          */
/* ------------------------------------------------------------------ */
export const DIAMOND_VAULT_KEYS = [
  'velozaar_total_credits',
  'velozaar_universal_diamond_vault',
  'sou_universal_diamonds'
];

window.VelozaarVault = {
  getBalance() {
    try {
      let maxVal = 0;
      DIAMOND_VAULT_KEYS.forEach(k => {
        const parsed = parseInt(store.get(k), 10);
        if (!isNaN(parsed) && parsed > maxVal) maxVal = parsed;
      });
      return maxVal;
    } catch (e) { return 0; }
  },
  setBalance(amount) {
    const clean = Math.max(0, Math.floor(Number(amount) || 0));
    DIAMOND_VAULT_KEYS.forEach(k => store.set(k, clean));
    return clean;
  },
  addDiamonds(count = 1) {
    const next = this.getBalance() + Math.max(0, Math.floor(Number(count) || 0));
    return this.setBalance(next);
  },
  spendDiamonds(cost = 5) {
    const current = this.getBalance();
    const cleanCost = Math.max(0, Math.floor(Number(cost) || 0));
    if (current < cleanCost) return false;
    this.setBalance(current - cleanCost);
    return true;
  }
};
export const Vault = window.VelozaarVault;

/* ------------------------------------------------------------------ */
/* RIDER COLOUR CODES  (UI accent + cursor torch + HUD glow)           */
/* ------------------------------------------------------------------ */
export const RIDER_CODES = {
  cobalt:   { key: 'cobalt',   name: 'Cobalt',   a: '#3d8bff', b: '#ffc233', note: 'Cool head, clean line' },
  crimson:  { key: 'crimson',  name: 'Crimson',  a: '#ff3b4e', b: '#ffb02e', note: 'Full send' },
  emerald:  { key: 'emerald',  name: 'Emerald',  a: '#25e39a', b: '#d4ff4f', note: 'Steady and sharp' },
  gold:     { key: 'gold',     name: 'Gold',     a: '#ffc233', b: '#ff7a1a', note: 'Victory lap' },
  obsidian: { key: 'obsidian', name: 'Obsidian', a: '#dfe6f1', b: '#8794ab', note: 'Silent and stealthy' }
};

export function hexToRgbTriplet(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

/* ------------------------------------------------------------------ */
/* DEVICE PROFILE  →  quality profile (HD stays smooth on 2 GB phones)  */
/* ------------------------------------------------------------------ */
export function detectDevice() {
  const nav = navigator;
  let coarse = false;
  let finePointer = true;
  try {
    coarse = matchMedia('(pointer: coarse)').matches;
    finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  } catch (e) {}
  const mem = nav.deviceMemory || (coarse ? 3 : 8);
  const cores = nav.hardwareConcurrency || 4;
  const mobile = (coarse || (nav.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 860)) && Math.min(screen.width, screen.height) < 900;
  let tier = 'high';
  if (mem <= 2 || cores <= 2) tier = 'low';
  else if (mobile || mem <= 4 || cores <= 4) tier = 'mid';
  return { coarse, finePointer, mem, cores, mobile, tier, dpr: window.devicePixelRatio || 1 };
}

/**
 * Builds the render / scene budget. "ld" is the original 2 GB RAM mode.
 * "hd" scales itself by device tier so HD is smooth on weak phones too.
 */
export function perfProfile(quality, dev) {
  const dpr = dev.dpr || 1;
  if (quality === 'ld') {
    return {
      key: 'ld', antialias: false, dprMax: 0.85, dprMin: 0.6, shadows: false, shadowSize: 512, shadowProps: false,
      props: 24, mountains: 18, obstacles: 12, clouds: 10, spriteClouds: false, weather: 0, fireflies: 0, voxels: 22,
      waterDetail: 0, particles: 0.35, landmarks: 1, skyFancy: false, reflections: false, adaptive: true, fx: 'lite'
    };
  }
  const base = {
    key: 'hd', antialias: true, dprMax: Math.min(dpr, 2), dprMin: 0.75, shadows: true, shadowSize: 1024, shadowProps: true,
    props: 64, mountains: 42, obstacles: 16, clouds: 22, spriteClouds: true, weather: 320, fireflies: 70, voxels: 90,
    waterDetail: 2, particles: 1, landmarks: 3, skyFancy: true, reflections: true, adaptive: true, fx: 'full'
  };
  if (dev.tier === 'mid') {
    Object.assign(base, {
      key: 'hd-mid', antialias: dpr < 1.75, dprMax: Math.min(dpr, 1.5), dprMin: 0.7, shadowSize: 1024, shadowProps: false,
      props: 42, mountains: 30, obstacles: 14, clouds: 16, weather: 180, fireflies: 40, voxels: 60, waterDetail: 1, particles: 0.7, landmarks: 2
    });
  } else if (dev.tier === 'low') {
    Object.assign(base, {
      key: 'hd-lite', antialias: false, dprMax: Math.min(dpr, 1.15), dprMin: 0.6, shadowSize: 512, shadowProps: false,
      props: 30, mountains: 22, obstacles: 12, clouds: 10, weather: 90, fireflies: 24, voxels: 36, waterDetail: 1, particles: 0.5, landmarks: 2
    });
  }
  return base;
}

/* ------------------------------------------------------------------ */
/* GAMEPLAY TUNING                                                     */
/* ------------------------------------------------------------------ */
export const TUNING = {
  WORLD_HALF: 23.0,
  baseSpeed: 46, minSpeed: 24, maxSpeed: 96, nitroSpeed: 128,
  steerSpeed: 29, shotCooldown: 0.22,
  maxShields: 3, reviveCost: 5,
  nitroMax: 100, nitroDrain: 36, nitroRegen: 8, nitroRegenDelay: 1.1,
  ascendDuration: 9.5, ascendGrace: 1.6,
  hornCooldown: 1.4, hornRange: 170, hornWidth: 11,
  comboWindow: 3.4, levelEvery: 28
};

export const MODES = {
  car: {
    id: 'car', name: 'The Endless Highway', short: 'Highway', verb: 'Start driving', icon: 'fa-car-side', unit: 'SPEED (KM/H)',
    speedMul: 2.6, pickupY: 1.65, hitY: 1.0, shieldY: 1.4, projY: 1.45, lift: 11.5, accent: 'a'
  },
  balloon: {
    id: 'balloon', name: 'Beyond the Fearless Sky', short: 'Sky', verb: 'Take off', icon: 'fa-cloud-sun', unit: 'AIRSPEED (KTS)',
    speedMul: 1.1, pickupY: 6.8, hitY: 7.0, shieldY: 6.8, projY: 7.0, lift: 2.2, accent: 'b'
  },
  boat: {
    id: 'boat', name: 'The Restless River', short: 'River', verb: 'Cast off', icon: 'fa-ship', unit: 'SPEED (KNOTS)',
    speedMul: 1.35, pickupY: 1.9, hitY: 0.9, shieldY: 1.5, projY: 1.2, lift: 8.5, accent: 'a'
  }
};
export const MODE_ORDER = ['car', 'balloon', 'boat'];

export const CAMERA_VIEWS = [
  { id: 'chase',  name: 'Chase Cam',          short: 'Chase',    icon: 'fa-car-rear' },
  { id: 'hood',   name: 'Hood / Cockpit Cam', short: 'Hood / POV', icon: 'fa-eye' },
  { id: 'top',    name: 'Top-Down Cam',       short: 'Top-down', icon: 'fa-satellite' },
  { id: 'action', name: 'Action Wide Cam',    short: 'Action wide', icon: 'fa-film' }
];

export const DIFFICULTIES = {
  chill:  { key: 'chill',  name: 'Chill',  blurb: 'Lighter traffic',  traffic: 0.75, speed: 0.8,  score: 0.8 },
  street: { key: 'street', name: 'Street', blurb: 'The real thing',    traffic: 1.0,  speed: 1.0,  score: 1.0 },
  insane: { key: 'insane', name: 'Insane', blurb: 'Pure chaos',        traffic: 1.3,  speed: 1.25, score: 1.5 }
};

export const RANKS = [
  { min: 9000, tag: 'S', title: 'Road legend' },
  { min: 5200, tag: 'A', title: 'Apex rider' },
  { min: 2800, tag: 'B', title: 'Smooth operator' },
  { min: 1200, tag: 'C', title: 'Getting warm' },
  { min: 0,    tag: 'D', title: 'Fresh tyres' }
];
export function rankFor(score) { return RANKS.find(r => score >= r.min) || RANKS[RANKS.length - 1]; }

/* ------------------------------------------------------------------ */
/* VEHICLES  (original four cars + four sky craft kept verbatim)        */
/* ------------------------------------------------------------------ */
export const CARS = {
  coupe: {
    key: 'coupe', name: 'Sports Coupe', klass: 'Twin-Turbo Aero GT', sub: 'Aero GT Wing', icon: 'fa-car-side',
    desc: 'Low-slung aerodynamic grand tourer with high-downforce rear wing and twin plasma blaster ports.',
    speed: '250 KM/H', handling: '9.6 / 10', power: 'V8 Hybrid',
    bars: { speed: 0.80, handling: 0.96, accel: 0.85 }, perk: 'Balanced all-rounder', perks: {}
  },
  muscle: {
    key: 'muscle', name: 'Muscle GT', klass: 'Supercharged Brawler', sub: 'Blower Scoop', icon: 'fa-car-rear',
    desc: 'Heavy-duty street machine featuring an exposed supercharger hood scoop and dual racing stripes.',
    speed: '262 KM/H', handling: '8.8 / 10', power: '750 HP V8',
    bars: { speed: 0.84, handling: 0.88, accel: 0.92 }, perk: 'Nitro recharges 25% faster', perks: { nitroRegen: 1.25 }
  },
  suv: {
    key: 'suv', name: 'Cyber SUV', klass: 'Armored Off-Road 4x4', sub: 'Armored 4x4', icon: 'fa-truck-monster',
    desc: 'High-clearance tactical cruiser equipped with wide fender flares, roof LED lightbar, and rear spare tire.',
    speed: '235 KM/H', handling: '9.1 / 10', power: 'Quad-Motor',
    bars: { speed: 0.70, handling: 0.91, accel: 0.76 }, perk: 'Starts every run with 2 shields', perks: { shields: 1 }
  },
  formula: {
    key: 'formula', name: 'Formula Apex', klass: 'Open-Wheel Hypercar', sub: 'Open-Wheel', icon: 'fa-gauge-high',
    desc: 'Featherweight single-seater carbon monocoque engineered for maximum cornering G-force and velocity.',
    speed: '285 KM/H', handling: '10 / 10', power: '1000 HP ERS',
    bars: { speed: 0.95, handling: 1.0, accel: 0.97 }, perk: '+8% top speed and sharper steering', perks: { speed: 1.08, steer: 1.1 }
  },
  stealth: {
    key: 'stealth', name: 'Stealth GT', klass: 'Carbon Wedge Hypercar', sub: 'Carbon Wedge', icon: 'fa-jet-fighter',
    desc: 'Razor-edged night hunter with a flat carbon floor, split rear wing and a slim light-bar nose.',
    speed: '272 KM/H', handling: '9.4 / 10', power: 'Tri-Motor EV',
    bars: { speed: 0.88, handling: 0.94, accel: 0.9 }, perk: 'Wider close-call window for combos', perks: { nearMiss: 1.35 }
  },
  rally: {
    key: 'rally', name: 'Rally Hatch', klass: 'Gravel-Spec Turbo Hatch', sub: 'Roof Scoop', icon: 'fa-flag-checkered',
    desc: 'Short-wheelbase turbo hatch with a roof scoop, tall rally wing and a bolted-on spotlight bar.',
    speed: '244 KM/H', handling: '9.7 / 10', power: 'Boosted I4',
    bars: { speed: 0.76, handling: 0.97, accel: 0.9 }, perk: 'Diamonds refill nitro twice as much', perks: { diamondNitro: 2 }
  }
};

export const CRAFTS = {
  balloon: {
    key: 'balloon', name: 'Hot Air Balloon', klass: 'Thermal Sky Cruiser', sub: 'Striped Envelope', icon: 'fa-parachute-box',
    desc: 'Multi-band pastel silk envelope suspended above a hand-woven wicker gondola with dual plasma burners.',
    speed: '65 KTS', handling: '8.7 / 10', power: 'Twin Burner',
    bars: { speed: 0.46, handling: 0.87, accel: 0.6 }, perk: 'Collects diamonds from further away', perks: { pickup: 1.35 }
  },
  blimp: {
    key: 'blimp', name: 'Aero Blimp', klass: 'Helium Dirigible Airship', sub: 'Helium Airship', icon: 'fa-shuttle-space',
    desc: 'Streamlined pastel airship with pressurized observation gondola, cruciform tail fins, and dual vector props.',
    speed: '82 KTS', handling: '9.2 / 10', power: 'Dual Vector',
    bars: { speed: 0.58, handling: 0.92, accel: 0.66 }, perk: 'Starts every run with 2 shields', perks: { shields: 1 }
  },
  aircraft: {
    key: 'aircraft', name: 'Mini Aircraft', klass: 'Valley Sport Plane', sub: 'Turbo-Prop Plane', icon: 'fa-plane-up',
    desc: 'Nimble aerobatic monoplane with high-RPM spinning nose propeller, bubble canopy, and wingtip tanks.',
    speed: '118 KTS', handling: '9.8 / 10', power: 'Turbo-Prop',
    bars: { speed: 0.78, handling: 0.98, accel: 0.84 }, perk: 'Sharper steering', perks: { steer: 1.12 }
  },
  paperplane: {
    key: 'paperplane', name: 'Paper Plane', klass: 'Origami Delta Glider', sub: 'Origami Delta', icon: 'fa-paper-plane',
    desc: 'Precision-folded geometric delta wing that rides valley thermals with whisper-quiet agility.',
    speed: '105 KTS', handling: '9.9 / 10', power: 'Aero Glide',
    bars: { speed: 0.7, handling: 0.99, accel: 0.8 }, perk: 'Nitro recharges 30% faster', perks: { nitroRegen: 1.3 }
  },
  jet: {
    key: 'jet', name: 'Stealth Jet', klass: 'Delta-Wing Interceptor', sub: 'Twin Afterburners', icon: 'fa-jet-fighter-up',
    desc: 'Faceted delta-wing interceptor with canted tail fins, a smoked canopy and glowing twin afterburners.',
    speed: '140 KTS', handling: '9.5 / 10', power: 'Twin Afterburner',
    bars: { speed: 0.96, handling: 0.95, accel: 0.95 }, perk: '+8% top speed', perks: { speed: 1.08 }
  }
};

export const BOATS = {
  speedboat: {
    key: 'speedboat', name: 'Speedboat', klass: 'Offshore Racing Hull', sub: 'Deep-V Hull', icon: 'fa-ferry',
    desc: 'Deep-V offshore racer with a tinted windscreen, rear sport deck and twin outboard engines.',
    speed: '88 KTS', handling: '9.0 / 10', power: 'Twin Outboard',
    bars: { speed: 0.9, handling: 0.9, accel: 0.9 }, perk: 'Balanced all-rounder', perks: {}
  },
  jetski: {
    key: 'jetski', name: 'Jet Ski', klass: 'Personal Watercraft', sub: 'Rider Seat', icon: 'fa-water',
    desc: 'Tiny, twitchy personal watercraft with a stepped seat, handlebar pod and a roaring jet nozzle.',
    speed: '74 KTS', handling: '9.9 / 10', power: 'Jet Impeller',
    bars: { speed: 0.74, handling: 0.99, accel: 0.96 }, perk: 'Sharper steering', perks: { steer: 1.15 }
  },
  longship: {
    key: 'longship', name: 'Longship', klass: 'Raider Warship', sub: 'Dragon Prow', icon: 'fa-sailboat',
    desc: 'Carved dragon prow, striped square sail and a rack of round shields. Slow to turn, tough to sink.',
    speed: '52 KTS', handling: '8.4 / 10', power: 'Storm Sail',
    bars: { speed: 0.5, handling: 0.84, accel: 0.55 }, perk: 'Starts every run with 2 shields', perks: { shields: 1 }
  },
  catamaran: {
    key: 'catamaran', name: 'Catamaran', klass: 'Twin-Hull Foil Cat', sub: 'Twin Hull', icon: 'fa-sailboat',
    desc: 'Twin slender hulls with a carbon trampoline deck, a rotating wing sail and glowing hydrofoils.',
    speed: '96 KTS', handling: '9.3 / 10', power: 'Wing Sail',
    bars: { speed: 0.95, handling: 0.93, accel: 0.8 }, perk: '+8% top speed', perks: { speed: 1.08 }
  }
};

/* ------------------------------------------------------------------ */
/* PAINT                                                               */
/* ------------------------------------------------------------------ */
export const PALETTE_RIDER = [
  { key: 'obsidian', name: 'Obsidian Black', hex: 0x15181e, css: '#15181e', family: 'black' },
  { key: 'gunmetal', name: 'Gunmetal',       hex: 0x3b4452, css: '#3b4452', family: 'grey' },
  { key: 'titanium', name: 'Titanium',       hex: 0x9aa4b2, css: '#9aa4b2', family: 'grey' },
  { key: 'arctic',   name: 'Arctic White',   hex: 0xf1f5f9, css: '#f1f5f9', family: 'white' },
  { key: 'racing',   name: 'Crimson Red',    hex: 0xe11d2e, css: '#e11d2e', family: 'red' },
  { key: 'cobalt',   name: 'Cobalt Blue',    hex: 0x1d63ff, css: '#1d63ff', family: 'blue' },
  { key: 'emerald',  name: 'Emerald Green',  hex: 0x0fae6e, css: '#0fae6e', family: 'green' },
  { key: 'solar',    name: 'Gold Rush',      hex: 0xffc21a, css: '#ffc21a', family: 'yellow' },
  { key: 'ember',    name: 'Ember Orange',   hex: 0xff6a1a, css: '#ff6a1a', family: 'orange' },
  { key: 'acid',     name: 'Acid Lime',      hex: 0xa6ff2e, css: '#a6ff2e', family: 'green' },
  { key: 'teal',     name: 'Deep Teal',      hex: 0x14c8b4, css: '#14c8b4', family: 'teal' },
  { key: 'violet',   name: 'Night Violet',   hex: 0x5b3df5, css: '#5b3df5', family: 'purple' }
];

/** Original pastel palette — kept exactly. */
export const PALETTE_PASTEL = [
  { key: 'sakura',     name: 'Sakura Rose',    hex: 0xff7597, css: '#ff7597', family: 'pink' },
  { key: 'babyblue',   name: 'Baby Sky Blue',  hex: 0x60a5fa, css: '#60a5fa', family: 'blue' },
  { key: 'mint',       name: 'Mint Seafoam',   hex: 0x34d399, css: '#34d399', family: 'mint' },
  { key: 'lavender',   name: 'Soft Lavender',  hex: 0xa78bfa, css: '#a78bfa', family: 'purple' },
  { key: 'butter',     name: 'Buttercup Gold', hex: 0xfbbf24, css: '#fbbf24', family: 'yellow' },
  { key: 'peach',      name: 'Peach Coral',    hex: 0xfb7185, css: '#fb7185', family: 'peach' },
  { key: 'pistachio',  name: 'Pistachio Sage', hex: 0x84cc16, css: '#84cc16', family: 'green' },
  { key: 'periwinkle', name: 'Lagoon Aqua',    hex: 0x22d3ee, css: '#22d3ee', family: 'blue' },
  { key: 'cloudwhite', name: 'Pearl Ivory',    hex: 0xe2e8f0, css: '#e2e8f0', family: 'white' }
];
export const PASTEL_PALETTE = PALETTE_PASTEL; // legacy export name
export const ALL_PAINTS = [...PALETTE_RIDER, ...PALETTE_PASTEL];

export const RIDER_WAYS = [
  { key: 'obsidian', name: 'Obsidian Rider', keys: ['obsidian', 'gunmetal', 'ember'] },
  { key: 'crimson',  name: 'Crimson Apex',   keys: ['racing', 'obsidian', 'solar'] },
  { key: 'cobalt',   name: 'Cobalt Storm',   keys: ['cobalt', 'arctic', 'obsidian'] },
  { key: 'emerald',  name: 'Emerald Reaper', keys: ['emerald', 'obsidian', 'solar'] },
  { key: 'gold',     name: 'Gold Rush',      keys: ['solar', 'obsidian', 'racing'] }
];

export const DEFAULT_PAINT = ['obsidian', 'cobalt', 'ember'];
export const LEGACY_DEFAULT_PAINT = ['sakura', 'babyblue', 'lavender'];

export const FINISHES = {
  gloss:    { key: 'gloss',    name: 'Gloss',    shininess: 90,  specular: 0x777777, reflect: 0.16 },
  matte:    { key: 'matte',    name: 'Matte',    shininess: 6,   specular: 0x0b0b0b, reflect: 0.0 },
  metallic: { key: 'metallic', name: 'Metallic', shininess: 140, specular: 0xcfd8e6, reflect: 0.34 },
  chrome:   { key: 'chrome',   name: 'Chrome',   shininess: 230, specular: 0xffffff, reflect: 0.6 }
};

export const GLOWS = {
  off:     { key: 'off',     name: 'Off',     hex: 0x000000, css: '#2a2f3a' },
  ice:     { key: 'ice',     name: 'Ice',     hex: 0x39d7ff, css: '#39d7ff' },
  crimson: { key: 'crimson', name: 'Crimson', hex: 0xff3347, css: '#ff3347' },
  emerald: { key: 'emerald', name: 'Emerald', hex: 0x2dff9a, css: '#2dff9a' },
  gold:    { key: 'gold',    name: 'Gold',    hex: 0xffc233, css: '#ffc233' },
  white:   { key: 'white',   name: 'White',   hex: 0xffffff, css: '#ffffff' }
};

/** Everything the traffic may wear. The picker keeps it away from the player's paint. */
export const TRAFFIC_COLORS = [
  0x334155, 0xe11d48, 0x4338ca, 0x059669, 0xd97706, 0x0d9488, 0xf8fafc, 0x64748b, 0x7c3aed, 0xea580c,
  0x0284c7, 0x84cc16, 0xb45309, 0xbe185d, 0x1e293b, 0xfacc15
].map(v => v);

/** Colour distance (redmean). 0 = identical, ~765 = black vs white. */
export function colorDistance(a, b) {
  const r1 = (a >> 16) & 255, g1 = (a >> 8) & 255, b1 = a & 255;
  const r2 = (b >> 16) & 255, g2 = (b >> 8) & 255, b2 = b & 255;
  const rm = (r1 + r2) / 2;
  const dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}

/** Picks a colour from `pool` that is at least `minDist` from every colour in `avoid`. */
export function pickDistinctColor(pool, avoid, minDist = 150, rnd = Math.random) {
  const ok = pool.filter(c => avoid.every(a => colorDistance(c, a) >= minDist));
  if (ok.length) return ok[Math.floor(rnd() * ok.length)];
  // nothing is far enough: take the one that is farthest away
  let best = pool[0], bestD = -1;
  pool.forEach(c => {
    const d = Math.min(...avoid.map(a => colorDistance(c, a)));
    if (d > bestD) { bestD = d; best = c; }
  });
  return best;
}

export const STORAGE = {
  highScore: 'velozaar_high_score',
  bestTime: 'velozaar_best_time',
  lastScore: 'velozaar_last_saved_score',
  lastTime: 'velozaar_last_saved_time',
  gfx: 'velozaar_gfx_quality',
  session: 'velozaar_saved_session',
  prefs: 'velozaar_prefs',
  career: 'velozaar_career'
};
