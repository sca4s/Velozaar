/**
 * =====================================================================
 * VELOZAAR · climate.js
 * Pure logic (no THREE): continuous day / night cycle, five seasons and the
 * maths that composes a biome palette with the time of day + the season.
 *   tod 0 = midnight · .25 = sunrise · .5 = noon · .75 = sunset
 * =====================================================================
 */
import { mixHex, mulHex } from './biomes.js';

export const TIME_MODES = ['night', 'day', 'cycle'];
export const SEASON_ORDER = ['spring', 'summer', 'monsoon', 'autumn', 'winter'];
export const SEASON_MODES = ['native', ...SEASON_ORDER, 'cycle'];
export const SEASON_INFO = {
  native:  { name: 'Native',  icon: 'fa-earth-asia',            note: "Each world's own look" },
  spring:  { name: 'Spring',  icon: 'fa-seedling',              note: 'Occasional blossoms and fresh spring leaves' },
  summer:  { name: 'Summer',  icon: 'fa-sun',                   note: 'Blazing heat and blowing dry sand' },
  monsoon: { name: 'Monsoon', icon: 'fa-cloud-showers-heavy',   note: 'Heavy rain and thunder' },
  autumn:  { name: 'Autumn',  icon: 'fa-leaf',                  note: 'Amber leaves on the wind' },
  winter:  { name: 'Winter',  icon: 'fa-snowflake',             note: 'Snowfall and frost' },
  cycle:   { name: 'Cycle',   icon: 'fa-arrows-rotate',         note: 'The seasons turn as you drive' }
};
export const TIME_INFO = {
  night: { name: 'Night', icon: 'fa-moon',  note: 'Moonlit and neon' },
  day:   { name: 'Day',   icon: 'fa-sun',   note: 'Clear daylight' },
  cycle: { name: 'Cycle', icon: 'fa-circle-half-stroke', note: 'Dawn, noon, dusk, repeat' }
};

const NEUTRAL = {
  tint: 0xffffff, tintK: 0, fogMul: 1, sunMul: 1, hemiMul: 1, warm: 0,
  cloudCover: 0.5, cloudCol: 0xffffff, cloudDark: 0,
  rain: 0, snow: 0, leaves: 0, petals: 0, sand: 0, wet: 0,
  groundMix: 0x808080, groundK: 0, snowCover: 0,
  leafA: null, leafB: null, wind: 0.2, haze: 0, lightning: 0, desat: 0
};

export const SEASONS = {
  spring: { ...NEUTRAL, tint: 0xc8f0d0, tintK: 0.10, fogMul: 1.05, sunMul: 0.98, cloudCover: 0.5, petals: 0.72, wet: 0.14,
            groundMix: 0x58c25f, groundK: 0.30, leafA: 0x62c46a, leafB: 0xffc9d8, wind: 0.30, haze: 0.18 },
  summer: { ...NEUTRAL, tint: 0xffe09a, tintK: 0.15, fogMul: 0.86, sunMul: 1.26, hemiMul: 1.08, warm: 0.36, cloudCover: 0.25,
            sand: 0.85, groundMix: 0xc8a44e, groundK: 0.28, leafA: 0x3b9a3f, leafB: 0xffd84a, wind: 0.62, haze: 0.46 },
  monsoon: { ...NEUTRAL, tint: 0x4f6672, tintK: 0.6, fogMul: 1.8, sunMul: 0.38, hemiMul: 0.7, cloudCover: 1, cloudCol: 0x4b5660, cloudDark: 0.5,
             rain: 1, wet: 1, groundMix: 0x1c3a2b, groundK: 0.42, leafA: 0x1d6a40, leafB: 0x2c8a5a, wind: 0.75, lightning: 0.4, desat: 0.25 },
  autumn: { ...NEUTRAL, tint: 0xffbf78, tintK: 0.25, fogMul: 1.12, sunMul: 0.88, hemiMul: 0.95, warm: 0.3, cloudCover: 0.55, cloudCol: 0xffe2c2,
            leaves: 0.95, wet: 0.1, groundMix: 0x9a6428, groundK: 0.42, leafA: 0xd9782b, leafB: 0xb53a20, wind: 0.5, haze: 0.12 },
  winter: { ...NEUTRAL, tint: 0xcfdff5, tintK: 0.38, fogMul: 1.32, sunMul: 0.72, hemiMul: 0.96, cloudCover: 0.85, cloudCol: 0xdde6f0,
            snow: 1, wet: 0.2, groundMix: 0xe9f0f8, groundK: 0, snowCover: 0.85, leafA: 0xdde8ee, leafB: 0xffffff, wind: 0.32, desat: 0.35 }
};

/* ---------------------------- small maths ---------------------------- */
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lumaOf = h => (((h >> 16) & 255) * 0.299 + ((h >> 8) & 255) * 0.587 + (h & 255) * 0.114);
export const desat = (h, k) => { if (k <= 0) return h; const l = Math.round(lumaOf(h)); return mixHex(h, (l << 16) | (l << 8) | l, k); };
export const lerpHex = (a, b, t) => mixHex(a, b, clamp(t, 0, 1));

export function blendSeason(a, b, f, nativeLeaf) {
  const out = {};
  Object.keys(NEUTRAL).forEach(k => {
    if (k === 'leafA' || k === 'leafB') {
      const nat = nativeLeaf[k === 'leafA' ? 0 : 1];
      out[k] = lerpHex(a[k] === null ? nat : a[k], b[k] === null ? nat : b[k], f);
    } else if (['tint', 'cloudCol', 'groundMix'].includes(k)) out[k] = lerpHex(a[k], b[k], f);
    else out[k] = lerp(a[k], b[k], f);
  });
  return out;
}

/* ---------------------------- the clock ---------------------------- */
const DEG = Math.PI / 180;
const dirOf = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];

export class Climate {
  constructor() {
    this.timeMode = 'night';
    this.seasonMode = 'native';
    this.tod = 0.0;            // midnight → the default time is night
    this.todTarget = 0.0;
    this.dayLen = 240;         // seconds for a full day when cycling
    this.seasonT = 0;          // 0..5
    this.seasonLen = 85;       // seconds per season when cycling
    this.fixedSeason = 'spring';
    this.fadeS = 1;            // 0..1 how far we are into the current season blend
    this.manualBlend = 0;      // eased 0..1 between native and a chosen season
    this.sunTrue = [0, 1, 0]; this.moonTrue = [0, 1, 0]; this.sunVis = [0, 0.3, -1]; this.moonVis = [0, 0.3, -1];
    this._calc();
  }

  setTimeMode(m) {
    if (!TIME_MODES.includes(m)) return;
    this.timeMode = m;
    if (m === 'night') this.todTarget = 0.0;
    else if (m === 'day') this.todTarget = 0.46;
  }
  setSeasonMode(m) {
    if (!SEASON_MODES.includes(m)) return;
    this.seasonMode = m;
    if (SEASON_ORDER.includes(m)) this.fixedSeason = m;
    if (m === 'cycle') this.seasonT = Math.max(0, SEASON_ORDER.indexOf(this.fixedSeason)) + 0.0;
  }
  /** Advance the day/season clocks. dt in seconds. */
  update(dt) {
    if (this.timeMode === 'cycle') {
      this.tod = (this.tod + dt / this.dayLen) % 1;
    } else {
      // glide forward (through dawn or dusk) to the locked time
      let diff = (this.todTarget - this.tod + 1) % 1;
      if (diff > 0.0008 && diff < 0.9992) this.tod = (this.tod + Math.min(diff, dt * 0.11)) % 1;
      else this.tod = this.todTarget;
    }
    if (this.seasonMode === 'cycle') this.seasonT = (this.seasonT + dt / this.seasonLen) % SEASON_ORDER.length;
    // eased amount of season applied (native = 0)
    const want = this.seasonMode === 'native' ? 0 : 1;
    this.manualBlend += (want - this.manualBlend) * Math.min(1, dt * 1.4);
    if (Math.abs(want - this.manualBlend) < 0.002) this.manualBlend = want;
    this._calc();
  }
  _calc() {
    const sinE = Math.sin((this.tod - 0.25) * Math.PI * 2);
    this.sinE = sinE;
    this.daylight = smooth(-0.16, 0.24, sinE);
    this.twilight = Math.exp(-Math.pow(sinE / 0.2, 2));
    const su = (this.tod - 0.25) / 0.5, tm = (this.tod + 0.5) % 1, mu = (tm - 0.25) / 0.5;
    const sEl = Math.asin(clamp(sinE, -1, 1)) * (60 / 90) * 1.0, mEl = Math.asin(clamp(-sinE, -1, 1)) * (52 / 90);
    const sAz = lerp(-65, 65, su) * DEG, mAz = (lerp(-65, 65, mu) + 8) * DEG;
    this.sunTrue = dirOf(sAz, sEl); this.moonTrue = dirOf(mAz, mEl);
    const vis = (e, a) => dirOf(a * 0.62, e > 0 ? Math.min(0.07 + e * 0.34, 0.44) : e);
    this.sunVis = vis(sEl, sAz); this.moonVis = vis(mEl, mAz);
    this.sunUp = sEl > -0.02;
  }
  /** Season params blended for the current moment. */
  season(nativeLeaf) {
    let a, b, f;
    if (this.seasonMode === 'cycle') {
      const i = Math.floor(this.seasonT) % 5, frac = this.seasonT - Math.floor(this.seasonT);
      a = SEASONS[SEASON_ORDER[i]]; b = SEASONS[SEASON_ORDER[(i + 1) % 5]];
      f = smooth(0.74, 1.0, frac);
    } else {
      a = b = SEASONS[this.fixedSeason]; f = 0;
    }
    const s = blendSeason(a, b, f, nativeLeaf);
    // fade between "native" and the season
    const n = blendSeason(NEUTRAL, NEUTRAL, 0, nativeLeaf);
    return this.manualBlend >= 0.999 ? s : blendSeason(n, s, this.manualBlend, nativeLeaf);
  }
  /** Season params honoring biome-locked seasons (e.g. Desert -> Summer, Glacier -> Winter). */
  seasonFor(biome) {
    const nativeLeaf = biome.leaf;
    if (biome && biome.lockedSeason) {
      if (biome.lockedSeason === 'native') return blendSeason(NEUTRAL, NEUTRAL, 0, nativeLeaf);
      const locked = SEASONS[biome.lockedSeason] || NEUTRAL;
      return blendSeason(locked, locked, 0, nativeLeaf);
    }
    return this.season(nativeLeaf);
  }
  /** Name of the season we are (mostly) in. */
  seasonName() {
    if (this.seasonMode === 'native') return 'native';
    if (this.seasonMode !== 'cycle') return this.seasonMode;
    const i = Math.floor(this.seasonT + 0.26) % 5; return SEASON_ORDER[i];
  }
  /** Effective season name for a specific biome, honoring lockedSeason. */
  effectiveSeasonName(biome) {
    if (biome && biome.lockedSeason) return biome.lockedSeason;
    return this.seasonName();
  }
  timeLabel() {
    const t = this.tod;
    if (t < 0.19 || t >= 0.9) return 'Night';
    if (t < 0.3) return 'Dawn';
    if (t < 0.42) return 'Morning';
    if (t < 0.58) return 'Noon';
    if (t < 0.7) return 'Afternoon';
    if (t < 0.82) return 'Dusk';
    return 'Evening';
  }
  timeIcon() {
    const d = this.daylight;
    if (d > 0.8) return 'fa-sun';
    if (d < 0.2) return 'fa-moon';
    return this.tod < 0.5 ? 'fa-cloud-sun' : 'fa-cloud-moon';
  }
}

/* ---------------------------- palette composer ---------------------------- */
const PAL_KEYS = ['zenith', 'mid', 'horizon', 'fog', 'ground', 'road', 'shoulder', 'line', 'rail', 'bank', 'shallow', 'water', 'hemiSky', 'hemiGround', 'sun', 'cloud'];

/**
 * Compose the final palette for a biome at (time of day, season).
 * @param {Object} biome  from biomes.js
 * @param {Climate} cl
 * @returns palette numbers (colours are hex ints) + weather amounts.
 */
export function composePalette(biome, cl) {
  const dd = cl.daylight, tw = cl.twilight, day = biome.day, ngt = biome.night;
  const P = {};
  PAL_KEYS.forEach(k => { P[k] = lerpHex(ngt[k], day[k], dd); });
  P.fogD = lerp(ngt.fogD, day.fogD, dd);
  P.hemiI = lerp(ngt.hemiI, day.hemiI, dd);
  P.mountains = [0, 1, 2].map(i => lerpHex(ngt.mountains[i], day.mountains[i], dd));
  P.cloudA = lerp(ngt.cloudA, day.cloudA, dd);
  let sunI = lerp(ngt.sunI, day.sunI, dd);

  // golden hour: warm horizon + warm light around sunrise / sunset
  const warmK = tw * (0.55 + 0.3 * (1 - Math.abs(dd * 2 - 1)));
  P.horizon = lerpHex(P.horizon, 0xff9a55, warmK * 0.42);
  P.fog = lerpHex(P.fog, 0xe89a6a, warmK * 0.3);
  P.mid = lerpHex(P.mid, 0xc8749a, warmK * 0.12);
  P.sun = lerpHex(P.sun, 0xff9150, warmK * 0.7);

  // seasons (respect biome-locked seasons such as always-summer desert & always-winter glacier)
  const S = cl.seasonFor(biome), k = biome.seasonK === undefined ? 1 : biome.seasonK;
  const kk = clamp(k, 0, 1), nightScale = 0.35 + 0.65 * dd;
  const tintK = S.tintK * (0.3 + 0.7 * kk) * nightScale;
  ['zenith', 'mid', 'horizon', 'fog', 'hemiSky', 'cloud'].forEach(key => { P[key] = lerpHex(P[key], S.tint, tintK); });
  P.zenith = desat(P.zenith, S.desat * kk); P.mid = desat(P.mid, S.desat * kk); P.horizon = desat(P.horizon, S.desat * kk * 0.8);
  P.fogD *= lerp(1, S.fogMul, 0.35 + 0.65 * kk);
  sunI *= lerp(1, S.sunMul, kk);
  P.hemiI *= lerp(1, S.hemiMul, kk);
  P.sunI = sunI;
  P.horizon = lerpHex(P.horizon, 0xffffff, S.haze * 0.14 * dd);
  P.cloud = lerpHex(P.cloud, S.cloudCol, 0.65 * kk * (S.cloudCol === 0xffffff ? 0 : 1));
  P.cloud = mulHex(P.cloud, 1 - S.cloudDark * 0.45 * kk);

  const snowK = (biome.snowK === undefined ? 1 : biome.snowK);
  const snowCover = clamp(S.snowCover * snowK, 0, 1);
  const nightSnow = 0.3 + 0.7 * dd;
  P.ground = lerpHex(P.ground, S.groundMix, S.groundK * kk);
  P.ground = lerpHex(P.ground, mulHex(0xeef3fa, nightSnow), snowCover);
  P.shoulder = lerpHex(P.shoulder, mulHex(0xdfe7f2, nightSnow), snowCover * 0.4);
  P.road = mulHex(P.road, 1 - 0.28 * S.wet * kk);
  P.road = lerpHex(P.road, mulHex(0xcfd8e4, nightSnow), snowCover * 0.22);
  P.bank = lerpHex(P.bank, mulHex(0xeef3fa, nightSnow), snowCover * 0.7);
  P.water = lerpHex(P.water, 0x3a4a52, S.wet * 0.3 * kk);
  P.mountains = P.mountains.map(m => lerpHex(m, mulHex(0xf4f8ff, nightSnow), snowCover * 0.55));

  // weather amounts (0..1)
  const locked = biome.lockedSeason || null;
  const allowRain = locked !== 'summer' && locked !== 'native' && locked !== 'winter';
  P.rain = allowRain ? clamp(S.rain * Math.min(1, kk * 4), 0, 1) : 0;
  P.snow = clamp(S.snow * (snowK > 0.15 ? 1 : 0) * Math.min(1, kk * 4), 0, 1);
  P.leaves = clamp(S.leaves * Math.min(1, kk * 1.6), 0, 1);
  P.petals = clamp(S.petals * Math.min(1, kk * 1.6), 0, 1);
  P.sand = clamp((S.sand || 0) * (biome.desertHeat ? 1.18 : Math.min(1, kk * 1.35)), 0, 1);
  P.wet = allowRain ? clamp(S.wet * kk, 0, 1) : 0;
  P.wind = S.wind + (biome.desertHeat ? 0.25 : 0);
  P.lightning = S.lightning * P.rain;
  P.cloudCover = lerp(0.5, S.cloudCover, kk);
  P.leafA = S.leafA; P.leafB = S.leafB; P.snowCover = snowCover;
  P.daylight = dd; P.twilight = tw; P.warm = S.warm;
  P.effectiveSeason = cl.effectiveSeasonName(biome);
  return P;
}

/** Light intensity for the shadow-casting directional light + which body drives it. */
export function celestialLight(cl, palette) {
  const dd = cl.daylight;
  const sunDriven = dd >= 0.5;
  const strength = Math.pow(Math.abs(dd - 0.5) * 2, 0.7); // dips to 0 at the swap → no light pop
  const I = palette.sunI * strength;
  return { dir: sunDriven ? cl.sunTrue : cl.moonTrue, intensity: I, sunDriven };
}
