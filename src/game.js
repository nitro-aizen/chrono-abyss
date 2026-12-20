import * as THREE from 'three';
import { AssetManager } from './core/assets.js';
import { MaterialLibrary } from './core/materials.js';
import { PostFX, QUALITY } from './effects/postProcessing.js';
import { ChronoFX } from './effects/chronoEffects.js';
import { AudioSystem } from './systems/audioSystem.js';
import { TimeSystem } from './systems/timeSystem.js';
import { EnemyController } from './enemies/enemyController.js';
import { WorldManager } from './worlds/worldManager.js';
import { PlayerController } from './player/playerController.js';
import { CameraController } from './camera/cameraController.js';
import { MissionSystem } from './systems/missionSystem.js';
import { SaveSystem } from './systems/saveSystem.js';
import { UIManager } from './ui/ui.js';
import { LOCATIONS, LOCATION_BY_ID, NEXT_LOCATION } from './data/locations.js';
import { LORE } from './data/lore.js';
import { SKILLS, SKILL_BY_ID, skillCost, ITEM_DEFS } from './data/skills.js';
import { MISSIONS } from './data/missions.js';
import { EXPLORATION } from './data/exploration.js';
import { normalizeCharacter } from './data/character.js';
import { CharacterCreator } from './ui/characterCreator.js';
import { WorldClock } from './systems/worldClock.js';
import { ChronoExtra } from './systems/chronoExtra.js';
import { PhotoResearch } from './systems/photoResearch.js';
import { VehicleSystem } from './systems/vehicleSystem.js';
import { DialogueSystem } from './systems/dialogueSystem.js';
import { ExplorationSystem } from './systems/explorationSystem.js';

const SETTINGS_KEY = 'chrono_abyss_settings_v2';
const DEFAULT_BINDINGS = { interact: 'KeyE', pulse: 'KeyF', rewind: 'KeyR', record: 'KeyT', phase: 'KeyQ', dodge: 'KeyC', map: 'KeyM', inventory: 'KeyI', missions: 'Tab', pause: 'Escape' , vision: 'KeyV', bridge: 'KeyB', trap: 'KeyG', photo: 'KeyP' };
const DEFAULT_SETTINGS = { quality: 'high', mouseSensitivity: 1.0, fov: 60, master: 0.8, music: 0.65, sfx: 0.85, ambient: 0.8, subtitles: true, difficulty: 'normal', subtitleSize: 'medium', hints: true, bindings: { ...DEFAULT_BINDINGS } };
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

function freshState() {
  const locations = Object.fromEntries(LOCATIONS.map((l) => [l.id, { name: l.name }]));
  return {
    version: 2, currentLocation: 'verdant', unlocked: ['verdant'], discovered: ['verdant'], visited: ['verdant'],
    missions: { main: {}, side: {} }, inventory: { 'Ancient Alloy': 0 }, collected: [], fragments: [], lore: [], skills: {}, skillPoints: 3,
    stats: { health: 100, stamina: 100, chrono: 100, oxygen: 100 }, disabledObjects: {}, flags: {}, photos: [], research: {}, achievements: {}, clock: null, endings: [], playtime: 0, deaths: 0, kills: 0, progress: 0, locations, createdAt: Date.now(), savedAt: 0,
    character: normalizeCharacter(), exploration: {}, upgrades: {}, discoveryLog: [],
  };
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas; this.mode = 'boot'; this.paused = false; this.panelOpen = false; this.transitioning = false; this.locked = false; this.expectUnlock = false;
    this.input = { keys: new Set(), mouseLeft: false, mouseRight: false };
    this.settings = this.loadSettings(); this.slot = 'auto'; this.state = freshState();
    this.attackCd = 0; this.chargeT = 0; this.damageFlash = 0; this.lastDamageTime = -99; this.elapsed = 0; this.currentPrompt = null; this.energyToastT = 0; this.cineShot = null; this.cinemaT = 0; this.cinemaDuration = 1; this.autosaveT = 0; this.deathT = 0; this.ready = false;
    this.characterCreator = new CharacterCreator(this);
  }

  loadSettings() {
    try { const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null'); if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS, bindings: { ...DEFAULT_BINDINGS } }; return { ...DEFAULT_SETTINGS, ...raw, bindings: { ...DEFAULT_BINDINGS, ...(raw.bindings || {}) } }; }
    catch (e) { return { ...DEFAULT_SETTINGS, bindings: { ...DEFAULT_BINDINGS } }; }
  }
  saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch (e) {} }

  async init(progressCb) {
    const renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: true });
    this.renderer = renderer; renderer.setPixelRatio(1); renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(this.settings.fov || 60, window.innerWidth / window.innerHeight, 0.1, 700); this.camera.position.set(0, 8, 55);
    this.assets = new AssetManager(renderer); await this.assets.loadAll(progressCb); this.materials = new MaterialLibrary(this.assets);
    this.postFX = new PostFX(renderer, this.scene, this.camera); this.postFX.setQuality(this.settings.quality); this.chronoFX = new ChronoFX(this.scene);
    this.audio = new AudioSystem(); this.setAudioVolumes(); this.saveSystem = new SaveSystem(); this.missionSystem = new MissionSystem(this); this.enemyController = new EnemyController(this); this.worldManager = new WorldManager(this);
    this.player = new PlayerController(this); this.scene.add(this.player.root); this.cameraController = new CameraController(this.camera, this.canvas, this);
    this.timeSystem = new TimeSystem(this); this.ui = new UIManager(this); this.exploration = new ExplorationSystem(this);
    this.clock = new WorldClock(this); this.chronoExtra = new ChronoExtra(this); this.photoResearch = new PhotoResearch(this); this.vehicle = new VehicleSystem(this); this.dialogue = new DialogueSystem(this);
    this.bindEvents(); this.applyStats();
    // Load a live 3D backdrop for the main menu.
    const world = await this.worldManager.load('verdant'); this.setupWorldAfterLoad(false);
    this.placeMenuScene(); this.audio.setBiome('jungle', false); this.mode = 'menu'; this.ui.showMenu(); this.ui.showHud(false);
    this.ready = true; this._lastT = performance.now();
    this._frame = (now) => { const t = now ?? performance.now(); const dt = Math.min(0.05, Math.max(0.0001, (t - this._lastT) / 1000)); this._lastT = t; requestAnimationFrame(this._frame); try { this.frame(dt); } catch (err) { const key = String(err?.stack || err); if (this._frameErrKey !== key) { this._frameErrKey = key; console.error('Frame error:', err); } } };
    requestAnimationFrame(this._frame);
    if (this.assets.errors.length) console.warn('Some optional assets failed to load:', this.assets.errors);
  }

  setAudioVolumes() { if (this.audio) { this.audio.volumes = { master: this.settings.master, music: this.settings.music, sfx: this.settings.sfx, ambient: this.settings.ambient }; if (this.audio.ready) this.audio.setVolumes(this.audio.volumes); } }

  placeMenuScene() {
    const w = this.world; if (!w) return; const p = this.player; p.root.position.set(2.8, w.heightAt(2.8, 13.5) + 0.08, 13.5); p.yaw = -0.5; p.root.rotation.y = p.yaw; p.visual.scale.set(1, 1, 1); p.pose.rotation.x = 0; p.pose.position.y = 0; p.anim.play('Idle_Loop', 0, 1); this.cameraController.reset(); this.cameraController.cinematic = false;
  }

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------
  toast(title, text, kind = 'info') { this.ui?.toast(title, text, kind); }
  bindEvents() {
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    const releaseInput = () => { this.input.keys.clear(); this.input.mouseLeft = false; this.input.mouseRight = false; if (this.player) this.player.aiming = false; this.timeSystem?.stopRewind(); };
    window.addEventListener('blur', releaseInput);
    window.addEventListener('pagehide', releaseInput);
    document.addEventListener('visibilitychange', () => { if (document.hidden) releaseInput(); });
    window.addEventListener('resize', () => this.onResize());
    this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
    this.canvas.addEventListener('wheel', (e) => { if (this.photoResearch?.active) { e.preventDefault(); this.photoResearch.zoomBy(e.deltaY > 0 ? -0.15 : 0.15); } }, { passive: false });
    window.addEventListener('mouseup', (e) => this.onMouseUp(e));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('click', () => { if (this.mode === 'playing' && !this.paused && !this.panelOpen && !this.transitioning && document.pointerLockElement !== this.canvas) { this.audio.init(); this.requestLock(); } });
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas; this.locked = locked;
      if (!locked) { this.input.mouseLeft = false; this.input.mouseRight = false; if (this.player) this.player.aiming = false; this.chargeT = 0; if (!this.expectUnlock && this.mode === 'playing' && !this.paused && !this.panelOpen && !this.transitioning) this.togglePause(true); }
    });
    document.addEventListener('pointerlockerror', () => { this.locked = false; });
  }
  actionFor(code) { const b = this.settings.bindings; for (const k of Object.keys(b)) if (b[k] === code) return k; return null; }
  onKeyDown(e) {
    if (this.ui?.remapping) return;
    if (this.characterCreator?.open_) { if (e.key === 'Escape') { e.preventDefault(); this.characterCreator.close(); this.characterCreator.onCancel?.(); } return; }
    const code = e.code;
    if (this.mode === 'menu') { if (code === 'Escape' && this.panelOpen && this.ui && !document.getElementById('panel').classList.contains('hidden')) { e.preventDefault(); this.closePanel(); } return; }
    if (this.panelOpen) { if (code === 'Escape') { e.preventDefault(); this.closePanel(); } return; }
    if (this.mode === 'dialogue') { if (code === 'Escape') { e.preventDefault(); this.dialogue.close(); } return; }
    if (this.photoResearch?.active) { if (code === 'Escape' || code === this.actionFor(this.settings.bindings.photo)) { e.preventDefault(); this.photoResearch.exitPhoto(); this.requestLock(); } else if (code === 'Enter') { e.preventDefault(); this.photoResearch.capture(); } return; }
    if (e.key === 'Escape' && (this.paused || this.mode === 'playing')) { e.preventDefault(); if (this.paused) this.resume(); else this.togglePause(true); return; }
    if (this.mode !== 'playing' || this.paused || this.transitioning) return;
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
    this.input.keys.add(code);
    if (e.repeat) return;
    const action = this.actionFor(code); const ts = this.timeSystem;
    if (action === 'interact') { if (this.vehicle.active) this.vehicle.exit(); else this.tryInteract(); }
    else if (action === 'vision') { this.chronoExtra.useVision(); if (this.chronoExtra.visionT > 0) this.state.flags.usedVision = true; }
    else if (action === 'bridge') { this.chronoExtra.useBridge(); if (this.chronoExtra.bridges.length) this.state.flags.usedBridge = true; }
    else if (action === 'trap') { this.chronoExtra.useTrap(); if (this.chronoExtra.traps.length) this.state.flags.usedTrap = true; }
    else if (action === 'photo') this.photoResearch.enterPhoto();
    else if (action === 'pulse') ts.pulse();
    else if (action === 'rewind') ts.startRewind();
    else if (action === 'record') ts.onTDown();
    else if (action === 'phase') ts.togglePhase();
    else if (action === 'dodge') this.player.tryDodge();
    else if (code === 'ControlLeft' || code === 'ControlRight') this.player.toggleCrouch();
    else if (code === 'Space') this.player.requestJump();
    else if (action === 'map') this.openPanel('map');
    else if (action === 'inventory') this.openPanel('inventory');
    else if (action === 'missions') this.openPanel('missions');
  }
  onKeyUp(e) {
    const code = e.code; this.input.keys.delete(code); if (this.ui?.remapping) return; const action = this.actionFor(code);
    if (action === 'record') this.timeSystem.onTUp();
    else if (action === 'rewind') this.timeSystem.stopRewind();
  }
  onMouseDown(e) {
    if (this.photoResearch?.active) { if (e.button === 0) this.photoResearch.capture(); return; }
    if (document.pointerLockElement !== this.canvas || this.mode !== 'playing' || this.paused || this.panelOpen || this.transitioning) return;
    if (e.button === 0) { this.input.mouseLeft = true; this.tryFire(false); }
    else if (e.button === 2) { this.input.mouseRight = true; this.player.aiming = true; this.chargeT = 0; }
  }
  onMouseUp(e) {
    if (e.button === 0) this.input.mouseLeft = false;
    else if (e.button === 2) { const wasAiming = this.input.mouseRight; this.input.mouseRight = false; if (this.player) this.player.aiming = false; if (wasAiming && this.mode === 'playing' && !this.paused && !this.panelOpen && this.locked && this.chargeT >= 0.55) this.tryFire(true); this.chargeT = 0; }
  }
  onResize() { this.renderer.setSize(window.innerWidth, window.innerHeight); this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix(); this.postFX?.resize(); }
  requestLock() { if (this.mode !== 'playing' || this.paused || this.panelOpen || this.transitioning) return; try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  exitLock() { this.expectUnlock = true; try { if (document.pointerLockElement === this.canvas) document.exitPointerLock(); } catch (e) {} setTimeout(() => { this.expectUnlock = false; }, 80); }

  // -------------------------------------------------------------------------
  // State, stats, inventory
  // -------------------------------------------------------------------------
  applyStats() {
    const sk = this.state.skills || {}; const v = (id) => sk[id] || 0;
    this.stats = {
      maxHealth: 100 + 25 * v('vitality'), maxStamina: 100 + 22 * v('endurance'), maxChrono: 100 + 20 * v('chrono') + (this.state.upgrades?.chrono || 0), maxOxygen: 100 + 25 * v('lungs') + (this.state.upgrades?.oxygen || 0),
      moveMul: 1 + 0.08 * v('agility'), detectMul: Math.max(0.35, 1 - 0.16 * v('shadow')), damageMul: 1 + 0.22 * v('resonance'), energyRegen: 5 + 1.5 * v('scanner'),
      pulseRange: 11 + 3 * v('scanner'), recordDuration: 8 + 2 * v('echo'), cloneLinger: 4.2 + 1.5 * v('echo'), rewindTime: 5 + 2 * v('recall'),
    };
    const st = this.state.player || this.state.stats; for (const k of ['health', 'stamina', 'chrono', 'oxygen']) st[k] = Math.min(st[k], this.stats['max' + k[0].toUpperCase() + k.slice(1)]);
  }
  resetVitals(full = true) { const s = this.stats; this.state.player = { health: full ? s.maxHealth : Math.max(1, this.state.player.health), stamina: s.maxStamina, chrono: full ? s.maxChrono : Math.max(30, this.state.player.chrono), oxygen: s.maxOxygen }; }
  grantSkillPoints(n) { this.state.skillPoints = (this.state.skillPoints || 0) + n; }
  upgradeSkill(id) {
    const def = SKILL_BY_ID[id]; if (!def) return false; const lvl = this.state.skills[id] || 0; if (lvl >= def.max) return false; const cost = skillCost(lvl);
    if ((this.state.skillPoints || 0) < cost) { this.toast('NOT ENOUGH SKILL POINTS', `${def.name} needs ${cost} point${cost > 1 ? 's' : ''}.`, 'info'); this.audio.play('puzzleFail'); return false; }
    this.state.skillPoints -= cost; this.state.skills[id] = lvl + 1; this.applyStats(); this.audio.play('pickup'); this.toast('SKILL IMPROVED', `${def.name} — level ${lvl + 1}.`, 'good'); this.autosave(); return true;
  }
  addItem(name, qty = 1, silent = false) {
    this.state.inventory[name] = (this.state.inventory[name] || 0) + qty; const def = ITEM_DEFS[name];
    if (def && def.type !== 'material' && !this.state.collected.includes(name)) this.state.collected.push(name);
    if (!silent) this.toast('ITEM RECOVERED', `${name} × ${qty}`, 'good');
    return qty;
  }
  collectItem(name, opts = {}) {
    this.state.inventory[name] = (this.state.inventory[name] || 0) + 1; const def = ITEM_DEFS[name];
    if (def && def.type !== 'material' && !this.state.collected.includes(name)) this.state.collected.push(name);
    if (opts.fragment) { if (!this.state.fragments.includes(name)) { this.state.fragments.push(name); this.grantSkillPoints(1); } this.toast('CHRONO CORE PIECE RECOVERED', `${name} — ${this.state.fragments.length} of 8 recovered. +1 skill point.`, 'good'); }
    else if (opts.side) this.toast('ITEM RECOVERED', name, 'good');
    this.autosave();
  }
  readLore(loreId, side = true) {
    const l = LORE.find((x) => x.id === loreId); if (!l) return;
    if (!this.state.lore.includes(loreId)) this.state.lore.push(loreId);
    if (!this.state.collected.includes(l.title)) { this.state.collected.push(l.title); this.state.inventory[l.title] = 1; }
    if (side) this.emitEvent('side_lore');
    this.audio.play('interact'); this.autosave();
    this.openPanel('journal', { selected: loreId, from: 'pause', inGame: true });
  }

  // -------------------------------------------------------------------------
  // World lifecycle
  // -------------------------------------------------------------------------
  setupWorldAfterLoad(fromSave = true) {
    const w = this.world = this.worldManager.world; if (!w) return;
    this.player.resetAt(w.spawnPoint, w.spawnYaw);
    this.cameraController.reset(0, 0.22); this.cameraController.cinematic = false; this.cameraController.snapBehind(this.player, w);
    this.renderer.toneMappingExposure = w.exposure;
    if (fromSave) for (const it of w.interactables) { if (this.state.disabledObjects?.[w.id + '::' + it.id]) { it.enabled = false; if (it.hideOnDisable && it.visualGroup) it.visualGroup.visible = false; } }
    if (fromSave) {
      // Restore checkpoints where a solved mechanism unlocked a later objective.
      if (w.id === 'lab' && this.missionSystem.st('lab', 'main').index >= 1) w.powerOn = true;
      if (w.id === 'drowned') { const ds = this.missionSystem.st('drowned', 'main'); if (ds.index === 2 && !ds.complete && !this.state.flags.defeatedBoss) w.activateBoss?.(); }
    }
    if (fromSave && Array.isArray(w.checkpoints)) { for (const c of w.checkpoints) { try { if (this.isEventCompleted(w.id, c.event)) c.run(); } catch (e) { console.warn('Checkpoint restore:', e); } } }
    if (w.setPhase) w.setPhase(0);
    this.clock.applyWorld(w);
    if (this.settings.quality !== 'high') this.applyShadowQuality();
    this.ui.setHudLocation(w.loc);
  }
  applyShadowQuality() { const w = this.world; if (!w?.sun) return; const q = QUALITY[this.settings.quality] || QUALITY.high; const s = w.sun; s.shadow.mapSize.set(q.shadow, q.shadow); if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; } s.shadow.needsUpdate = true; }
  async _loadLocation(id, opts = {}) {
    this.state.currentLocation = id; if (id === 'base') { this.state.flags.baseVisited = true; } else { if (!this.state.unlocked.includes(id)) this.state.unlocked.push(id); if (!this.state.discovered.includes(id)) this.state.discovered.push(id); if (!this.state.visited.includes(id)) this.state.visited.push(id); }
    this.timeSystem.resetForWorld(); this.chronoExtra.resetForWorld(); this.photoResearch.resetForWorld(); this.vehicle.resetForWorld(); this.dialogue.close?.(); this.enemyController.clear();
    await this.worldManager.load(id);
    this.setupWorldAfterLoad(opts.fromSave !== false);
    this.audio.setUnderwater(!!this.world.underwater); this.audio.setBiome(this.world.biome, !!this.world.underwater);
    this.state.player.oxygen = this.stats.maxOxygen;
  }
  fade(on) { document.getElementById('fade').classList.toggle('show', !!on); }

  isEventCompleted(locId, event) {
    const id = locId || this.state.currentLocation; const def = MISSIONS[id]?.main; const done = this.state.missions?.main?.[id]?.completed || [];
    if (def && done.some((oid) => def.objectives.find((o) => o.id === oid)?.event === event)) return true;
    const ex = EXPLORATION[id]; const tasks = this.state.exploration?.[id]?.tasks || [];
    if (ex && tasks.some((tid) => ex.tasks.find((t) => t.id === tid)?.event === event)) return true;
    return false;
  }
  migrateMissions(st) {
    for (const locId of Object.keys(MISSIONS)) for (const type of ['main', 'side']) {
      const def = MISSIONS[locId][type]; if (!def) continue;
      const cur = st.missions[type][locId] || { index: 0, complete: false, completed: [] };
      const completed = Array.isArray(cur.completed) ? cur.completed.filter((oid) => def.objectives.some((o) => o.id === oid)) : [];
      let last = -1; def.objectives.forEach((o, i) => { if (completed.includes(o.id)) last = i; });
      for (let i = 0; i <= last; i++) if (!completed.includes(def.objectives[i].id)) completed.push(def.objectives[i].id);
      let index = 0; while (index < def.objectives.length && completed.includes(def.objectives[index].id)) index++;
      const complete = !!cur.complete || index >= def.objectives.length;
      st.missions[type][locId] = { index: complete ? def.objectives.length : index, complete, completed };
    }
  }
  applyCharacterLook(look) {
    const norm = normalizeCharacter(look); this.state.character = norm; this.player.applyCharacter(norm);
    this.audio.play('ui'); this.toast('APPEARANCE UPDATED', 'Your explorer’s new look is saved with this expedition. Story progress is unchanged.', 'good'); this.autosave();
  }
  openCharacterCreator(mode = 'new') {
    this.audio.init();
    if (mode === 'edit') { this.paused = true; this.panelOpen = false; this.input.keys.clear(); this.audio.setPaused(true); this.exitLock(); this.ui.showPause(false); }
    else { this.ui.hideMenu(); }
    this.characterCreator.open({ mode, look: this.state.character, onConfirm: (look) => {
      if (mode === 'new') { this.transitioning = false; this.newGame(look); }
      else { this.applyCharacterLook(look); if (this.mode === 'playing') { this.paused = false; this.audio.setPaused(false); this.ui.showPause(false); this.requestLock(); } }
    }, onCancel: () => { if (mode === 'new') { this.ui.showMenu(); } else if (this.mode === 'playing') { this.paused = true; this.ui.showPause(true, this.world?.loc); } } });
  }
  updateRegions(w) {
    if (!w?.regions || !this.exploration || this.player.dead) return;
    const p = this.player.root.position;
    for (const rg of w.regions) { const dx = p.x - rg.x, dz = p.z - rg.z; if (dx * dx + dz * dz < rg.r * rg.r) this.exploration.discoverRegion(w.id, rg); }
  }

  async newGame(look = null) {
    if (this.transitioning) return; this.audio.init(); this.transitioning = true; this.ui.hideMenu(); this.ui.showHud(false); this.ui.hideEnding(); this.ui.hideChoice(); this.fade(true); await wait(520);
    this.state = freshState(); if (look) this.state.character = normalizeCharacter(look); this.applyStats(); this.resetVitals(true); this.slot = 'auto';
    if (this.player) this.player.applyCharacter(this.state.character);
    await this._loadLocation('verdant', { fromSave: false });
    this.fade(false); this.audio.setBiome('jungle', false); this.player.resetAt(this.world.spawnPoint, 0); this.playPrologue();
  }

  playPrologue() {
    const w = this.world, c = this.worldManager.world; const H = (x, z) => w.heightAt(x, z);
    this.mode = 'cinematic'; this.cameraController.cinematic = true; this.ui.showHud(false); this.exitLock();
    const orbit = (cx, cz, cy, radius, height, angle0, sweep) => (g, k, t) => { const a = angle0 + sweep * k; g.camera.position.set(cx + Math.cos(a) * radius, cy + height + Math.sin(k * Math.PI) * 1.3, cz + Math.sin(a) * radius); g.camera.lookAt(cx, cy + 1.6, cz); g.camera.fov = 46; g.camera.updateProjectionMatrix(); };
    const steps = [
      { chapter: 'PROLOGUE', title: 'THE SIGNAL', text: 'Nineteen days ago, the Helix-7 survey team entered the Verdant Expanse. Their last transmission came from beneath a temple that is on no map.', duration: 6.2, shot: (g, k, t) => { const a = 0.5 + t * 0.05; g.camera.position.set(6 + Math.cos(a) * 36, H(6, 16) + 15, 16 + Math.sin(a) * 36); g.camera.lookAt(2, H(0, 5) + 4, 2); g.camera.fov = 48; g.camera.updateProjectionMatrix(); } },
      { chapter: 'THE VERDANT EXPANSE', title: 'A CAMP WITHOUT PEOPLE', text: 'You are Dr. Elara Voss — explorer, archaeologist, and the only person who answered the distress call. The camp is still warm. The team is gone.', duration: 5.6, shot: orbit(-7.2, 22, H(-7.2, 22) + 2.0, 10.5, 4.0, 1.15, 2.3) },
      { chapter: 'THE CHRONO CORE', title: 'TIME REMEMBERS', text: 'Beneath the roots, something ancient wakes. Record an echo with [T]. Rewind with [R]. Pulse with [F]. Shift time with [Q] where the world allows it.', duration: 6.6, shot: orbit(0, -17, H(0, -17) + 2.4, 20, 7.5, 2.6, -2.1) },
    ];
    this.ui.playCinematic(steps, { onStep: (s) => { this.cinemaT = 0; this.cinemaDuration = s.duration; this.cineShot = s.shot; }, onDone: () => {
      this.mode = 'playing'; this.cameraController.endCinematic(); this.cameraController.reset(0, 0.22); this.player.resetAt(w.spawnPoint, 0); this.cameraController.snapBehind(this.player, w); this.ui.showHud(true); this.transitioning = false; this.fade(false); this.audio.setBiome('jungle', false); this.requestLock(); this.autosave(); this.toast('PROLOGUE COMPLETE', 'Explore the Verdant Expanse. Follow the objective tracker and press E to interact.', 'good');
    } });
  }

  playLocationIntro(world, onDone) {
    this.mode = 'cinematic'; this.cameraController.cinematic = true; this.ui.showHud(false); this.exitLock();
    const loc = world.loc; const fx = 0, fz = world.biome === 'lab' ? 14 : world.biome === 'coral' ? -10 : world.biome === 'drowned' ? -18 : 0; const cy = world.heightAt(fx, fz) + (world.underwater ? 4.0 : 3.2);
    const radius = world.biome === 'temple' || world.biome === 'drowned' ? 30 : 27; const angle0 = 2.5; const sweep = -0.65;
    const shot = (g, k, t) => { const a = angle0 + sweep * k + Math.sin(t * 0.22) * 0.04; g.camera.position.set(fx + Math.cos(a) * radius, cy + 10.5 + Math.sin(k * Math.PI) * 1.6, fz + Math.sin(a) * radius); g.camera.lookAt(fx, cy, fz); g.camera.fov = 46; g.camera.updateProjectionMatrix(); };
    const steps = [{ chapter: 'LOCATION ' + loc.numeral, title: loc.name, text: loc.tagline + '. ' + loc.description, duration: 5.2, shot }];
    this.ui.introSeen.add(loc.id);
    this.ui.playCinematic(steps, { onStep: (s) => { this.cinemaT = 0; this.cinemaDuration = s.duration; this.cineShot = s.shot; }, onDone: () => {
      this.mode = 'playing'; this.cameraController.endCinematic(); this.cameraController.yaw = 0; this.cameraController.pitch = 0.22; this.cameraController.snapBehind(this.player, world); this.ui.showHud(true); this.transitioning = false; this.fade(false); this.requestLock(); this.autosave(); this.toast(loc.short.toUpperCase(), 'New region entered. Objective updated.', 'good'); onDone?.();
    } });
  }

  async travelTo(id, opts = {}) {
    if (this.transitioning) return; const loc = LOCATION_BY_ID[id]; if (!loc) return;
    this.transitioning = true; this.paused = false; this.panelOpen = false; this.ui.closePanel(); this.ui.showPause(false); this.input.keys.clear(); this.input.mouseLeft = false; this.input.mouseRight = false; this.player.aiming = false; this.timeSystem.stopRewind();
    this.audio.play('gateway'); this.ui.showHud(false); this.fade(true); await wait(720);
    try { await this._loadLocation(id, { fromSave: true }); this.resetVitals(false); }
    catch (err) { console.error('Region failed to load:', err); this.transitioning = false; this.fade(false); this.mode = 'playing'; this.ui.showHud(true); this.toast('REGION FAILED TO LOAD', String(err?.message || err), 'info'); return; }
    this.fade(false); await wait(240);
    if (opts.fromLoad) { this.mode = 'playing'; this.ui.showHud(true); this.transitioning = false; this.requestLock(); this.toast('EXPEDITION RESUMED', loc.short + ' · ' + loc.region, 'good'); this.autosave(); return; }
    if (opts.skipIntro || this.ui.introSeen.has(id)) { this.mode = 'playing'; this.cameraController.endCinematic(); this.ui.showHud(true); this.transitioning = false; this.requestLock(); this.toast(loc.short.toUpperCase(), 'Arrived in ' + loc.region + '.', 'good'); this.autosave(); return; }
    this.playLocationIntro(this.world);
  }

  async goToBase() { if (this.transitioning || this.state.currentLocation === 'base') return; if (this.mode !== 'playing') return; this.paused = false; this.panelOpen = false; this.ui.closePanel(); this.ui.showPause(false); this.ui.showHud(false); await this.travelTo('base', { skipIntro: true }); }
  async fastTravel(id) {
    if (this.transitioning || id === this.state.currentLocation) return; if (!this.state.unlocked.includes(id)) return;
    if (id === 'base') { this.goToBase(); return; }
    this.paused = false; this.panelOpen = false; this.ui.closePanel(); this.ui.showHud(false); await this.travelTo(id, { skipIntro: false });
  }

  activateGateway(world, next) {
    if (!this.missionSystem.isGatewayReady(world.id)) { this.audio.play('puzzleFail'); const obj = this.missionSystem.activeObjective(world.id, 'main'); this.toast('GATEWAY DORMANT', obj ? 'Still required: ' + obj.text : 'Finish the region’s mission first.', 'info'); return; }
    this.emitEvent('gateway');
    if (world.id === 'drowned' || !next) { this.showFinalChoice(); return; }
    if (this.missionSystem.isMainComplete(world.id)) this.travelTo(next, {});
  }

  emitEvent(event) {
    if (event === 'boss_defeated') this.state.flags.defeatedBoss = true;
    this.missionSystem.emitEvent(event);
    this.exploration?.emitEvent(event);
  }

  // -------------------------------------------------------------------------
  // Interactions and combat
  // -------------------------------------------------------------------------
  findPrompt() {
    const w = this.world, p = this.player; if (!w || !p || p.dead) return null; const c = p.root.position; let best = null, bestScore = 99;
    for (const it of w.interactables) { if (!it.enabled) continue; const dx = it.position.x - c.x, dz = it.position.z - c.z, dy = it.position.y - (c.y + (p.isSwimming ? 0.4 : 0.95)); const d = Math.sqrt(dx * dx + dy * dy + dz * dz); const score = d - (it.radius - 2.4); if (d <= it.radius + 0.45 && score < bestScore) { bestScore = score; best = it; } }
    return best;
  }
  tryInteract() { if (this.currentPrompt) this.triggerInteraction(this.currentPrompt.id, 'player'); }
  triggerInteraction(id, source = 'player') {
    const w = this.world; if (!w) return false; const it = w.interactables.find((i) => i.id === id); if (!it || !it.enabled) return false; if (source === 'clone' && !it.cloneAllowed) return false;
    if (source === 'player' && this.timeSystem.recording.active) this.timeSystem.recordEvent(id);
    if (source === 'clone') this.chronoFX.burst(it.position.clone(), 0x7cf2de, 8, 1.4, 0.08);
    it.handler(source);
    if (!it.enabled) { this.state.disabledObjects[w.id + '::' + it.id] = true; if (it.hideOnDisable && it.visualGroup) it.visualGroup.visible = false; }
    return true;
  }
  tryFire(charged) {
    if (!this.world || !this.player || this.player.dead) return; if (this.attackCd > 0) return; const cost = charged ? 24 : 7, st = this.state.player;
    if (st.chrono < cost) { if (this.energyToastT <= 0) { this.toast('INSUFFICIENT CHRONO ENERGY', `The Aether device needs ${cost} energy.`, 'info'); this.energyToastT = 2; } this.audio.play('puzzleFail'); return; }
    st.chrono -= cost; this.attackCd = charged ? 0.62 : 0.28;
    const dir = this.camera.getWorldDirection(new THREE.Vector3()); const origin = this.camera.position.clone().addScaledVector(dir, 0.6);
    let hit = this.enemyController.raycast(origin, dir, 72);
    // Third-person aim assist: if nothing is under the centre reticle, snap to the machine closest to the reticle within a forgiving cone.
    if (!hit) { let bestDot = 0.955, bestE = null, bestDist = 0; for (const e of this.enemyController.list) { if (e.dead || e.active === false) continue; const c = new THREE.Vector3(e.mesh.position.x, e.mesh.position.y + e.cfg.hitY, e.mesh.position.z); const to = c.clone().sub(origin); const d = to.length(); if (d > 52 || d < 1.2) continue; const dot = to.normalize().dot(dir); if (dot > bestDot && !this.world.segmentBlocked(origin.x, origin.z, c.x, c.z, origin.y, c.y)) { bestDot = dot; bestE = e; bestDist = d; } } if (bestE) hit = { enemy: bestE, distance: bestDist }; }
    let enemy = null, end = origin.clone().addScaledVector(dir, 55);
    if (hit) { const e = hit.enemy; const hp = new THREE.Vector3(e.mesh.position.x, e.mesh.position.y + e.cfg.hitY, e.mesh.position.z); const blocked = this.world.segmentBlocked(origin.x, origin.z, hp.x, hp.z, origin.y, hp.y); if (!blocked) { enemy = e; end.copy(hp); } }
    if (!enemy) { const probe = origin.clone().addScaledVector(dir, 55); if (this.world.segmentBlocked(origin.x, origin.z, probe.x, probe.z, origin.y, probe.y)) end = origin.clone().addScaledVector(dir, 11); }
    const muzzle = this.player.root.position.clone().add(new THREE.Vector3(0, 1.35, 0)).addScaledVector(dir, 0.75); const color = charged ? 0xffd27a : 0x8ff7ff;
    this.chronoFX.bolt(muzzle, end, color, charged ? 1.9 : 0.95); 
    if (enemy) { const dmg = (charged ? 54 : 15) * this.stats.damageMul; this.enemyController.damageEnemy(enemy, dmg, { charged, from: this.player.root.position }); this.audio.play('hit'); }
    this.chronoFX.burst(end, color, charged ? 16 : 6, charged ? 3.2 : 1.8, charged ? 0.12 : 0.07); this.audio.play(charged ? 'charged' : 'shot'); this.cameraController.shake = Math.max(this.cameraController.shake, charged ? 0.2 : 0.07);
    this.enemyController.noise(this.player.root.position, charged ? 22 : 12, charged ? 0.9 : 0.5);
  }
  damagePlayer(amount, source = 'enemy') {
    if (this.mode !== 'playing' || this.player.dead) return; if (source === 'enemy' && this.player.invuln > 0) return; if (source === 'enemy') amount *= ({ easy: 0.65, hard: 1.35 })[this.settings.difficulty] || 1; const st = this.state.player; st.health -= amount; this.lastDamageTime = performance.now() / 1000; this.player.hurtT = 1; this.damageFlash = 1; this.cameraController.shake = Math.max(this.cameraController.shake, 0.24);
    if (st.health <= 0) { st.health = 0; this.handleDeath(); }
  }
  damageOverTime(amount, source = 'drowning') {
    if (this.mode !== 'playing' || this.player.dead) return; const st = this.state.player; st.health -= amount; this.lastDamageTime = performance.now() / 1000; this.damageFlash = Math.max(this.damageFlash, 0.45);
    if (st.health <= 0) { st.health = 0; this.handleDeath(); }
  }
  handleDeath() {
    if (this.player.dead) return; const p = this.player; p.dead = true; p.anim.play('Death01', 0.08, 1.25); this.mode = 'dead'; this.input.keys.clear(); this.input.mouseLeft = false; this.input.mouseRight = false; p.aiming = false; this.timeSystem.stopRewind(); this.state.deaths++; this.audio.play('death'); this.exitLock(); this.fade(true);
    clearTimeout(this._deathTimer); this._deathTimer = setTimeout(() => { const w = this.world; this.state.player.health = this.stats.maxHealth; this.state.player.oxygen = this.stats.maxOxygen; this.state.player.stamina = this.stats.maxStamina; this.state.player.chrono = Math.max(this.stats.maxChrono * 0.65, this.state.player.chrono); p.dead = false; p.resetAt(w.spawnPoint, w.spawnYaw); this.cameraController.reset(0, 0.22); this.cameraController.snapBehind(p, w); this.timeSystem.snapshots = []; this.mode = 'playing'; this.fade(false); this.ui.showHud(true); this.requestLock(); this.toast('YOU WAKE AT THE LAST CAMP', 'The Core pulled you back. Health and oxygen restored.', 'info'); this.autosave(); }, 1100);
  }

  // -------------------------------------------------------------------------
  // Saves, panels, pause, settings
  // -------------------------------------------------------------------------
  serialize() { if (this.clock) this.clock.save(); const st = this.state; st.stats = st.player; st.savedAt = Date.now(); st.progress = this.missionSystem.overallProgress(); st.locations = Object.fromEntries(LOCATIONS.map((l) => [l.id, { name: l.name }])); const copy = JSON.parse(JSON.stringify(st)); delete copy.player; return copy; }
  autosave() { if (!this.autosave || this.mode === 'menu' || this.mode === 'boot' || this.transitioning) return; if (!['playing', 'cinematic', 'choice', 'ending'].includes(this.mode)) return; const res = this.saveSystem.save('auto', this.serialize()); if (res.ok) { this.ui.refreshMenuProgress(); } }
  saveSlot(slot) { const res = this.saveSystem.save(slot, this.serialize()); if (res.ok) { this.slot = slot; this.ui.refreshMenuProgress(); } return res; }
  async loadSlot(slot) {
    const res = this.saveSystem.load(slot); if (!res.ok) { this.toast('LOAD FAILED', res.error || 'This archive cannot be read.', 'info'); return; }
    this.audio.init(); const loaded = res.data.state; const base = freshState(); const st = { ...base, ...loaded, missions: { main: { ...(loaded.missions?.main || {}) }, side: { ...(loaded.missions?.side || {}) } }, inventory: { ...base.inventory, ...(loaded.inventory || {}) }, skills: { ...(loaded.skills || {}) }, flags: { ...(loaded.flags || {}) }, exploration: (loaded.exploration && typeof loaded.exploration === 'object') ? loaded.exploration : {}, upgrades: (loaded.upgrades && typeof loaded.upgrades === 'object') ? loaded.upgrades : {}, character: normalizeCharacter(loaded.character || base.character), research: (loaded.research && typeof loaded.research === 'object') ? loaded.research : {}, achievements: (loaded.achievements && typeof loaded.achievements === 'object') ? loaded.achievements : {}, photos: Array.isArray(loaded.photos) ? loaded.photos : [], clock: loaded.clock || null, discoveryLog: Array.isArray(loaded.discoveryLog) ? loaded.discoveryLog : [] };
    this.migrateMissions(st);
    for (const k of ['unlocked', 'discovered', 'visited', 'collected', 'fragments', 'lore', 'endings']) if (!Array.isArray(st[k])) st[k] = base[k]; if (!st.unlocked.includes('verdant')) st.unlocked.unshift('verdant'); if (!LOCATION_BY_ID[st.currentLocation]) st.currentLocation = 'verdant'; st.stats = { health: 100, stamina: 100, chrono: 100, oxygen: 100 }; st.player = { ...st.stats, ...(loaded.player || loaded.stats || {}) };
    this.state = st; this.slot = slot; this.ui.closePanel(); this.ui.showPause(false); this.audio.setPaused(false); this.paused = false; this.panelOpen = false; this.ui.hideMenu(); this.ui.hideEnding(); this.ui.hideChoice(); this.transitioning = false; this.applyStats(); this.player.applyCharacter(st.character); this.resetVitals(true); for (const k of ['health', 'stamina', 'chrono', 'oxygen']) st.player[k] = Math.min(st.player[k], this.stats['max' + k[0].toUpperCase() + k.slice(1)]);
    this.transitioning = false; await this.travelTo(st.currentLocation, { fromLoad: true });
  }
  continueGame() { const latest = this.saveSystem.latest(); if (!latest) { this.toast('NO ARCHIVE FOUND', 'Start a new expedition first.', 'info'); return; } this.loadSlot(latest.slot); }
  openPanel(name, opts = {}) {
    const from = opts.from || (this.mode === 'menu' ? 'menu' : 'pause'); if (from === 'menu' && this.mode !== 'menu') return;
    this.audio.init(); this.audio.play('ui'); this.panelFrom = from; this.ui.panelFrom = from;
    if (from === 'menu') this.panelOpen = true;
    if (from !== 'menu') { if (this.mode !== 'playing') return; this.paused = true; this.panelOpen = true; this.input.keys.clear(); this.input.mouseLeft = false; this.input.mouseRight = false; this.player.aiming = false; this.audio.setPaused(true); this.exitLock(); }
    this.ui.openPanel(name, { ...opts, from });
  }
  switchPanel(tab) { this.audio.play('ui'); this.ui.switchTab(tab); }
  closePanel() { this.ui.closePanel(); if (this.ui.panelFrom === 'menu') { this.panelOpen = false; this.ui.refreshMenuProgress(); return; } this.panelOpen = false; if (this.paused) { this.paused = false; this.audio.setPaused(false); this.ui.showPause(false); } if (this.mode === 'playing') this.requestLock(); }
  togglePause(force = false) {
    if (this.mode !== 'playing' || this.panelOpen) return; const next = force ? true : !this.paused; if (next === this.paused) return; this.paused = next; this.ui.showPause(next, this.world?.loc); this.input.keys.clear(); this.input.mouseLeft = false; this.input.mouseRight = false; this.player.aiming = false; this.audio.play('ui'); this.audio.setPaused(next);
    if (next) this.exitLock(); else this.requestLock();
  }
  resume() { if (this.mode !== 'playing') return; this.paused = false; this.audio.setPaused(false); this.ui.showPause(false); this.requestLock(); }
  returnToMenu() {
    if (this.mode === 'playing') this.autosave(); this.audio.setPaused(false); clearTimeout(this._deathTimer); this.ui.cancelCinematic(); this.cineShot = null; this.ui.hideChoice(); this.ui.hideEnding(); this.ui.closePanel(); this.ui.showPause(false); this.paused = false; this.panelOpen = false; this.transitioning = false; this.mode = 'menu'; this.exitLock(); this.timeSystem.resetForWorld(); this.timeSystem.recording.active = false; this.enemyController.clear();
    if (this.world) { this.state.currentLocation = this.world.id; this.worldManager.world = this.world; this.setupWorldAfterLoad(false); this.placeMenuScene(); this.audio.setUnderwater(false); this.audio.setBiome(this.world.biome, false); }
    this.ui.showMenu(); this.ui.showHud(false); this.fade(false);
  }
  async _enterFromMenu() { if (this.mode === 'menu') { this.ui.hideMenu(); this.mode = 'playing'; this.requestLock(); } }
  showFinalChoice() { this.mode = 'choice'; this.exitLock(); this.audio.play('gateway'); const canHidden = (this.state.fragments || []).length >= 8 && (this.state.lore || []).includes('lore_lab'); const canWitness = this.dialogue.canWitnessEnding(); this.ui.hideChoice(); this.ui.showChoice(canHidden, canWitness); this.clock.save(); this.ui.showHud(false); this.autosave(); }
  finishEnding(type) {
    if (type === 'hidden' && !((this.state.fragments || []).length >= 8 && (this.state.lore || []).includes('lore_lab'))) return; if (type === 'witness' && !this.dialogue.canWitnessEnding()) return; if (!['restore', 'sacrifice', 'hidden', 'witness'].includes(type)) return; if (type === 'witness') { this.toast('THE FOURTH PATH', 'You kept your promise to Maya. The truth will be shared, not buried.', 'good'); }
    this.ui.hideChoice(); this.exitLock(); if (!this.state.endings.includes(type)) this.state.endings.push(type); const w = this.world; const H = (x, z) => w.heightAt(x, z);
    const texts = {
      restore: { title: 'THE RESTORATION', kicker: 'ENDING I · THE RESTORATION', text: 'Elara opens the Core. Years pour back into the world like a tide. The coral reefs breathe air again. The clocks of the Forgotten City begin to turn backwards, then forwards — this time without fear. The catastrophe returns with the stolen years, and Elara stands at the Origin Chamber holding the door closed. The lost worlds live. She does not leave the deep.' },
      sacrifice: { title: 'THE SACRIFICE', kicker: 'ENDING II · THE SACRIFICE', text: 'Elara closes her hand around the Core and breaks it. Every recorded moment, every echo, every path between the two worlds falls silent. The surface and the sea remain as they are: wounded, quiet, free. She stays below, among the sleeping machines, to make sure no one ever rebuilds the door. The lost worlds stay lost. Their people are finally allowed to rest.' },
      hidden: { title: 'THE LIVING ARCHIVE', kicker: 'HIDDEN ENDING · THE LIVING ARCHIVE', text: 'Every fragment answers Dr. Voss’s recording at once. Elara does not undo the fall and does not break the Core. She lets both worlds remember it. The Drowned Kingdom rises as a memory, not a resurrection. The Forgotten City hears its people’s voices again. Above and below, the living inherit the truth — and the door closes gently behind them.' },
      witness: { title: 'THE SHARED LIGHT', kicker: 'ENDING IV · THE SHARED LIGHT', text: 'Maya Chen’s voice is on the radio as the gate opens. Elara does not take the Core for the surface, nor bury it in the deep. She gives the knowledge away: every camp, every recording, every truth the Helix-7 team died for. The lost worlds keep their balance. The living keep their eyes open. And for the first time, the door is held open by everyone, not by one explorer alone.' },
    }[type];
    const steps = [
      { chapter: texts.kicker, title: texts.title, text: texts.text, duration: 9.5, textDelay: 700, titleDelay: 250, shot: (g, k, t) => { const a = 0.6 + t * 0.045; g.camera.position.set(Math.cos(a) * 12, g.player.root.position.y + 3.4 + Math.sin(t * 0.2) * 0.5, g.player.root.position.z + Math.sin(a) * 12); g.camera.lookAt(0, H(0, -13) + 3.8, -15); g.camera.fov = 42; g.camera.updateProjectionMatrix(); } },
      { chapter: 'CHRONO//ABYSS', title: 'THE LOST WORLDS', text: 'Two worlds. One moment. A choice that belongs to those who come after.', duration: 4.2, titleDelay: 250, textDelay: 650, shot: (g, k, t) => { g.camera.position.set(-16 + k * 6, H(0, -10) + 14, 26 - k * 8); g.camera.lookAt(0, H(0, -20) + 6, -24); g.camera.fov = 44; g.camera.updateProjectionMatrix(); } },
    ];
    this.mode = 'cinematic'; this.cameraController.cinematic = true; this.ui.showHud(false);
    this.ui.playCinematic(steps, { onStep: (s) => { this.cinemaT = 0; this.cinemaDuration = s.duration; this.cineShot = s.shot; }, onDone: () => {
      this.mode = 'ending'; this.cineShot = null; const sideDone = LOCATIONS.filter((l) => this.missionSystem.isSideComplete(l.id)).length;
      this.ui.showEnding({ kicker: texts.kicker, title: texts.title, text: texts.text, stats: [['TIME IN THE FIELD', Math.floor(this.state.playtime / 60) + ' min'], ['REGIONS CHARTED', (this.state.unlocked || []).length + ' / 9'], ['CORE PIECES', (this.state.fragments || []).length + ' / 8'], ['SIDE MISSIONS', sideDone + ' / 9'], ['MACHINES DISABLED', this.state.kills || 0]] }); this.audio.play('fragment'); this.autosave();
    } });
  }
  async startNewGamePlus() {
    if (this.transitioning) return; this.audio.init(); this.transitioning = true; this.ui.hideEnding(); this.ui.hideChoice(); this.ui.showHud(false); this.fade(true); await wait(520);
    const old = this.state; this.state = freshState();
    this.state.character = old.character; this.state.skills = old.skills || {}; this.state.upgrades = old.upgrades || {}; this.state.research = old.research || {}; this.state.photos = old.photos || []; this.state.achievements = old.achievements || {}; this.state.endings = old.endings || []; this.state.flags = { ...(old.flags || {}), ngPlus: true, ngPlusCount: ((old.flags || {}).ngPlusCount || 0) + 1 }; this.state.clock = null;
    this.applyStats(); this.resetVitals(true); this.slot = 'auto'; this.player.applyCharacter(this.state.character); this.clock.tod = 0.34; this.clock.weather = 'clear';
    await this._loadLocation('verdant', { fromSave: false });
    this.fade(false); this.audio.setBiome('jungle', false); this.player.resetAt(this.world.spawnPoint, 0); this.playPrologue();
    this.toast('NEW GAME+', 'Look, skills, upgrades, research, photos and achievements carried over. The story starts again.', 'good');
  }
  continueAfterEnding() { this.ui.hideEnding(); this.mode = 'playing'; this.cameraController.endCinematic(); this.cameraController.reset(0, 0.22); this.cameraController.snapBehind(this.player, this.world); this.ui.showHud(true); this.requestLock(); this.toast('THE ARCHIVE REMAINS OPEN', 'You can keep exploring every region. The ending is saved in your archive.', 'info'); }

  updateSetting(key, val) {
    if (typeof val === 'number' && Number.isNaN(val)) return;
    if (key === 'mouseSensitivity') val = Math.max(0.3, Math.min(2.5, val)); if (key === 'fov') val = Math.max(52, Math.min(78, val));
    if (['master', 'music', 'sfx', 'ambient'].includes(key)) val = Math.max(0, Math.min(1, val));
    if (key === 'quality') { this.setQuality(val); return; } this.settings[key] = val;
    if (key === 'subtitleSize') document.documentElement.style.setProperty('--subtitle-size', ({ small: '0.9em', medium: '1em', large: '1.3em' })[val] || '1em');
    if (key === 'difficulty') this.toast('DIFFICULTY · ' + String(val).toUpperCase(), val === 'easy' ? 'Enemies deal 35% less damage.' : val === 'hard' ? 'Enemies deal 35% more damage.' : 'Standard damage.', 'info');
    if (['master', 'music', 'sfx', 'ambient'].includes(key)) { this.audio.volumes[key] = val; this.audio.setVolumes({ [key]: val }); }
    if (key === 'fov' && this.camera) { this.camera.fov = this.cameraController?.cinematic ? this.camera.fov : val; this.camera.updateProjectionMatrix(); }
    this.saveSettings();
  }
  setQuality(q) {
    if (!QUALITY[q]) return; this.settings.quality = q; this.postFX.setQuality(q); this.applyShadowQuality(); if (this.world) { for (const p of this.world.particles) p.setQuality?.(q); }
    this.saveSettings(); this.toast('GRAPHICS QUALITY', `Preset: ${QUALITY[q].label}. Resolution, shadows, bloom and particle density updated.`, 'info');
  }

  // -------------------------------------------------------------------------
  // Main loop
  // -------------------------------------------------------------------------
  frame(dt) {
    dt = Math.min(0.05, dt); this.elapsed += dt; const w = this.world, ui = this.ui;
    if (this.mode === 'menu') {
      if (w) {
        this.worldManager.world = w; this.audio.setBiome(w.biome, false); this.audio.update(dt); this.clock.update(w, dt, false); w.update(dt, this.elapsed); this.player.anim.update(dt); this.chronoFX.update(dt);
        const fx = 0, fz = 10.5, fy = w.heightAt(fx, fz) + 3.2, a = 0.65 + this.elapsed * 0.028, r = 17.5;
        this.camera.position.set(fx + Math.cos(a) * r, fy + 5.2 + Math.sin(this.elapsed * 0.11) * 1.0, fz + Math.sin(a) * r); this.camera.lookAt(0.4, fy + 1.2, 7.5); this.camera.fov = 43; this.camera.updateProjectionMatrix();
        this.postFX.update(dt, { underwater: 0, chrono: 0, damage: 0, tint: new THREE.Color(1.04, 1.02, 0.96) });
      }
      this.postFX.render(); return;
    }
    if (this.mode === 'cinematic') {
      this.cinemaT += dt; if (w) { w.update(dt, this.elapsed); this.chronoFX.update(dt); this.player.anim.update(dt); const k = Math.min(1, this.cinemaT / this.cinemaDuration); if (this.cineShot) this.cineShot(this, k, this.cinemaT); this.audio.update(dt); }
      const uw = w?.underwater ? 1 : 0; this.postFX.update(dt, { underwater: uw, chrono: 0, damage: 0, tint: w?.postTint || null }); this.postFX.render(); return;
    }
    if (this.mode === 'choice' || this.mode === 'ending' || this.mode === 'dead') {
      if (w) { w.update(dt, this.elapsed); this.chronoFX.update(dt); this.player.anim.update(dt); this.audio.update(dt); }
      this.postFX.update(dt, { underwater: w?.underwater ? 1 : 0, chrono: 0, damage: this.damageFlash, tint: w?.postTint || null }); this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2); this.postFX.render(); return;
    }
    if (this.mode === 'playing' && !this.paused && !this.panelOpen) {
      this.state.playtime += dt; this.energyToastT = Math.max(0, this.energyToastT - dt); this.attackCd = Math.max(0, this.attackCd - dt); this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
      if (w) { w.update(dt, this.elapsed); this.chronoFX.update(dt); this.clock.update(w, dt, true); this.chronoExtra.update(dt); this.photoResearch.update(dt); }
      const rewindingBefore = this.timeSystem.rewinding;
      if (this.vehicle.active) { this.vehicle.update(dt); this.player.anim.update(dt); }
      else if (!rewindingBefore && !this.player.dead) this.player.update(dt); else this.player.anim.update(dt);
      this.timeSystem.update(dt);
      if (w) this.updateRegions(w);
      if (!this.player.dead) { this.cameraController.update(dt, this.player, w); this.updateCombat(dt); this.enemyController.update(dt); this.currentPrompt = this.findPrompt(); } else this.currentPrompt = null;
      this.audio.update(dt); this.ui.updateHud(this, dt);
      const uw = (w?.underwater && this.camera.position.y < 0.2) || this.player.submerged ? 1 : 0; this.postFX.update(dt, { underwater: uw, chrono: this.timeSystem.chronoFXLevel, damage: this.damageFlash, tint: w?.postTint || null });
      this.postFX.render();
      this.autosaveT += dt; if (this.autosaveT > 35) { this.autosaveT = 0; this.autosave(); }
      return;
    }
    // Paused or panel open: keep atmosphere alive, freeze gameplay.
    if (w) { w.update(dt, this.elapsed); this.chronoFX.update(dt); this.player.anim.update(dt); }
    this.postFX.update(dt, { underwater: w?.underwater ? 1 : 0, chrono: 0, damage: 0, tint: w?.postTint || null }); this.postFX.render();
  }

  updateCombat(dt) {
    if (this.input.mouseLeft && this.locked && this.attackCd <= 0) this.tryFire(false);
    if (this.input.mouseRight && this.locked) this.chargeT += dt; else if (!this.input.mouseRight && this.chargeT > 0) this.chargeT = 0;
  }
}
