/**
 * =====================================================================
 * VELOZAAR · features/index.js
 * Non-destructive feature suite orchestrator for Velozaar.
 * Connects all modular feature files cleanly onto Game, World, UI, and Audio
 * without deleting or breaking a single existing feature.
 * =====================================================================
 */
import { SeasonalSkyController } from './seasonal-sky.js';
import { SeasonalFarms } from './seasonal-farms.js';
import { RunModesManager } from './run-modes.js';
import { CombatDrivingManager } from './combat-driving.js';
import { WorldDynamicsManager } from './world-dynamics.js';
import { GarageCustomManager } from './garage-custom.js';
import { ProgressionSocialManager } from './progression-social.js';
import { AudioPolishTechManager } from './audio-polish-tech.js';
import { GamerIdentityManager } from './gamer-identity.js';
import { FeatureUIExtensions } from './ui-extensions.js';

export function attachFeatures(game) {
  if (game.features) return game.features;

  const sky = new SeasonalSkyController(game);
  const farms = new SeasonalFarms(game);
  const runModes = new RunModesManager(game);
  const combat = new CombatDrivingManager(game);
  const worldDyn = new WorldDynamicsManager(game);
  const garage = new GarageCustomManager(game);
  const progression = new ProgressionSocialManager(game);
  const audioPolish = new AudioPolishTechManager(game);
  const identity = new GamerIdentityManager(game);

  const features = { sky, farms, runModes, combat, worldDyn, garage, progression, audioPolish, identity, uiExt: null };
  game.features = features;
  features.uiExt = new FeatureUIExtensions(game, features);

  // --- Non-destructive method wrappers ---

  // 1. Wrap Game.launch
  const origLaunch = game.launch.bind(game);
  game.launch = function (opts) {
    origLaunch(opts);
    sky.reset();
    combat.reset();
    worldDyn.reset();
    runModes.onLaunch();
    progression.onLaunch();
    garage.applyVehicleCosmetics();
    garage.applyAudioTuning();
    garage.startRollout();
    audioPolish.showBiomeCard(game.world.biome ? game.world.biome.name : 'Velozaar', 'LAUNCHING SECTOR');
  };

  // 2. Wrap Game.applyGarage to preserve Apex trims, decals, headlight tint, styled plate & floating nametag
  const origApplyGarage = game.applyGarage.bind(game);
  game.applyGarage = function (force) {
    origApplyGarage(force);
    garage.applyVehicleCosmetics();
    identity.rebuildPlayerTag();
  };

  // 3. Wrap Game.update (hooked cleanly every frame)
  const origUpdate = game.update.bind(game);
  game.update = function (rdt) {
    // Low-Battery 30 FPS cap
    if (audioPolish.cfg.lowBattery) {
      audioPolish._lowBatAcc += rdt;
      if (audioPolish._lowBatAcc < 1 / 30) return;
      rdt = audioPolish._lowBatAcc;
      audioPolish._lowBatAcc = 0;
    }
    origUpdate(rdt);
    const scroll = game.state === 'PLAYING' ? game.speed : game.state === 'GAMEOVER' ? game.crashSpeed : 0;
    const wdt = rdt * (game.slow || 1);
    sky.update(rdt);
    farms.update(wdt, scroll);
    runModes.update(wdt, scroll);
    combat.update(rdt, scroll, game._lastFeatInp);
    worldDyn.update(wdt, scroll);
    garage.update(rdt);
    progression.update(rdt);
    audioPolish.update(rdt);
    identity.update();
  };

  // 4. Wrap Input.read for Mirror-World, Pacifist, No-Nitro, No-Brakes & Sensitivity/Deadzone
  if (game.input && game.input.read) {
    const origRead = game.input.read.bind(game.input);
    game.input.read = function (dt) {
      let inp = origRead(dt);
      if (inp) {
        const dz = audioPolish.cfg.steerDeadzone || 0.04;
        const sens = audioPolish.cfg.steerSens || 1.0;
        if (Math.abs(inp.steer) < dz) inp.steer = 0;
        else inp.steer = Math.max(-1, Math.min(1, inp.steer * sens));
        if (progression.mutators.noBrakes && inp.throttle < 0) inp.throttle = 0;
        inp = runModes.filterInput(inp);
      }
      game._lastFeatInp = inp;
      return inp;
    };
  }

  // 5. Wrap Game.addScore to include Mode, Sky Event & Mutator multipliers (0 in Sandbox)
  const origAddScore = game.addScore.bind(game);
  game.addScore = function (n) {
    const mul = runModes.scoreMultiplier() * sky.scoreMultiplier() * progression.mutatorScoreMul();
    if (mul <= 0) return;
    origAddScore(n * mul);
  };

  // 6. Wrap Game.collectCredit to include Pacifist/Double-Diamond multipliers + Fuel Refill + Haptics
  const origCollect = game.collectCredit.bind(game);
  game.collectCredit = function (n = 1, silent) {
    const mul = runModes.diamondMultiplier() * (progression.mutators.doubleDia ? 2 : 1);
    runModes.refillFuel(12 * n);
    audioPolish.haptic('diamond');
    origCollect(n * mul, silent);
  };

  // 7. Wrap Game.nearMiss
  const origNear = game.nearMiss.bind(game);
  game.nearMiss = function (o, dx) {
    origNear(o, dx);
    combat.onNearMiss(o);
  };

  // 8. Wrap Game.damageObstacle for Elemental Combos, Chain-Reaction & Glass Cannon
  const origDmg = game.damageObstacle.bind(game);
  game.damageObstacle = function (o, dmg, type) {
    const boost = progression.mutators.glassCannon ? dmg * 2 : dmg;
    const res = origDmg(o, boost, type);
    combat.onObstacleDamaged(o, type);
    return res;
  };

  // 9. Wrap Game.playerHit for Sudden-Death & Adaptive Traffic Recovery
  const origHit = game.playerHit.bind(game);
  game.playerHit = function (o, kind) {
    if (runModes.active === 'suddendeath') game.shields = 0;
    const prevS = game.shields;
    origHit(o, kind);
    if (game.shields < prevS) combat.onRecoveryWindow(true);
  };

  // 10. Wrap Game.resume & Game.revive for 1.5s Grace-Period Spawn Shield
  const origResume = game.resume.bind(game);
  game.resume = function () { origResume(); combat.onRecoveryWindow(false); };
  const origRevive = game.revive.bind(game);
  game.revive = function () {
    if (runModes.active === 'suddendeath') {
      game.ui.toast && game.ui.toast('Sudden-Death Rush: Revives disabled!', 'fa-bolt');
      return;
    }
    origRevive();
    combat.onRecoveryWindow(false);
  };

  // 11. Wrap Game.finishRun for Leaderboard, Mastery, Trophies & Sparkline
  const origFinish = game.finishRun.bind(game);
  game.finishRun = function () {
    progression.onRunEnd();
    origFinish();
    features.uiExt.refreshAll();
  };

  // 12. Wrap Game.shake for Reduce Shake/Flash accessibility
  const origShake = game.shake.bind(game);
  game.shake = function (k) {
    origShake(audioPolish.cfg.reduceMotion ? k * 0.2 : k);
  };

  // 13. Wrap Game._onBiome for Biome Entry Title Cards & Morph Gate Pre-Warming
  const origOnBiome = game._onBiome.bind(game);
  game._onBiome = function (key, name, gate) {
    origOnBiome(key, name, gate);
    audioPolish.showBiomeCard(name, gate ? 'MORPH GATE CROSSED' : 'WORLD SELECTED');
    audioPolish.prewarmBiome(key);
  };

  // 14. Wrap Arsenal.hornTap for Horn-Activated World Switches & Haptics
  if (game.arsenal && game.arsenal.hornTap) {
    const origHorn = game.arsenal.hornTap.bind(game.arsenal);
    game.arsenal.hornTap = function () {
      origHorn();
      worldDyn.onHornSwitch();
      audioPolish.haptic('horn');
    };
  }

  // 15. Wrap Encounters._open for Timed Gate Combos, Heat Cooling & Trophies
  if (game.enc && game.enc._open) {
    const origOpen = game.enc._open.bind(game.enc);
    let gatesOpened = 0;
    game.enc._open = function (gt, how) {
      const wasOpen = gt.opening;
      origOpen(gt, how);
      if (!wasOpen && gt.opening) {
        gatesOpened++;
        worldDyn.onGateOpened();
        if (gt.boss) combat.coolHeat();
        if (gatesOpened >= 5) progression.unlockTrophy('gate_chain');
      }
    };
  }

  // 16. Wrap Encounters.startDetour to cool Heat on Secret Archway
  if (game.enc && game.enc.startDetour) {
    const origDetour = game.enc.startDetour.bind(game.enc);
    game.enc.startDetour = function (sec, mul) {
      origDetour(sec, mul);
      combat.coolHeat();
    };
  }

  // 17. Wrap UI.refreshMode / refreshStudio so dynamic lists stay fresh
  if (game.ui) {
    const origRefMode = game.ui.refreshMode && game.ui.refreshMode.bind(game.ui);
    if (origRefMode) game.ui.refreshMode = function () { origRefMode(); features.uiExt.refreshAll(); };
    const origRefStudio = game.ui.refreshStudio && game.ui.refreshStudio.bind(game.ui);
    if (origRefStudio) game.ui.refreshStudio = function () { origRefStudio(); features.uiExt.refreshAll(); };
  }

  // 18. Wrap Game.obstacles.topUp for Adaptive Traffic Ease & Rush Hour Mutator
  if (game.obstacles && game.obstacles.topUp) {
    const origTopUp = game.obstacles.topUp.bind(game.obstacles);
    game.obstacles.topUp = function (mode, want) {
      let adj = want;
      if (progression.mutators.highTraffic) adj = Math.round(adj * 1.45);
      if (runModes.active === 'pacifist') adj = Math.round(adj * 1.15);
      if (combat.easeTrafficT > 0) adj = Math.max(4, Math.round(adj * 0.6));
      origTopUp(mode, adj);
    };
  }

  garage.applyShowroomScene();
  garage.applyAudioTuning();
  return features;
}
