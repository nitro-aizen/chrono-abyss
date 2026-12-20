import { LOCATIONS, LOCATION_BY_ID } from '../data/locations.js';
import { MISSIONS } from '../data/missions.js';
import { SKILLS, SKILL_BY_ID, skillCost, ITEM_DEFS } from '../data/skills.js';
import { LORE, LORE_BY_LOCATION } from '../data/lore.js';
import { SAVE_SLOTS } from '../systems/saveSystem.js';
import { EXPLORATION, TASK_REWARD_LABEL } from '../data/exploration.js';

const $ = (id) => document.getElementById(id);
const KEY_LABELS = { KeyE: 'E', KeyF: 'F', KeyR: 'R', KeyT: 'T', KeyQ: 'Q', KeyC: 'C', KeyM: 'M', KeyI: 'I', Tab: 'TAB', Escape: 'ESC', Space: 'SPACE', ShiftLeft: 'SHIFT', ControlLeft: 'CTRL', KeyW: 'W', KeyA: 'A', KeyS: 'S', KeyD: 'D', Mouse0: 'LMB', Mouse2: 'RMB' };
const keyLabel = (code) => KEY_LABELS[code] || (code || '—').replace('Key', '').replace('Digit', '');
const fmtTime = (s) => { s = Math.floor(s || 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? h + 'h ' : '') + m + 'm ' + (s % 60) + 's'; };
const fmtDate = (t) => t ? new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class UIManager {
  constructor(game) {
    this.game = game; this.panelTabs = []; this.currentTab = null; this.panelOpts = {}; this.selectedLore = null; this.selectedMapLoc = null; this.remapping = null; this.lastChips = ''; this.subtitleT = 0; this._cineDone = null; this._cineToken = null; this._toastCount = 0;
    this.introSeen = new Set();
    this._bind();
  }

  _bind() {
    // Main menu
    $('menu-main-buttons').addEventListener('click', (e) => {
      const b = e.target.closest('[data-action]'); if (!b || b.disabled) return; this.game.audio.init(); this.game.audio.play('ui');
      const a = b.dataset.action;
      if (a === 'new') this.game.openCharacterCreator('new');
      else if (a === 'continue') this.game.continueGame();
      else if (a === 'load') this.game.openPanel('load', { from: 'menu' });
      else if (a === 'settings') this.game.openPanel('settings', { from: 'menu' });
      else if (a === 'controls') this.game.openPanel('controls', { from: 'menu' });
      else if (a === 'credits') this.game.openPanel('credits', { from: 'menu' });
    });
    // Pause
    $('pause').addEventListener('click', (e) => {
      const b = e.target.closest('[data-action]'); if (!b) return; this.game.audio.play('ui'); const a = b.dataset.action;
      if (a === 'resume') this.game.resume();
      else if (a === 'appearance') this.game.openCharacterCreator('edit');
      else if (a === 'save') this._manualSave();
      else if (a === 'load') this.game.openPanel('load', { from: 'pause' });
      else if (a === 'settings') this.game.openPanel('settings', { from: 'pause' });
      else if (a === 'controls') this.game.openPanel('controls', { from: 'pause' });
      else if (a === 'map') this.game.openPanel('map', { from: 'pause' });
      else if (a === 'base') this.game.goToBase();
      else if (a === 'menu') this.game.returnToMenu();
    });
    $('panel-close').addEventListener('click', () => { this.game.audio.play('ui'); this.game.closePanel(); });
    $('panel').addEventListener('mousedown', (e) => { if (e.target === $('panel')) this.game.closePanel(); });
    $('cinema-skip').addEventListener('click', () => this.skipCinematic());
    $('choice').addEventListener('click', (e) => { const b = e.target.closest('[data-ending]'); if (!b || b.disabled) return; this.game.audio.play('ui'); this.game.finishEnding(b.dataset.ending); });
    $('ending-menu').addEventListener('click', () => { this.game.audio.play('ui'); this.game.returnToMenu(); });
    $('ending-continue').addEventListener('click', () => { this.game.audio.play('ui'); this.game.continueAfterEnding(); });
    $('ending-ngplus')?.addEventListener('click', () => { this.game.audio.play('ui'); this.game.startNewGamePlus(); });
    $('panel-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; this.game.audio.play('ui'); this.game.switchPanel(b.dataset.tab); });
    $('panel-body').addEventListener('click', (e) => this._onPanelClick(e));
    $('panel-body').addEventListener('input', (e) => this._onPanelInput(e));
    $('panel-body').addEventListener('change', (e) => this._onPanelInput(e));
    // Remap key capture (capture phase, so the game does not receive the key)
    window.addEventListener('keydown', (e) => {
      if (!this.remapping) return;
      e.preventDefault(); e.stopPropagation();
      const action = this.remapping; this.remapping = null;
      if (e.code !== 'Escape') { const old = this.game.settings.bindings[action]; const conflict = Object.keys(this.game.settings.bindings).find((k) => k !== action && this.game.settings.bindings[k] === e.code); if (conflict) this.game.settings.bindings[conflict] = old; this.game.settings.bindings[action] = e.code; this.game.saveSettings(); }
      this.game.audio.play('ui'); this._renderPanel();
    }, true);
  }

  // ---------- Menu and overlays ----------
  showMenu() {
    $('menu').classList.remove('hidden'); $('hud').classList.add('hidden'); $('pause').classList.add('hidden'); $('panel').classList.add('hidden'); $('cinema').classList.add('hidden'); $('choice').classList.add('hidden'); $('ending').classList.add('hidden');
    this.refreshMenuProgress();
  }
  refreshMenuProgress() {
    const latest = this.game.saveSystem.latest(); const btn = $('btn-continue');
    if (latest) { btn.disabled = false; $('continue-note').textContent = (latest.slot === 'auto' ? 'AUTO' : 'SLOT ' + latest.slot) + ' · ' + (latest.meta.locationName || '').replace(/_/g, ' ').toUpperCase(); $('menu-save-name').textContent = 'LAST SAVE · ' + fmtDate(latest.savedAt); $('menu-progress-fill').style.width = Math.round((latest.meta.progress || 0) * 100) + '%'; $('menu-worlds-count').textContent = (latest.meta.unlocked || 1) + ' / 9 WORLDS'; }
    else { btn.disabled = true; $('continue-note').textContent = 'NO SAVE'; $('menu-save-name').textContent = 'NO ARCHIVE'; $('menu-progress-fill').style.width = '0%'; $('menu-worlds-count').textContent = '0 / 9 WORLDS'; }
  }
  showHud(show) { $('hud').classList.toggle('hidden', !show); }
  hideMenu() { $('menu').classList.add('hidden'); }
  setHudLocation(loc) { $('hud-location-num').textContent = 'LOCATION ' + loc.numeral; $('hud-location-name').textContent = loc.name; $('hud-location-region').textContent = loc.region; }
  showPause(show, loc = null) { $('pause').classList.toggle('hidden', !show); if (loc) $('pause-location').textContent = loc.short + ' · ' + loc.region; }
  toast(title, text, kind = 'info') {
    const stack = $('toast-stack'); const el = document.createElement('div'); el.className = 'toast ' + (kind === 'good' ? 'good' : '');
    const sm = document.createElement('small'); sm.textContent = title; el.appendChild(sm); el.appendChild(document.createTextNode(text || ''));
    stack.appendChild(el); while (stack.children.length > 5) stack.removeChild(stack.firstChild);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 380); }, 4200);
  }
  setSubtitle(text, duration = 4) { const el = $('hud-subtitle'); el.textContent = text || ''; el.classList.toggle('show', !!text); this.subtitleT = duration; }
  updateSubtitle(dt) { if (this.subtitleT > 0) { this.subtitleT -= dt; if (this.subtitleT <= 0) $('hud-subtitle').classList.remove('show'); } }

  // ---------- HUD ----------
  updateHud(game, dt) {
    this.updateSubtitle(dt);
    const st = game.state.player, stats = game.stats, p = game.player, w = game.world; if (!w) return;
    const hp = Math.max(0, Math.min(1, st.health / stats.maxHealth)), sp = Math.max(0, st.stamina / stats.maxStamina), ch = Math.max(0, st.chrono / stats.maxChrono), ox = Math.max(0, st.oxygen / stats.maxOxygen);
    $('bar-health').style.width = (hp * 100).toFixed(1) + '%'; $('bar-stamina').style.width = (sp * 100).toFixed(1) + '%'; $('bar-chrono').style.width = (ch * 100).toFixed(1) + '%'; $('bar-oxygen').style.width = (ox * 100).toFixed(1) + '%';
    $('val-health').textContent = Math.ceil(st.health); $('val-stamina').textContent = Math.ceil(st.stamina); $('val-chrono').textContent = Math.ceil(st.chrono); $('val-oxygen').textContent = Math.ceil(st.oxygen);
    $('row-oxygen').style.opacity = p.isSwimming || st.oxygen < stats.maxOxygen - 1 ? '1' : '0.42';
    // Objective
    const main = MISSIONS[w.id]?.main, ms = game.missionSystem.st(w.id, 'main'); const obj = game.missionSystem.activeObjective(w.id, 'main');
    $('hud-objective-title').textContent = main?.title || '—';
    $('hud-objective-text').textContent = ms.complete ? 'Mission complete. The gateway is awake.' : (obj?.text || '—');
    const exSum = this.game.exploration?.summary(w.id);
    $('hud-objective-progress').textContent = main ? `OBJECTIVE ${Math.min(ms.index + 1, main.objectives.length)} / ${main.objectives.length}` + (exSum ? ` · AREA ${exSum.pct}%` : '') : '';
    // Prompt / record
    const promptEl = $('interaction-prompt');
    if (game.currentPrompt && !p.dead) { promptEl.classList.remove('hidden'); $('prompt-text').textContent = typeof game.currentPrompt.prompt === 'function' ? game.currentPrompt.prompt() : game.currentPrompt.prompt; }
    else promptEl.classList.add('hidden');
    const rec = game.timeSystem.recording; $('record-indicator').classList.toggle('hidden', !rec.active); if (rec.active) $('record-time').textContent = rec.t.toFixed(1) + 's / ' + stats.recordDuration.toFixed(0) + 's';
    // Abilities
    const ts = game.timeSystem;
    const setAbility = (name, ratio, active = false) => { const el = document.querySelector(`.ability[data-ability="${name}"]`); if (!el) return; el.classList.toggle('active', active); el.classList.toggle('cooling', ratio > 0.02 && !active); const bar = el.querySelector('i'); if (bar) bar.style.width = Math.max(0, Math.min(1, ratio)) * 100 + '%'; };
    setAbility('pulse', ts.cooldowns.pulse / 1.0);
    setAbility('phase', ts.cooldowns.phase / 0.75, w.phaseEnabled && w.phase === 1);
    setAbility('record', rec.active ? 1 : 0, rec.active);
    if (game.chronoExtra) for (const k of ['vision', 'bridge', 'trap']) { const cd = game.chronoExtra.cd[k] || 0; setAbility(k, cd / 8, false); }
    if (game.photoResearch?.active) { $('hud')?.classList.add('photo-dim'); } else { $('hud')?.classList.remove('photo-dim'); }
    $('record-label').textContent = ts.recordLabel;
    const recEl = document.querySelector('.ability[data-ability="record"]'); if (recEl && recEl.dataset.label !== ts.recordLabel) recEl.dataset.label = ts.recordLabel;
    const rwEl = document.querySelector('.ability[data-ability="rewind"]'); if (rwEl) { rwEl.classList.toggle('active', ts.rewinding); const b = rwEl.querySelector('i'); if (b) b.style.width = ts.rewinding ? '100%' : ts.snapshots.length > 2 ? '0%' : '0%'; }
    const devEl = document.querySelector('.ability[data-ability="device"]'); if (devEl) { const b = devEl.querySelector('i'); if (b) b.style.width = p.aiming ? Math.min(1, game.chargeT / 0.6) * 100 + '%' : Math.max(0, 1 - game.attackCd / 0.3) * 100 + '%'; devEl.classList.toggle('active', p.aiming); }
    $('crosshair').classList.toggle('aiming', p.aiming);
    // Awareness
    const aw = $('awareness'); const ec = game.enemyController;
    if (ec.chasing) { aw.classList.remove('hidden'); $('awareness-text').textContent = 'DETECTED — BREAK LINE OF SIGHT'; $('awareness-fill').style.width = '100%'; }
    else if (ec.suspicious || ec.awareness > 0.12) { aw.classList.remove('hidden'); $('awareness-text').textContent = ec.suspicious ? 'SEARCHING' : 'SOMETHING IS NEAR'; $('awareness-fill').style.width = Math.min(100, ec.awareness * 100) + '%'; }
    else aw.classList.add('hidden');
    // Chips
    const chips = [];
    if (p.dead) chips.push(['RECOVERING…', 'warn']);
    if (p.inAirPocket) chips.push(['AIR POCKET · OXYGEN REFILLING', 'good']);
    else if (p.isSwimming && st.oxygen < stats.maxOxygen * 0.3) chips.push(['LOW OXYGEN · REACH THE SURFACE', 'warn']);
    if (w.phaseEnabled) chips.push([`TIME PHASE · ${w.phase ? 'PAST' : 'PRESENT'} [${keyLabel(game.settings.bindings.phase)}]`, w.phase ? 'good' : '']);
    if (w.id === 'lab' && !w.powerOn) chips.push(['FACILITY POWER OFFLINE', 'warn']);
    if (game.clock) { const c = game.clock; chips.push([`${c.timeLabel} · ${c.phaseName.toUpperCase()} · ${c.weatherLabel}`, c.isNight ? '' : 'good']); }
    if (game.vehicle?.active) chips.push(['DRIVING JEEP · W/S/A/D · SHIFT BOOST · E EXIT', 'good']);
    if (w.biome === 'cave') chips.push(['UNDERGROUND · CRYSTAL LIGHT', '']);
    if (p.crouching) chips.push(['CROUCHED', 'good']);
    if (document.pointerLockElement !== game.canvas && game.mode === 'playing' && !game.paused && !game.panelOpen && !game.transitioning) chips.push(['CLICK TO CAPTURE MOUSE', 'warn']);
    const chipHtml = chips.map(([t, k]) => `<div class="chip ${k}">${esc(t)}</div>`).join('');
    if (chipHtml !== this.lastChips) { $('status-chips').innerHTML = chipHtml; this.lastChips = chipHtml; }
    $('hud-coords').textContent = `${Math.round(p.root.position.x)} · ${Math.round(p.root.position.z)}  |  ${w.underwater ? 'DEPTH ' + Math.max(0, Math.round(-p.root.position.y)) + 'm' : 'ALT ' + Math.round(p.root.position.y) + 'm'}`;
    this._drawMinimap(game);
  }

  _drawMinimap(game) {
    const c = $('minimap'), ctx = c.getContext('2d'), W = c.width, H = c.height, cx = W / 2, cy = H / 2, R = W / 2 - 3; const p = game.player, w = game.world; if (!w) return;
    ctx.clearRect(0, 0, W, H); ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R); grad.addColorStop(0, 'rgba(17,42,37,0.92)'); grad.addColorStop(1, 'rgba(4,12,11,0.95)'); ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    const scale = 1.95; const px = p.root.position.x, pz = p.root.position.z; const mapX = (x) => cx + (x - px) * scale, mapY = (z) => cy + (z - pz) * scale;
    ctx.strokeStyle = 'rgba(211,179,114,0.14)'; ctx.lineWidth = 1; for (const r of [R * 0.35, R * 0.68]) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.stroke();
    // subtle structures: colliders footprints
    ctx.fillStyle = 'rgba(160,186,176,0.16)'; for (const col of w.colliders) { if (col.phase !== null && col.phase !== undefined && col.phase !== w.phase) continue; if (col.type === 'box') { const x = mapX((col.minX + col.maxX) / 2), y = mapY((col.minZ + col.maxZ) / 2), ww = (col.maxX - col.minX) * scale, hh = (col.maxZ - col.minZ) * scale; if (x + ww < 0 || y + hh < 0 || x - ww > W || y - hh > H) continue; ctx.fillRect(x - ww / 2, y - hh / 2, ww, hh); } else { const x = mapX(col.x), y = mapY(col.z); if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue; ctx.beginPath(); ctx.arc(x, y, Math.min(R, col.r * scale), 0, Math.PI * 2); ctx.fill(); } }
    // interactables
    for (const it of w.interactables) { if (!it.enabled) continue; const x = mapX(it.position.x), y = mapY(it.position.z); if (x < 0 || x > W || y < 0 || y > H) continue; ctx.fillStyle = it.cloneAllowed ? 'rgba(240,212,155,0.85)' : 'rgba(127,209,255,0.7)'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); }
    // enemies
    for (const e of game.enemyController.list) { if (e.dead || e.active === false) continue; const x = mapX(e.mesh.position.x), y = mapY(e.mesh.position.z); if (x < 0 || x > W || y < 0 || y > H) continue; ctx.fillStyle = e.state === 'CHASE' ? 'rgba(255,92,70,0.95)' : 'rgba(255,130,100,0.6)'; ctx.beginPath(); ctx.arc(x, y, e.cfg.boss ? 4 : 2.5, 0, Math.PI * 2); ctx.fill(); }
    // objective marker
    const obj = game.missionSystem.activeObjective(w.id, 'main'); let target = null;
    if (obj) {
      if (obj.event === 'gateway' && w.gateway) target = { x: w.gateway.x, z: w.gateway.z };
      else if (obj.event === 'fragment') { const it = w.interactables.find((i) => i.id === 'fragment' && i.enabled); if (it) target = { x: it.position.x, z: it.position.z }; }
      else if (obj.event === 'restore_power') { const it = w.interactables.find((i) => i.id === 'generator'); if (it) target = { x: it.position.x, z: it.position.z }; }
      else if (obj.event === 'boss_defeated') { const b = game.enemyController.list.find((e) => e.cfg.boss && !e.dead); if (b) target = { x: b.mesh.position.x, z: b.mesh.position.z }; }
      else { const z = w.zones.find((zz) => zz.event === obj.event); if (z) target = { x: z.x, z: z.z }; else { const it = w.interactables.find((i) => i.enabled && i.cloneAllowed && !i.id.endsWith('_hint') && !i.id.endsWith('_seal')); if (it) target = { x: it.position.x, z: it.position.z }; } }
      if (target) { let dx = (target.x - px) * scale, dy = (target.z - pz) * scale; const dist = Math.hypot(dx, dy); if (dist > R - 9) { dx *= (R - 9) / dist; dy *= (R - 9) / dist; } const mx = cx + dx, my = cy + dy; ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2); ctx.fillStyle = '#f0d49b'; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5.5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-5.5, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    }
    // player arrow
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI - p.yaw); ctx.fillStyle = '#b8fff4'; ctx.strokeStyle = 'rgba(0,20,18,0.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.restore();
    ctx.strokeStyle = 'rgba(211,179,114,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  }

  // ---------- Cinematics ----------
  playCinematic(steps, { onStep = null, onDone = null, skippable = true } = {}) {
    this._cineDone = onDone; const token = {}; this._cineToken = token; const cine = $('cinema'); cine.classList.remove('hidden'); $('cinema-chapter').textContent = ''; $('cinema-title').classList.remove('show'); $('cinema-title').textContent = ''; $('cinema-text').classList.remove('show'); $('cinema-text').textContent = ''; $('cinema-skip').style.display = skippable ? '' : 'none';
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const run = async (i) => {
      if (token !== this._cineToken) return;
      if (i >= steps.length) { this._finishCine(token); return; }
      const s = steps[i]; $('cinema-chapter').textContent = s.chapter || ''; $('cinema-title').textContent = s.title || ''; $('cinema-title').classList.remove('show'); $('cinema-text').textContent = s.text || ''; $('cinema-text').classList.remove('show');
      try { onStep?.(s, i); } catch (e) { console.warn(e); }
      await wait(s.titleDelay ?? 180); if (token !== this._cineToken) return; if (s.title) $('cinema-title').classList.add('show');
      await wait(s.textDelay ?? 500); if (token !== this._cineToken) return; if (s.text) $('cinema-text').classList.add('show');
      await wait(Math.max(300, (s.duration || 4) * 1000 - (s.titleDelay ?? 180) - (s.textDelay ?? 500))); if (token !== this._cineToken) return;
      $('cinema-title').classList.remove('show'); $('cinema-text').classList.remove('show'); await wait(260); if (token !== this._cineToken) return; run(i + 1);
    };
    setTimeout(() => run(0), 60);
  }
  skipCinematic() { if (!this._cineToken) return; const t = this._cineToken; this._cineToken = null; this._finishCine(t); }
  cancelCinematic() { this._cineToken = null; this._cineDone = null; document.getElementById('cinema').classList.add('hidden'); }
  _finishCine(token) {
    if (this._finalizedCine === token) return; this._finalizedCine = token; this._cineToken = null; $('cinema').classList.add('hidden');
    const done = this._cineDone; this._cineDone = null; try { done?.(); } catch (e) { console.error(e); }
  }

  showChoice(canHidden, canWitness = false) { $('choice-hidden').disabled = !canHidden; $('choice-witness').disabled = !canWitness; $('choice').classList.remove('hidden'); $('hud').classList.add('hidden'); }
  hideChoice() { $('choice').classList.add('hidden'); }
  showEnding(data) { $('ending-kicker').textContent = data.kicker || 'ENDING'; $('ending-title').textContent = data.title || ''; $('ending-text').textContent = data.text || ''; $('ending-stats').innerHTML = (data.stats || []).map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join(''); $('ending').classList.remove('hidden'); }
  hideEnding() { $('ending').classList.add('hidden'); }

  // ---------- Panels ----------
  openPanel(name, opts = {}) {
    this.panelOpts = opts; this.panelFrom = opts.from || 'pause'; if (name === 'settings' || name === 'controls' || name === 'load' || name === 'credits') this.currentTab = name; else { this.currentTab = (name === 'abilities' || name === 'skills') ? 'skills' : name; }
    this.panelTabs = name === 'achievements' ? ['inventory', 'skills', 'missions', 'journal', 'research', 'gallery', 'achievements', 'map'] : (name === 'research' || name === 'gallery' ? ['inventory', 'skills', 'missions', 'journal', 'research', 'gallery', 'achievements', 'map'] : ['inventory', 'skills', 'missions', 'journal', 'research', 'gallery', 'map']);
    if (name === 'journal' && opts.selected) this.selectedLore = opts.selected;
    if (this.currentTab === 'map' && !this.selectedMapLoc) this.selectedMapLoc = this.game.state.currentLocation;
    $('panel').classList.remove('hidden'); this._renderPanel();
  }
  switchTab(tab) { this.currentTab = tab; if (tab === 'map' && !this.selectedMapLoc) this.selectedMapLoc = this.game.state.currentLocation; this._renderPanel(); }
  closePanel() { $('panel').classList.add('hidden'); this.remapping = null; }
  _renderPanel() {
    const name = this.currentTab, game = this.game;
    const meta = { inventory: ['ARCHIVE', 'INVENTORY'], skills: ['CHRONO CORE', 'SKILL TREE'], missions: ['EXPEDITION', 'MISSION LOG'], journal: ['ARCHIVE', 'JOURNAL'], map: ['NAVIGATION', 'WORLD MAP'], settings: ['SYSTEM', 'SETTINGS'], controls: ['SYSTEM', 'CONTROLS'], load: ['ARCHIVE', 'SAVE ARCHIVES'], credits: ['ABOUT', 'CREDITS'], research: ['RESEARCH', 'RESEARCH JOURNAL'], gallery: ['RESEARCH', 'PHOTO ARCHIVE'], achievements: ['PROFILE', 'ACHIEVEMENTS'] }[name] || ['ARCHIVE', name.toUpperCase()];
    $('panel-kicker').textContent = meta[0]; $('panel-title').textContent = meta[1];
    const tabs = $('panel-tabs');
    if (this.panelTabs.includes(name)) tabs.innerHTML = this.panelTabs.map((t) => `<button class="panel-tab ${t === name ? 'active' : ''}" data-tab="${t}">${({ inventory: 'INVENTORY', skills: 'SKILLS', missions: 'MISSIONS', journal: 'JOURNAL', research: 'RESEARCH', gallery: 'PHOTOS', achievements: 'AWARDS', map: 'WORLD MAP' })[t]}</button>`).join(''); else tabs.innerHTML = '';
    $('panel-body').innerHTML = this._bodyHtml(name); $('panel-footer').innerHTML = this._footerHtml(name); $('panel-body').scrollTop = 0;
  }
  _footerHtml(name) {
    const s = this.panelTabs.includes(name) ? 'ESC / ✕ — CLOSE · GAME IS PAUSED' : (this.panelFrom === 'menu' ? 'ESC / ✕ — BACK TO MENU' : 'ESC / ✕ — BACK');
    return `<span>${s}</span><span>${this.panelFrom === 'pause' && this.panelTabs.includes(name) ? '<button class="btn-small" data-save-now="1">SAVE PROGRESS TO SLOT</button>' : ''}</span>`;
  }
  _bodyHtml(name) {
    switch (name) {
      case 'inventory': return this._inventoryHtml();
      case 'skills': return this._skillsHtml();
      case 'missions': return this._missionsHtml();
      case 'journal': return this._journalHtml();
      case 'map': return this._mapHtml();
      case 'settings': return this._settingsHtml();
      case 'controls': return this._controlsHtml();
      case 'load': return this._loadHtml();
      case 'credits': return this._creditsHtml();
      case 'research': return this.game.photoResearch.panelHtml('research');
      case 'gallery': return this.game.photoResearch.panelHtml('gallery');
      case 'achievements': return this.game.photoResearch.panelHtml('achievements');
      default: return '';
    }
  }

  _inventoryHtml() {
    const st = this.game.state; const collected = st.collected || [];
    const cards = collected.map((name) => { const def = ITEM_DEFS[name] || { type: 'relic', description: 'An artifact recovered during the expedition.' }; const glyph = ({ fragment: '◈', key: '✦', material: '⬡', document: '▤', relic: '♜' })[def.type] || '◇'; return `<div class="item-card"><div class="item-glyph">${glyph}</div><div><h4>${esc(name)}</h4><p>${esc(def.description)}</p><span class="tag">${esc(def.type)} · RECOVERED</span></div></div>`; }).join('');
    const alloy = st.inventory?.['Ancient Alloy'] || 0; const stats = this.game.stats;
    return `<p class="panel-intro">Everything Dr. Elara Voss has recovered from the lost worlds. Fragments and keys open the way forward; documents and relics fill the Journal and strengthen the archive.</p>
      <div class="panel-cols"><div><div class="section-title">RECOVERED ITEMS · ${collected.length}</div><div class="card-list">${cards || '<div class="empty-note">Nothing recovered yet. Explore the Verdant Expanse and search ruins, chests and expedition camps.</div>'}<div class="item-card"><div class="item-glyph">⬡</div><div><h4>Ancient Alloy <span style="color:var(--gold-2)">× ${alloy}</span></h4><p>Aetherian metal recovered from mechanisms. Each disabled guardian yields one unit.</p><span class="tag">material · crafting</span></div></div></div></div>
      <div><div class="section-title">EXPEDITION STATUS</div><div class="stat-grid"><div class="stat-box"><span>FRAGMENTS</span><b>${(st.fragments || []).length} / 8</b></div><div class="stat-box"><span>SKILL POINTS</span><b>${st.skillPoints || 0}</b></div><div class="stat-box"><span>REGIONS UNLOCKED</span><b>${(st.unlocked || []).length} / 9</b></div><div class="stat-box"><span>ENEMIES DISABLED</span><b>${st.kills || 0}</b></div></div>
      <div class="section-title" style="margin-top:22px">FIELD EQUIPMENT</div><div class="equip-list"><div class="equip-row"><span>Aether Field Device</span><b>MK I · ${Math.round(stats.damageMul * 100)}% output</b></div><div class="equip-row"><span>Diving rebreather</span><b>${stats.maxOxygen}s oxygen</b></div><div class="equip-row"><span>Chrono Core harness</span><b>${stats.maxChrono} energy</b></div><div class="equip-row"><span>Echo memory</span><b>${stats.recordDuration.toFixed(0)}s record · ${(4.2 + (st.skills?.echo || 0) * 1.5).toFixed(1)}s linger</b></div><div class="equip-row"><span>Recall buffer</span><b>${stats.rewindTime.toFixed(0)}s rewind</b></div><div class="equip-row"><span>Pulse lens</span><b>${stats.pulseRange.toFixed(0)}m range</b></div></div></div></div>`;
  }

  _skillsHtml() {
    const st = this.game.state, skills = st.skills || {}, pts = st.skillPoints || 0; const branches = ['Survival', 'Movement', 'Stealth', 'Combat', 'Time', 'Exploration'];
    const groups = branches.map((branch) => { const items = SKILLS.filter((s) => s.branch === branch).map((s) => { const lvl = skills[s.id] || 0, maxed = lvl >= s.max, cost = skillCost(lvl), can = !maxed && pts >= cost; return `<button class="skill-card ${maxed ? 'maxed' : ''} ${!can && !maxed ? 'cant' : ''}" data-skill="${s.id}" ${maxed ? 'disabled' : ''}><div class="skill-glyph">${s.glyph}</div><div style="flex:1"><h4>${esc(s.name)}</h4><p>${esc(s.description)}</p><div class="skill-levels">${Array.from({ length: s.max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div></div><span class="skill-cost">${maxed ? 'MAX' : cost + ' PT'}</span></button>`; }).join(''); return `<div class="skill-branch"><div class="section-title">${branch.toUpperCase()}</div><div class="skill-grid">${items}</div></div>`; }).join('');
    const stats = this.game.stats; const stt = this.game.state;
    return `<p class="panel-intro">Spend skill points earned from objectives, side missions and Chrono Core fragments. Every upgrade changes the game immediately.</p><div class="skill-layout"><div>${groups}</div><div class="skill-side"><div class="section-title">SKILL POINTS</div><div class="big-number">${pts}</div><p class="panel-intro" style="margin-top:8px">Each completed objective gives 1 point. Completing a main or side mission gives 1 more.</p><div class="section-title" style="margin-top:22px">CURRENT CAPABILITIES</div><div class="equip-list"><div class="equip-row"><span>Health</span><b>${stats.maxHealth}</b></div><div class="equip-row"><span>Stamina</span><b>${stats.maxStamina}</b></div><div class="equip-row"><span>Chrono energy</span><b>${stats.maxChrono}</b></div><div class="equip-row"><span>Oxygen</span><b>${stats.maxOxygen}</b></div><div class="equip-row"><span>Move speed</span><b>${Math.round(stats.moveMul * 100)}%</b></div><div class="equip-row"><span>Device damage</span><b>${Math.round(stats.damageMul * 100)}%</b></div><div class="equip-row"><span>Detection speed</span><b>${Math.round(stats.detectMul * 100)}%</b></div><div class="equip-row"><span>Rewind history</span><b>${stats.rewindTime.toFixed(0)}s</b></div><div class="equip-row"><span>Pulse range</span><b>${stats.pulseRange.toFixed(0)}m</b></div><div class="equip-row"><span>Record time</span><b>${stats.recordDuration.toFixed(0)}s</b></div></div></div></div>`;
  }

  _missionBlock(locId, type, extraClass = '') {
    const m = MISSIONS[locId]?.[type]; if (!m) return '';
    const s = this.game.missionSystem.st(locId, type); const lines = m.objectives.map((o, i) => { const done = i < s.index || s.complete; const current = !s.complete && i === s.index; return `<div class="obj-line ${done ? 'done' : ''} ${current ? 'current' : ''}"><span class="obj-mark">${done ? '✓' : current ? '◆' : ''}</span><span>${esc(o.text)}</span><span class="obj-reward">${done ? 'DONE' : '+1 PT'}</span></div>`; }).join('');
    return `<div class="mission-block ${type} ${extraClass}"><div class="mission-head"><div><h3>${esc(m.title)}</h3><small>${esc(m.subtitle)} · ${s.complete ? 'COMPLETE' : 'ACTIVE'}</small></div><div class="big-number" style="font-size:30px">${s.complete ? '✓' : Math.min(s.index + 1, m.objectives.length) + '/' + m.objectives.length}</div></div><p>${esc(m.description)}</p>${lines}</div>`;
  }
  _exploreBlock(locId) {
    const def = EXPLORATION[locId]; if (!def) return ''; const ex = this.game.exploration.summary(locId);
    const regions = def.regions.map((r) => { const f = ex.regions.includes(r.id); return `<div class="obj-line ${f ? 'done' : ''}"><span class="obj-mark">${f ? '✓' : '◇'}</span><span>${f ? esc(r.name) + ' — ' + esc(r.desc) : 'Undiscovered area — explore to reveal'}</span><span class="obj-reward">${f ? 'FOUND' : '???'}</span></div>`; }).join('');
    const tasks = def.tasks.map((t) => { const d = ex.tasks.includes(t.id); return `<div class="obj-line ${d ? 'done' : ''}"><span class="obj-mark">${d ? '✓' : '○'}</span><span>${esc(t.title)} — <em style="opacity:.82;font-style:normal">${esc(t.desc)}</em></span><span class="obj-reward">${d ? 'DONE' : esc(TASK_REWARD_LABEL(t.reward).toUpperCase())}</span></div>`; }).join('');
    return `<div class="mission-block ${ex.complete ? 'done' : ''}"><div class="mission-head"><div><h3>Exploration — ${esc(LOCATION_BY_ID[locId]?.short || locId)}</h3><small>AREA COMPLETION ${ex.pct}% · ${ex.regionsFound}/${ex.regionsTotal} AREAS · ${ex.tasksDone}/${ex.tasksTotal} OPTIONAL</small></div><div class="big-number" style="font-size:30px">${ex.pct}%</div></div><div style="height:8px;background:rgba(255,255,255,.08);border-radius:4px;overflow:hidden;margin:8px 0 14px"><div style="height:100%;width:${ex.pct}%;background:linear-gradient(90deg,var(--teal),var(--gold-2))"></div></div><div class="section-title">SUB-REGIONS · ${ex.regionsFound}/${ex.regionsTotal}</div>${regions}<div class="section-title" style="margin-top:16px">OPTIONAL ACTIVITIES · ${ex.tasksDone}/${ex.tasksTotal}</div>${tasks}</div>`;
  }
  _missionsHtml() {
    const st = this.game.state, cur = st.currentLocation;
    let html = `<p class="panel-intro">The fate of two worlds is one story told across nine regions. Main objectives open the next gateway. Side missions and exploration tasks are optional and reward extra skill points or equipment upgrades.</p>${this._missionBlock(cur, 'main')}${this._missionBlock(cur, 'side')}${this._exploreBlock(cur)}<div class="section-title" style="margin-top:22px">THE OTHER LOST WORLDS</div>`;
    for (const loc of LOCATIONS) { if (loc.id === cur) continue; const unlocked = st.unlocked.includes(loc.id); const m = MISSIONS[loc.id]; const s = this.game.missionSystem.st(loc.id, 'main'); const exs = unlocked && EXPLORATION[loc.id] ? this.game.exploration.summary(loc.id) : null; const sub = unlocked ? `${m.main.title}${s.complete ? ' · COMPLETE' : ' · ' + m.main.objectives.length + ' objectives'} · Side: ${m.side.title}` + (exs ? ` · Area ${exs.pct}% (${exs.regionsFound}/${exs.regionsTotal} areas, ${exs.tasksDone}/${exs.tasksTotal} optional)` : '') : 'Locked — reach this region through the previous gateway.'; html += `<div class="mission-block ${unlocked ? '' : 'locked'}" style="padding:13px 18px"><div class="mission-head"><div><h3 style="font-size:17px">${loc.numeral} — ${esc(loc.name)}</h3><small>${esc(loc.region)}</small></div><div style="font-family:var(--font-tech);font-size:10px;letter-spacing:.14em;color:${unlocked ? 'var(--teal)' : 'var(--muted)'}">${unlocked ? (s.complete ? 'COMPLETE' : 'UNLOCKED') : 'LOCKED'}</div></div><p style="margin:8px 0 0;font-size:12px">${esc(sub)}</p></div>`; }
    return html;
  }

  _journalHtml() {
    const st = this.game.state; const found = LORE.filter((l) => st.lore.includes(l.id)); if (!this.selectedLore || !found.some((l) => l.id === this.selectedLore)) this.selectedLore = found[0]?.id || null;
    const sel = LORE.find((l) => l.id === this.selectedLore);
    const list = found.map((l) => `<button class="skill-card ${l.id === this.selectedLore ? 'maxed' : ''}" data-lore="${l.id}" style="width:100%"><div class="skill-glyph">▤</div><div style="flex:1;text-align:left"><h4>${esc(l.title)}</h4><p>${esc(LOCATION_BY_ID[l.location]?.short || '')} · ${esc(l.kind)}</p></div></button>`).join('');
    const detail = sel ? `<div class="mission-block main"><div class="mission-head"><div><h3>${esc(sel.title)}</h3><small>${esc(sel.kind)} · ${esc(LOCATION_BY_ID[sel.location]?.name || '')}</small></div><div class="big-number" style="font-size:26px">▤</div></div><p style="font-size:14.5px;line-height:1.8;color:#ece2cf">${esc(sel.text)}</p></div><p class="panel-intro">${sel.kind === 'Recording' ? 'Audio transcript reconstructed from the research terminal.' : sel.kind === 'Memory' ? 'Holographic memory recovered from an Aetherian record stone.' : 'Document recovered during exploration.'}</p>` : '<div class="empty-note">No records recovered yet. Look for glowing steles, terminals and journals in each region.</div>';
    const dlog = (this.game.state.discoveryLog || []).slice(-60).reverse(); const kinds = { region: 'AREA', puzzle: 'PUZZLE', vault: 'VAULT', note: 'NOTE' };
    const logHtml = dlog.map((e) => `<div class="obj-line done"><span class="obj-mark">${e.kind === 'vault' ? '▣' : e.kind === 'puzzle' ? '◈' : '✦'}</span><span><b>${esc(kinds[e.kind] || 'FOUND')} · ${esc(LOCATION_BY_ID[e.loc]?.short || e.loc || '')}</b> — ${esc(e.title)}. ${esc(e.text || '')}</span></div>`).join('');
    return `<p class="panel-intro">${found.length} of ${LORE.length} records recovered. Every lost world adds one piece of the story. The discovery log records the areas, puzzles and vaults you have found.</p><div class="panel-cols"><div><div class="section-title">RECOVERED RECORDS</div><div class="card-list">${list || '<div class="empty-note">Empty archive.</div>'}</div></div><div><div class="section-title">TRANSCRIPT</div>${detail}<div class="section-title" style="margin-top:22px">DISCOVERY LOG · ${dlog.length}</div>${logHtml || '<div class="empty-note">No discoveries yet. Explore each region to fill the log.</div>'}</div></div>`;
  }

  _mapHtml() {
    const st = this.game.state; const selectedId = this.selectedMapLoc || st.currentLocation; const sel = LOCATION_BY_ID[selectedId];
    const order = LOCATIONS; let routes = '';
    for (let i = 0; i < order.length - 1; i++) { const a = order[i].map, b = order[i + 1].map; const dx = b.x - a.x, dy = b.y - a.y; const len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) * 180 / Math.PI; const unlocked = st.unlocked.includes(order[i + 1].id); routes += `<div class="map-route" style="left:${a.x}%;top:${a.y}%;width:${len}%;transform:rotate(${ang}deg);opacity:${unlocked ? .9 : .32}"></div>`; }
    // connection from temple to coral (gateway descent) and water route
    const nodes = order.map((l) => { const unlocked = st.unlocked.includes(l.id); const visited = (st.visited || []).includes(l.id); const current = st.currentLocation === l.id; const cls = !unlocked ? 'locked' : current ? 'current' : !visited ? 'frontier' : ''; return `<button class="map-node ${cls}" data-map-node="${l.id}" style="left:${l.map.x}%;top:${l.map.y}%" ${unlocked ? '' : 'disabled'}>${l.numeral}${current ? '<span class="node-pulse"></span>' : ''}<span class="node-label">${esc(l.short.toUpperCase())}</span></button>`; }).join('');
    const unlocked = st.unlocked.includes(sel.id); const visited = (st.visited || []).includes(sel.id); const sum = this.game.missionSystem.summary(sel.id); const canTravel = unlocked && sel.id !== st.currentLocation;
    const lockedText = !unlocked ? 'Not yet charted. Complete the previous region and pass through its gateway to reveal this location.' : sel.description;
    const exDef = EXPLORATION[sel.id]; const exs = unlocked && exDef ? this.game.exploration.summary(sel.id) : null;
    const exHtml = exs ? `<div class="stat-grid" style="margin-top:10px"><div class="stat-box"><span>AREA COMPLETION</span><b>${exs.pct}%</b></div><div class="stat-box"><span>SUB-REGIONS</span><b>${exs.regionsFound} / ${exs.regionsTotal}</b></div><div class="stat-box"><span>OPTIONAL TASKS</span><b>${exs.tasksDone} / ${exs.tasksTotal}</b></div><div class="stat-box"><span>ROUTES</span><b>${exs.regionsFound > 0 ? 'CHARTED' : 'UNKNOWN'}</b></div></div><div class="section-title" style="margin-top:14px">REGIONS &amp; DISCOVERIES</div><div style="font-size:12px;line-height:1.7">${exDef.regions.map((r) => exs.regions.includes(r.id) ? `<div style="color:#cfe9e2">✦ ${esc(r.name)} <span style="color:var(--muted)">— ${esc(r.desc)}</span></div>` : `<div style="color:var(--muted)">◇ ${exs.regions.some((id) => exDef.regions.find((rr) => rr.id === id) && Math.hypot((exDef.regions.find((rr) => rr.id === id).x) - r.x, (exDef.regions.find((rr) => rr.id === id).z) - r.z) < r.r + 14) ? 'Uncharted area' : 'Hidden — explore to reveal'}</div>`).join('')}</div>` : '';
    return `<div class="map-layout"><div class="map-canvas-wrap"><div class="map-region-label" style="left:18px;top:14px">THE FORGOTTEN SURFACE</div><div class="map-region-label" style="right:18px;top:14px;left:auto;color:rgba(127,209,255,.72)">VII – IX · THE WATERWORLD</div>${routes}${nodes}</div><div class="map-detail"><div class="eyebrow gold">${sel.region}</div><h3>${esc(unlocked ? sel.name : sel.numeral + ' — UNDISCOVERED')}</h3><div class="map-tagline">${esc(unlocked ? sel.tagline : 'The archive has no record of this place yet.')}</div><p>${esc(lockedText)}</p><div class="stat-grid"><div class="stat-box"><span>MAIN MISSION</span><b style="font-size:16px;line-height:1.25">${unlocked ? esc(sum.mainProgress) : '—'}</b></div><div class="stat-box"><span>SIDE MISSION</span><b style="font-size:16px;line-height:1.25">${unlocked ? (sum.sideDone ? 'DONE' : 'OPEN') : '—'}</b></div></div>${exHtml}<button class="btn-small" data-fast-travel="${sel.id}" ${canTravel ? '' : 'disabled'}>${sel.id === st.currentLocation ? 'YOU ARE HERE' : unlocked ? (visited ? 'FAST TRAVEL' : 'TRAVEL TO REGION') : 'LOCKED'}</button><div class="map-legend"><span><i style="background:var(--teal)"></i>CURRENT</span><span><i style="background:var(--gold-2)"></i>UNEXPLORED</span><span><i style="background:rgba(239,231,214,.3)"></i>LOCKED</span></div></div></div>`;
  }

  _settingsHtml() {
    const s = this.game.settings; const q = s.quality; const qualities = [['low', 'LOW', 'Best performance'], ['medium', 'MEDIUM', 'Balanced'], ['high', 'HIGH', 'Recommended'], ['ultra', 'ULTRA', 'Maximum detail']];
    return `<p class="panel-intro">Changes apply immediately. Quality settings change render resolution, shadows, bloom and particle density.</p>
      <div class="quality-presets">${qualities.map(([id, label, desc]) => `<button class="quality-btn ${q === id ? 'active' : ''}" data-quality="${id}"><b>${label}</b>${desc}</button>`).join('')}</div>
      <div class="settings-grid"><div>
        <div class="section-title">CONTROLS & DISPLAY</div>
        <div class="setting-row"><label for="set-sens">Mouse sensitivity <span class="setting-note">Camera turn speed while the mouse is captured.</span></label><input id="set-sens" type="range" min="0.3" max="2.5" step="0.05" value="${s.mouseSensitivity}" data-setting="mouseSensitivity"><span class="setting-val">${Number(s.mouseSensitivity).toFixed(2)}</span></div>
        <div class="setting-row"><label for="set-fov">Field of view <span class="setting-note">Base camera angle. Lower is more cinematic.</span></label><input id="set-fov" type="range" min="52" max="78" step="1" value="${s.fov || 60}" data-setting="fov"><span class="setting-val">${Math.round(s.fov || 60)}°</span></div>
        <div class="setting-row"><label for="set-sub">Subtitles <span class="setting-note">Story subtitles and cinematic text.</span></label><input id="set-sub" type="checkbox" ${s.subtitles ? 'checked' : ''} data-setting="subtitles"></div>
        <div class="setting-row"><label for="set-diff">Difficulty <span class="setting-note">Easy: enemies deal 35% less damage. Hard: 35% more.</span></label><select id="set-diff" data-setting="difficulty">${[['easy','Easy'],['normal','Normal'],['hard','Hard']].map(([v,l])=>`<option value="${v}" ${s.difficulty===v?'selected':''}>${l}</option>`).join('')}</select><span class="setting-val"></span></div>
        <div class="setting-row"><label for="set-subsize">Subtitle size <span class="setting-note">Accessibility: text size for subtitles.</span></label><select id="set-subsize" data-setting="subtitleSize">${[['small','Small'],['medium','Medium'],['large','Large']].map(([v,l])=>`<option value="${v}" ${s.subtitleSize===v?'selected':''}>${l}</option>`).join('')}</select><span class="setting-val"></span></div>
      </div><div>
        <div class="section-title">AUDIO</div>
        <div class="setting-row"><label for="set-master">Master volume</label><input id="set-master" type="range" min="0" max="1" step="0.05" value="${s.master}" data-setting="master"><span class="setting-val">${Math.round(s.master * 100)}%</span></div>
        <div class="setting-row"><label for="set-music">Music</label><input id="set-music" type="range" min="0" max="1" step="0.05" value="${s.music}" data-setting="music"><span class="setting-val">${Math.round(s.music * 100)}%</span></div>
        <div class="setting-row"><label for="set-sfx">Effects</label><input id="set-sfx" type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-setting="sfx"><span class="setting-val">${Math.round(s.sfx * 100)}%</span></div>
        <div class="setting-row"><label for="set-amb">Ambience</label><input id="set-amb" type="range" min="0" max="1" step="0.05" value="${s.ambient}" data-setting="ambient"><span class="setting-val">${Math.round(s.ambient * 100)}%</span></div>
      </div></div>`;
  }

  _controlsHtml() {
    const b = this.game.settings.bindings; const remap = (action, label, note = '') => `<div class="control-row"><span>${label}${note ? ' <small style="color:var(--muted)">· ' + note + '</small>' : ''}</span><span class="control-keys"><kbd class="key remap-btn ${this.remapping === action ? 'listening' : ''}" data-remap="${action}" title="Click, then press a new key">${this.remapping === action ? 'PRESS A KEY…' : keyLabel(b[action])}</kbd></span></div>`;
    const fixed = (label, keys) => `<div class="control-row"><span>${label}</span><span class="control-keys">${keys.map((k) => `<kbd class="key">${k}</kbd>`).join('')}</span></div>`;
    return `<p class="panel-intro">Keyboard and mouse controls. Click a gold key to remap it. Gameplay is paused while this panel is open.</p><div class="controls-grid"><div><div class="section-title">MOVEMENT</div>${fixed('Move', ['W', 'A', 'S', 'D'])}${fixed('Rotate camera', ['MOUSE'])}${fixed('Jump / ascend underwater', ['SPACE'])}${fixed('Sprint / fast swim', ['SHIFT'])}${fixed('Crouch / descend underwater', ['CTRL'])}${fixed('Dodge', [keyLabel(b.dodge)])}${fixed('Interact / climb', [keyLabel(b.interact)])}</div><div><div class="section-title">CHRONO CORE & COMBAT</div>${remap('pulse', 'Chrono Pulse', 'stun and reveal')}${remap('record', 'Record / replay echo', 'tap or hold')}${remap('rewind', 'Time Rewind', 'hold')}${remap('phase', 'Time Phase', 'present / past')}${fixed('Primary attack / aim / charged attack', ['LMB', 'RMB'])}${fixed('World map', [keyLabel(b.map)])}${fixed('Inventory', [keyLabel(b.inventory)])}${fixed('Missions & skills', [keyLabel(b.missions)])}${fixed('Pause / release mouse', ['ESC'])}</div></div><div class="controls-note"><b>Chrono tips:</b> Tap <kbd>${keyLabel(b.record)}</kbd> to record, tap it again to store the echo, then tap it a third time to replay it. Hold it for 0.7s to overwrite the stored echo. Hold <kbd>${keyLabel(b.rewind)}</kbd> to rewind. Press <kbd>${keyLabel(b.phase)}</kbd> where time is anchored. Underwater, <kbd>SPACE</kbd> ascends, <kbd>CTRL</kbd> descends, and oxygen refills at the surface or inside glowing air pockets.</div>`;
  }

  _loadHtml() {
    const list = this.game.saveSystem.list(); const fromPause = this.panelFrom === 'pause';
    return `<p class="panel-intro">${fromPause ? 'Save to one of three manual slots or load an archive. The automatic save updates at checkpoints.' : 'Load an expedition archive. Damaged slots are marked and ignored safely.'}</p><div class="slot-list">${list.map((s) => { const label = s.slot === 'auto' ? 'AUTO SAVE' : 'ARCHIVE SLOT ' + s.slot; if (!s.exists) return `<div class="slot-card"><div class="slot-index">${s.slot === 'auto' ? 'A' : s.slot}</div><div class="slot-info"><h4>${label}</h4><p>${s.corrupt ? 'Damaged or incompatible save data. This slot is ignored.' : 'Empty slot.'}</p></div><div class="slot-actions">${fromPause && s.slot !== 'auto' ? `<button class="btn-small" data-save-slot="${s.slot}">SAVE HERE</button>` : ''}${s.corrupt ? `<button class="btn-small danger" data-delete-slot="${s.slot}">CLEAR</button>` : ''}</div></div>`; const m = s.meta; return `<div class="slot-card"><div class="slot-index">${s.slot === 'auto' ? 'A' : s.slot}</div><div class="slot-info"><h4>${label} — ${esc((m.locationName || '').replace(/_/g, ' '))}</h4><p>${fmtDate(s.savedAt)} · ${fmtTime(m.playtime)} · ${m.fragments || 0} fragments · ${m.unlocked || 1}/9 regions · ${Math.round((m.progress || 0) * 100)}% archive</p></div><div class="slot-actions">${fromPause && s.slot !== 'auto' ? `<button class="btn-small" data-save-slot="${s.slot}">OVERWRITE</button>` : ''}<button class="btn-small" data-load-slot="${s.slot}">LOAD</button><button class="btn-small danger" data-delete-slot="${s.slot}">DELETE</button></div></div>`; }).join('')}</div>`;
  }

  _creditsHtml() {
    return `<div class="panel-cols"><div><div class="section-title">CHRONO//ABYSS · THE LOST WORLDS</div><p class="panel-intro">A browser-based third-person action-adventure built with Three.js, WebGL, Web Audio and vanilla JavaScript. Nine connected regions, five Chrono Core abilities, stealth, combat, puzzles, and four endings.</p><div class="section-title">ASSET CREDITS</div><div class="card-list"><div class="item-card"><div class="item-glyph">◈</div><div><h4>Poly Haven — CC0 assets</h4><p>PBR textures: Forest Ground 04, Mossy Rock, Sandstone Blocks 05, Snow 02, Rock Face 03, Coral Ground 02, Rusty Metal 02, Rock Ground 02, Concrete Floor Worn 001, Tree Bark 03, Sand 01. Models: Fern 02, Calathea Orbifolia 01, Rock Moss Set 01, Boulder 01, Dead Tree Trunk 02, Grass Medium 01. HDRIs: Kloofendal 48d Partly Cloudy Pure Sky, Sunset in the Chalk Quarry. All CC0, from polyhaven.com.</p><span class="tag">CC0 · PUBLIC DOMAIN</span></div></div><div class="item-card"><div class="item-glyph">⚔</div><div><h4>Explorer.glb — Quaternius CC0</h4><p>Rigged explorer built from Quaternius packs released under CC0 1.0 Universal (public domain): Universal Base Characters [Standard] (Superhero_Male_FullBody mesh, 65-joint skeleton and textures), Universal Animation Library [Standard] and Universal Animation Library 2 [Standard] (17 skeletal clips: idle, walk, jog, sprint, crouch idle/walk, jump start/loop/land, swim forward/idle, roll, hit, death, interact, climb loop and ledge vault). The game adds a bone-bound field kit: jacket, sleeves, gloves, trousers, boots, hat, scarf, backpack, lamp and Chrono Core.</p><span class="tag">CC0 · QUATERNIUS</span></div></div><div class="item-card"><div class="item-glyph">♪</div><div><h4>Procedural audio</h4><p>All ambience, music pads, footsteps, weapon sounds, creature calls, alarms and UI cues are synthesised at runtime with the Web Audio API. No external audio files are used.</p><span class="tag">ORIGINAL · SYNTHESISED</span></div></div><div class="item-card"><div class="item-glyph">Aa</div><div><h4>Fonts</h4><p>Cinzel, Inter and Rajdhani, served by Google Fonts under the SIL Open Font License.</p><span class="tag">SIL OFL</span></div></div></div></div><div><div class="section-title">KNOWN LIMITATIONS</div><p class="panel-intro">This is a complete playable browser game, not a photoreal AAA production. Documented limits:</p><div class="card-list"><div class="item-card"><div><h4>Character range</h4><p>The explorer uses one rigged character asset with 17 skeletal clips covering idle, walk, jog, sprint, crouch, jump, landing, swimming, dodge roll, death, interaction and climbing; the field kit is built from code meshes bound to the skeleton bones. There is no facial rig, no cloth physics and no wall-climb loop in the source packs: the climb loop is cut from the ledge-vault clip, so the body bobs slightly with each cycle.</p></div></div><div class="item-card"><div><h4>Environment range</h4><p>Temples, palaces, lab rooms, corals, fish, tree canopies and enemies are built procedurally in code with downloaded PBR textures and plant/rock models. They do not use hand-sculpted hero assets.</p></div></div><div class="item-card"><div><h4>Audio range</h4><p>All sound is synthesised. Voices, recorded ambience and an orchestral score are not included.</p></div></div><div class="item-card"><div><h4>Physics range</h4><p>Collision uses terrain heightfields, platform boxes and 2D blockers, not a full rigid-body engine.</p></div></div></div></div></div>`;
  }

  _manualSave() {
    const st = this.game.state; const suggested = this.game.slot && this.game.slot !== 'auto' ? this.game.slot : 1;
    const res = this.game.saveSlot(suggested); if (res.ok) this.toast('ARCHIVE SAVED', `Expedition stored in slot ${suggested}.`, 'good');
  }

  _onPanelClick(e) {
    const t = e.target.closest('[data-tab],[data-skill],[data-lore],[data-map-node],[data-fast-travel],[data-quality],[data-remap],[data-save-slot],[data-load-slot],[data-delete-slot],[data-save-now]'); if (!t) return; const g = this.game;
    if (t.dataset.tab) { g.audio.play('ui'); g.switchPanel(t.dataset.tab); return; }
    if (t.dataset.skill) { g.audio.play('ui'); g.upgradeSkill(t.dataset.skill); this._renderPanel(); return; }
    if (t.dataset.lore) { g.audio.play('ui'); this.selectedLore = t.dataset.lore; this._renderPanel(); return; }
    if (t.dataset.mapNode) { g.audio.play('ui'); this.selectedMapLoc = t.dataset.mapNode; this._renderPanel(); return; }
    if (t.dataset.fastTravel) { g.audio.play('ui'); if (t.dataset.fastTravel !== g.state.currentLocation) g.fastTravel(t.dataset.fastTravel); return; }
    if (t.dataset.quality) { g.audio.play('ui'); g.setQuality(t.dataset.quality); this._renderPanel(); return; }
    if (t.dataset.remap) { g.audio.play('ui'); this.remapping = t.dataset.remap; this._renderPanel(); return; }
    if (t.dataset.saveSlot) { const slot = Number(t.dataset.saveSlot); const res = g.saveSlot(slot); this.toast(res.ok ? 'ARCHIVE SAVED' : 'SAVE FAILED', res.ok ? `Expedition stored in slot ${slot}.` : res.error, res.ok ? 'good' : 'info'); this._renderPanel(); return; }
    if (t.dataset.loadSlot) { g.audio.play('ui'); g.loadSlot(t.dataset.loadSlot); return; }
    if (t.dataset.deleteSlot) { const slot = t.dataset.deleteSlot === 'auto' ? 'auto' : Number(t.dataset.deleteSlot); g.saveSystem.delete(slot); this.refreshMenuProgress(); this._renderPanel(); this.toast('ARCHIVE DELETED', 'The slot has been cleared.', 'info'); return; }
    if (t.dataset.saveNow) { this._manualSave(); this._renderPanel(); return; }
  }

  _onPanelInput(e) {
    const t = e.target.closest('[data-setting]'); if (!t) return; const key = t.dataset.setting; let val;
    if (t.type === 'checkbox') val = t.checked; else if (t.type === 'range') val = parseFloat(t.value); else val = t.value;
    this.game.updateSetting(key, val);
    const row = t.closest('.setting-row'); const out = row?.querySelector('.setting-val'); if (out) out.textContent = key === 'mouseSensitivity' ? val.toFixed(2) : key === 'fov' ? Math.round(val) + '°' : (key === 'difficulty' || key === 'subtitleSize') ? String(val).charAt(0).toUpperCase() + String(val).slice(1) : typeof val === 'number' ? Math.round(val * 100) + '%' : '';
  }
}
