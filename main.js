/**
 * =====================================================================
 * VELOZAAR · main.js — boot, wiring, legacy aliases
 * © 2026 Sourish Paul (@sca4s / Sou.)
 * =====================================================================
 */
import { AudioEngine } from './audio.js';
import { UI } from './ui.js';
import { initFX } from './cursor-and-fx.js';
import { Game } from './game-engine.js';
import { Showroom } from './showroom.js';
import { attachFeatures } from './features/index.js';

function showFatal(msg) { window.__velozaarBooted && window.__velozaarBooted(); const f = document.getElementById('fatal'); if (f) { f.hidden = false; const m = f.querySelector('[data-bind-msg]'); if (m) m.textContent = msg; } const s = document.getElementById('splash'); if (s) s.remove(); }

async function boot() {
  const t0 = performance.now();
  if (!window.THREE) { showFatal('three.js could not be loaded (check your connection).'); return; }
  const ui = new UI(), audio = new AudioEngine();
  const root = document.body, getAccent = () => getComputedStyle(document.documentElement).getPropertyValue('--a-rgb').trim() || '61,139,255';
  const fx = initFX({ root, getAccent, isFull: () => document.documentElement.dataset.fx === 'full' });
  ui.init(fx);
  let game;
  try { game = new Game({ canvas: document.getElementById('game-canvas'), ui, audio }); }
  catch (e) { console.error(e); showFatal(String(e && e.message || e)); return; }
  ui.attach(game); game.showroom = new Showroom(game, document.getElementById('showroom'));
  attachFeatures(game);

  // original public API names, kept as aliases so nothing that called window.gameApp breaks
  Object.assign(game, {
    toggleUITheme: () => ui.toggleTheme(), setGeotype: k => game.setBiome(k), setSkyTimeMode: m => game.setTimeMode(m), toggleGraphicsQuality: () => game.toggleQuality(), setPreviewAngle: (y, p) => game.showroom && game.showroom.setAngle(y, p), togglePreviewAutoSpin: () => game.showroom && game.showroom.toggleSpin(),
    togglePauseMenu: () => game.togglePause(), restartGame: () => game.restart(), saveAndLeaveToStudio: () => game.saveLeave(), revivePlayer: () => game.revive(), respawnPlayer: () => game.respawn(), toggleDeviceMode: () => game.toggleDevice(), toggleAudioMute: () => game.toggleMute(), cycleCameraView: () => game.cycleCamera()
  });
  window.gameApp = game;

  const cv = document.getElementById('game-canvas');
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (game.state === 'PLAYING') game.pause(); ui.toast('Graphics paused. Resuming when your device is ready…', 'fa-triangle-exclamation'); });
  cv.addEventListener('webglcontextrestored', () => { game.applyDpr(); ui.toast('Graphics restored', 'fa-circle-check'); });
  window.addEventListener('unhandledrejection', e => console.warn('Unhandled:', e.reason));

  game.start();
  const wait = Math.max(0, 750 - (performance.now() - t0)); await new Promise(r => setTimeout(r, wait));
  window.__velozaarBooted && window.__velozaarBooted(); ui.hideSplash(); game.goDevice();
}
boot().catch(e => { console.error(e); showFatal(String(e && e.message || e)); });
