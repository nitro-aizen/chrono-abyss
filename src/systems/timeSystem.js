import * as THREE from 'three';
import { AnimationController, dressExplorer } from '../player/animationController.js';
import { makeGlowTexture } from '../core/textures.js';
import { clamp, damp, dampAngle, angleDelta } from '../core/rng.js';

// CHRONO CORE abilities: record, echo clone, rewind, phase shift and pulse.
export class TimeSystem {
  constructor(game) {
    this.game = game;
    this.recording = { active: false, t: 0, frames: [], events: [] };
    this.lastRecording = null;
    this.tHeld = false; this.tHold = 0; this.tHoldingFired = false;
    this.clones = []; this.cloneSeq = 0;
    this.snapshots = []; this.snapAccum = 0; this.snapshotInterval = 0.085;
    this.rewinding = false; this.rewindElapsed = 0; this.rewindIdx = 0;
    this.cooldowns = { pulse: 0, phase: 0 };
    this.pulseT = 0; this.phaseT = 0;
  }

  resetForWorld() {
    this.recording = { active: false, t: 0, frames: [], events: [] }; this.lastRecording = null;
    this.tHeld = false; this.rewinding = false; this.snapshots = []; this.snapAccum = 0;
    for (const c of this.clones) this._removeClone(c, true); this.clones = [];
    this.pulseT = 0; this.phaseT = 0; this.cooldowns.pulse = 0; this.cooldowns.phase = 0;
  }

  get chronoFXLevel() { return clamp(Math.max(this.rewinding ? 1 : 0, this.pulseT / 0.55, this.phaseT / 0.65), 0, 1); }
  get isRecording() { return this.recording.active; }
  get recordLabel() { return this.recording.active ? 'STOP' : this.lastRecording ? 'REPLAY' : 'RECORD'; }

  // ---- T key: tap to start/stop/replay, hold to overwrite the stored echo ----
  onTDown() {
    if (this.recording.active) { this.stopRecording(); return; }
    this.tHeld = true; this.tHold = 0; this.tHoldingFired = false;
  }
  onTUp() {
    if (!this.tHeld) return;
    this.tHeld = false;
    if (this.tHoldingFired) { this.tHoldingFired = false; return; }
    if (this.recording.active) return;
    if (this.lastRecording) this.spawnClone(); else this.startRecording();
  }

  startRecording() {
    const g = this.game;
    if (g.state.player.chrono < 4) { g.toast('INSUFFICIENT CHRONO ENERGY', 'Wait for the Core to recharge.', 'info'); g.audio.play('puzzleFail'); return; }
    g.state.player.chrono -= 4;
    this.lastRecording = null;
    this.recording = { active: true, t: 0, frames: [], events: [] };
    this.acc = 0;
    g.audio.play('chronoStart');
    g.toast('RECORDING TIME ECHO', 'Move and interact. Press T again to stop. Max ' + g.stats.recordDuration.toFixed(0) + ' seconds.', 'info');
    this._pushFrame();
  }

  _pushFrame() {
    const p = this.game.player, root = p.root;
    this.recording.frames.push({ t: this.recording.t, p: root.position.clone(), y: p.yaw, state: p.state, crouch: p.crouching, swim: p.isSwimming, speed: p.speed });
  }

  recordEvent(id) {
    if (!this.recording.active) return;
    const evs = this.recording.events;
    if (evs.length && evs[evs.length - 1].id === id && this.recording.t - evs[evs.length - 1].t < 0.5) return;
    evs.push({ t: this.recording.t, id });
  }

  stopRecording() {
    const rec = this.recording; if (!rec.active) return;
    rec.active = false; this.tHeld = false;
    if (rec.frames.length >= 3 && rec.t > 0.25) {
      this.lastRecording = { duration: rec.t, frames: rec.frames, events: rec.events };
      this.game.audio.play('chronoStop');
      this.game.toast('TIME ECHO STORED', `${rec.t.toFixed(1)}s captured. Press T to send your echo back into the world. Hold T to record again.`, 'good');
    } else {
      this.lastRecording = null; this.game.audio.play('puzzleFail');
      this.game.toast('RECORDING TOO SHORT', 'Hold T to record a longer echo.', 'info');
    }
  }

  spawnClone() {
    const g = this.game, rec = this.lastRecording;
    if (!rec || rec.frames.length < 2) { this.startRecording(); return; }
    if (g.state.player.chrono < 18) { g.toast('INSUFFICIENT CHRONO ENERGY', 'An echo needs 18 Chrono energy.', 'info'); g.audio.play('puzzleFail'); return; }
    g.state.player.chrono -= 18;
    const activeClones = this.clones.filter((c) => c.active);
    if (activeClones.length >= 2) { const old = activeClones[0]; this._removeClone(old, true); this.clones = this.clones.filter((c) => c !== old); }

    const root = new THREE.Group(); const pose = new THREE.Group(); root.add(pose);
    const look = g.state.character || {};
    const gender = look.gender === 'female' ? 'female' : 'male';
    const visual = g.assets.cloneCharacter(gender);
    const mats = [];
    if (visual) {
      // The echo wears the selected character's look: same gender, hair, outfit and kit, as a hologram.
      try { dressExplorer(visual, g.assets, look, gender); } catch (e) { console.warn('Echo kit:', e); }
      const ghost = (m) => { m.transparent = true; m.opacity = 0.6; m.depthWrite = false; m.emissive = new THREE.Color(0x2fd6c8); m.emissiveIntensity = 0.5; m.side = THREE.DoubleSide; return m; };
      visual.traverse((o) => {
        if (!o.isMesh) return;
        const mm = Array.isArray(o.material) ? o.material.map((m) => ghost(m.clone())) : ghost(o.material.clone());
        o.material = mm; o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; o.renderOrder = 6;
        (Array.isArray(mm) ? mm : [mm]).forEach((m) => mats.push(m));
      });
      pose.add(visual);
    }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(), color: 0x6ff0e2, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(2.4); glow.position.y = 1.1; root.add(glow);
    const light = new THREE.PointLight(0x6ff0e2, 2.4, 8, 2); light.position.y = 1.2; root.add(light);
    const anim = new AnimationController(visual || pose, g.assets.animationsFor(gender)); anim.play('Idle_Loop', 0);
    const first = rec.frames[0]; root.position.copy(first.p); root.rotation.y = first.y; g.scene.add(root);
    const linger = 4.2 + (g.state.skills.echo || 0) * 1.5;
    const clone = { id: ++this.cloneSeq, root, pose, visual, anim, mats, glow, light, frames: rec.frames, events: rec.events, recDuration: rec.duration, t: 0, linger, total: rec.duration + linger, active: true, eventIndex: 0, distractedT: 0, fade: 0, lastState: '' };
    this.clones.push(clone);
    g.audio.play('clone'); g.chronoFX.pulse(root.position.clone().add(new THREE.Vector3(0, 1, 0)), 4.5, 0x7cf2de);
    g.toast('TIME ECHO ACTIVE', `The echo will replay your last ${rec.duration.toFixed(1)}s, then linger for ${linger.toFixed(1)}s.`, 'info');
    this._cloneSetPose(clone, first, true);
  }

  _removeClone(c, immediate = false) {
    c.active = false; if (c.root.parent) c.root.removeFromParent();
    for (const m of c.mats || []) m.dispose?.(); c.mat?.dispose(); c.glow?.material?.dispose();
  }

  _sampleClone(c) {
    const t = Math.min(c.recDuration, c.t), fr = c.frames; let i = 0;
    while (i < fr.length - 2 && fr[i + 1].t <= t) i++;
    const a = fr[i], b = fr[Math.min(fr.length - 1, i + 1)]; const span = Math.max(0.0001, b.t - a.t); const k = clamp((t - a.t) / span, 0, 1);
    return { p: a.p.clone().lerp(b.p, k), y: a.y + angleDelta(a.y, b.y) * k, state: a.state, crouch: a.crouch, swim: a.swim, speed: a.speed + (b.speed - a.speed) * k };
  }

  _cloneSetPose(c, f, force = false) {
    const swim = f.swim || f.state === 'swim'; const crouch = f.crouch || f.state === 'crouch';
    let name = 'Idle_Loop', speed = 1, fade = force ? 0 : 0.22;
    if (swim) { name = f.speed > 0.4 ? 'Swim_Fwd_Loop' : 'Swim_Idle_Loop'; speed = f.speed > 0.4 ? clamp(f.speed / 3.4, 0.6, 1.5) : 1; }
    else if (f.state === 'climb') { name = 'Climb_Loop'; speed = 1; }
    else if (crouch) { name = f.speed > 0.3 ? 'Crouch_Fwd_Loop' : 'Crouch_Idle_Loop'; speed = f.speed > 0.3 ? clamp(f.speed / 1.7, 0.5, 1.5) : 1; }
    else if (f.speed > 4.15) { name = 'Sprint_Loop'; speed = clamp(f.speed / 6.1, 0.7, 1.3); }
    else if (f.speed > 0.3) { name = 'Walk_Loop'; speed = clamp(f.speed / 2.1, 0.5, 1.6); }
    if (force || name !== c.lastState) { c.anim.play(name, fade, speed); c.lastState = name; } else c.anim.setTimeScale(speed);
  }

  updateClones(dt, t) {
    const g = this.game;
    for (let i = this.clones.length - 1; i >= 0; i--) {
      const c = this.clones[i]; c.t += dt; c.distractedT = Math.max(0, c.distractedT - dt);
      if (c.t <= c.recDuration) {
        const f = this._sampleClone(c); const swim = f.swim || f.state === 'swim';
        c.root.position.lerp(f.p, 1 - Math.exp(-dt * 26)); c.root.rotation.y = f.y;
        // Same swim float height as the live explorer, so the echo floats at the surface too.
        c.pose.position.y = damp(c.pose.position.y, swim ? (f.speed > 0.4 ? 0.08 : 0.42) : 0, 10, dt);
        this._cloneSetPose(c, f);
        while (c.eventIndex < c.events.length && c.t >= c.events[c.eventIndex].t) { const ev = c.events[c.eventIndex++]; g.triggerInteraction(ev.id, 'clone'); g.enemyController.noise(c.root.position, 14, 0.9); }
      } else if (c.t <= c.total) {
        c.anim.play('Idle_Loop', 0.3, 0.5); c.pose.position.y = damp(c.pose.position.y, 0, 4, dt);
      } else {
        c.active = false; c.fade += dt; const k = clamp(1 - c.fade / 0.7, 0, 1); for (const m of c.mats) { m.opacity = 0.6 * k; m.emissiveIntensity = 0.5 * k; } c.glow.material.opacity = 0.35 * k; c.light.intensity = 2.4 * k;
        if (c.fade >= 0.7) { this._removeClone(c); this.clones.splice(i, 1); continue; }
      }
      c.anim.update(dt);
      c.glow.material.opacity = 0.26 + Math.sin(t * 5 + c.id) * 0.08; c.light.intensity = 2.0 + Math.sin(t * 6 + c.id) * 0.5;
    }
    // Echoes that can target nothing are marked inactive once their replay ends.
    for (const c of this.clones) if (c.t > c.recDuration) c.active = c.t <= c.total;
  }

  // ---- Snapshots and rewind ----
  _captureSnapshot() {
    const g = this.game, w = g.world, p = g.player, st = g.state.player, puzzles = {};
    if (w?.puzzleRegistry) for (const [id, reg] of Object.entries(w.puzzleRegistry)) puzzles[id] = { values: reg.devices.map((d) => d.value), solved: reg.solved };
    return { pos: p.root.position.clone(), yaw: p.yaw, state: p.state, crouching: p.crouching, isSwimming: p.isSwimming, onGround: p.onGround, stats: { health: st.health, stamina: st.stamina, chrono: st.chrono, oxygen: st.oxygen }, phase: w?.phase || 0, puzzles, powerOn: w?.powerOn, echoHold: !!w?.echoHold };
  }

  _applySnapshot(s) {
    const g = this.game, w = g.world, p = g.player;
    p.root.position.copy(s.pos); p.yaw = s.yaw; p.targetYaw = s.yaw; p.root.rotation.y = s.yaw; p.velocity.set(0, 0, 0); p.onGround = s.onGround; p.crouching = s.crouching; p.isSwimming = s.isSwimming; p.state = s.state; p.anim.play('Idle_Loop', 0.1, 1); p.climb = null;
    for (const k of ['health', 'stamina', 'chrono', 'oxygen']) g.state.player[k] = s.stats[k];
    if (w) {
      if (w.phaseEnabled && s.phase !== w.phase) { w.setPhase(s.phase); p.isSwimming = w.underwater; }
      if (w.puzzleRegistry) for (const [id, sp] of Object.entries(s.puzzles)) {
        const reg = w.puzzleRegistry[id]; if (!reg) continue; reg.solved = sp.solved;
        reg.devices.forEach((d, i) => { d.value = sp.values[i] ?? d.value; d.applyVisual?.(); });
        if (reg.coreMat) reg.coreMat.uniforms.uIntensity.value = sp.solved ? 2.2 : 0.85;
      }
      if (typeof s.powerOn === 'boolean') w.powerOn = s.powerOn;
      w.echoHold = s.echoHold ? { t: 0.3, needed: 3.0 } : null;
    }
  }

  startRewind() {
    const g = this.game; if (this.rewinding || this.snapshots.length < 3) return;
    if (g.state.player.chrono < 10) { g.toast('INSUFFICIENT CHRONO ENERGY', 'Rewind needs at least 10 Chrono energy.', 'info'); g.audio.play('puzzleFail'); return; }
    this.rewinding = true; this.rewindElapsed = 0; this.rewindIdx = this.snapshots.length - 1; g.player.aiming = false; g.audio.play('rewind');
  }

  stopRewind() {
    if (!this.rewinding) return;
    this.rewinding = false; if (this.rewindIdx < this.snapshots.length - 1) this.snapshots.splice(this.rewindIdx + 1);
    const p = this.game.player; p.velocity.set(0, 0, 0); p.onGround = false; this.game.audio.play('chronoStop');
  }

  _updateRewind(dt) {
    const g = this.game, interval = this.snapshotInterval, step = Math.floor((this.rewindElapsed * 1.9) / interval);
    const idx = Math.max(0, this.snapshots.length - 1 - step);
    if (idx !== this.rewindIdx) { this.rewindIdx = idx; const chBefore = g.state.player.chrono; this._applySnapshot(this.snapshots[idx]); g.state.player.chrono = Math.min(g.state.player.chrono, chBefore); }
    g.state.player.chrono = Math.max(0, g.state.player.chrono - 15 * dt);
    if (idx <= 0 || g.state.player.chrono <= 0) this.stopRewind();
  }

  // ---- Pulse & phase ----
  pulse() {
    const g = this.game, p = g.player, w = g.world; if (this.cooldowns.pulse > 0) return;
    if (g.state.player.chrono < 12) { g.toast('INSUFFICIENT CHRONO ENERGY', 'Pulse needs 12 Chrono energy.', 'info'); g.audio.play('puzzleFail'); return; }
    g.state.player.chrono -= 12; this.cooldowns.pulse = 1.0; this.pulseT = 0.55;
    const center = p.root.position.clone().add(new THREE.Vector3(0, 1.0, 0)); const range = g.stats.pulseRange;
    g.chronoFX.pulse(center, range, 0x7cf2de); g.audio.play('pulse'); g.cameraController.shake = Math.max(g.cameraController.shake, 0.12);
    let revealed = 0, mechanisms = 0;
    if (w) for (const it of w.interactables) { if (!it.enabled) continue; const d = it.position.distanceTo(center); if (d <= range) { if (it.cloneAllowed || /seal|switch|gate|mech/i.test(it.id)) mechanisms++; revealed++; g.chronoFX.burst(it.position.clone(), 0xa8fff0, 6, 1.4, 0.08); } }
    const stunned = g.enemyController.stunNear(center, range, 2.4);
    g.enemyController.noise(center, range * 1.7, 0.35);
    let text = `${revealed} energy source${revealed === 1 ? '' : 's'} within ${range.toFixed(0)}m.`;
    if (mechanisms) text += ` ${mechanisms} mechanism${mechanisms === 1 ? '' : 's'} highlighted.`;
    if (stunned) text += ` ${stunned} machine${stunned === 1 ? '' : 's'} disrupted for 2.4s.`;
    g.toast('CHRONO PULSE', text, 'info');
  }

  togglePhase() {
    const g = this.game, w = g.world; if (this.cooldowns.phase > 0) return;
    if (!w?.phaseEnabled) { g.audio.play('puzzleFail'); g.toast('NO TEMPORAL ANCHOR', 'There is nothing to shift in this region.', 'info'); return; }
    if (g.state.player.chrono < 15) { g.toast('INSUFFICIENT CHRONO ENERGY', 'Time Phase needs 15 Chrono energy.', 'info'); g.audio.play('puzzleFail'); return; }
    g.state.player.chrono -= 15; this.cooldowns.phase = 0.75; this.phaseT = 0.65;
    w.setPhase(w.phase ? 0 : 1); g.audio.play('phase'); g.chronoFX.pulse(g.player.root.position.clone().add(new THREE.Vector3(0, 1, 0)), 9, 0x9fc2ff); g.cameraController.shake = Math.max(g.cameraController.shake, 0.08);
    g.toast(w.phase ? 'TIME PHASE — THE PAST' : 'TIME PHASE — THE PRESENT', w.phase ? 'The frozen causeway remembers its shape. Do not shift back while you stand on it.' : 'The past fades. Only ruins remain in the present.', 'info');
  }

  update(dt) {
    const g = this.game, p = g.player, w = g.world;
    this.cooldowns.pulse = Math.max(0, this.cooldowns.pulse - dt); this.cooldowns.phase = Math.max(0, this.cooldowns.phase - dt);
    this.pulseT = Math.max(0, this.pulseT - dt); this.phaseT = Math.max(0, this.phaseT - dt);

    // Recording
    if (this.tHeld) {
      this.tHold += dt;
      if (this.tHold > 0.7 && !this.tHoldingFired && !this.recording.active) { this.tHoldingFired = true; this.startRecording(); }
    }
    if (this.recording.active) {
      this.recording.t += dt; this.acc = (this.acc || 0) + dt;
      if (this.acc >= 0.065) { this.acc = 0; this._pushFrame(); }
      if (this.recording.t >= g.stats.recordDuration) this.stopRecording();
    }
    this.updateClones(dt, g.elapsed);

    // Rewind overrides physics for this frame.
    if (this.rewinding) {
      this.rewindElapsed += dt; this._updateRewind(dt);
      return true;
    }
    // Snapshots
    if (!p.dead && w) {
      this.snapAccum += dt;
      if (this.snapAccum >= this.snapshotInterval) { this.snapAccum = 0; this.snapshots.push(this._captureSnapshot()); const maxN = Math.ceil(g.stats.rewindTime / this.snapshotInterval) + 2; while (this.snapshots.length > maxN) this.snapshots.shift(); }
    }
    return false;
  }
}
