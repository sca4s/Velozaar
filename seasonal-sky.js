/**
 * =====================================================================
 * VELOZAAR · features/seasonal-sky.js
 * Physically-inspired seasonal atmosphere controller:
 *   - Spring: cerulean zenith, blossom-tinted horizon, feathery cirrus, post-rain rainbow
 *   - Summer: deep azure zenith, warm golden Mie haze, blazing solar corona
 *   - Monsoon: dramatic layered storm-anvil cloud deck, mist & sheet-lightning glow
 *   - Autumn: crisp cobalt zenith with rich amber-copper harvest scattering
 *   - Winter: crystal alpine sky, 22-deg solar ice halo (sundog) & northern aurora
 *   - Special Events: 30s Solar Eclipse (2x score), Blood Moon (1.75x), Time-Lapse Bridges
 * =====================================================================
 */
const THREE = window.THREE;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

export const SEASON_ATMOSPHERE = {
  spring: {
    turbidity: 0.42, cirrus: 0.68, storm: 0.08, iceHalo: 0.0, aurora: 0.08,
    scatterCol: 0xffe4d6, hazeCol: 0xdff5ff, rainbowChance: 0.85,
    zenithBoost: [0.02, 0.06, 0.14], horizonBoost: [0.08, 0.06, 0.05]
  },
  summer: {
    turbidity: 0.86, cirrus: 0.28, storm: 0.05, iceHalo: 0.0, aurora: 0.0,
    scatterCol: 0xffd27d, hazeCol: 0xffe9b8, rainbowChance: 0.08,
    zenithBoost: [0.0, 0.04, 0.12], horizonBoost: [0.16, 0.10, 0.02]
  },
  monsoon: {
    turbidity: 0.72, cirrus: 0.92, storm: 0.88, iceHalo: 0.0, aurora: 0.0,
    scatterCol: 0x8ea8ba, hazeCol: 0x5c7280, rainbowChance: 0.45,
    zenithBoost: [-0.08, -0.05, -0.02], horizonBoost: [-0.04, 0.0, 0.04]
  },
  autumn: {
    turbidity: 0.64, cirrus: 0.62, storm: 0.18, iceHalo: 0.05, aurora: 0.15,
    scatterCol: 0xff9f52, hazeCol: 0xffcfa0, rainbowChance: 0.22,
    zenithBoost: [0.01, 0.0, 0.08], horizonBoost: [0.18, 0.07, -0.02]
  },
  winter: {
    turbidity: 0.24, cirrus: 0.44, storm: 0.22, iceHalo: 0.85, aurora: 0.95,
    scatterCol: 0xd8ecff, hazeCol: 0xe6f2ff, rainbowChance: 0.0,
    zenithBoost: [-0.02, 0.04, 0.12], horizonBoost: [0.06, 0.09, 0.14]
  },
  native: {
    turbidity: 0.45, cirrus: 0.45, storm: 0.12, iceHalo: 0.1, aurora: 0.25,
    scatterCol: 0xffe0b8, hazeCol: 0xd8e8ff, rainbowChance: 0.25,
    zenithBoost: [0, 0, 0], horizonBoost: [0, 0, 0]
  }
};

export class SeasonalSkyController {
  constructor(game) {
    this.g = game;
    this.cur = { turbidity: 0.45, cirrus: 0.45, storm: 0.12, iceHalo: 0.0, aurora: 0.2, rainbow: 0.0 };
    this.scatterCol = new THREE.Color(0xffe0b8);
    this.hazeCol = new THREE.Color(0xd8e8ff);
    this.event = null;       // null | 'eclipse' | 'bloodmoon'
    this.eventT = 0;
    this.eventFade = 0;
    this.nextEventT = 85;
    this.timelapseT = 0;
    this.rainbowT = 0;
    this._wasRaining = false;
  }

  reset() {
    this.event = null;
    this.eventT = 0;
    this.eventFade = 0;
    this.nextEventT = 75 + Math.random() * 55;
    this.timelapseT = 0;
    this.rainbowT = 0;
    this._wasRaining = false;
  }

  triggerEvent(kind = 'eclipse', dur = 30) {
    this.event = kind;
    this.eventT = dur;
    const g = this.g;
    if (kind === 'eclipse') {
      g.ui.popup && g.ui.popup('SOLAR ECLIPSE · 2× SCORE (30s)', 'gold');
      g.audio && g.audio.playAscend && g.audio.playAscend();
    } else if (kind === 'bloodmoon') {
      g.ui.popup && g.ui.popup('BLOOD MOON RISING · 1.75× SCORE', 'warn');
      g.audio && g.audio.playPortal && g.audio.playPortal();
    }
    if (g.features && g.features.progression) g.features.progression.unlockTrophy('eclipse');
  }

  triggerTimelapse(dur = 4.5) {
    this.timelapseT = dur;
    const g = this.g;
    g.ui.popup && g.ui.popup('TIME-LAPSE BRIDGE', 'violet');
    g.audio && g.audio.playPortal && g.audio.playPortal();
  }

  scoreMultiplier() {
    if (this.event === 'eclipse' && this.eventT > 0) return 2.0;
    if (this.event === 'bloodmoon' && this.eventT > 0) return 1.75;
    return 1.0;
  }

  update(dt) {
    const g = this.g, w = g.world;
    if (!w || !w.climate) return;
    const cl = w.climate;
    const b = w.biome || { key: 'meadow' };
    const eff = cl.effectiveSeasonName ? cl.effectiveSeasonName(b) : 'native';
    const target = SEASON_ATMOSPHERE[eff] || SEASON_ATMOSPHERE.native;
    const k = Math.min(1, dt * 1.15);

    // Smooth atmospheric interpolation
    const rainNow = Math.min(1, (w.n.rain || 0) + (w.front.rain || 0));
    const snowNow = Math.min(1, (w.n.snow || 0) + (w.front.snow || 0));
    const stormTarget = Math.max(target.storm, rainNow * 0.95);
    const haloTarget = Math.max(target.iceHalo, snowNow * 0.85, (b.key === 'snow' || b.key === 'alpine') ? 0.55 : 0);
    const auroraTarget = Math.max(target.aurora, (b.key === 'snow' || b.key === 'alpine' || b.key === 'gothiccastle') ? 0.72 : 0);

    this.cur.turbidity = lerp(this.cur.turbidity, target.turbidity + (b.desertHeat ? 0.22 : 0), k);
    this.cur.cirrus = lerp(this.cur.cirrus, target.cirrus, k);
    this.cur.storm = lerp(this.cur.storm, stormTarget, k);
    this.cur.iceHalo = lerp(this.cur.iceHalo, haloTarget, k);
    this.cur.aurora = lerp(this.cur.aurora, auroraTarget, k);
    this.scatterCol.lerp(new THREE.Color(target.scatterCol), k);
    this.hazeCol.lerp(new THREE.Color(target.hazeCol), k);

    // Clearing-rain & spring rainbow logic
    if (rainNow > 0.35) this._wasRaining = true;
    if (this._wasRaining && rainNow < 0.15 && w.n.daylight > 0.35) {
      this._wasRaining = false;
      this.rainbowT = 24;
    }
    if (eff === 'spring' && w.n.daylight > 0.45 && rainNow < 0.25 && this.rainbowT <= 0 && Math.random() < dt * 0.04) {
      this.rainbowT = 20;
    }
    if (this.rainbowT > 0) this.rainbowT -= dt;
    const wantRainbow = (this.rainbowT > 0 && w.n.daylight > 0.35) ? Math.min(1, this.rainbowT / 4) * 0.65 : (eff === 'spring' && w.n.daylight > 0.5 ? 0.22 : 0);
    this.cur.rainbow = lerp(this.cur.rainbow, wantRainbow, Math.min(1, dt * 1.4));

    // Rare Solar Eclipse / Blood Moon random schedule while playing
    if (g.state === 'PLAYING' && !g.sandboxMode) {
      if (this.eventT > 0) {
        this.eventT -= dt;
        this.eventFade = lerp(this.eventFade, 1, Math.min(1, dt * 1.5));
        if (this.eventT <= 0) {
          this.event = null;
          this.nextEventT = 95 + Math.random() * 75;
        }
      } else {
        this.eventFade = lerp(this.eventFade, 0, Math.min(1, dt * 1.5));
        this.nextEventT -= dt;
        if (this.nextEventT <= 0 && w.enclosed < 0.1) {
          this.triggerEvent(w.n.daylight > 0.45 ? 'eclipse' : 'bloodmoon', 30);
        }
      }
    } else if (this.eventT > 0) {
      this.eventFade = lerp(this.eventFade, 1, Math.min(1, dt * 2));
    } else {
      this.eventFade = lerp(this.eventFade, 0, Math.min(1, dt * 2));
    }

    // Time-Lapse Bridge smooth rapid tod sweep (Noon <-> Midnight)
    if (this.timelapseT > 0) {
      this.timelapseT -= dt;
      cl.tod = (cl.tod + dt * 0.115) % 1;
      cl._calc();
    }

    // Feed uniforms into Sky
    if (w.sky && w.sky.setSeasonalAtmosphere) {
      w.sky.setSeasonalAtmosphere({
        turbidity: this.cur.turbidity,
        cirrus: this.cur.cirrus,
        storm: this.cur.storm,
        iceHalo: this.cur.iceHalo,
        aurora: this.cur.aurora,
        rainbow: this.cur.rainbow,
        scatterCol: this.scatterCol,
        hazeCol: this.hazeCol,
        eclipse: this.event === 'eclipse' ? this.eventFade : 0,
        bloodMoon: this.event === 'bloodmoon' ? this.eventFade : 0,
        lightning: w.weather ? (w.weather.flash || 0) : 0,
        season: eff
      });
    }
  }
}
