/**
 * =====================================================================
 * VELOZAAR · features/garage-custom.js
 * Category 4 — Garage, Customization & Identity (15 systems):
 *   1. Unlockable Skins, Trails, Horns & Apex Trims (winglets, exhaust tips, tinted canopy)
 *   2. Custom Livery Decal Builder (stackable stripes, racing numbers, accent motifs)
 *   3. Callsign & License Plate Designer (Classic, Dark Carbon, Neon Border, Gold Trim)
 *   4. Wheel / Prop / Wake Styles (Aero Discs vs 5-Spoke, Colored Contrails, Wide Foam)
 *   5. Dynamic Headlight Tint (Warm Halogen, Crisp White, Icy Blue)
 *   6. Reactive Underglow & Diegetic Feedback (combo/Nitro/low-shield glow, caliper glow, backfire)
 *   7. Dual-Mode Transform Gadgets (pop-out coupe flaps, jet wing trails, retractable hydrofoils)
 *   8. Engine Note / Exhaust Tuning (EV Hum, V8 Rumble, Formula Whine, Turboprop) + Horn Pitch Slider
 *   9. Side-by-Side Vehicle Comparison Drawer
 *  10. Quick-Swap Loadouts, Duplication & Preset Naming (Speed, Defense, Zen)
 *  11. Favorite / Starred Biomes & Rides (pin to top)
 *  12. Garage Paint-Match & Randomizer (Randomize Build / Harmonious / Match World Palette)
 *  13. Animated Showroom Turntable Scenes (Neon Rooftop, Glacier Slab, Wooden Dock) + Day/Night
 *  14. Living Dock & Hangar Transitions (1.5s rollout from bay/pad/slipway)
 *  15. Custom Dashboard / Speedometer Skins (Digital Arc, Mono Minimal, Retro Synth Bars)
 * =====================================================================
 */
import { CARS, CRAFTS, BOATS, ALL_PAINTS, GLOWS, FINISHES, store } from '../config.js';
import { getBiome } from '../biomes.js';
const THREE = window.THREE;

export const PLATE_STYLES = {
  classic: { key: 'classic', name: 'Classic Embossed', bg: '#e9eef5', border: '#111827', text: '#0f172a' },
  carbon:  { key: 'carbon',  name: 'Dark Carbon',      bg: '#161b24', border: '#475569', text: '#e2e8f0' },
  neon:    { key: 'neon',    name: 'Glowing Neon',     bg: '#090f1d', border: '#39d7ff', text: '#7fe8ff' },
  gold:    { key: 'gold',    name: 'Gold Trim',        bg: '#1a150a', border: '#ffc233', text: '#ffd866' }
};

export const HEADLIGHT_TINTS = {
  halogen: { key: 'halogen', name: 'Warm Halogen', hex: 0xffe4a8 },
  white:   { key: 'white',   name: 'Crisp White',  hex: 0xf4f8ff },
  ice:     { key: 'ice',     name: 'Icy Blue',     hex: 0x8fe6ff }
};

export const ENGINE_PROFILES = {
  0: { key: 0, name: 'Stock Balanced', wave: 'sawtooth', base: 58, mult: 1.0 },
  1: { key: 1, name: 'Smooth EV Hum',  wave: 'sine',     base: 112, mult: 1.25 },
  2: { key: 2, name: 'Low V8 Rumble',  wave: 'sawtooth', base: 40, mult: 0.85 },
  3: { key: 3, name: 'High-RPM Formula', wave: 'square', base: 130, mult: 1.55 },
  4: { key: 4, name: 'Turboprop Buzz', wave: 'triangle', base: 82, mult: 1.1 }
};

export const SPEEDO_SKINS = {
  arc:   { key: 'arc',   name: 'Digital Arc' },
  mono:  { key: 'mono',  name: 'Mono Minimal' },
  retro: { key: 'retro', name: 'Retro Synth Bars' }
};

export const SHOWROOM_SCENES = {
  studio:  { key: 'studio',  name: 'Obsidian Bay', bg: 'radial-gradient(115% 88% at 50% 82%, #192642 0%, #090d18 68%)' },
  rooftop: { key: 'rooftop', name: 'Neon Rooftop', bg: 'radial-gradient(115% 88% at 50% 82%, #2a184a 0%, #090616 70%)' },
  glacier: { key: 'glacier', name: 'Glacier Slab', bg: 'radial-gradient(115% 88% at 50% 82%, #254e6e 0%, #07131f 70%)' },
  dock:    { key: 'dock',    name: 'Wooden Dock',  bg: 'radial-gradient(115% 88% at 50% 82%, #3a2b1c 0%, #0d141a 70%)' }
};

const DEFAULT_CUSTOM = {
  plateStyle: 'classic',
  headTint: 'halogen',
  decalStyle: 'none',
  decalNumber: '07',
  apexTrim: 'none',      // none | winglets | dualtip | tint
  wheelStyle: 'spoke',   // spoke | aero | neonwake
  engineProfile: 0,
  hornPitch: 1.0,
  speedoSkin: 'arc',
  showroomScene: 'studio',
  showroomDay: false,
  favBiomes: [],
  favRides: [],
  presets: {
    Speed:   null,
    Defense: null,
    Zen:     null
  }
};

export class GarageCustomManager {
  constructor(game) {
    this.g = game;
    this.cfg = Object.assign({}, DEFAULT_CUSTOM, store.getJSON('velozaar_custom_prefs', {}) || {});
    this.cfg.presets = Object.assign({}, DEFAULT_CUSTOM.presets, this.cfg.presets || {});
    this.rolloutT = 0;
    this.decalMesh = null;
    this.trimGroup = null;
    this._applyBodyClasses();
  }

  save() {
    store.setJSON('velozaar_custom_prefs', this.cfg);
    this._applyBodyClasses();
  }

  _applyBodyClasses() {
    document.body.dataset.speedo = this.cfg.speedoSkin || 'arc';
  }

  setOption(key, val) {
    this.cfg[key] = val;
    this.save();
    if (key === 'headTint') this.applyHeadlightTint();
    if (key === 'plateStyle') this.applyStyledPlate();
    if (key === 'decalStyle' || key === 'decalNumber' || key === 'apexTrim' || key === 'wheelStyle') this.applyVehicleCosmetics();
    if (key === 'showroomScene' || key === 'showroomDay') this.applyShowroomScene();
    if (key === 'engineProfile' || key === 'hornPitch') this.applyAudioTuning();
    this.g.ui.setActive && this.g.ui.setActive('cust_' + key, String(val));
  }

  /** Build custom styled license plate texture (Classic / Carbon / Neon / Gold) */
  makePlateCanvas(text) {
    const st = PLATE_STYLES[this.cfg.plateStyle] || PLATE_STYLES.classic;
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 96;
    const x = cv.getContext('2d');
    x.fillStyle = st.bg;
    x.fillRect(2, 2, 252, 92);
    x.strokeStyle = st.border;
    x.lineWidth = 6;
    x.strokeRect(5, 5, 246, 86);
    x.fillStyle = st.text;
    x.font = '700 54px "JetBrains Mono", monospace';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText((text || 'VELOZ').slice(0, 6).toUpperCase(), 128, 52);
    return cv;
  }

  applyStyledPlate() {
    const g = this.g;
    if (!g.rig) return;
    const pm = g.rig.plateMesh || g._plateMesh;
    if (pm && pm.material) {
      const tex = new THREE.CanvasTexture(this.makePlateCanvas(g.prefs.garage.plate || 'VELOZ'));
      pm.material.map && pm.material.map.dispose();
      pm.material.map = tex;
      pm.material.needsUpdate = true;
    }
  }

  applyHeadlightTint() {
    const g = this.g;
    const tint = (HEADLIGHT_TINTS[this.cfg.headTint] || HEADLIGHT_TINTS.halogen).hex;
    if (g.rig) {
      if (g.rig.poolMat) g.rig.poolMat.color.setHex(tint);
      if (g.rig.beams) g.rig.beams.forEach(b => b.userData.mat && b.userData.mat.color.setHex(tint));
      if (g.rig.hiLight) g.rig.hiLight.color.setHex(tint);
    }
  }

  /** Apply Apex Trims, Custom Livery Decal Overlay & Dual-Mode Transform Gadgets */
  applyVehicleCosmetics() {
    const g = this.g;
    if (!g.rig || !g.rig.body) return;
    if (this.trimGroup) {
      this.trimGroup.parent && this.trimGroup.parent.remove(this.trimGroup);
      this.trimGroup = null;
    }
    const grp = new THREE.Group();
    const trim = this.cfg.apexTrim;
    const accentCol = g.riderColor ? g.riderColor() : 0x3d8bff;
    const trimMat = new THREE.MeshPhongMaterial({ color: accentCol, shininess: 140 });
    const glowMat = new THREE.MeshBasicMaterial({ color: accentCol });

    // Apex cosmetic trims (winglets, dual exhaust tips, tinted canopy trim)
    if (g.mode === 'car' && trim === 'winglets') {
      [-1.42, 1.42].forEach(x => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.95), trimMat);
        w.position.set(x, 0.95, 1.85);
        grp.add(w);
      });
    } else if (g.mode === 'car' && trim === 'dualtip') {
      [-0.85, -0.55, 0.55, 0.85].forEach(x => {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.45, 8), glowMat);
        tip.rotation.x = Math.PI / 2;
        tip.position.set(x, 0.42, 2.58);
        grp.add(tip);
      });
    } else if (g.mode === 'car' && trim === 'tint') {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.25), glowMat);
      strip.position.set(0, 1.56, -0.35);
      grp.add(strip);
    }

    // Custom Livery Decal Builder (canvas stripe + racing number on hood/deck)
    if (g.mode === 'car' && this.cfg.decalStyle && this.cfg.decalStyle !== 'none') {
      const cv = document.createElement('canvas');
      cv.width = 128; cv.height = 128;
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, 128, 128);
      if (this.cfg.decalStyle === 'stripe' || this.cfg.decalStyle === 'number') {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(46, 0, 12, 128);
        ctx.fillRect(70, 0, 12, 128);
      }
      if (this.cfg.decalStyle === 'chevron') {
        ctx.strokeStyle = '#ffc233'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(20, 96); ctx.lineTo(64, 32); ctx.lineTo(108, 96); ctx.stroke();
      }
      if (this.cfg.decalStyle === 'number') {
        ctx.fillStyle = '#0d1017';
        ctx.beginPath(); ctx.arc(64, 64, 34, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 36px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText((this.cfg.decalNumber || '07').slice(0, 2), 64, 66);
      }
      const dTex = new THREE.CanvasTexture(cv);
      const dMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 1.5),
        new THREE.MeshBasicMaterial({ map: dTex, transparent: true, depthWrite: false })
      );
      dMesh.rotation.x = -Math.PI / 2;
      dMesh.position.set(0, g.mode === 'car' ? 1.06 : 1.25, -0.9);
      grp.add(dMesh);
    }

    if (g.mode === 'car') {
      const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.55), trimMat);
      const flapR = flapL.clone();
      flapL.position.set(-1.32, 0.86, 1.5);
      flapR.position.set(1.32, 0.86, 1.5);
      grp.add(flapL, flapR);
      grp.userData.flaps = [flapL, flapR];
    }

    g.rig.body.add(grp);
    this.trimGroup = grp;
    this.applyHeadlightTint();
    this.applyStyledPlate();
  }

  applyShowroomScene() {
    const el = document.getElementById('showroom');
    const sc = SHOWROOM_SCENES[this.cfg.showroomScene] || SHOWROOM_SCENES.studio;
    if (el) {
      el.style.setProperty('--stage-bg', this.cfg.showroomDay
        ? 'radial-gradient(120% 90% at 50% 85%, #d6e6fa 0%, #8eb4dc 70%)'
        : sc.bg);
    }
  }

  applyAudioTuning() {
    const a = this.g.audio;
    if (!a) return;
    const ep = ENGINE_PROFILES[this.cfg.engineProfile] || ENGINE_PROFILES[0];
    a._engineProfile = ep;
    a._hornPitch = Number(this.cfg.hornPitch) || 1.0;
    if (a.engineOsc) a.engineOsc.type = ep.wave;
  }

  /** Garage Paint-Match & Randomizer */
  randomizeBuild() {
    const g = this.g;
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const p1 = pick(ALL_PAINTS).key;
    const p2 = pick(ALL_PAINTS).key;
    const p3 = pick(ALL_PAINTS).key;
    const fin = pick(Object.keys(FINISHES));
    const glow = pick(Object.keys(GLOWS));
    g.setGarage({ paint: [p1, p2, p3], finish: fin, glow });
    this.setOption('apexTrim', pick(['none', 'winglets', 'dualtip', 'tint']));
    this.setOption('plateStyle', pick(Object.keys(PLATE_STYLES)));
    this.setOption('headTint', pick(Object.keys(HEADLIGHT_TINTS)));
    g.ui.refreshStudio && g.ui.refreshStudio();
    g.ui.toast && g.ui.toast('Randomized Build & Paint!', 'fa-wand-magic-sparkles');
  }

  matchWorldPalette() {
    const g = this.g;
    const b = getBiome(g.prefs.biome || 'cyberdrift');
    const map = {
      cyberdrift: ['obsidian', 'cobalt', 'ember'],
      cyberterrace: ['gunmetal', 'teal', 'acid'],
      snow: ['arctic', 'babyblue', 'titanium'],
      desert: ['solar', 'ember', 'obsidian'],
      canyon: ['racing', 'ember', 'solar'],
      meadow: ['sakura', 'mint', 'cloudwhite'],
      forest: ['emerald', 'pistachio', 'solar'],
      lagoon: ['teal', 'periwinkle', 'arctic'],
      angelic: ['arctic', 'solar', 'butter'],
      lofi: ['ember', 'butter', 'gunmetal']
    };
    const paint = map[b.key] || ['obsidian', 'cobalt', 'solar'];
    g.setGarage({ paint, finish: 'metallic', glow: 'ice' });
    g.ui.refreshStudio && g.ui.refreshStudio();
    g.ui.toast && g.ui.toast('Matched ' + b.name + ' Palette', 'fa-palette');
  }

  savePreset(name) {
    const g = this.g;
    this.cfg.presets[name] = {
      mode: g.mode,
      garage: JSON.parse(JSON.stringify(g.prefs.garage)),
      camera: g.prefs.camera,
      custom: { plateStyle: this.cfg.plateStyle, headTint: this.cfg.headTint, apexTrim: this.cfg.apexTrim, decalStyle: this.cfg.decalStyle }
    };
    this.save();
    g.ui.toast && g.ui.toast(`Saved "${name}" Loadout`, 'fa-floppy-disk');
  }

  loadPreset(name) {
    const g = this.g, p = this.cfg.presets[name];
    if (!p) { g.ui.toast && g.ui.toast(`Preset "${name}" empty — Save first`, 'fa-circle-info'); return; }
    g.prefs.garage = JSON.parse(JSON.stringify(p.garage));
    if (p.custom) Object.assign(this.cfg, p.custom);
    g.save(); this.save();
    g.applyGarage(true);
    this.applyVehicleCosmetics();
    g.ui.refreshStudio && g.ui.refreshStudio();
    g.ui.toast && g.ui.toast(`Loaded "${name}" Loadout`, 'fa-bolt');
  }

  toggleFavorite(kind, key) {
    const list = kind === 'biome' ? this.cfg.favBiomes : this.cfg.favRides;
    const i = list.indexOf(key);
    if (i >= 0) list.splice(i, 1); else list.unshift(key);
    this.save();
    this.g.ui.toast && this.g.ui.toast(i >= 0 ? `Unpinned ${key}` : `Pinned ★ ${key}`, 'fa-star');
  }

  /** Compare any two vehicles in current mode */
  compareText(keyA, keyB) {
    const dict = this.g.mode === 'car' ? CARS : this.g.mode === 'boat' ? BOATS : CRAFTS;
    const A = dict[keyA], B = dict[keyB];
    if (!A || !B) return '';
    return `${A.name} (${A.speed}, ${A.handling}) vs ${B.name} (${B.speed}, ${B.handling}) · Perks: [${A.perk}] vs [${B.perk}]`;
  }

  startRollout() {
    this.rolloutT = 1.45;
  }

  /** Reactive Underglow, Diegetic Feedback, Transform Flaps & 1.5s Dock Rollout */
  update(dt) {
    const g = this.g;
    if (!g.rig) return;

    // 1. Living Dock / Garage 1.5s Launch Rollout
    if (this.rolloutT > 0 && g.state === 'PLAYING') {
      this.rolloutT = Math.max(0, this.rolloutT - dt);
      const u = this.rolloutT / 1.45;
      g.rig.root.position.z = u * u * 11;
    } else if (g.state === 'PLAYING') {
      g.rig.root.position.z = 0;
    }

    // 2. Reactive Underglow (shifts colour with Nitro / Combo / Low Shield)
    if (g.rig.glowOn && g.rig.glowMat && g.state === 'PLAYING') {
      if (g.shields <= 0 && Math.sin(g.time * 12) > 0.2) g.rig.glowMat.color.setHex(0xff3b4e);
      else if (g.nitroOn) g.rig.glowMat.color.setHex(0xffc233);
      else if (g.combo >= 5) g.rig.glowMat.color.setHex(0x25e39a);
      else g.rig.glowMat.color.setHex((GLOWS[g.rig.glowKey] || GLOWS.ice).hex);
    }

    // 3. Dual-Mode Transform Gadgets (aero flaps deploy on Nitro/brake, cooling smoke when locked)
    if (this.trimGroup && this.trimGroup.userData.flaps) {
      const deploy = (g.nitroOn || g.brake > 0.45) ? 0.55 : 0.08;
      this.trimGroup.userData.flaps.forEach((f, idx) => {
        f.rotation.x += (deploy - f.rotation.x) * Math.min(1, dt * 8);
        f.position.x = (idx === 0 ? -1 : 1) * (1.28 + deploy * 0.35);
      });
    }

    // 4. Diegetic backfire sparks & exhaust cooling smoke
    if (g.state === 'PLAYING') {
      if (g.brake > 0.65 && Math.random() < 0.25) {
        g.particles.emit(g.px + (Math.random() - 0.5) * 1.1, 0.45, 2.5, (Math.random() - 0.5) * 3, 1.5, 8, 0.22, 0.24, 0xff7a1a, 2, 0.2, true);
      }
      if (g.arsenal && !g.arsenal.fireB.ready(g.time) && Math.random() < 0.22) {
        g.particles.emit(g.px + (Math.random() - 0.5) * 0.8, 0.9, 2.2, (Math.random() - 0.5) * 1.5, 2.2, 4, 0.45, 0.28, 0x94a3b8, -1, 0.4, false);
      }
    }
  }
}
