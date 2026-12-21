/**
 * =====================================================================
 * VELOZAAR · features/ui-extensions.js
 * Non-destructive UI section injector for Mode, Garage, Pause & Game Over
 * screens. Appends new obsidian-glass sections without removing or hiding
 * a single existing Velozaar control.
 * =====================================================================
 */
import { RUN_MODES, CHALLENGE_PRESETS } from './run-modes.js';
import { GEAR_TRIMS } from './combat-driving.js';
import { PLATE_STYLES, HEADLIGHT_TINTS, ENGINE_PROFILES, SPEEDO_SKINS, SHOWROOM_SCENES } from './garage-custom.js';
import { MUTATORS, TROPHIES } from './progression-social.js';
import { CARS, CRAFTS, BOATS } from '../config.js';

const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class FeatureUIExtensions {
  constructor(game, features) {
    this.g = game;
    this.f = features;
    this._mounted = false;
    this.mount();
  }

  mount() {
    if (this._mounted) return;
    this._mounted = true;
    this._mountSetupScreen();
    this._mountModeScreen();
    this._mountGarageScreen();
    this._mountSettingsAndPause();
    this._mountGameOverScreen();
    this._mountTouchExtra();
    this._bindEvents();
    this.refreshAll();
  }

  _gamerCardHtml(withToggle = false) {
    const name = esc((this.f && this.f.identity && this.f.identity.name) || 'APEX-742');
    return `
      <div class="gamer-row">
        <input type="text" class="field mono" data-gamer-input maxlength="14" value="${name}" placeholder="Unique gamer tag" autocomplete="off" spellcheck="false" aria-label="Gamer Name">
        <button type="button" class="btn ghost" data-f-act="randGamerName" title="Generate unique handle"><i class="fa-solid fa-dice"></i><span>Randomize</span></button>
      </div>
      <small class="gamer-status is-ok" data-gamer-status>Unique handle ready · floats above your ride</small>
      ${withToggle ? `<button type="button" class="btn ghost wide-b" data-f-act="toggleNametag" data-group="showNametag" data-value="on"><i class="fa-solid fa-id-badge"></i>Show Floating Overhead Nametag</button>` : ''}
    `;
  }

  _mountSetupScreen() {
    this._appendSection('device', 'vz-sec-setup-gamer', `
      <h2 class="h-sec" data-write="scroll">Gamer Identity</h2>
      <p class="muted" style="margin-bottom:.55rem;">Pick a unique multiplayer handle. Checked live against bots, profiles &amp; open tabs.</p>
      ${this._gamerCardHtml(false)}
    `);
    const items = [
      ['Spring',     'sbSeason', 'spring',    'fa-seedling'],
      ['Monsoon',    'sbSeason', 'monsoon',   'fa-cloud-showers-heavy'],
      ['Autumn',     'sbSeason', 'autumn',    'fa-leaf'],
      ['Winter',     'sbSeason', 'winter',    'fa-snowflake'],
      ['Eclipse',    'sbEvent',  'eclipse',   'fa-sun'],
      ['Blood Moon', 'sbEvent',  'bloodmoon', 'fa-moon'],
      ['Tunnel',     'sbSpawn',  'tunnel',    'fa-archway'],
      ['Gate',       'sbSpawn',  'gate',      'fa-torii-gate'],
      ['Boss',       'sbSpawn',  'boss',      'fa-skull-crossbones'],
      ['Portal',     'sbSpawn',  'portal',    'fa-ring']
    ];
    const btns = items.map(([lbl, act, arg, ic]) =>
      `<button type="button" class="seg-b" data-f-act="setupPreview" data-f-key="${act}" data-f-arg="${arg}" data-group="setupPreview" data-value="${arg}"><i class="fa-solid ${ic}"></i><span>${lbl}</span></button>`
    ).join('');
    this._appendSection('device', 'vz-sec-setup-preview', `
      <h2 class="h-sec" data-write="scroll">Live atmosphere preview</h2>
      <p class="muted" style="margin-bottom:.6rem;">Preview seasons, sky events, and world set-pieces live behind the glass before you drive.</p>
      <div class="seg wrap">${btns}</div>
    `);
  }

  _appendSection(screenName, id, html) {
    if (document.getElementById(id)) return;
    const stack = document.querySelector(`[data-screen="${screenName}"] .screen-scroll .stack`);
    if (!stack) return;
    const sec = document.createElement('section');
    sec.id = id;
    sec.setAttribute('data-reveal', '');
    sec.className = 'rv rv-in vz-ext-sec';
    sec.innerHTML = html;
    stack.appendChild(sec);
  }

  _mountModeScreen() {
    // 1. Run Twists, Curated Challenge Presets & One-Click Randomizer
    const modesHtml = Object.values(RUN_MODES).map(m =>
      `<button type="button" class="tile mini" data-tilt="card" data-f-act="setRunMode" data-f-arg="${m.key}" data-group="runMode" data-value="${m.key}"><i class="fa-solid ${m.icon}"></i><b>${esc(m.name)}</b><small>${esc(m.note)}</small></button>`
    ).join('');
    const presetsHtml = CHALLENGE_PRESETS.map(p =>
      `<button type="button" class="btn ghost" data-f-act="preset" data-f-arg="${p.key}"><i class="fa-solid ${p.icon}"></i>${esc(p.name)}</button>`
    ).join('');
    const mutHtml = Object.values(MUTATORS).map(m =>
      `<button type="button" class="seg-b" data-f-act="mutator" data-f-arg="${m.key}" data-group="mut_${m.key}" data-value="on" title="${esc(m.note)}"><span>${esc(m.name)}</span><small>×${m.mul}</small></button>`
    ).join('');

    this._appendSection('mode', 'vz-sec-runmodes', `
      <h2 class="h-sec">Run Modes &amp; Twists</h2>
      <div class="row" style="margin-top:0;margin-bottom:.7rem;">
        <button type="button" class="btn primary" data-f-act="randomizeAll"><i class="fa-solid fa-dice"></i>Randomize Everything</button>
        <button type="button" class="btn ghost" data-f-act="dailyPlaylist"><i class="fa-solid fa-route"></i>Daily 3-Biome Tour</button>
        <button type="button" class="btn ghost" data-f-act="screensaver"><i class="fa-solid fa-tv"></i>Zen Screensaver</button>
        <button type="button" class="btn ghost" data-f-act="tournament"><i class="fa-solid fa-robot"></i>AI Bot Tournament</button>
      </div>
      <div class="grid cards sm">${modesHtml}</div>
      <h3 class="h-sub">Curated Challenge Presets</h3>
      <div class="row">${presetsHtml}</div>
      <h3 class="h-sub">Run Modifiers &amp; Risk Toggles</h3>
      <div class="seg wrap">${mutHtml}
        <button type="button" class="seg-b" data-f-act="toggleTwoWay" data-group="twoWay" data-value="on"><span>2-Way Traffic</span><small>L/R lanes ×1.45</small></button>
        <button type="button" class="seg-b" data-f-act="toggleMirror" data-group="mirror" data-value="on"><span>Mirror-World</span><small>L/R flip</small></button>
        <button type="button" class="seg-b" data-f-act="toggleFastEsc" data-group="fastEsc" data-value="on"><span>Fast Escalation</span><small>2× ramp</small></button>
      </div>
    `);

    // 2. Trophy Shelf, Weekly Community Target, Hot-Seat Leaderboard, Ghost & Wave Editor
    this._appendSection('mode', 'vz-sec-social', `
      <div class="two-col">
        <div>
          <h2 class="h-sec">Trophy Shelf &amp; Weekly Target</h2>
          <p class="muted" id="vz-weekly-target">Weekly Target: 0 / 50 km</p>
          <div class="bar" style="margin:.4rem 0 .8rem;"><i id="vz-weekly-bar" style="--k:0"></i></div>
          <ul class="list" id="vz-weekly-list"></ul>
          <h3 class="h-sub">Relic Room</h3>
          <div class="badges" id="vz-trophy-grid"></div>
        </div>
        <div>
          <h2 class="h-sec">Local Top-10 Leaderboard</h2>
          <ul class="list" id="vz-lb-list"></ul>
          <h3 class="h-sub">Ghost Pace Import &amp; Wave Editor</h3>
          <div class="row"><input id="vz-ghost-in" class="field mono" placeholder="Ghost pace: 62,3400" style="flex:1;"><button type="button" class="btn ghost" data-f-act="importGhost">Load Ghost</button></div>
          <div class="row"><input id="vz-wave-in" class="field mono" placeholder="Wave seed: VZW-BRLGC" style="flex:1;"><button type="button" class="btn ghost" data-f-act="applyWave">Set Wave</button></div>
        </div>
      </div>
    `);
  }

  _mountGarageScreen() {
    const plates = Object.values(PLATE_STYLES).map(p => `<button type="button" class="seg-b" data-f-act="custOpt" data-f-key="plateStyle" data-f-arg="${p.key}" data-group="cust_plateStyle" data-value="${p.key}">${esc(p.name)}</button>`).join('');
    const tints = Object.values(HEADLIGHT_TINTS).map(p => `<button type="button" class="seg-b" data-f-act="custOpt" data-f-key="headTint" data-f-arg="${p.key}" data-group="cust_headTint" data-value="${p.key}">${esc(p.name)}</button>`).join('');
    const engines = Object.values(ENGINE_PROFILES).map(p => `<button type="button" class="seg-b" data-f-act="custOpt" data-f-key="engineProfile" data-f-arg="${p.key}" data-group="cust_engineProfile" data-value="${p.key}">${esc(p.name)}</button>`).join('');
    const speedos = Object.values(SPEEDO_SKINS).map(p => `<button type="button" class="seg-b" data-f-act="custOpt" data-f-key="speedoSkin" data-f-arg="${p.key}" data-group="cust_speedoSkin" data-value="${p.key}">${esc(p.name)}</button>`).join('');
    const scenes = Object.values(SHOWROOM_SCENES).map(p => `<button type="button" class="seg-b" data-f-act="custOpt" data-f-key="showroomScene" data-f-arg="${p.key}" data-group="cust_showroomScene" data-value="${p.key}">${esc(p.name)}</button>`).join('');

    this._appendSection('garage', 'vz-sec-garage-ext', `
      <h2 class="h-sec">Studio Identity, Decals &amp; Audio Tuning</h2>
      <div class="row" style="margin-top:0;margin-bottom:.7rem;">
        <button type="button" class="btn ghost" data-f-act="randBuild"><i class="fa-solid fa-wand-magic-sparkles"></i>Randomize Build</button>
        <button type="button" class="btn ghost" data-f-act="matchPalette"><i class="fa-solid fa-palette"></i>Match World Palette</button>
        <button type="button" class="btn ghost" data-f-act="toggleSrDay"><i class="fa-solid fa-sun"></i>Showroom Day/Night</button>
      </div>
      <h3 class="h-sub">Named Quick-Swap Loadouts</h3>
      <div class="row">
        ${['Speed', 'Defense', 'Zen'].map(n => `<button type="button" class="btn-s" data-f-act="loadPreset" data-f-arg="${n}">Load ${n}</button><button type="button" class="btn-s" data-f-act="savePreset" data-f-arg="${n}" title="Save current build to ${n}">Save</button>`).join('')}
      </div>
      <h3 class="h-sub">Showroom Backdrop Scene</h3>
      <div class="seg wrap">${scenes}</div>
      <h3 class="h-sub">Apex Trims &amp; Custom Decal Builder</h3>
      <div class="seg wrap">
        <button type="button" class="seg-b" data-f-act="custOpt" data-f-key="apexTrim" data-f-arg="none" data-group="cust_apexTrim" data-value="none">Clean</button>
        <button type="button" class="seg-b" data-f-act="custOpt" data-f-key="apexTrim" data-f-arg="winglets" data-group="cust_apexTrim" data-value="winglets">Aero Winglets</button>
        <button type="button" class="seg-b" data-f-act="custOpt" data-f-key="apexTrim" data-f-arg="dualtip" data-group="cust_apexTrim" data-value="dualtip">Quad Exhaust</button>
        <button type="button" class="seg-b" data-f-act="custOpt" data-f-key="apexTrim" data-f-arg="tint" data-group="cust_apexTrim" data-value="tint">Visor Strip</button>
      </div>
      <div class="row">
        <div class="seg sm">
          <button type="button" class="seg-b" data-f-act="custOpt" data-f-key="decalStyle" data-f-arg="none" data-group="cust_decalStyle" data-value="none">No Decal</button>
          <button type="button" class="seg-b" data-f-act="custOpt" data-f-key="decalStyle" data-f-arg="stripe" data-group="cust_decalStyle" data-value="stripe">Stripes</button>
          <button type="button" class="seg-b" data-f-act="custOpt" data-f-key="decalStyle" data-f-arg="chevron" data-group="cust_decalStyle" data-value="chevron">Chevron</button>
          <button type="button" class="seg-b" data-f-act="custOpt" data-f-key="decalStyle" data-f-arg="number" data-group="cust_decalStyle" data-value="number">Race #</button>
        </div>
        <input id="vz-decal-num" class="field mono" maxlength="2" value="07" style="width:4.5rem;" aria-label="Racing number">
      </div>
      <h3 class="h-sub">License Plate Style &amp; Headlight Tint</h3>
      <div class="seg wrap">${plates}</div>
      <div class="seg wrap" style="margin-top:.45rem;">${tints}</div>
      <h3 class="h-sub">Engine Exhaust Profile &amp; Horn Pitch</h3>
      <div class="seg wrap">${engines}</div>
      <label class="rng">Horn Pitch<input type="range" id="vz-horn-pitch" min="0.7" max="1.4" step="0.05" value="1"></label>
      <h3 class="h-sub">Dashboard Speedometer Skin</h3>
      <div class="seg wrap">${speedos}</div>
      <h3 class="h-sub">Side-by-Side Vehicle Comparison Studio</h3>
      <div id="vz-cmp-studio" class="cmp-studio">
        <div class="cmp-pickers">
          <div class="cmp-picker-col">
            <small class="cmp-lbl">Slot A</small>
            <div id="vz-cmp-pills-a" class="seg wrap cmp-pills"></div>
          </div>
          <div class="cmp-picker-col">
            <small class="cmp-lbl">Slot B</small>
            <div id="vz-cmp-pills-b" class="seg wrap cmp-pills"></div>
          </div>
        </div>
        <div id="vz-cmp-cards" class="cmp-cards"></div>
      </div>
    `);
  }

  _mountSettingsAndPause() {
    const gears = Object.values(GEAR_TRIMS).map(g => `<button type="button" class="seg-b" data-f-act="setGear" data-f-arg="${g.key}" data-group="gearTrim" data-value="${g.key}">${esc(g.name)}</button>`).join('');
    const buildExtHtml = () => `
      <h2 class="h-sec" data-write="scroll">Gamer Identity &amp; Nametag</h2>
      ${this._gamerCardHtml(true)}
      <h2 class="h-sec" data-write="scroll" style="margin-top:1.1rem;">Driving Assist, Radio &amp; Accessibility</h2>
      <h3 class="h-sub">Throttle Gear Trim (T)</h3>
      <div class="seg">${gears}</div>
      <button type="button" class="btn ghost wide-b" data-f-act="toggleTwoWay" data-group="twoWay" data-value="on"><i class="fa-solid fa-arrows-up-down"></i>2-Way Traffic Mode (Left Same · Right Oncoming)</button>
      <button type="button" class="btn ghost wide-b" data-f-act="toggleLaneAssist" data-group="laneAssist" data-value="on"><i class="fa-solid fa-arrows-left-right-to-line"></i>Gentle Lane-Snap Assist</button>
      <button type="button" class="btn ghost wide-b" data-f-act="toggleMirror" data-group="mirror" data-value="on"><i class="fa-solid fa-left-right"></i>Mirror-World Flip</button>
      <h3 class="h-sub">Procedural Adaptive Radio</h3>
      <div class="seg wrap">
        <button type="button" class="seg-b" data-f-act="techOpt" data-f-key="radio" data-f-arg="off" data-group="tech_radio" data-value="off">Engine Only</button>
        <button type="button" class="seg-b" data-f-act="techOpt" data-f-key="radio" data-f-arg="lofi" data-group="tech_radio" data-value="lofi">Chill Lo-Fi</button>
        <button type="button" class="seg-b" data-f-act="techOpt" data-f-key="radio" data-f-arg="synth" data-group="tech_radio" data-value="synth">Synthwave</button>
        <button type="button" class="seg-b" data-f-act="techOpt" data-f-key="radio" data-f-arg="rain" data-group="tech_radio" data-value="rain">Ambient Rain</button>
      </div>
      <label class="rng">Music Volume<input type="range" data-range="musicVol" min="0" max="1" step="0.05" value="0.5"></label>
      <h3 class="h-sub">HUD Presets, Touch Layout &amp; Accessibility</h3>
      <div class="seg">
        <button type="button" class="seg-b" data-f-act="techOpt" data-f-key="hudPreset" data-f-arg="minimal" data-group="tech_hudPreset" data-value="minimal">Minimal</button>
        <button type="button" class="seg-b" data-f-act="techOpt" data-f-key="hudPreset" data-f-arg="arcade" data-group="tech_hudPreset" data-value="arcade">Arcade</button>
        <button type="button" class="seg-b" data-f-act="techOpt" data-f-key="hudPreset" data-f-arg="full" data-group="tech_hudPreset" data-value="full">Full</button>
      </div>
      <div class="seg wrap" style="margin-top:.45rem;">
        <button type="button" class="seg-b" data-f-act="techOpt" data-f-key="touchLayout" data-f-arg="right" data-group="tech_touchLayout" data-value="right">Right-Hand</button>
        <button type="button" class="seg-b" data-f-act="techOpt" data-f-key="touchLayout" data-f-arg="left" data-group="tech_touchLayout" data-value="left">Left-Hand</button>
        <button type="button" class="seg-b" data-f-act="techOpt" data-f-key="touchLayout" data-f-arg="compact" data-group="tech_touchLayout" data-value="compact">Compact</button>
        <button type="button" class="seg-b" data-f-act="techOpt" data-f-key="touchLayout" data-f-arg="swipe" data-group="tech_touchLayout" data-value="swipe">Swipe-Only</button>
      </div>
      <label class="rng">Touch Button Opacity<input type="range" data-range="touchOpacity" min="0.35" max="1" step="0.05" value="0.9"></label>
      <button type="button" class="btn ghost wide-b" data-f-act="techToggle" data-f-key="colorblind" data-group="tech_colorblind" data-value="true"><i class="fa-solid fa-eye"></i>Colorblind Shapes</button>
      <button type="button" class="btn ghost wide-b" data-f-act="techToggle" data-f-key="highContrast" data-group="tech_highContrast" data-value="true"><i class="fa-solid fa-circle-half-stroke"></i>High-Contrast HUD</button>
      <button type="button" class="btn ghost wide-b" data-f-act="techToggle" data-f-key="reduceMotion" data-group="tech_reduceMotion" data-value="true"><i class="fa-solid fa-shield"></i>Reduce Shake &amp; Flashes</button>
      <button type="button" class="btn ghost wide-b" data-f-act="techToggle" data-f-key="canopyFrame" data-group="tech_canopyFrame" data-value="true"><i class="fa-solid fa-window-maximize"></i>Cockpit Canopy Struts</button>
      <button type="button" class="btn ghost wide-b" data-f-act="techToggle" data-f-key="lowBattery" data-group="tech_lowBattery" data-value="true"><i class="fa-solid fa-battery-quarter"></i>Low-Battery 30 FPS Dim Mode</button>
      <h3 class="h-sub">Data, Replay &amp; Controls</h3>
      <div class="row">
        <button type="button" class="btn-s" data-f-act="showLegend"><i class="fa-solid fa-circle-question"></i>Controls (?)</button>
        <button type="button" class="btn-s" data-f-act="slowMoReplay"><i class="fa-solid fa-film"></i>Slow-Mo Replay</button>
        <button type="button" class="btn-s" data-f-act="shareCard"><i class="fa-solid fa-id-card"></i>Replay Card</button>
        <button type="button" class="btn-s" data-f-act="exportSave"><i class="fa-solid fa-download"></i>Backup JSON</button>
        <button type="button" class="btn-s" data-f-act="exportCSV"><i class="fa-solid fa-file-csv"></i>Career CSV</button>
        <button type="button" class="btn-s" data-f-act="copyDebug"><i class="fa-solid fa-bug"></i>Debug Info</button>
        <button type="button" class="btn-s" data-f-act="resetDefaults"><i class="fa-solid fa-rotate-left"></i>Reset Defaults</button>
      </div>
    `;
    this._appendSection('settings', 'vz-sec-settings-ext', buildExtHtml());
    this._appendSection('pause', 'vz-sec-pause-ext', buildExtHtml());
    this._appendSection('mode', 'vz-sec-mode-optics', `
      <div class="ph-row" style="align-items:center;margin-bottom:.5rem;">
        <h2 class="h-sec" data-write="scroll" style="margin:0;">Display, Optics &amp; Controls</h2>
        <button type="button" class="btn ghost" data-action="openSettings"><i class="fa-solid fa-gear"></i>All Settings</button>
      </div>
      <div class="two-col">
        <div>
          <label class="rng">Camera FOV <b class="mono" data-bind="valFov">54°</b><input type="range" data-range="fov" min="44" max="78" step="1" value="54"></label>
          <label class="rng">HUD Scale <b class="mono" data-bind="valHud">100%</b><input type="range" data-range="hudScale" min="0.8" max="1.2" step="0.02" value="1"></label>
        </div>
        <div>
          <label class="rng">Glass Blur <b class="mono" data-bind="valBlur">0%</b><input type="range" data-range="blur" min="0" max="2" step="0.05" value="0"></label>
          <label class="rng">Contrast <b class="mono" data-bind="valContrast">100%</b><input type="range" data-range="contrast" min="0.75" max="1.45" step="0.02" value="1"></label>
        </div>
      </div>
    `);
    if (this.g.ui) {
      document.querySelectorAll('#vz-sec-mode-optics [data-bind], #vz-sec-settings-ext [data-bind]').forEach(el => {
        const k = el.dataset.bind;
        (this.g.ui.binds[k] = this.g.ui.binds[k] || []).push(el);
      });
      this.g.ui._syncRanges && this.g.ui._syncRanges();
    }
    if (this.g.ui && this.g.ui.fx && this.g.ui.fx.text) this.g.ui.fx.text.prepareAll(document);
  }

  _mountGameOverScreen() {
    this._appendSection('gameover', 'vz-sec-go-ext', `
      <h2 class="h-sec">Telemetry Sparkline &amp; Highlights</h2>
      <canvas id="vz-sparkline" width="320" height="72" style="width:100%;height:4.5rem;border-radius:.8rem;border:1px solid var(--stroke);"></canvas>
      <small class="muted">Blue = Speed · Gold = Combo Peaks</small>
      <div class="row" style="margin-top:.6rem;">
        <button type="button" class="btn ghost" data-f-act="slowMoReplay"><i class="fa-solid fa-film"></i>0.5× Highlight</button>
        <button type="button" class="btn ghost" data-f-act="shareCard"><i class="fa-solid fa-id-card"></i>Download Replay Card</button>
      </div>
    `);
  }

  _mountTouchExtra() {
    const mid = document.querySelector('#touch .tc-mid');
    if (mid && !document.getElementById('vz-tb-sig')) {
      const btn = document.createElement('button');
      btn.id = 'vz-tb-sig';
      btn.type = 'button';
      btn.className = 'tb s hot';
      btn.setAttribute('aria-label', 'Signature Move (Drift/Roll/Hop)');
      btn.innerHTML = '<i class="fa-solid fa-wind"></i>';
      btn.addEventListener('pointerdown', e => { e.preventDefault(); this.f.combat.triggerSignatureMove(); });
      mid.appendChild(btn);
    }
  }

  _bindEvents() {
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-f-act]');
      if (!btn) return;
      const act = btn.dataset.fAct, arg = btn.dataset.fArg, key = btn.dataset.fKey;
      const f = this.f;
      if (act === 'setupPreview') { f.runModes._sandboxAction(key, arg); this.g.ui.setActive('setupPreview', arg); }
      else if (act === 'setRunMode') f.runModes.setRunMode(arg);
      else if (act === 'preset') f.runModes.applyPreset(arg);
      else if (act === 'randomizeAll') f.runModes.randomizeEverything();
      else if (act === 'toggleTwoWay') f.runModes.setTwoWay(!f.runModes.twoWay);
      else if (act === 'toggleMirror') f.runModes.setMirror(!f.runModes.mirror);
      else if (act === 'toggleFastEsc') f.runModes.setFastEscalation(!f.runModes.fastEsc);
      else if (act === 'mutator') f.progression.toggleMutator(arg);
      else if (act === 'dailyPlaylist') f.progression.launchDailyPlaylist();
      else if (act === 'screensaver') f.progression.toggleScreensaver();
      else if (act === 'tournament') f.progression.launchSpectatorTournament();
      else if (act === 'importGhost') f.progression.importGhostSeed(document.getElementById('vz-ghost-in')?.value);
      else if (act === 'applyWave') f.progression.applyWaveCode(document.getElementById('vz-wave-in')?.value);
      else if (act === 'custOpt') f.garage.setOption(key, key === 'engineProfile' ? +arg : arg);
      else if (act === 'randBuild') f.garage.randomizeBuild();
      else if (act === 'matchPalette') f.garage.matchWorldPalette();
      else if (act === 'toggleSrDay') f.garage.setOption('showroomDay', !f.garage.cfg.showroomDay);
      else if (act === 'savePreset') f.garage.savePreset(arg);
      else if (act === 'loadPreset') f.garage.loadPreset(arg);
      else if (act === 'setGear') f.combat.setGear(arg);
      else if (act === 'toggleLaneAssist') f.combat.setLaneAssist(!f.combat.laneAssist);
      else if (act === 'techOpt') f.audioPolish.setOpt(key, arg);
      else if (act === 'techToggle') f.audioPolish.setOpt(key, !f.audioPolish.cfg[key]);
      else if (act === 'showLegend') f.audioPolish.toggleLegend(true);
      else if (act === 'slowMoReplay') f.progression.playSlowMoReplay();
      else if (act === 'shareCard') f.progression.exportShareCard();
      else if (act === 'exportSave') f.audioPolish.exportSaveJSON();
      else if (act === 'exportCSV') f.audioPolish.exportCareerCSV();
      else if (act === 'copyDebug') f.audioPolish.copyDebugInfo();
      else if (act === 'resetDefaults') f.audioPolish.resetDefaults();
      else if (act === 'randGamerName') f.identity && f.identity.randomize(true);
      else if (act === 'toggleNametag') f.identity && f.identity.setShowTag(!f.identity.showTag);
      else if (act === 'cmpPickA') { this._cmpA = arg; this._updateCompare(); return; }
      else if (act === 'cmpPickB') { this._cmpB = arg; this._updateCompare(); return; }
      else if (act === 'cmpEquip') {
        const g = this.g, k = g.mode === 'car' ? 'car' : g.mode === 'boat' ? 'boat' : 'balloon';
        g.setGarage({ [k]: arg });
        g.ui && g.ui.refreshStudio && g.ui.refreshStudio();
        g.ui && g.ui.toast && g.ui.toast('Equipped ' + arg, 'fa-check');
      }
      this.refreshAll();
    });

    document.addEventListener('input', e => {
      const inp = e.target && e.target.closest && e.target.closest('[data-gamer-input]');
      if (!inp || !this.f.identity) return;
      const res = this.f.identity.setName(inp.value, true);
      if (res.ok) {
        document.querySelectorAll('[data-gamer-input]').forEach(el => { if (el !== inp) el.value = res.clean; });
      }
    });

    const onInput = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', () => fn(el.value));
    };
    onInput('vz-decal-num', v => this.f.garage.setOption('decalNumber', v.replace(/[^0-9A-Z]/gi, '').slice(0, 2) || '07'));
    onInput('vz-horn-pitch', v => this.f.garage.setOption('hornPitch', parseFloat(v)));

  }

  _updateCompare() {
    const pA = document.getElementById('vz-cmp-pills-a');
    const pB = document.getElementById('vz-cmp-pills-b');
    const cards = document.getElementById('vz-cmp-cards');
    if (!pA || !pB || !cards) return;
    const dict = this.g.mode === 'car' ? CARS : this.g.mode === 'boat' ? BOATS : CRAFTS;
    const keys = Object.keys(dict);
    const curEquip = this.g.vehicleKey();
    if (this._cmpMode !== this.g.mode || !dict[this._cmpA] || !dict[this._cmpB]) {
      this._cmpMode = this.g.mode;
      this._cmpA = dict[curEquip] ? curEquip : keys[0];
      this._cmpB = keys.find(k => k !== this._cmpA) || keys[0];
    }
    pA.innerHTML = keys.map(k => `<button type="button" class="seg-b ${k === this._cmpA ? 'is-active' : ''}" data-f-act="cmpPickA" data-f-arg="${k}"><span>${esc(dict[k].name)}</span></button>`).join('');
    pB.innerHTML = keys.map(k => `<button type="button" class="seg-b ${k === this._cmpB ? 'is-active' : ''}" data-f-act="cmpPickB" data-f-arg="${k}"><span>${esc(dict[k].name)}</span></button>`).join('');

    const A = dict[this._cmpA], B = dict[this._cmpB];
    if (!A || !B) return;
    const deltaBadge = (v1, v2) => {
      const diff = Math.round(((v1 - v2) / Math.max(0.01, v2)) * 100);
      if (Math.abs(diff) < 1) return `<span class="cmp-delta tie">TIE</span>`;
      return `<span class="cmp-delta ${diff > 0 ? 'win' : 'lose'}">${diff > 0 ? '+' : ''}${diff}%</span>`;
    };
    const renderCard = (V, other, tag) => {
      const equipped = V.key === curEquip;
      return `<div class="cmp-card ${equipped ? 'is-eq' : ''}">
        <div class="cmp-head">
          <div><i class="fa-solid ${esc(V.icon)}"></i><b>${esc(V.name)}</b><small>${esc(V.klass)}</small></div>
          <span class="chip-s">${tag}</span>
        </div>
        <div class="cmp-bars">
          <div class="cmp-bar-row"><span>Speed</span><span class="bar"><i style="--k:${V.bars.speed}"></i></span><b>${esc(V.speed)}</b>${deltaBadge(V.bars.speed, other.bars.speed)}</div>
          <div class="cmp-bar-row"><span>Handling</span><span class="bar"><i style="--k:${V.bars.handling}"></i></span><b>${esc(V.handling)}</b>${deltaBadge(V.bars.handling, other.bars.handling)}</div>
          <div class="cmp-bar-row"><span>Accel</span><span class="bar"><i style="--k:${V.bars.accel}"></i></span><b>${esc(V.power)}</b>${deltaBadge(V.bars.accel, other.bars.accel)}</div>
        </div>
        <div class="cmp-perk"><i class="fa-solid fa-star"></i><span>${esc(V.perk)}</span></div>
        <button type="button" class="btn ${equipped ? 'ghost is-active' : 'primary'} cmp-equip" data-f-act="cmpEquip" data-f-arg="${V.key}" ${equipped ? 'disabled' : ''}>
          <i class="fa-solid ${equipped ? 'fa-check' : 'fa-wrench'}"></i><span>${equipped ? 'Equipped' : 'Equip ' + esc(V.name)}</span>
        </button>
      </div>`;
    };
    cards.innerHTML = renderCard(A, B, 'A') + renderCard(B, A, 'B');
  }

  refreshAll() {
    const f = this.f, ui = this.g.ui;
    if (!ui) return;
    ui.setActive('runMode', f.runModes.active);
    ui.setActive('twoWay', (f.runModes.twoWay || f.runModes.active === 'twoway') ? 'on' : 'off');
    ui.setActive('mirror', f.runModes.mirror ? 'on' : 'off');
    ui.setActive('fastEsc', f.runModes.fastEsc ? 'on' : 'off');
    ui.setActive('gearTrim', f.combat.gear);
    ui.setActive('laneAssist', f.combat.laneAssist ? 'on' : 'off');
    Object.keys(f.progression.mutators).forEach(k => ui.setActive('mut_' + k, f.progression.mutators[k] ? 'on' : 'off'));
    Object.keys(f.garage.cfg).forEach(k => ui.setActive('cust_' + k, String(f.garage.cfg[k])));
    Object.keys(f.audioPolish.cfg).forEach(k => ui.setActive('tech_' + k, String(f.audioPolish.cfg[k])));

    // Weekly target & contracts
    const pd = f.progression.data;
    const wt = document.getElementById('vz-weekly-target');
    const wb = document.getElementById('vz-weekly-bar');
    if (wt) wt.textContent = `Weekly Community Target: ${pd.weeklyKm.toFixed(1)} / 50 km · Login Streak: ${pd.streakDays}d`;
    if (wb) wb.style.setProperty('--k', String(Math.min(1, pd.weeklyKm / 50)));
    const wl = document.getElementById('vz-weekly-list');
    if (wl && pd.weeklyContracts) {
      wl.innerHTML = pd.weeklyContracts.map(c => `<li class="${c.done ? 'done' : ''}"><span>${esc(c.label)}</span><b>${Math.min(c.have, c.target)}/${c.target}</b><i class="fa-solid fa-gem"></i>${c.reward}</li>`).join('');
    }
    // Trophy Shelf
    const tg = document.getElementById('vz-trophy-grid');
    if (tg) {
      tg.innerHTML = TROPHIES.map(t => {
        const got = pd.trophies.includes(t.id);
        return `<span class="badge ${got ? 'gold' : ''}" title="${esc(t.desc)}" style="opacity:${got ? 1 : 0.42}"><i class="fa-solid ${t.icon}"></i>${esc(t.name)}</span>`;
      }).join('');
    }
    // Hot-Seat Leaderboard (stamped with player Gamer Name)
    const lb = document.getElementById('vz-lb-list');
    if (lb) {
      lb.innerHTML = pd.leaderboard.length
        ? pd.leaderboard.slice(0, 10).map((r, i) => `<li><b>#${i + 1}</b><span>${r.gamer ? `<b>@${esc(r.gamer)}</b> · ` : ''}${esc(r.veh)} · ${esc(r.biome)}</span><b>${r.score.toLocaleString()}</b></li>`).join('')
        : '<li><span class="muted">Complete a run to post your first local score!</span></li>';
    }
    if (f.identity) f.identity.syncUI();
    // Sparkline on Game Over
    const sp = document.getElementById('vz-sparkline');
    if (sp) f.progression.renderPostRunSparkline(sp);
    this._updateCompare();
  }
}
