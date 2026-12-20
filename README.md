# Velozaar

**Three worlds to move through, one endless run.**

Velozaar is a browser-based 3D endless arcade driving, flying, and river-racing game built with **Three.js (r128)**, vanilla **ES Modules**, procedural **WebGL GLSL shaders**, procedural **Canvas 2D textures**, and synthesized **Web Audio** — with zero build steps, zero backend servers, and zero external asset downloads beyond Three.js, Google Fonts, and Font Awesome.

> *MADE BY SOU.*

---

## Key Features

### Three Distinct Modes
| Mode | Domain | Machines | Signature Mechanics |
| :--- | :--- | :--- | :--- |
| **The Endless Highway** | Asphalt freeway, wet reflections, tunnels, flyovers & checkpoints | 6 Cars (*Sports Coupe, Muscle GT, Cyber SUV, Formula Apex, Stealth GT, Rally Hatch*) | Traffic weaving, drift-to-boost, auto high-beams in tunnels, phase ramming, glance saves |
| **Beyond the Fearless Sky** | Twin mountain ridges & river valley | 5 Craft (*Hot Air Balloon, Aero Blimp, Mini Aircraft, Paper Plane, Stealth Jet*) | Thermal updrafts, flocking birds, rogue drones, 3D altitude clearance |
| **The Restless River** | 3D vertex-displaced river, sculpted banks & stone aqueducts | 4 Boats (*Speedboat, Jet Ski, Longship, Catamaran*) | 3D wave buoyancy, live Kelvin V-wake & bow spray, whirlpools, sluice gates, island landmarks |

### 14 Handcrafted Worlds + Grand Tour & Custom 4-Biome Odyssey
Every world features its own sky dome, parallax skyline, props, landmarks, architectural structures, and lighting palette:

1. **Pastel Meadow** — Deep valley & sakura
2. **Snow Glacier** — Alpine slate & ice *(Always Winter)*
3. **Abyssal Reef** — Coral, seabed & bubbles *(Submerged Native Climate)*
4. **Sunset Canyon** — Terracotta mesas *(Always Summer)*
5. **Cyberpunk Drift** — Synthwave horizon & drift rings
6. **Cyberpunk Terrace** — Rooftop deck & neon rails
7. **Lo-Fi Streets** — Cafés, string lamps & vinyl
8. **Gothic Balcony** — Lancet arches & rose windows
9. **Gothic Castle Valley** — Turrets, battlements & braziers
10. **Pastel Lagoon** — Turquoise water & palm atolls *(Always Summer)*
11. **Angelic Cloud** — Golden halos & pearl spires *(Always Spring)*
12. **Enchanted Forest** — Tiered pines, streams & fireflies
13. **Sandstone Desert** — Pyramids, arches & oases *(Always Summer)*
14. **Alpine Meadows** — Rolling hills & snowy peaks
15. **Grand Tour / Custom 4-Biome Odyssey** — Chain all worlds or pick your own custom 4-biome playlist connected seamlessly through translucent **Morph Gates**

### Living Climate, Weather & Water Shaders
- **Time of Day:** Night, Day, or **Dynamic Cycle** (Dawn → Day → Dusk → Night with live sun/moon arc and real lunar phase).
- **Seasons:** Native, Spring (breezy blossom bursts & fresh green leaves), Summer (sunlit heat-grit & blazing wind-blown dry sand), Monsoon (slanted rain streaks, lightning/thunder, wet reflective asphalt, screen-space coalescing windshield raindrops), Autumn (curled dry veined leaves with fluttering descent), Winter (6-pointed crystalline snowflakes), or **Dynamic Seasons**.
- **Realistic 3D River:** Subdivided vertex-displaced swells, Beer-Lambert depth absorption, underwater caustics, wave-crest subsurface scattering, Schlick Fresnel sky/cloud reflections, Kelvin V-wake & prop-wash foam, raindrop rings, and sculpted pebble-to-turf riverbanks.
- **Balanced Lighting:** ACES Filmic tone mapping, road-centered overhead tunnel fixtures, level root-anchored symmetrical headlights, and soft-knee specular compression.

### Garage, 360° Live Showroom & Loadout
- **360° Interactive Showroom:** Drag to orbit, pinch/scroll to zoom, camera angle presets (`3/4`, `Front`, `Side`, `Top`, `Spin`), lighting stages, airflow dyno, live horn & blaster tests.
- **Customization:** 3-slot paint system (Rider & Pastel palettes + curated Rider Colourways), 4 finishes (*Gloss, Matte, Metallic, Chrome*), underglow, 4 headlight beam patterns, 5 particle trails, reactive liveries (*Thermal Forged, Abyssal Pulse*), custom 6-character callsign plate, 4 launch intros, performance tuning sliders, and 4 Fleet Save Slots.
- **8-Weapon Arsenal & Companion Drones:**
  - *Weapons:* Plasma Bolt, Piercing Rail, Twin-Beam Splitter, Chain Lightning, Cryo-Stasis Lance, Lock-On Volley, EMP Shockwave, Gravity Well.
  - *Abilities:* Phase Blink, EMP Nova, Rider Focus (time dilation), Thermal Visor, Horn Parry, Energy Dome.
  - *Drones:* Magnet, Recon, Aegis, Gunner.

### Progression, Bounties & Accessibility
- **Universal Diamond Vault:** Diamonds carry across modes for revives, wagers, and career stats.
- **Nightly Circuit & Share Codes:** Deterministic daily seeded circuit (`VLZ-XXXX-XXXX`) playable by everyone on the same world/time/season.
- **Daily Bounties, Rider Titles & Optional Ghost Replay:** Opt-in best-run ghost replay, Zen Cruise (no collisions), Spectator Autopilot, and saved-run resume.
- **Adaptive Viewport-Ratio UI:** Zero-overlap CSS Grid HUD and dynamically framed 3D camera tailored to phones, portrait monitors, split panes, laptops, 4K, and ultrawide displays.
- **Two Performance Tiers:** **HD Ultra** (auto-scaled adaptive DPR) and **2 GB Featherweight** (tuned for low-RAM devices and older phones), plus full `prefers-reduced-motion` support and Dark/Light themes with 4 glass skins and 5 Rider Colour Codes.

---

## Controls

| Action | Keyboard | Gamepad | Touch |
| :--- | :--- | :--- | :--- |
| **Steer** | `←` / `→` or `A` / `D` | Left Stick / D-Pad | Swipe anywhere or Left/Right buttons (optional Gyro) |
| **Accelerate / Brake** | `↑` / `↓` or `W` / `S` | `RT` / `LT` | On-screen Up / Down |
| **Fire Blaster** | `Space` | `X` / `Square` | Fire button |
| **Nitro Boost** | `Shift` | `RB` / `R1` | Nitro button |
| **Horn / Parry** | `H` | `Y` / `Triangle` | Horn button or two-finger tap |
| **Switch Weapon** | `Q` / `E` | `LB` / `RB` | Weapon button |
| **Phase Blink** | `F` or double-tap `↑`/`W` | `Y` | Blink button |
| **EMP Nova / Focus / Visor** | `V` / `Z` / `X` | `B` / `X` | Mid-bar ability buttons |
| **Pause / Resume** | `P` or `Esc` | `Start` | Pause HUD button |
| **Camera / World / Time / Theme** | `C` / `B` / `N` / `T` | `Back` (Camera) | HUD & Pause drawer |
| **Quality / Mute / Show HUD** | `G` / `M` / `U` | — | HUD & Pause drawer |
| **Quick Respawn (Game Over)** | `R`, `Enter`, or `Space` | — | New Run button |

---

## Quick Start (Local Development)

`index.html` is pre-bundled to work everywhere — double-click `index.html` directly, deploy to **Vercel** or **GitHub Pages**, or serve locally over HTTP while editing the modular `js/` and `css/` source files:

```bash
cd velozaar-final

# Option 1: Python 3
python3 -m http.server 8080

# Option 2: Node.js
npx serve .
```

Then open **`http://localhost:8080`** in any modern WebGL-capable browser (Chrome, Edge, Firefox, Safari).

### Static Deployment
Upload the contents of `velozaar-final/` to any static host (Vercel, Netlify, GitHub Pages, Cloudflare Pages, or Nginx). No build command or server runtime is required. See [`SECURITY.md`](./SECURITY.md) for recommended HTTP security headers and Content-Security-Policy (CSP) configuration.

---

## Project Architecture

```text
velozaar-final/
├── index.html             # App shell, SVG icon sprite, zero-overlap Grid HUD, menu screens
├── README.md              # Project documentation
├── SECURITY.md            # Security policy, privacy model & hardening guide
├── css/
│   ├── styles.css         # Core design system, obsidian glass skins, responsive Grid HUD
│   └── fx.css             # Cursor vernier, veil transitions, crisp headings, HUD VFX
└── js/
    ├── main.js            # Boot orchestrator (UI, FX, Audio, Game, Showroom)
    ├── config.js          # Tuning constants, vehicle specs, palettes, perf profiles, Vault
    ├── game-engine.js     # Core loop, physics, camera ratio framing, collisions, crash/revive
    ├── environments.js    # World controller: biome tweening, lighting, scatter, Odyssey tour
    ├── terrain.js         # Ground, asphalt, wet-road shader, 3D river shader & sculpted banks
    ├── structures.js      # Tunnels, flyovers, bridges, stone aqueducts, morph gates, sea life
    ├── sky.js             # Procedural sky dome, sun/moon/stars, clouds, aurora & rainbow
    ├── weather.js         # Seasonal particle systems (rain, snow, leaves, blossoms, sand)
    ├── rain-lens.js       # 2D canvas refractive windshield raindrop & streak overlay
    ├── climate.js         # Day/night cycle & seasonal palette composition + locked biomes
    ├── biomes.js          # 14 world definitions, palettes, prop weights & structure pools
    ├── vehicles.js        # Procedural 3D meshes & live Rig for 15 player vehicles + traffic
    ├── geo-kit.js         # Geometry builder primitives, merging & TextureBank cache
    ├── textures.js        # Procedural Canvas 2D textures (asphalt, riverBank, facades, particles)
    ├── props.js           # Roadside props, animated landmarks & river islands
    ├── entities.js        # Pooled obstacles, collectibles, projectiles & voxel particles
    ├── arsenal.js         # 8 blaster weapons, capacitor, parries, blink, nova, focus & drones
    ├── encounters.js      # Dynamic set-pieces (gates, trains, convoys, interceptors, pads)
    ├── showroom.js        # Live 360° interactive 3D garage preview renderer & orbit controls
    ├── audio.js           # Procedural Web Audio synthesizer (engines, horns, SFX, rain bed)
    ├── input.js           # Unified Keyboard, Gamepad, Touch, Swipe & optional Gyro input
    ├── progress.js        # Career records, daily bounties, nightly circuit, titles & ghost data
    ├── odyssey.js         # Custom 4-Biome Odyssey playlist builder UI & state
    ├── ui.js              # Screen router, data binding, HUD feed, theme transitions & actions
    └── cursor-and-fx.js   # Blob-fog Veil, Aether Vernier cursor, tile tilt, ScrollFX & TextFX
```

---

## Browser Compatibility
- **Desktop:** Chrome / Edge / Brave 90+, Firefox 90+, Safari 15+ (WebGL 1/2, ES Modules, Web Audio).
- **Mobile:** iOS Safari 15+, Chrome for Android 90+ (supports touch controls, swipe steering, optional gyro with iOS permission prompt, and 2 GB Featherweight mode).
