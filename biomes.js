/**
 * =====================================================================
 * VELOZAAR · biomes.js
 * World definitions: palettes (night first), props, landmarks, weather.
 * 4 original worlds are kept; 10 new worlds + the Grand Tour are added.
 * =====================================================================
 */

/* ---------- colour helpers (hex number maths) ---------- */
const chan = (h, s) => (h >> s) & 255;
export const mixHex = (a, b, t) => {
  const r = Math.round(chan(a, 16) + (chan(b, 16) - chan(a, 16)) * t);
  const g = Math.round(chan(a, 8) + (chan(b, 8) - chan(a, 8)) * t);
  const bl = Math.round(chan(a, 0) + (chan(b, 0) - chan(a, 0)) * t);
  return (r << 16) | (g << 8) | bl;
};
export const mulHex = (h, k) => {
  const c = v => Math.max(0, Math.min(255, Math.round(v * k)));
  return (c(chan(h, 16)) << 16) | (c(chan(h, 8)) << 8) | c(chan(h, 0));
};
const dusk = (h, k = 0.3, t = 0.22) => mixHex(mulHex(h, k), 0x0a1230, t);

/** Night palette derived from the day one; only the sky + lights need explicit values. */
function night(day, o) {
  return {
    zenith: o.zenith, mid: o.mid, horizon: o.horizon,
    fog: o.fog !== undefined ? o.fog : o.horizon,
    fogD: o.fogD !== undefined ? o.fogD : day.fogD * 1.08,
    ground: o.ground !== undefined ? o.ground : dusk(day.ground, 0.3),
    road: o.road !== undefined ? o.road : 0x161a23,
    shoulder: o.shoulder !== undefined ? o.shoulder : mulHex(day.shoulder, 0.55),
    line: o.line !== undefined ? o.line : day.line,
    rail: o.rail !== undefined ? o.rail : day.rail,
    bank: o.bank !== undefined ? o.bank : dusk(day.bank, 0.3),
    shallow: o.shallow !== undefined ? o.shallow : dusk(day.shallow, 0.42),
    water: o.water !== undefined ? o.water : dusk(day.water, 0.36),
    mountains: o.mountains || day.mountains.map(h => dusk(h, 0.3)),
    hemiSky: o.hemiSky !== undefined ? o.hemiSky : 0x7f95d8,
    hemiGround: o.hemiGround !== undefined ? o.hemiGround : 0x0b1220,
    hemiI: o.hemiI !== undefined ? o.hemiI : 0.52,
    sun: o.sun !== undefined ? o.sun : 0xbcd0ff,
    sunI: o.sunI !== undefined ? o.sunI : 0.62,
    cloud: o.cloud !== undefined ? o.cloud : mixHex(o.mid, 0x9db2ff, 0.35),
    cloudA: o.cloudA !== undefined ? o.cloudA : 0.5
  };
}

/* ------------------------------------------------------------------ */
/* WORLDS                                                              */
/* ------------------------------------------------------------------ */
const B = {};

/* 1 — ORIGINAL: Pastel Meadow (sky softened from pink to dawn blue) */
(() => {
  const day = {
    zenith: 0x5aa6f5, mid: 0x9ccdf6, horizon: 0xe3eef5, fog: 0xe3eef5, fogD: 0.0034,
    ground: 0x2f6b4f, road: 0x3b4252, shoulder: 0x1e293b, line: 0xfacc15, rail: 0xfacc15,
    bank: 0xd6ccc2, shallow: 0x38bdf8, water: 0x0284c7, mountains: [0x8aa4d6, 0x7fa9c2, 0x9ab8a8],
    hemiSky: 0xffffff, hemiGround: 0xa8c9b0, hemiI: 0.9, sun: 0xfff1de, sunI: 0.9, cloud: 0xffffff, cloudA: 0.92
  };
  B.meadow = {
    key: 'meadow', name: 'Pastel Meadow', tag: 'Deep valley & sakura', icon: 'fa-seedling',
    ground: 'grass', flyovers: true, flyStyle: 'concrete',
    props: [['sakura', 3], ['pine', 2], ['bush', 2]], landmarks: [], islands: ['isleGrass'],
    weather: 'petals', skyline: 'cones', glowAccent: 0xffd27a,
    day, night: night(day, { zenith: 0x060b1f, mid: 0x101a42, horizon: 0x24366a, hemiSky: 0x8aa0e0, sun: 0xc8d6ff })
  };
})();

/* 2 — ORIGINAL: Snow Glacier */
(() => {
  const day = {
    zenith: 0x7fb4f0, mid: 0xbcdaf8, horizon: 0xeaf4ff, fog: 0xeaf4ff, fogD: 0.0036,
    ground: 0x6a869c, road: 0x334155, shoulder: 0x0f172a, line: 0x5cc8ff, rail: 0x5cc8ff,
    bank: 0x94a3b8, shallow: 0x38bdf8, water: 0x0284c7, mountains: [0xaed4f5, 0x93bfe8, 0xc9d9e6],
    hemiSky: 0xffffff, hemiGround: 0xb9d3ea, hemiI: 0.95, sun: 0xffffff, sunI: 0.9, cloud: 0xffffff, cloudA: 0.9
  };
  B.snow = {
    key: 'snow', name: 'Snow Glacier', tag: 'Alpine slate & ice', icon: 'fa-snowflake',
    ground: 'snow', flyovers: false, flyStyle: 'concrete',
    props: [['snowPine', 3], ['snowman', 1], ['crystal', 2]], landmarks: ['crystal'], islands: ['isleIce'],
    weather: 'snow', skyline: 'peaks', glowAccent: 0x8fe3ff,
    day, night: night(day, { zenith: 0x040a18, mid: 0x0b2038, horizon: 0x1a3d5e, sun: 0xbfe6ff, ground: 0x24364a })
  };
})();

/* 3 — ORIGINAL: Underwater → Abyssal Reef */
(() => {
  const day = {
    zenith: 0x1f93c9, mid: 0x3fbfe0, horizon: 0x72dccf, fog: 0x5fd0c8, fogD: 0.0058,
    ground: 0x23596b, road: 0x2f3a46, shoulder: 0x111827, line: 0xfde047, rail: 0xfde047,
    bank: 0x52796f, shallow: 0x00b4d8, water: 0x0077b6, mountains: [0x3fb8b0, 0x2b9fc0, 0x7fcdd6],
    hemiSky: 0xcff8ff, hemiGround: 0x2a6b78, hemiI: 0.85, sun: 0xf0fdf4, sunI: 0.8, cloud: 0xbff7ff, cloudA: 0.35
  };
  B.underwater = {
    key: 'underwater', name: 'Abyssal Reef', tag: 'Coral, seabed & bubbles', icon: 'fa-fish',
    ground: 'rock', flyovers: false, flyStyle: 'concrete',
    props: [['coral', 3], ['kelp', 2], ['seaArch', 1]], landmarks: ['seaArch'], islands: ['isleReef'],
    weather: 'bubbles', skyline: 'cones', glowAccent: 0x66f0ff,
    day, night: night(day, { zenith: 0x010b14, mid: 0x04283a, horizon: 0x0a4a58, fogD: 0.0075, sun: 0x99f6e4, hemiSky: 0x5fc9d8 })
  };
})();

/* 4 — ORIGINAL: Sunset Canyon (pink mountains retoned to rust) */
(() => {
  const day = {
    zenith: 0x4e7bd6, mid: 0xf2a56b, horizon: 0xffd7ae, fog: 0xffd2a6, fogD: 0.0033,
    ground: 0x8a4b33, road: 0x3f3f46, shoulder: 0x18181b, line: 0xfef08a, rail: 0xfef08a,
    bank: 0xc9ada7, shallow: 0x38bdf8, water: 0x0284c7, mountains: [0xc4623a, 0xa04a2c, 0xe08a4e],
    hemiSky: 0xfff1e0, hemiGround: 0xc98a6a, hemiI: 0.9, sun: 0xffd9a8, sunI: 0.95, cloud: 0xfff0e0, cloudA: 0.85
  };
  B.canyon = {
    key: 'canyon', name: 'Sunset Canyon', tag: 'Terracotta mesas', icon: 'fa-mountain-sun',
    ground: 'sand', flyovers: true, flyStyle: 'stone',
    props: [['mesa', 3], ['cactus', 2], ['arch', 1]], landmarks: ['redMesa'], islands: ['isleRock'],
    weather: 'dust', skyline: 'cones', glowAccent: 0xffa55a,
    day, night: night(day, { zenith: 0x070614, mid: 0x2b1226, horizon: 0x6a2f2c, sun: 0xffc9a0, ground: 0x2a1815 })
  };
})();

/* 5 — NEW: Cyberpunk Drift */
(() => {
  const day = {
    zenith: 0x14115a, mid: 0x5b2f9a, horizon: 0xff8a4d, fog: 0xc7603f, fogD: 0.0036,
    ground: 0x0e1022, road: 0x181b2c, shoulder: 0x0a0c18, line: 0x2fe8ff, rail: 0xff8a1f,
    bank: 0x25284a, shallow: 0x2a58b8, water: 0x14307a, mountains: [0x241c54, 0x32246e, 0x1c2a63],
    hemiSky: 0xb7a6ff, hemiGround: 0x2b1b4a, hemiI: 0.75, sun: 0xffb27a, sunI: 0.8, cloud: 0xffb38a, cloudA: 0.55
  };
  B.cyberdrift = {
    key: 'cyberdrift', name: 'Cyberpunk Drift', tag: 'Synthwave horizon & drift rings', icon: 'fa-bolt',
    ground: 'grid', flyovers: true, flyStyle: 'neon',
    props: [['neonRings', 3], ['tower', 3], ['neonPylon', 2]], landmarks: ['holoPortal'], islands: ['isleCity'],
    weather: 'sparks', skyline: 'towers', feature: 'synthSun', glowAccent: 0x2fe8ff, neon: [0x2fe8ff, 0xff8a1f, 0x7a6cff],
    day, night: night(day, { zenith: 0x03020c, mid: 0x130f3a, horizon: 0xb04a2f, fog: 0x4a1f35, fogD: 0.0038, sun: 0xffa56a, sunI: 0.5, road: 0x0f1220, hemiSky: 0x8a7bff, cloud: 0x7a4a8a, ground: 0x07081a })
  };
})();

/* 6 — NEW: Cyberpunk Terrace */
(() => {
  const day = {
    zenith: 0x16264f, mid: 0x3d5f9e, horizon: 0xaec5e2, fog: 0x8aa3c8, fogD: 0.0037,
    ground: 0x1b2230, road: 0x20262f, shoulder: 0x10141b, line: 0x35f0ff, rail: 0xb8ff3a,
    bank: 0x2a3446, shallow: 0x3a7ad0, water: 0x1c4aa0, mountains: [0x2a3a5a, 0x34476b, 0x233250],
    hemiSky: 0xcfe0ff, hemiGround: 0x3a4660, hemiI: 0.8, sun: 0xdbe8ff, sunI: 0.75, cloud: 0xc6d6f0, cloudA: 0.6
  };
  B.cyberterrace = {
    key: 'cyberterrace', name: 'Cyberpunk Terrace', tag: 'Rooftop deck & neon rails', icon: 'fa-city',
    ground: 'deck', flyovers: true, flyStyle: 'neon',
    props: [['tower', 4], ['neonRail', 3], ['neonPylon', 1]], landmarks: ['neonRings'], islands: ['isleCity'],
    weather: 'sparks', skyline: 'towers', glowAccent: 0x35f0ff, neon: [0x35f0ff, 0xb8ff3a, 0xffb02e],
    day, night: night(day, { zenith: 0x02050f, mid: 0x081634, horizon: 0x1c3c78, fog: 0x0e2048, sun: 0xa9c4ff, ground: 0x0a0f18, road: 0x10151d })
  };
})();

/* 7 — NEW: Lo-Fi Streets */
(() => {
  const day = {
    zenith: 0x6d9bd0, mid: 0xf0c48c, horizon: 0xf8dfb8, fog: 0xf0d2a8, fogD: 0.0040,
    ground: 0x5a4a3a, road: 0x3a342f, shoulder: 0x231e1a, line: 0xffd27a, rail: 0xb07a3a,
    bank: 0xb99a78, shallow: 0x58b8d8, water: 0x2a86b0, mountains: [0x8a6a58, 0x9a7a62, 0x7a5c4c],
    hemiSky: 0xfff0d8, hemiGround: 0xb08a68, hemiI: 0.9, sun: 0xffe0b0, sunI: 0.85, cloud: 0xfff2dc, cloudA: 0.8
  };
  B.lofi = {
    key: 'lofi', name: 'Lo-Fi Streets', tag: 'Cafés, string lamps & vinyl', icon: 'fa-mug-hot',
    ground: 'cobble', flyovers: true, flyStyle: 'brick',
    props: [['storefront', 3], ['cafeSet', 2], ['giantMug', 1], ['streetLamp', 2]], landmarks: ['stringLamps', 'turntable'], islands: ['isleCity'],
    weather: 'motes', skyline: 'towers', glowAccent: 0xffb35c, neon: [0xffb35c, 0xfff0d0],
    day, night: night(day, { zenith: 0x070b1c, mid: 0x1c1d3e, horizon: 0x7a4632, fog: 0x3a2a30, fogD: 0.0044, sun: 0xffd9a8, sunI: 0.55, road: 0x201c1b, ground: 0x17120f, line: 0xffd27a })
  };
})();

/* 8 — NEW: Gothic Balcony (gothic city) */
(() => {
  const day = {
    zenith: 0x58688a, mid: 0x8d9bb2, horizon: 0xc6ccd8, fog: 0xaeb6c6, fogD: 0.0042,
    ground: 0x4a5060, road: 0x2f333c, shoulder: 0x1c1f26, line: 0xd8d2c0, rail: 0x8a8f9c,
    bank: 0x8a8f9c, shallow: 0x5a8aa8, water: 0x2f5a7a, mountains: [0x56607a, 0x4a5470, 0x626c86],
    hemiSky: 0xe0e6f2, hemiGround: 0x6a7288, hemiI: 0.85, sun: 0xf0ead8, sunI: 0.7, cloud: 0xd6dbe6, cloudA: 0.85
  };
  B.gothicbalcony = {
    key: 'gothicbalcony', name: 'Gothic Balcony', tag: 'Lancet arches & rose windows', icon: 'fa-church',
    ground: 'cobble', flyovers: true, flyStyle: 'stone',
    props: [['balustrade', 4], ['lancetArch', 2], ['roseWall', 1], ['cathedralSpire', 3], ['gothicLamp', 2]], landmarks: ['roseWall'], islands: ['isleSpires'],
    weather: 'embers', skyline: 'spires', glowAccent: 0xffb35c, neon: [0xffb35c, 0xff3d4f, 0x4aa8ff],
    day, night: night(day, { zenith: 0x04060e, mid: 0x0e1427, horizon: 0x2b3452, fog: 0x151c30, sun: 0xcfd9ff, sunI: 0.7, ground: 0x14171f, road: 0x15181e })
  };
})();

/* 9 — NEW: Gothic Castle in a valley */
(() => {
  const day = {
    zenith: 0x44556f, mid: 0x7a8aa3, horizon: 0xb8c2d2, fog: 0x98a6ba, fogD: 0.0046,
    ground: 0x2a4636, road: 0x2e3238, shoulder: 0x181b20, line: 0xcfc8b0, rail: 0x6a7080,
    bank: 0x6c7482, shallow: 0x4a7a90, water: 0x2a566e, mountains: [0x3f4c5e, 0x364254, 0x4a5870],
    hemiSky: 0xd8e0ec, hemiGround: 0x4a6a58, hemiI: 0.8, sun: 0xe8e4d4, sunI: 0.65, cloud: 0xc8d0de, cloudA: 0.85
  };
  B.gothiccastle = {
    key: 'gothiccastle', name: 'Gothic Castle Valley', tag: 'Turrets, battlements & braziers', icon: 'fa-chess-rook',
    ground: 'moss', flyovers: true, flyStyle: 'stone',
    props: [['pineDark', 4], ['brazier', 2], ['mossBoulder', 1], ['battlementWall', 1], ['ruinArch', 1]], landmarks: ['castle'], islands: ['isleCastle'],
    weather: 'embers', skyline: 'peaks', glowAccent: 0xff9a3c, neon: [0xff9a3c, 0xffd27a],
    day, night: night(day, { zenith: 0x03050c, mid: 0x0b1220, horizon: 0x1d2a44, fog: 0x0f1626, sun: 0xb9c9ff, sunI: 0.6, ground: 0x0e1a14 })
  };
})();

/* 10 — NEW: Pastel Lagoon */
(() => {
  const day = {
    zenith: 0x2f9be8, mid: 0x7fd4f0, horizon: 0xe2f8f4, fog: 0xc8f0ec, fogD: 0.0030,
    ground: 0xe8d6a8, road: 0x4a4f58, shoulder: 0xcdbb8c, line: 0xfff3c4, rail: 0xf4ead0,
    bank: 0xf0e0b8, shallow: 0x72f0dc, water: 0x14bdb8, mountains: [0x4fc29a, 0x3aa88a, 0x69d0b0],
    hemiSky: 0xf2ffff, hemiGround: 0xd6c490, hemiI: 0.95, sun: 0xfffbe8, sunI: 0.95, cloud: 0xffffff, cloudA: 0.95
  };
  B.lagoon = {
    key: 'lagoon', name: 'Pastel Lagoon', tag: 'Turquoise water & palm atolls', icon: 'fa-umbrella-beach',
    ground: 'water', flyovers: false, flyStyle: 'concrete',
    props: [['palm', 3], ['parasol', 2], ['lagoonRock', 1]], landmarks: ['atoll'], islands: ['isleAtoll', 'isleAtoll', 'isleLight'],
    weather: 'sparkle', skyline: 'dunes', glowAccent: 0x7ff0e0,
    day, night: night(day, { zenith: 0x040a1e, mid: 0x0b2a4a, horizon: 0x1a5a78, fog: 0x0e3a54, sun: 0xc4e0ff, hemiSky: 0x7fb8e0, ground: 0x2a2e36, water: 0x0a5a70, shallow: 0x127a8a })
  };
})();

/* 11 — NEW: Angelic Cloud */
(() => {
  const day = {
    zenith: 0x5f98f0, mid: 0xa9c8f6, horizon: 0xf2e6cc, fog: 0xe9dcc2, fogD: 0.0044,
    ground: 0xaebfdc, road: 0x9aa6c0, shoulder: 0xc4cfe6, line: 0xffd86a, rail: 0xf6d98a,
    bank: 0xd2dbec, shallow: 0xbfe0ff, water: 0x8ac0f0, mountains: [0xdce6f8, 0xcad8ee, 0xf0e2c6],
    hemiSky: 0xf4f8ff, hemiGround: 0xb4c0dc, hemiI: 0.6, sun: 0xffeccb, sunI: 0.52, cloud: 0xffffff, cloudA: 0.95
  };
  B.angelic = {
    key: 'angelic', name: 'Angelic Cloud', tag: 'Golden halos & pearl spires', icon: 'fa-cloud',
    ground: 'cloud', flyovers: true, flyStyle: 'pearl',
    props: [['cloudPillow', 4], ['goldHalo', 2], ['pearlSpire', 2], ['templeColumn', 1]], landmarks: ['goldHalo'], islands: ['isleTemple'],
    weather: 'sparkle', skyline: 'clouds', glowAccent: 0xffd27a, neon: [0xffd27a, 0xfff0c0],
    day, night: night(day, { zenith: 0x0a1033, mid: 0x2a3a78, horizon: 0xc79a52, fog: 0x6a5a6a, sun: 0xffe3b0, sunI: 0.8, ground: 0x5a6a96, road: 0x39435f, shoulder: 0x4a5578, bank: 0x6a76a2, hemiSky: 0xa8b8f0, hemiGround: 0x3a4570, hemiI: 0.62 })
  };
})();

/* 12 — NEW: Enchanted Forest */
(() => {
  const day = {
    zenith: 0x5c9ed8, mid: 0xa6d7c8, horizon: 0xdcf0e2, fog: 0xbfe3d0, fogD: 0.0048,
    ground: 0x24503a, road: 0x3a3f40, shoulder: 0x1c2a22, line: 0xe8e2a0, rail: 0x6a8a5a,
    bank: 0x7a8a62, shallow: 0x4ad0c0, water: 0x14948a, mountains: [0x2f6a52, 0x3a7a5c, 0x28584a],
    hemiSky: 0xeaffef, hemiGround: 0x4a7a5a, hemiI: 0.85, sun: 0xfff6d0, sunI: 0.8, cloud: 0xf2fff4, cloudA: 0.8
  };
  B.forest = {
    key: 'forest', name: 'Enchanted Forest', tag: 'Tiered pines, streams & fireflies', icon: 'fa-tree',
    ground: 'moss', flyovers: false, flyStyle: 'stone',
    props: [['tierPine', 4], ['mossBoulder', 2], ['mushroom', 2], ['fernBush', 2]], landmarks: ['streamBend'], islands: ['isleGrass'],
    weather: 'fireflies', skyline: 'cones', glowAccent: 0xa6ff7a, neon: [0xa6ff7a, 0x5ff0d0],
    day, night: night(day, { zenith: 0x030a12, mid: 0x0a2230, horizon: 0x16463f, fog: 0x0e2e2c, fogD: 0.0058, sun: 0xb8f0ff, sunI: 0.55, ground: 0x0d2318 })
  };
})();

/* 13 — NEW: Sandstone Desert */
(() => {
  const day = {
    zenith: 0x3f86e0, mid: 0x9fc9f0, horizon: 0xf6e4c2, fog: 0xf0d8ae, fogD: 0.0031,
    ground: 0xc79a62, road: 0x4a4540, shoulder: 0x8a6a44, line: 0xfff0b0, rail: 0xc47a3a,
    bank: 0xd8b888, shallow: 0x58d0e0, water: 0x1aa6c0, mountains: [0xc4703c, 0xb0602e, 0xd88a50],
    hemiSky: 0xfff4e0, hemiGround: 0xc99a60, hemiI: 0.95, sun: 0xffe6b8, sunI: 1.0, cloud: 0xfff6e8, cloudA: 0.7
  };
  B.desert = {
    key: 'desert', name: 'Sandstone Desert', tag: 'Pyramids, arches & oases', icon: 'fa-sun',
    ground: 'sand', flyovers: true, flyStyle: 'stone',
    props: [['cactus', 3], ['redMesa', 2], ['sandArch', 1], ['sandRock', 2], ['dune', 2]], landmarks: ['pyramid', 'oasis'], islands: ['isleRock', 'isleAtoll'],
    weather: 'dust', skyline: 'dunes', glowAccent: 0xffc06a,
    day, night: night(day, { zenith: 0x030814, mid: 0x0e1a3a, horizon: 0x3a3350, fog: 0x1f2238, sun: 0xcfdcff, sunI: 0.6, ground: 0x3a2c22 })
  };
})();

/* 14 — NEW: Alpine Meadows */
(() => {
  const day = {
    zenith: 0x3f8de6, mid: 0x93c8f2, horizon: 0xe6f3fb, fog: 0xd6e8f4, fogD: 0.0029,
    ground: 0x3f8f4a, road: 0x3b4048, shoulder: 0x232a2f, line: 0xfff0a0, rail: 0xcfd8e0,
    bank: 0xa8b4a0, shallow: 0x58c8e8, water: 0x1a8ac8, mountains: [0xdfe9f5, 0xc8d8ea, 0xb3c8de],
    hemiSky: 0xf6fbff, hemiGround: 0x7fb88a, hemiI: 0.95, sun: 0xfff6dc, sunI: 0.95, cloud: 0xffffff, cloudA: 0.95
  };
  B.alpine = {
    key: 'alpine', name: 'Alpine Meadows', tag: 'Rolling hills & snowy peaks', icon: 'fa-mountain',
    ground: 'grass', flyovers: true, flyStyle: 'stone',
    props: [['hill', 3], ['alpPine', 3], ['chalet', 1], ['sandRock', 1]], landmarks: ['snowPeak'], islands: ['isleGrass'],
    weather: 'petals', skyline: 'peaks', glowAccent: 0xcfe9ff,
    day, night: night(day, { zenith: 0x040a1c, mid: 0x0e2146, horizon: 0x25477a, sun: 0xc9dcff, ground: 0x0f2a1a })
  };
})();

/* ------------------------------------------------------------------ */
/* THE GRAND TOUR — every world, one continuous route                  */
/* ------------------------------------------------------------------ */
B.tour = {
  key: 'tour', name: 'Grand Tour', tag: 'Every world in one endless route', icon: 'fa-route',
  tour: true, ground: 'grass', flyovers: true, flyStyle: 'concrete',
  props: [['pine', 1]], landmarks: [], islands: ['isleGrass'], weather: 'petals', skyline: 'cones', glowAccent: 0xffc233,
  day: B.meadow.day, night: B.meadow.night
};

/* ------------------------------------------------------------------ */
/* GRAND TOUR — the next world is picked at random (never a repeat)    */
/* ------------------------------------------------------------------ */
export const TOUR_SEGMENT_MIN = 1150;
export const TOUR_SEGMENT_MAX = 1950;

/** Natural neighbours — the "city → desert → mountains → gothic town" feel
 *  shows up often, but the route is never the same twice. */
const NEXT_HINT = {
  meadow: ['alpine', 'forest', 'lagoon', 'lofi'], snow: ['gothiccastle', 'forest', 'alpine'],
  underwater: ['lagoon', 'forest'], canyon: ['alpine', 'desert', 'gothiccastle'],
  cyberdrift: ['cyberterrace', 'desert', 'lofi'], cyberterrace: ['desert', 'lofi', 'cyberdrift'],
  lofi: ['cyberdrift', 'cyberterrace', 'desert', 'gothicbalcony'], gothicbalcony: ['lofi', 'angelic', 'gothiccastle'],
  gothiccastle: ['gothicbalcony', 'alpine', 'snow', 'forest'], lagoon: ['forest', 'desert', 'angelic'],
  angelic: ['alpine', 'lagoon', 'gothicbalcony'], forest: ['gothiccastle', 'gothicbalcony', 'lagoon', 'alpine'],
  desert: ['canyon', 'alpine', 'lagoon'], alpine: ['snow', 'gothiccastle', 'forest', 'meadow']
};

/** Random next world. `recent` = keys visited lately (kept out of the pool). */
export function pickNextBiome(current, recent = [], rnd = Math.random) {
  const all = REAL_BIOMES.slice();
  const avoid = new Set([current, ...recent.slice(-4)]);
  let pool = all.filter(k => !avoid.has(k));
  if (!pool.length) pool = all.filter(k => k !== current);
  if (rnd() < 0.45 && NEXT_HINT[current]) {
    const hint = NEXT_HINT[current].filter(k => pool.includes(k));
    if (hint.length) pool = hint;
  }
  return pool[Math.floor(rnd() * pool.length)];
}
export function tourSegmentLength(rnd = Math.random) {
  return TOUR_SEGMENT_MIN + rnd() * (TOUR_SEGMENT_MAX - TOUR_SEGMENT_MIN);
}

export const BIOMES = B;
/** UI order: originals first, then the new worlds, then the tour. */
export const BIOME_ORDER = [
  'meadow', 'snow', 'underwater', 'canyon',
  'cyberdrift', 'cyberterrace', 'lofi', 'gothicbalcony', 'gothiccastle',
  'lagoon', 'angelic', 'forest', 'desert', 'alpine', 'tour'
];
export const REAL_BIOMES = BIOME_ORDER.filter(k => k !== 'tour');
export const DEFAULT_BIOME = 'cyberdrift';


/* ------------------------------------------------------------------ */
/* EXTRAS: structures, foliage colours, how strongly seasons apply      */
/*   leaf = [primary foliage, secondary foliage / blossom]              */
/*   seasonK = 0..1 how much seasons change the look                    */
/*   snowK   = 0..1 how much winter snow settles                        */
/*   city    = water-mode aqueducts connect "cities"                    */
/* ------------------------------------------------------------------ */
const EXTRA = {
  meadow:        { structures: ['flyover'], leaf: [0x4aa35a, 0xffb3c6], seasonK: 1.0, snowK: 0.9, city: false },
  snow:          { structures: ['rockTunnel', 'crystalGrotto'], leaf: [0xdbe7ef, 0xffffff], seasonK: 0.95, snowK: 1.0, lockedSeason: 'winter', city: false },
  underwater:    { structures: ['glassTunnel'], leaf: [0x2fbf9a, 0xff8a65], seasonK: 0.12, snowK: 0, lockedSeason: 'native', city: false },
  canyon:        { structures: ['flyover', 'rockTunnel'], leaf: [0x8f8a3a, 0xc4623a], seasonK: 0.85, snowK: 0, lockedSeason: 'summer', desertHeat: true, city: false },
  cyberdrift:    { structures: ['underpass', 'portal', 'aqueductArch', 'flyover'], leaf: [0x33c8a8, 0xff8a1f], seasonK: 0.35, snowK: 0.4, city: true },
  cyberterrace:  { structures: ['underpass', 'stormDrain', 'aqueductArch', 'flyover'], leaf: [0x33c8a8, 0xb8ff3a], seasonK: 0.35, snowK: 0.4, city: true },
  lofi:          { structures: ['underpass', 'aqueductArch', 'flyover'], leaf: [0x6aa04a, 0xe08a4e], seasonK: 0.8, snowK: 0.8, city: true },
  gothicbalcony: { structures: ['underpass', 'aqueductArch', 'flyover'], leaf: [0x4d7a4a, 0x9a5a3a], seasonK: 0.7, snowK: 0.8, city: true },
  gothiccastle:  { structures: ['rockTunnel', 'cavern', 'aqueductArch', 'flyover'], leaf: [0x2f5f3f, 0x6a7a3a], seasonK: 0.85, snowK: 0.9, city: true },
  lagoon:        { structures: ['glassTunnel'], leaf: [0x2fb36a, 0xff9ab0], seasonK: 0.72, snowK: 0, lockedSeason: 'summer', city: false },
  angelic:       { structures: ['flyover'], leaf: [0xf6f2e0, 0xffe6a8], seasonK: 0.45, snowK: 0, lockedSeason: 'spring', city: true },
  forest:        { structures: ['glassTunnel'], leaf: [0x2f8f4a, 0x9acd5a], seasonK: 1.0, snowK: 1.0, city: false },
  desert:        { structures: ['rockTunnel', 'flyover'], leaf: [0x7f8f3a, 0xd9a24a], seasonK: 0.95, snowK: 0, lockedSeason: 'summer', desertHeat: true, city: false },
  alpine:        { structures: ['rockTunnel', 'crystalGrotto', 'cavern', 'flyover'], leaf: [0x3f9a4a, 0xffd86a], seasonK: 1.0, snowK: 1.0, city: false },
  tour:          { structures: ['flyover'], leaf: [0x4aa35a, 0xffb3c6], seasonK: 1.0, snowK: 0.8, city: false }
};
Object.keys(EXTRA).forEach(k => Object.assign(B[k], EXTRA[k]));

/** Structure list for the water mode: aqueducts join cities, bridges everywhere,
 *  and mountain worlds add rock gates. */
export function waterStructures(biome) {
  const out = ['bridge'];
  if (biome.city) out.push('aqueduct', 'aqueduct');
  if (biome.structures.includes('rockTunnel')) out.push('rockTunnel');
  if (biome.structures.includes('cavern')) out.push('cavern');
  return out;
}

export function getBiome(key) { return B[key] || B[DEFAULT_BIOME]; }
export function palette(key, isNight) { const b = getBiome(key); return isNight ? b.night : b.day; }
