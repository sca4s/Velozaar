/**
 * =====================================================================
 * VELOZAAR · odyssey.js
 * Custom 4-Biome Odyssey Playlist Builder integrated into Checkpoint 2's
 * minimalist Step 2 World screen. Chains 4 chosen biomes across Grand Tour
 * Morph Gates in order.
 * =====================================================================
 */
import { BIOMES, REAL_BIOMES } from './biomes.js';

export const DEFAULT_ODYSSEY = ['cyberdrift', 'desert', 'alpine', 'gothiccastle'];

export class OdysseyBuilder {
  constructor(game, ui) {
    this.g = game;
    this.ui = ui;
    this.activeSlot = 0;
  }

  getPlaylist() {
    const p = this.g.prefs.odysseyPlaylist;
    if (Array.isArray(p) && p.length === 4 && p.every(k => REAL_BIOMES.includes(k))) return p;
    this.g.prefs.odysseyPlaylist = [...DEFAULT_ODYSSEY];
    return this.g.prefs.odysseyPlaylist;
  }

  isEnabled() {
    return Boolean(this.g.prefs.odysseyEnabled);
  }

  setEnabled(on) {
    this.g.prefs.odysseyEnabled = Boolean(on);
    this.syncWorld();
    this.g.save();
    this.render();
  }

  selectSlot(idx) {
    this.activeSlot = ((idx % 4) + 4) % 4;
    if (!this.isEnabled()) this.setEnabled(true);
    else this.render();
  }

  assignBiome(biomeKey) {
    if (!this.isEnabled() || !REAL_BIOMES.includes(biomeKey)) return false;
    const list = this.getPlaylist().slice();
    list[this.activeSlot] = biomeKey;
    this.g.prefs.odysseyPlaylist = list;
    this.activeSlot = (this.activeSlot + 1) % 4;
    this.syncWorld();
    this.g.save();
    this.render();
    this.ui.toast(`Leg ${((this.activeSlot + 3) % 4) + 1}: ${BIOMES[biomeKey].name}`, BIOMES[biomeKey].icon);
    return true;
  }

  shuffle() {
    const pool = REAL_BIOMES.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    this.g.prefs.odysseyPlaylist = pool.slice(0, 4);
    this.g.prefs.odysseyEnabled = true;
    this.syncWorld();
    this.g.save();
    this.render();
    this.ui.toast('Shuffled 4-Biome Odyssey playlist', 'fa-shuffle');
  }

  setList(list) {
    if (Array.isArray(list) && list.length >= 2) {
      const valid = list.filter(k => REAL_BIOMES.includes(k));
      if (valid.length >= 2) {
        while (valid.length < 4) valid.push(valid[valid.length % valid.length]);
        this.g.prefs.odysseyPlaylist = valid.slice(0, 4);
        this.syncWorld();
        this.g.save();
        this.render();
      }
    }
  }

  resetDefault() {
    this.g.prefs.odysseyPlaylist = [...DEFAULT_ODYSSEY];
    this.syncWorld();
    this.g.save();
    this.render();
    this.ui.toast('Restored default 4-Biome Odyssey', 'fa-route');
  }

  syncWorld() {
    if (this.isEnabled()) {
      this.g.world.setOdysseyPlaylist(this.getPlaylist());
      if (this.g.prefs.biome !== 'tour') {
        this.g.prefs.biome = 'tour';
        this.g.world.setBiome('tour', false);
        this.ui.setActive('biome', 'tour');
      }
    } else {
      this.g.world.setOdysseyPlaylist(null);
    }
  }

  render() {
    const on = this.isEnabled();
    const list = this.getPlaylist();
    const box = document.getElementById('odyssey-slots');
    const hint = document.getElementById('odyssey-hint');
    if (this.ui) this.ui.setActive('odyssey', on ? 'on' : 'off');
    if (hint) {
      hint.textContent = on
        ? `Editing Leg ${this.activeSlot + 1} of 4 — click any of the 14 worlds above to assign it.`
        : 'Enable to chain any 4 worlds sequentially through translucent Morph Gates.';
    }
    if (!box) return;
    box.innerHTML = list.map((key, idx) => {
      const b = BIOMES[key] || BIOMES.cyberdrift;
      const editing = on && this.activeSlot === idx;
      return `<button type="button" class="od-slot ${editing ? 'is-active' : ''}" data-action="odysseySlot" data-arg="${idx}">
        <small>LEG ${idx + 1}</small>
        <b><i class="fa-solid ${b.icon}"></i><span>${b.name}</span></b>
      </button>`;
    }).join('');

    /* Subtle highlight on biome tiles that belong to the active Odyssey route */
    const set = on ? new Set(list) : null;
    document.querySelectorAll('[data-group="biome"]').forEach(el => {
      el.classList.toggle('in-odyssey', Boolean(set && set.has(el.dataset.value)));
    });
  }
}
