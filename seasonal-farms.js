/**
 * =====================================================================
 * VELOZAAR · features/seasonal-farms.js
 * Living roadside & riverbank farms that dynamically transform and bloom
 * according to the season:
 *   · Spring:       lush green shoots + vibrant yellow mustard & pink blossom blooms
 *   · Monsoon/Rain: flooded glistening terraced rice paddies + deep emerald shoots + lotus bloom
 *   · Early Autumn: tall golden harvest stalks + marigold/sunflower bloom + stacked hay bales
 *   · Late Autumn:  warm russet harvested furrows
 *   · Summer:       dry golden sun-baked wheat/stubble + dormant irrigation channels
 *   · Winter:       frosted dormant soil furrows + snow-blanketed barn & silo roofs
 * =====================================================================
 */
import { box, cyl, cone, ball, loft, buildBundle } from '../geo-kit.js';
import { rngFrom } from '../textures.js';
const THREE = window.THREE;

const FARM_BIOMES = new Set(['meadow', 'alpine', 'forest', 'lofi', 'gothiccastle', 'canyon', 'tour']);

function buildFarmBundles() {
  // 1. Static farmyard: barn, silo, fences, windmill tower, soil furrows
  const staticParts = [
    // Tilled soil base & raised bunds
    box(0, 0.14, 0, 26, 0.28, 34, 0x5c422c),
    ...[-10, -5, 0, 5, 10].map(x => box(x, 0.34, 1.5, 1.35, 0.22, 27, 0x4b3421)),
    // Wooden split-rail perimeter fence
    ...[-12.6, 12.6].flatMap(x => [
      box(x, 1.15, 0, 0.18, 0.16, 33, 0x8f6742),
      box(x, 0.65, 0, 0.18, 0.16, 33, 0x8f6742),
      ...[-15, -10, -5, 0, 5, 10, 15].map(z => box(x, 0.85, z, 0.26, 1.7, 0.26, 0x735032))
    ]),
    // Rustic timber/red barn at back edge
    box(-7.5, 2.7, -11.5, 8.2, 5.4, 9.6, 0xa8382c),
    box(-7.5, 2.4, -6.65, 2.8, 3.6, 0.16, 0xf2ece1),
    box(-7.5, 2.4, -6.58, 2.2, 3.2, 0.12, 0x8d2b22),
    box(-7.5, 4.1, -6.65, 1.5, 1.1, 0.16, 0xffd58a, { g: true }),
    // Galvanized grain silo beside barn
    cyl(-1.8, 4.6, -12.2, 2.1, 2.1, 9.2, 0xb8c1cc, { seg: 12 }),
    // Windmill tower
    loft(0, 10.5, [7.2, 10.2, -13.8, -10.8], [8.1, 9.3, -12.9, -11.7], 0x8e6b48)
  ];

  // 2. Barn & silo roofs (separate so winter snow can blanket them!)
  const roofParts = [
    loft(5.4, 8.4, [-12.1, -2.9, -16.8, -6.2], [-7.9, -7.1, -16.5, -6.5], 0x4f3a32),
    cone(-1.8, 10.3, -12.2, 2.25, 2.3, 0x6f7a88, { seg: 12 })
  ];

  // 3. Windmill rotor blades (animated)
  const bladeParts = [
    cyl(0, 0, 0, 0.35, 0.35, 0.6, 0x3b2a1e, { ax: 'z', seg: 8 }),
    box(0, 2.4, 0.2, 0.55, 4.6, 0.08, 0xe9e0cf),
    box(0, -2.4, 0.2, 0.55, 4.6, 0.08, 0xe9e0cf),
    box(2.4, 0, 0.2, 4.6, 0.55, 0.08, 0xe9e0cf),
    box(-2.4, 0, 0.2, 4.6, 0.55, 0.08, 0xe9e0cf)
  ];

  // 4. Living crop rows (scaled vertically & tinted dynamically per season!)
  const cropParts = [];
  const R = rngFrom(77);
  for (let row = 0; row < 5; row++) {
    const rx = -10 + row * 5;
    for (let k = 0; k < 7; k++) {
      const rz = -3.8 + k * 3.1;
      const h = 1.25 + R() * 0.55;
      cropParts.push(
        box(rx, h * 0.5 + 0.35, rz, 2.75, h, 2.3, 0xffffff),
        cone(rx + (R() - 0.5) * 0.9, h + 0.55, rz + (R() - 0.5) * 0.7, 0.72, 1.0, 0xffffff, { seg: 5 })
      );
    }
  }

  // 5. Seasonal Flower & Harvest Blooms (visible & glowing softly in Spring, Monsoon & Early Autumn!)
  const bloomParts = [];
  for (let row = 0; row < 5; row++) {
    const rx = -10 + row * 5;
    for (let k = 0; k < 6; k++) {
      const rz = -3.0 + k * 3.6;
      bloomParts.push(
        ball(rx + ((k % 2) ? 0.55 : -0.55), 2.15 + (row % 2) * 0.2, rz, 0.62, 0xffffff, { seg: 6 }),
        ball(rx - ((k % 2) ? 0.45 : -0.45), 1.95, rz + 1.0, 0.48, 0xffffff, { seg: 6 })
      );
    }
  }

  // 6. Flooded Monsoon Paddy Water Sheet (rises & sparkles during Monsoon/Rain!)
  const paddyWaterParts = [
    box(0, 0.38, 1.5, 24.4, 0.14, 27.6, 0x3ecae8)
  ];

  // 7. Early Autumn Golden Hay Bales (appear during Autumn harvest!)
  const hayParts = [
    cyl(7.6, 1.15, -4.2, 1.1, 1.1, 2.2, 0xe8b948, { ax: 'z', seg: 10 }),
    cyl(9.9, 1.15, -4.0, 1.1, 1.1, 2.2, 0xdca93b, { ax: 'z', seg: 10 }),
    cyl(8.7, 2.85, -4.1, 1.05, 1.05, 2.1, 0xf2c85b, { ax: 'z', seg: 10 })
  ];

  // 8. Winter Snow Cap Blanket over furrows
  const snowParts = [
    box(0, 0.36, 1.5, 25.0, 0.26, 28.4, 0xf2f7ff)
  ];

  return {
    base: buildBundle(staticParts),
    roof: buildBundle(roofParts),
    blades: buildBundle(bladeParts),
    crops: buildBundle(cropParts),
    blooms: buildBundle(bloomParts),
    paddy: buildBundle(paddyWaterParts),
    hay: buildBundle(hayParts),
    snow: buildBundle(snowParts)
  };
}

export class SeasonalFarms {
  constructor(game) {
    this.g = game;
    this.group = new THREE.Group();
    this.farms = [];
    this.bundles = null;
    this.mats = null;
    this._bloomAnnounced = '';
    this.farmsPassed = 0;
    this._init();
  }

  _init() {
    const w = this.g.world;
    if (!w || !w.worldGroup) return;
    w.worldGroup.add(this.group);
    this.bundles = buildFarmBundles();
    this.mats = {
      lit: w.mats.lit,
      glow: w.mats.glow,
      roof: new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }),
      crop: new THREE.MeshLambertMaterial({ color: 0x52b848 }),
      bloom: new THREE.MeshLambertMaterial({ color: 0xffe066, emissive: 0x332200, emissiveIntensity: 0.25 }),
      paddy: new THREE.MeshPhongMaterial({ color: 0x2cb7d4, shininess: 140, specular: 0xc8f4ff, transparent: true, opacity: 0.72 }),
      hay: new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }),
      snow: new THREE.MeshLambertMaterial({ color: 0xf0f6ff })
    };

    const count = this.g.perf && this.g.perf.key === 'ld' ? 3 : 6;
    for (let i = 0; i < count; i++) {
      const f = this._makeFarm(i);
      this.group.add(f.root);
      this.farms.push(f);
    }
  }

  _makeFarm(i) {
    const b = this.bundles, m = this.mats;
    const root = new THREE.Group();
    if (b.base.buckets.lit) root.add(new THREE.Mesh(b.base.buckets.lit, m.lit));
    if (b.base.buckets.glow) root.add(new THREE.Mesh(b.base.buckets.glow, m.glow));

    const roof = new THREE.Mesh(b.roof.buckets.lit, m.roof);
    root.add(roof);

    const rotor = new THREE.Group();
    rotor.position.set(8.7, 9.6, -11.4);
    if (b.blades.buckets.lit) rotor.add(new THREE.Mesh(b.blades.buckets.lit, m.lit));
    root.add(rotor);

    const crops = new THREE.Mesh(b.crops.buckets.lit, m.crop);
    root.add(crops);

    const blooms = new THREE.Mesh(b.blooms.buckets.lit, m.bloom);
    root.add(blooms);

    const paddy = new THREE.Mesh(b.paddy.buckets.lit, m.paddy);
    paddy.visible = false;
    root.add(paddy);

    const hay = new THREE.Mesh(b.hay.buckets.lit, m.hay);
    hay.visible = false;
    root.add(hay);

    const snow = new THREE.Mesh(b.snow.buckets.lit, m.snow);
    snow.visible = false;
    root.add(snow);

    const side = i % 2 === 0 ? -1 : 1;
    const z = -90 - i * 88;
    const baseMin = this.g && this.g.mode === 'boat' ? 98 : 56;
    const x = side * (baseMin + (i % 3) * 14);
    root.position.set(x, 0, z);
    root.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    return { root, rotor, crops, blooms, paddy, hay, snow, side, x, z, counted: false };
  }

  /**
   * Computes exact crop state from season + season cycle progress.
   * Blooms strongly in:
   *   1) Spring (mustard yellow + sakura pink blooms)
   *   2) Monsoon / Rain (flooded glistening emerald rice paddies + pink/white lotus bloom)
   *   3) Early Autumn (golden-amber ripe harvest + marigold bloom + hay bales)
   */
  _seasonState(cl, biome, rainAmt) {
    const eff = cl.effectiveSeasonName ? cl.effectiveSeasonName(biome) : 'native';
    const frac = cl.seasonMode === 'cycle' ? (cl.seasonT - Math.floor(cl.seasonT)) : 0.22;

    if (eff === 'spring') {
      return {
        label: 'Spring Bloom', cropCol: 0x4ec957, cropH: 1.05,
        bloomVis: true, bloomCol: 0xffd94a, bloomGlow: 0x553b00, bloomScale: 1.05,
        paddyVis: false, hayVis: false, snowVis: false, roofCol: 0xffffff
      };
    }
    if (eff === 'monsoon' || rainAmt > 0.35) {
      return {
        label: 'Monsoon Paddy Bloom', cropCol: 0x1ea85b, cropH: 1.15,
        bloomVis: true, bloomCol: 0xff9ec7, bloomGlow: 0x451a30, bloomScale: 1.0,
        paddyVis: true, hayVis: false, snowVis: false, roofCol: 0xd8e4ee
      };
    }
    if (eff === 'autumn') {
      const earlyAutumn = frac < 0.62;
      return {
        label: earlyAutumn ? 'Early Autumn Harvest Bloom' : 'Late Autumn Furrows',
        cropCol: earlyAutumn ? 0xe6a832 : 0xa15a26,
        cropH: earlyAutumn ? 1.2 : 0.55,
        bloomVis: earlyAutumn,
        bloomCol: 0xff8c24,
        bloomGlow: 0x4a2000,
        bloomScale: earlyAutumn ? 1.12 : 0.01,
        paddyVis: false, hayVis: true, snowVis: false, roofCol: 0xf7eadc
      };
    }
    if (eff === 'winter') {
      return {
        label: 'Winter Dormant', cropCol: 0x7c867c, cropH: 0.16,
        bloomVis: false, bloomCol: 0xffffff, bloomGlow: 0x000000, bloomScale: 0.01,
        paddyVis: false, hayVis: false, snowVis: true, roofCol: 0xf2f7ff
      };
    }
    if (eff === 'summer') {
      return {
        label: 'Summer Dry Wheat', cropCol: 0xd8b44c, cropH: 0.72,
        bloomVis: false, bloomCol: 0xffdf6a, bloomGlow: 0x221800, bloomScale: 0.01,
        paddyVis: false, hayVis: true, snowVis: false, roofCol: 0xfff4e0
      };
    }
    // Native default: gentle green spring-like crops with subtle bloom in meadow/alpine/forest
    const lush = biome && (biome.key === 'meadow' || biome.key === 'alpine' || biome.key === 'forest');
    return {
      label: lush ? 'Meadow Farm Bloom' : 'Farmland',
      cropCol: lush ? 0x52be58 : 0x7a9a48, cropH: lush ? 0.95 : 0.72,
      bloomVis: lush, bloomCol: 0xffe066, bloomGlow: 0x332200, bloomScale: lush ? 0.88 : 0.01,
      paddyVis: false, hayVis: false, snowVis: false, roofCol: 0xffffff
    };
  }

  update(dt, scroll) {
    const g = this.g, w = g.world;
    if (!w || !this.farms.length) return;
    const bKey = w.palKey || (w.biome && w.biome.key) || 'meadow';
    const gKind = w.biome && w.biome.ground;
    const allow = FARM_BIOMES.has(bKey) && gKind !== 'water' && gKind !== 'cloud' && g.mode !== 'balloon';
    this.group.visible = allow;
    if (!allow) return;

    const rainAmt = Math.min(1, (w.n.rain || 0) + (w.front.rain || 0));
    const st = this._seasonState(w.climate, w.biome, rainAmt);
    const k = Math.min(1, dt * 2.5);
    this.mats.crop.color.lerp(new THREE.Color(st.cropCol), k);
    this.mats.bloom.color.lerp(new THREE.Color(st.bloomCol), k);
    this.mats.bloom.emissive.lerp(new THREE.Color(st.bloomGlow), k);
    this.mats.roof.color.lerp(new THREE.Color(st.roofCol), k);
    this.mats.paddy.opacity = 0.58 + Math.sin(g.time * 2.4) * 0.1;

    const minX = g.mode === 'boat' ? 98 : 54;
    const aqStructs = (w.structs || []).filter(s => s.meta && (s.meta.valley || s.type === 'aqueduct'));
    const windSpd = 0.9 + (w.n.wind || 0.2) * 3.0;
    for (let i = 0; i < this.farms.length; i++) {
      const f = this.farms[i];
      // Strict dry-land clearance on every frame (including frame 0 & mode switches)
      if (Math.abs(f.x) < minX) {
        f.x = f.side * (minX + (i % 3) * 14);
      }
      f.z += scroll * dt;
      if (f.z > 65) {
        f.z -= 528;
        f.side = -f.side;
        f.x = f.side * (minX + Math.random() * 24);
        f.root.rotation.y = f.side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        f.counted = false;
      }
      // Track passed blooming farms for Career Trophy
      if (!f.counted && f.z > 0 && g.state === 'PLAYING' && st.bloomVis) {
        f.counted = true;
        this.farmsPassed++;
        if (this.farmsPassed === 5 && g.features && g.features.progression) {
          g.features.progression.unlockTrophy('farm_bloom');
        }
      }
      let hideAq = false;
      for (let j = 0; j < aqStructs.length; j++) {
        if (Math.abs(f.z - aqStructs[j].z) < (aqStructs[j].meta.len * 0.5) + 42) { hideAq = true; break; }
      }
      f.root.visible = !hideAq;
      const gy = w.groundHeight ? w.groundHeight(f.z) : 0;
      f.root.position.set(f.x, gy - 0.05, f.z);
      f.rotor.rotation.z -= windSpd * dt;
      f.crops.scale.y += (st.cropH - f.crops.scale.y) * k;
      f.crops.visible = st.cropH > 0.1;
      f.blooms.visible = st.bloomVis;
      if (st.bloomVis) {
        const pulse = st.bloomScale * (1 + Math.sin(g.time * 2.2 + i) * 0.04);
        f.blooms.scale.set(pulse, pulse, pulse);
      }
      f.paddy.visible = st.paddyVis;
      f.hay.visible = st.hayVis;
      f.snow.visible = st.snowVis;
    }

    // Subtle toast when seasonal farm bloom activates during a run
    if (g.state === 'PLAYING' && st.bloomVis && this._bloomAnnounced !== st.label) {
      this._bloomAnnounced = st.label;
      if (g.runTime > 4 && g.ui && g.ui.toast) g.ui.toast(`Farms in ${st.label}`, 'fa-wheat-awn');
    }
  }

  dispose() {
    if (this.bundles) Object.values(this.bundles).forEach(b => b.dispose());
    if (this.mats) ['roof', 'crop', 'bloom', 'paddy', 'hay', 'snow'].forEach(k => this.mats[k] && this.mats[k].dispose());
    this.group.parent && this.group.parent.remove(this.group);
  }
}
