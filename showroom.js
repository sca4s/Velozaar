/**
 * =====================================================================
 * VELOZAAR · showroom.js
 * The garage / dock / hangar 360° test chamber.
 * Fixed framing: generous full-size vehicle scaling (excludes headlight
 * beams from bounds), uncut circular turntable pedestal with generous
 * margin, drag-to-orbit with inertia, wheel/pinch zoom, angle presets
 * (3/4, Front, Side, Top, Spin), 4 lighting/acoustics presets, test horn
 * & blaster, and wind-tunnel dyno airflow overlay.
 * =====================================================================
 */
import { rngFrom } from './textures.js';
const THREE = window.THREE;
const KIND = { car: 'car', balloon: 'balloon', boat: 'boat' };

const PRESETS = {
  midnight: { name: 'Midnight', key: 0xd8e6ff, keyI: 1.05, hemi: [0x9bb6f0, 0x162038, 0.72], rim: [0x39d7ff, 0xff9b3d], bg: 'radial-gradient(115% 88% at 50% 82%, #192642 0%, #090d18 68%)', echo: 0 },
  neon:     { name: 'Neon',     key: 0xa79bff, keyI: 0.9,  hemi: [0x7868e8, 0x0d0920, 0.65], rim: [0x2fe8ff, 0xff5a8a], bg: 'radial-gradient(115% 88% at 50% 82%, #24165c 0%, #070411 70%)', echo: 0.8 },
  rain:     { name: 'Rain',     key: 0xffd194, keyI: 1.1,  hemi: [0x7a96b8, 0x101724, 0.62], rim: [0xffb35c, 0x6fa8ff], bg: 'radial-gradient(115% 88% at 50% 82%, #1e2a3c 0%, #070b12 70%)', echo: 0.2 },
  aqueduct: { name: 'Stone',    key: 0xffe4b8, keyI: 1.0,  hemi: [0xb4a790, 0x1c150e, 0.68], rim: [0xffb35c, 0xffd27a], bg: 'radial-gradient(115% 88% at 50% 82%, #33281c 0%, #0b0806 70%)', echo: 1 }
};

export class Showroom {
  constructor(game, box) {
    this.g = game; this.box = box; this.ready = false; this.visible = false;
    this.yaw = 0.66; this.targetYaw = 0.66; this.pitch = 0.22; this.targetPitch = 0.22;
    this.vel = 0.28; this.autoSpin = true;
    this.zoom = 1; this.targetZoom = 1; this.drag = false; this.dyno = false; this.preset = 'midnight';
    this.rig = null; this.flash = 0; this.time = 0; this.baseY = 0;
  }

  _init() {
    if (this.ready || !this.box) return;
    const g = this.g, canvas = document.createElement('canvas');
    canvas.className = 'showroom-canvas';
    this.box.appendChild(canvas);
    this.canvas = canvas;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    if (THREE.ACESFilmicToneMapping !== undefined) { this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.14; }
    if (THREE.sRGBEncoding !== undefined) this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, g.dev.mobile ? 1.75 : 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1.5, 0.3, 90);

    this.hemi = new THREE.HemisphereLight(0x9bb6f0, 0x162038, 0.72);
    this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xd8e6ff, 1.05);
    this.key.position.set(5, 9, 7);
    this.scene.add(this.key);
    this.rim1 = new THREE.PointLight(0x39d7ff, 1.15, 24, 1.8);
    this.rim1.position.set(-5.8, 3.2, -4.2);
    this.rim2 = new THREE.PointLight(0xff9b3d, 0.95, 24, 1.8);
    this.rim2.position.set(5.8, 2.6, -4.8);
    this.fill = new THREE.PointLight(0xffffff, 0.55, 20, 2);
    this.fill.position.set(0, 3.4, 6.2);
    this.scene.add(this.rim1, this.rim2, this.fill);

    /* Turntable pedestal — compact, crisp radius so full lower rim always sits inside viewport */
    const rc = g.riderColor();
    this.stage = new THREE.Group();
    this.scene.add(this.stage);
    this.disc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.85, 4.05, 0.24, 48),
      new THREE.MeshPhongMaterial({ color: 0x141925, specular: 0x6b7790, shininess: 72 })
    );
    this.disc.position.y = -0.14;
    this.stage.add(this.disc);

    this.ringMat = new THREE.MeshBasicMaterial({ color: rc });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(3.92, 0.055, 8, 64), this.ringMat);
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = 0.0;
    this.stage.add(this.ring);

    this.glowMat = new THREE.MeshBasicMaterial({
      map: g.world.tex('glow'), color: rc, transparent: true, opacity: 0.48,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    this.floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 10.5), this.glowMat);
    this.floorGlow.rotation.x = -Math.PI / 2;
    this.floorGlow.position.y = 0.015;
    this.stage.add(this.floorGlow);

    /* Studio dust motes + dyno airflow streamlines */
    const R = rngFrom(3), N = 56, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = (R() - 0.5) * 8; pos[i * 3 + 1] = R() * 4; pos[i * 3 + 2] = (R() - 0.5) * 8; }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.06, color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false, map: g.world.tex('dot') }));
    this.scene.add(this.dust);
    this.dustPos = pos;

    const SN = 90, sp = new Float32Array(SN * 3);
    this.sph = new Float32Array(SN);
    for (let i = 0; i < SN; i++) { sp[i * 3] = (R() - 0.5) * 3.4; sp[i * 3 + 1] = 0.35 + R() * 2.1; sp[i * 3 + 2] = -5.5 + R() * 11; this.sph[i] = R() * 6; }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.streak = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.13, color: rc, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, map: g.world.tex('spark') }));
    this.streak.visible = false;
    this.scene.add(this.streak);
    this.streakPos = sp;

    /* Test-fire plasma bolt */
    this.bolt = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0x39d7ff }));
    this.bolt.scale.set(1, 1, 3.5);
    this.bolt.visible = false;
    this.scene.add(this.bolt);
    this.boltZ = 0;

    /* Natural direct-manipulation orbit + pinch/wheel zoom (non-inverted) */
    const el = this.canvas;
    const activePtrs = new Map();
    let pinchDist = 0;
    const pairDist = () => {
      const pts = Array.from(activePtrs.values());
      return pts.length >= 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    };
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.autoSpin = false;
      this.vel = 0;
      if (activePtrs.size === 1) {
        this.drag = true;
      } else if (activePtrs.size === 2) {
        this.drag = false;
        pinchDist = pairDist();
      }
      try { el.setPointerCapture(e.pointerId); } catch (x) {}
    });
    el.addEventListener('pointermove', e => {
      const prev = activePtrs.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      prev.x = e.clientX; prev.y = e.clientY;
      if (activePtrs.size === 2) {
        const d = pairDist();
        if (pinchDist > 4 && d > 4) {
          this.targetZoom = Math.max(0.75, Math.min(1.6, this.targetZoom * (d / pinchDist)));
        }
        pinchDist = d;
        return;
      }
      if (!this.drag || activePtrs.size !== 1) return;
      // Direct manipulation: drag right -> car turns right (camera orbits left); drag up -> look higher/under
      this.targetYaw -= dx * 0.0085;
      this.targetPitch = Math.max(0.06, Math.min(1.08, this.targetPitch + dy * 0.006));
      this.vel = Math.max(-6, Math.min(6, -dx * 0.0085 * 50));
    });
    const up = e => {
      activePtrs.delete(e.pointerId);
      if (activePtrs.size < 2) pinchDist = 0;
      if (activePtrs.size === 0) this.drag = false;
      else if (activePtrs.size === 1) this.drag = true;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('wheel', e => {
      e.preventDefault();
      this.targetZoom = Math.max(0.75, Math.min(1.6, this.targetZoom * (1 - e.deltaY * 0.0008)));
    }, { passive: false });

    this.ready = true;
    this.setPreset(this.preset);
    this.resize();
  }

  show() { this._init(); this.visible = true; this.box.classList.add('is-live'); this.refresh(); this.resize(); }
  hide() { this.visible = false; this.box.classList.remove('is-live'); }

  resize() {
    if (!this.ready || !this.box) return;
    const w = Math.max(260, this.box.clientWidth || 440);
    const h = Math.max(220, this.box.clientHeight || 300);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Rebuild the showroom vehicle cleanly sized for the pedestal (ignoring long headlight beam meshes) */
  refresh() {
    if (!this.ready) return;
    const g = this.g, gr = g.prefs.garage, mode = g.mode;
    if (this.rig) { this.scene.remove(this.rig.root); this.rig.dispose(); this.rig = null; }
    const key = g.vehicleKey();
    this.rig = g.kit.buildRig(KIND[mode], key, g.paintHexes(), gr.finish, gr.glow);
    this.rig.setBeam(gr.beam);
    /* Hide long 46-unit road headlight shafts in the turntable so the car body fills the showcase cleanly */
    if (this.rig.beams) this.rig.beams.forEach(b => { b.visible = false; });
    if (this.rig.pool) this.rig.pool.visible = false;
    if (this.rig.hiLight) this.rig.hiLight.intensity = 0;
    if (this.rig.hiFarLight) this.rig.hiFarLight.intensity = 0;

    this.scene.add(this.rig.root);

    /* Compute tight chassis-only bounding box (excluding beam/sprite extras) */
    const box = new THREE.Box3();
    Object.values(this.rig.meshes).forEach(m => box.expandByObject(m));
    this.rig.wheels.forEach(w => box.expandByObject(w.mesh));
    const sz = new THREE.Vector3(), cen = new THREE.Vector3();
    box.getSize(sz);
    box.getCenter(cen);
    const span = Math.max(sz.x, sz.y * (mode === 'balloon' ? 1.05 : 1.35), sz.z, 2.2);
    const target = mode === 'balloon' ? 5.2 : 5.95;
    const sc = Math.max(0.52, Math.min(1.52, target / span));

    this.size = this.rig.spec.size || [2.4, 4.6];
    this.rig.root.scale.setScalar(sc);
    this.baseY = mode === 'balloon' ? 0.35 : 0.04;
    this.rig.root.position.set(-cen.x * sc, -box.min.y * sc + this.baseY, -cen.z * sc);

    this.ringMat.color.setHex(g.riderColor());
    this.glowMat.color.setHex(g.riderColor());
    this.streak.material.color.setHex(g.riderColor());
    this.setLights(true);
  }

  setAngle(yaw, pitch) {
    this.autoSpin = false;
    this.vel = 0;
    this.targetYaw = yaw;
    this.targetPitch = pitch;
  }

  toggleSpin() {
    this.autoSpin = !this.autoSpin;
    if (this.autoSpin) this.vel = 0.28;
  }

  setLights() { if (this.rig && this.rig.setEnvLevel) this.rig.setEnvLevel(0.62); }

  setPreset(name) {
    if (!PRESETS[name]) name = 'midnight';
    this.preset = name;
    if (!this.ready) { this.g.ui.setActive && this.g.ui.setActive('preset', name); return; }
    const P = PRESETS[name];
    this.key.color.setHex(P.key); this.key.intensity = P.keyI;
    this.hemi.color.setHex(P.hemi[0]); this.hemi.groundColor.setHex(P.hemi[1]); this.hemi.intensity = P.hemi[2];
    this.rim1.color.setHex(P.rim[0]); this.rim2.color.setHex(P.rim[1]);
    this.box.style.setProperty('--stage-bg', P.bg);
    if (this.g.audio.echoSend && this.g.audio.ctx) {
      this.g.audio.echoSend.gain.setTargetAtTime(P.echo * 0.5, this.g.audio.ctx.currentTime, 0.2);
    }
    this.g.ui.setActive && this.g.ui.setActive('preset', name);
  }

  setDyno(on) {
    this.dyno = !!on;
    if (this.streak) this.streak.visible = this.dyno;
    this.g.ui.setActive && this.g.ui.setActive('dyno', this.dyno ? 'on' : 'off');
  }

  testHorn() {
    const g = this.g;
    g.audio.init();
    g.audio.playHorn(g.mode, g.prefs.hornPreset);
    this.flash = 1;
    if (this.rig && this.rig.setEnvLevel) this.rig.setEnvLevel(1);
    this.g._pulseT = g.time;
  }

  testBlaster() {
    const g = this.g;
    g.audio.init();
    g.audio.playLaserPew();
    this.boltZ = -1.8;
    this.bolt.visible = true;
    this.bolt.position.set(0, 1.05 + (g.mode === 'balloon' ? 1.1 : 0), -1.8);
    this.flash = 0.65;
  }

  render(dt) {
    if (!this.ready || !this.visible || !this.rig) return;
    this.time += dt;
    if (!this.drag) {
      const targetVel = this.autoSpin ? 0.28 : 0;
      this.vel += (targetVel - this.vel) * Math.min(1, dt * 3.2);
      this.targetYaw += this.vel * dt;
    }
    const smoothK = 1 - Math.exp(-14 * dt);
    this.yaw += (this.targetYaw - this.yaw) * smoothK;
    this.pitch += (this.targetPitch - this.pitch) * smoothK;
    this.zoom += (this.targetZoom - this.zoom) * smoothK;

    /* Frame both the full circular pedestal AND the generously scaled vehicle without bottom cutoff */
    const aspect = this.camera.aspect || 1.45;
    const baseDist = aspect < 1.25 ? 10.6 : 9.4;
    const d = baseDist / this.zoom;
    const lookY = this.g.mode === 'balloon' ? 1.65 : 0.85;
    this.camera.position.set(
      Math.sin(this.yaw) * Math.cos(this.pitch) * d,
      lookY + 0.55 + Math.sin(this.pitch) * d,
      Math.cos(this.yaw) * Math.cos(this.pitch) * d
    );
    this.camera.lookAt(0, lookY, 0);

    this.rig.tick(dt, this.time, {
      speed: 10, throttle: 0.2 + this.flash * 0.7, night: 0.75, nitro: 0, brake: 0,
      enclosed: PRESETS[this.preset].echo > 0.5 ? 0.5 : 0, headlights: true
    });
    if (this.rig.hiLight) this.rig.hiLight.intensity = 0;
    if (this.rig.hiFarLight) this.rig.hiFarLight.intensity = 0;

    this.flash = Math.max(0, this.flash - dt * 2);
    this.rim1.intensity = 1.15 + this.flash * 2.2;

    if (this.bolt.visible) {
      this.boltZ -= 70 * dt;
      this.bolt.position.z = this.boltZ;
      if (this.boltZ < -22) this.bolt.visible = false;
    }

    for (let i = 0; i < this.dustPos.length; i += 3) {
      this.dustPos[i + 1] += dt * 0.14;
      if (this.dustPos[i + 1] > 4.2) this.dustPos[i + 1] = 0;
    }
    this.dust.geometry.attributes.position.needsUpdate = true;

    if (this.dyno) {
      const L = this.size[1] * 0.5 + 3;
      for (let i = 0; i < this.sph.length; i++) {
        const k = i * 3;
        let z = this.streakPos[k + 2] + dt * 9;
        if (z > 5.5) z = -5.5;
        this.streakPos[k + 2] = z;
        const x0 = (((i * 37) % 100) / 100 - 0.5) * 3.0, y0 = 0.4 + ((i * 53) % 100) / 100 * 1.9;
        const bump = Math.exp(-Math.pow(z / L * 1.6, 2));
        this.streakPos[k] = x0 * (1 + bump * 0.18);
        this.streakPos[k + 1] = y0 + bump * (0.55 + Math.sin(this.sph[i] + this.time * 3) * 0.04);
      }
      this.streak.geometry.attributes.position.needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() { if (!this.ready) return; this.renderer.dispose(); this.canvas.remove(); this.ready = false; }
}
export { PRESETS as SHOWROOM_PRESETS };
