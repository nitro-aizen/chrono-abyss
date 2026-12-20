import * as THREE from 'three';
import { AnimationController, dressExplorer } from './animationController.js';
import { clamp, damp, dampAngle } from '../core/rng.js';

const UP = new THREE.Vector3(0, 1, 0);

export class PlayerController {
  constructor(game) {
    this.game = game;
    this.root = new THREE.Group(); this.root.name = 'Explorer';
    this.pose = new THREE.Group(); this.root.add(this.pose);
    this.visual = new THREE.Group(); this.dress = null; this.anim = null;
    this.buildCharacter();

    this.state = 'land';
    this.velocity = new THREE.Vector3();
    this.yaw = 0; this.targetYaw = 0;
    this.onGround = false; this.isSwimming = false; this.submerged = false;
    this.crouching = false; this.sprinting = false; this.moving = false; this.aiming = false;
    this.speed = 0; this.fallSpeed = 0; this.airTime = 0; this.coyote = 0;
    this.stepDist = 0; this.staminaDelay = 0; this.hurtT = 0; this.landT = 0; this.landAnimT = 0; this.mantleT = 0; this.dodgeT = 0; this.dodgeCooldown = 0;
    this.invuln = 0; this.climb = null; this.climbPhase = 0; this.dead = false;
    this.inAirPocket = false; this.swimBob = Math.random() * 6.28; this.lampOn = true;
    this.spawn = new THREE.Vector3(0, 0, 40);
    this._forward = new THREE.Vector3(); this._right = new THREE.Vector3(); this._wish = new THREE.Vector3(); this._flat = new THREE.Vector3();
  }

  // Build (or rebuild) the explorer from the selected gender and character look.
  buildCharacter() {
    const g = this.game;
    const look = g.state?.character || {};
    const gender = look.gender === 'female' ? 'female' : 'male';
    const old = this.visual && this.visual !== this.pose ? this.visual : null;
    const visual = g.assets.cloneCharacter(gender);
    this.visual = visual || new THREE.Group();
    // If the character asset somehow fails, keep a clearly logged fallback rather than silently showing nothing.
    if (!visual) console.error('Character asset missing');
    this.visual.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    if (old && old.parent) { old.parent.remove(old); disposeCharacter(old); }
    this.pose.add(this.visual);
    // The rig and its clips face +Z in model space, so the model is used as-is.
    // The kit is built while the skeleton is still in its rest T-pose, so it binds to the bones at known spots.
    this.dress = dressExplorer(this.visual, g.assets, look, gender);
    this.anim = new AnimationController(this.visual, g.assets.animationsFor(gender));
    this.anim.play('Idle_Loop', 0);
    return this.visual;
  }

  // Apply a new look (gender, hair, clothing, colours, gear) without touching story progress.
  applyCharacter(look) {
    this.game.state.character = look;
    this.buildCharacter();
  }

  resetAt(pos, yaw = 0) {
    this.root.position.copy(pos); this.yaw = yaw; this.targetYaw = yaw; this.root.rotation.y = yaw;
    this.velocity.set(0, 0, 0); this.state = 'land'; this.isSwimming = false; this.submerged = false; this.onGround = false;
    this.crouching = false; this.sprinting = false; this.aiming = false; this.climb = null; this.dead = false; this.fallSpeed = 0; this.airTime = 0; this.dodgeT = 0; this.dodgeCooldown = 0; this.invuln = 0; this.speed = 0; this.moving = false; this.stepDist = 0;
    this.spawn.copy(pos);
    this.pose.rotation.set(0, 0, 0); this.pose.position.set(0, 0, 0); this.visual.scale.set(1, 1, 1);
    this.landT = 0; this.hurtT = 0; this.landAnimT = 0; this.mantleT = 0;
    if (this.game.world?.underwater) this.state = 'swim';
    this.anim.play('Idle_Loop', 0);
  }

  toggleCrouch() {
    if ((this.state !== 'land' && this.state !== 'crouch') || this.dead) return;
    this.crouching = !this.crouching;
    this.game.audio.play('ui');
  }

  requestJump() {
    if (this.dead) return;
    if (this.state === 'climb') { this.stopClimb(true); return; }
    if (this.isSwimming) return;
    if ((this.onGround || this.coyote > 0) && this.state !== 'climb') {
      const maxStamina = this.game.stats.maxStamina;
      if (this.game.state.player.stamina < 8) return;
      this.game.state.player.stamina -= 8; this.staminaDelay = 0.7;
      this.velocity.y = 8.7; this.onGround = false; this.coyote = 0; this.airTime = 0.01;
      this.crouching = false;
      this.game.audio.play('jump');
      this.game.chronoFX.burst(this.root.position.clone().add(new THREE.Vector3(0, 0.1, 0)), 0xd9cdb0, 10, 1.4, 0.07);
    }
  }

  tryDodge() {
    if (this.dead || this.state === 'climb' || this.state === 'swim' || this.dodgeCooldown > 0) return;
    if (this.game.state.player.stamina < 18) return;
    this.game.state.player.stamina -= 18; this.staminaDelay = 0.9;
    this.dodgeT = 0.36; this.dodgeCooldown = 0.9; this.invuln = Math.max(this.invuln, 0.42);
    const dir = this._dodgeDir || (this._dodgeDir = new THREE.Vector3());
    if (this._wish.lengthSq() > 0.01) dir.copy(this._wish).normalize(); else dir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.velocity.x = dir.x * 10.5; this.velocity.z = dir.z * 10.5;
    if (this.onGround) this.velocity.y = 1.2;
    this.game.audio.play('dodge');
    this.game.chronoFX.burst(this.root.position.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xe8dcc0, 12, 2, 0.08);
  }

  startClimb(zone) {
    if (this.dead) return false;
    this.crouching = false; this.aiming = false; this.climb = zone; this.state = 'climb'; this.climbPhase = 0; this.climbMove = 0;
    this.velocity.set(0, 0, 0);
    this.root.position.x = zone.x; this.root.position.z = zone.z; this.yaw = zone.yaw; this.targetYaw = zone.yaw;
    this.root.position.y = Math.max(zone.baseY, Math.min(zone.topY - 0.6, this.root.position.y));
    this.onGround = false; this.mantleT = 0; this.landAnimT = 0;
    // Climb_Loop is the climbing part of the ClimbUp_1m clip; it is held on a clinging frame until the player moves.
    this.anim.play('Climb_Loop', 0.2, 0.02);
    if (this.anim.actions.Climb_Loop) this.anim.actions.Climb_Loop.time = 0.08;
    this.game.audio.play('jump');
    return true;
  }

  stopClimb(drop = false) {
    const z = this.climb; this.climb = null; this.state = 'land';
    if (drop && z) {
      this.root.position.x = z.x - Math.sin(z.yaw) * 0.8; this.root.position.z = z.z - Math.cos(z.yaw) * 0.8;
      this.velocity.set(-Math.sin(z.yaw) * 1.5, -1, -Math.cos(z.yaw) * 1.5); this.fallSpeed = 0;
    }
  }

  update(dt) {
    const g = this.game, st = g.state.player, stats = g.stats, world = g.world, keys = g.input.keys;
    const root = this.root;
    if (this.dead) { this.anim.update(dt); return; }
    this.hurtT = Math.max(0, this.hurtT - dt * 2); this.landT = Math.max(0, this.landT - dt * 4); this.landAnimT = Math.max(0, this.landAnimT - dt); this.mantleT = Math.max(0, this.mantleT - dt); this.dodgeT = Math.max(0, this.dodgeT - dt); this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt); this.invuln = Math.max(0, this.invuln - dt);
    this.inAirPocket = false;

    // Camera-relative movement basis.
    const camDir = g.cameraController.getForward(this._forward);
    this._flat.set(camDir.x, 0, camDir.z).normalize();
    this._right.set(-this._flat.z, 0, this._flat.x);
    let ix = 0, iz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    this._wish.set(0, 0, 0).addScaledVector(this._flat, iz).addScaledVector(this._right, ix);
    const hasInput = this._wish.lengthSq() > 0.001;
    if (hasInput) this._wish.normalize();

    if (this.state === 'climb') {
      this.updateClimb(dt, keys); this.updatePose(dt); this.anim.update(dt);
      return;
    }

    const waterLevel = world?.waterLevel ?? null;
    const groundHere = world ? world.getGroundHeight(root.position.x, root.position.z, root.position.y) : 0;
    const terrainHere = world ? world.heightAt(root.position.x, root.position.z) : 0;
    if (world?.underwater) {
      if (!this.isSwimming) this.isSwimming = true;
      this.state = 'swim';
    } else if (waterLevel !== null && groundHere <= waterLevel - 1.15 && root.position.y < waterLevel - 1.05) {
      if (!this.isSwimming) this.enterWater();
    } else if (this.isSwimming && (!world?.underwater) && (terrainHere > waterLevel - 1.05 || root.position.y > waterLevel + 0.25)) {
      this.exitWater();
    }

    if (this.isSwimming) { this.updateSwim(dt, hasInput); }
    else if (this.dodgeT > 0) { this.updateDodgeAir(dt); }
    else { this.updateLand(dt, hasInput, waterLevel); }

    // Orientation and animation state.
    if (this.moving && this.dodgeT <= 0) this.targetYaw = Math.atan2(this._wish.x, this._wish.z);
    else if (this.aiming && camDir.x * camDir.x + camDir.z * camDir.z > 0.01) this.targetYaw = Math.atan2(camDir.x, camDir.z);
    this.yaw = dampAngle(this.yaw, this.targetYaw, this.isSwimming ? 7 : 13, dt);
    root.rotation.y = this.yaw;
    root.position.y = Math.max(root.position.y, -80);

    // Vitals.
    const wetFoot = world?.waterLevel !== null && root.position.y < waterLevel + 0.2;
    // Speeds are damped, so keep the stride alive while the explorer glides to a stop.
    const gliding = this.onGround && !this.moving && this.speed > 0.45;
    const locomoting = this.moving || gliding;
    let wantAnim = 'Idle_Loop', animSpeed = 1, fade = 0.3;
    if (this.dodgeT > 0) {
      // Roll clip is 1.47s; sped up so the explorer is back on his feet when the dodge ends.
      wantAnim = 'Roll'; animSpeed = 3.4; fade = 0.06;
    } else if (this.state === 'swim') {
      // Prone stroke while moving, upright treading water while still.
      const stroking = this.speed > 0.4;
      wantAnim = stroking ? 'Swim_Fwd_Loop' : 'Swim_Idle_Loop';
      animSpeed = stroking ? clamp(this.speed / (this.sprinting ? 5.2 : 3.4), 0.6, 1.55) : 1;
      fade = 0.3;
    } else if (!this.onGround) {
      // Take-off clip for the start of a jump, then the airborne loop.
      if (this.airTime < 0.32 && this.velocity.y > 0.8) { wantAnim = 'Jump_Start'; animSpeed = 1.7; fade = 0.08; }
      else { wantAnim = 'Jump_Loop'; animSpeed = 1; fade = 0.22; }
    } else if (this.mantleT > 0) {
      // Ledge vault at the top of a climb: ClimbUp_1m played once at 1.9x (0.35s).
      wantAnim = 'ClimbUp_1m'; animSpeed = 1.9; fade = 0.08;
    } else if (this.landAnimT > 0 && !this.moving) {
      // Landing crouch after a fall.
      wantAnim = 'Jump_Land'; animSpeed = 1.8; fade = 0.06;
    } else if (this.crouching) {
      if (locomoting) { wantAnim = 'Crouch_Fwd_Loop'; animSpeed = clamp(this.speed / 1.7, 0.5, 1.5); }
      else wantAnim = 'Crouch_Idle_Loop';
      fade = 0.26;
    } else if (locomoting) {
      // Run only starts above a speed the walk cannot reach, and stays on until well below it.
      const running = this.sprinting || ((this.anim.currentName === 'Sprint_Loop' || this.anim.currentName === 'Jog_Fwd_Loop') ? this.speed > 3.5 : this.speed > 4.15);
      if (running) { wantAnim = this.sprinting ? 'Sprint_Loop' : 'Jog_Fwd_Loop'; animSpeed = clamp(this.speed / (this.sprinting ? 6.1 : 4.2), 0.7, 1.3); }
      else { wantAnim = 'Walk_Loop'; animSpeed = clamp(this.speed / 2.1, 0.5, 1.6); }
      fade = 0.22;
    } else if (this.aiming) { wantAnim = 'Idle_Loop'; animSpeed = 1.1; fade = 0.18; }
    this.anim.play(wantAnim, fade, animSpeed);

    // Footsteps and swimming sound.
    if (this.onGround && this.moving && this.state !== 'climb') {
      this.stepDist += this.speed * dt;
      const stride = this.sprinting ? 2.25 : this.crouching ? 1.15 : 1.65;
      if (this.stepDist > stride) {
        this.stepDist = 0;
        const sfc = world?.footstepSurface || (wetFoot ? 'stone' : 'grass');
        g.audio.play('footstep', { surface: sfc, wet: wetFoot });
      }
    } else this.stepDist = Math.min(this.stepDist, 0.7);

    this.updateResources(dt, world);
    this.updatePose(dt);
    this.anim.update(dt);
    // subtle pack lamp and core glow
    const lamp = this.dress.lampLight; if (lamp) lamp.intensity = 0.9 * (0.86 + Math.sin(performance.now() * 0.0021) * 0.07);
    if (this.dress.core) { this.dress.core.rotation.y += dt * 1.4; this.dress.core.rotation.x += dt * 0.7; }
  }

  updateDodgeAir(dt) {
    const world = this.game.world;
    const p = this.root.position;
    this.velocity.y -= 18 * dt;
    p.x += this.velocity.x * dt; p.z += this.velocity.z * dt; p.y += this.velocity.y * dt;
    const gh = world.getGroundHeight(p.x, p.z, p.y);
    if (p.y <= gh) { p.y = gh; this.velocity.y = 0; this.onGround = true; }
    this.velocity.x *= Math.exp(-dt * 5); this.velocity.z *= Math.exp(-dt * 5);
    this.onGround = p.y <= gh + 0.05;
    this.speed = Math.hypot(this.velocity.x, this.velocity.z); this.moving = true; this.sprinting = false;
  }

  updateLand(dt, hasInput, waterLevel) {
    const g = this.game, world = g.world, p = this.root.position, st = g.state.player, stats = g.stats;
    const wantSprint = (g.input.keys.has('ShiftLeft') || g.input.keys.has('ShiftRight')) && hasInput && !this.crouching && !this.aiming && st.stamina > 1;
    const speedBase = this.crouching ? 1.75 : wantSprint ? 6.1 : 3.25;
    const speedMax = speedBase * stats.moveMul;
    this.sprinting = wantSprint && this.onGround;
    const accel = this.onGround ? 11 : 3.6;
    const targetVx = hasInput ? this._wish.x * speedMax : 0, targetVz = hasInput ? this._wish.z * speedMax : 0;
    this.velocity.x = damp(this.velocity.x, targetVx, accel, dt);
    this.velocity.z = damp(this.velocity.z, targetVz, accel, dt);
    this.speed = Math.hypot(this.velocity.x, this.velocity.z);
    // No input means a hard stop once the glide is tiny; the explorer must never drift.
    if (!hasInput && this.speed < 0.04 && this.onGround) { this.velocity.x = 0; this.velocity.z = 0; this.speed = 0; }
    this.moving = this.speed > 0.28 && hasInput;

    if (!this.onGround) { this.airTime += dt; this.velocity.y -= 24 * dt; this.fallSpeed = Math.min(this.fallSpeed, this.velocity.y); }
    else { this.airTime = 0; this.coyote = 0.12; }
    this.coyote = Math.max(0, this.coyote - dt);

    // Integrate with simple axis-separated collision resolution.
    const oldY = p.y, wasGrounded = this.onGround;
    let nx = p.x + this.velocity.x * dt, nz = p.z + this.velocity.z * dt;
    const resolved = world ? world.resolveCollisions(nx, nz, p.y, 0.42) : { x: nx, z: nz };
    if (Math.abs(resolved.x - nx) > 0.0001) this.velocity.x *= 0.15;
    if (Math.abs(resolved.z - nz) > 0.0001) this.velocity.z *= 0.15;
    p.x = resolved.x; p.z = resolved.z;
    p.y += this.velocity.y * dt;

    // Feet stick to slopes, stairs and small drops while grounded. Without this the explorer
    // leaves the ground for one frame on every downhill step, which keeps restarting the jump pose.
    const gh = world ? world.getGroundHeight(p.x, p.z, Math.max(p.y, oldY)) : 0;
    const snap = wasGrounded ? 0.55 : 0.04;
    if (p.y <= gh + snap && this.velocity.y <= 0.01) {
      if (!wasGrounded && this.fallSpeed < -3.6) this.landAnimT = 0.42;
      if (!wasGrounded && this.fallSpeed < -5.5) {
        const impact = -this.fallSpeed;
        g.audio.play('land'); this.landT = 1; g.cameraController.shake = Math.min(0.28, impact * 0.022);
        g.chronoFX.burst(new THREE.Vector3(p.x, gh + 0.05, p.z), 0xd7c7a8, Math.min(18, 6 + impact), 1.6, 0.08);
        if (impact > 18.5) g.damagePlayer((impact - 16) * 2.6, 'fall');
      }
      p.y = gh; this.velocity.y = 0; this.onGround = true; this.airTime = 0; this.fallSpeed = 0;
    } else this.onGround = false;

    // Falling out of the world safety net.
    const floorLimit = world?.underwater ? world.heightAt(root.position.x, root.position.z) - 14 : -25;
    if (p.y < floorLimit) { const s = world?.spawnPoint || new THREE.Vector3(0, 5, 0); p.copy(s); this.velocity.set(0, 0, 0); g.damagePlayer(15, 'fall'); }
    this.state = this.crouching ? 'crouch' : 'land';
  }

  enterWater() {
    this.isSwimming = true; this.state = 'swim'; this.crouching = false; this.sprinting = false; this.fallSpeed = 0; this.airTime = 0;
    this.velocity.y = Math.max(this.velocity.y * 0.25, -2.4);
    this.game.audio.play('splash'); this.game.audio.setUnderwater(true);
    this.game.chronoFX.burst(this.root.position.clone(), 0xc9fbff, 20, 2.4, 0.1);
  }

  exitWater() {
    this.isSwimming = false; this.state = 'land'; this.velocity.y = 2.0; this.onGround = false;
    this.game.audio.setUnderwater(false);
  }

  updateSwim(dt, hasInput) {
    const g = this.game, world = g.world, p = this.root.position, st = g.state.player, stats = g.stats, keys = g.input.keys;
    const camDir = g.cameraController.getForward(this._forward).clone().normalize();
    const sprint = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && hasInput && st.stamina > 1;
    const maxSpeed = (sprint ? 5.6 : 3.75) * stats.moveMul;
    this.sprinting = sprint;
    const wish3 = (this._swimWish || (this._swimWish = new THREE.Vector3())).set(0, 0, 0);
    if (hasInput) {
      wish3.addScaledVector(camDir, izValue(keys));
      wish3.addScaledVector(this._right, ixValue(keys));
    }
    const upKey = keys.has('Space'), downKey = keys.has('ControlLeft') || keys.has('ControlRight');
    if (upKey) wish3.y += 1;
    if (downKey) wish3.y -= 1;
    if (wish3.lengthSq() > 1) wish3.normalize();
    const active = hasInput || upKey || downKey;
    const drag = active ? 3.6 : 6.0;
    this.velocity.x = damp(this.velocity.x, wish3.x * maxSpeed, drag, dt);
    this.velocity.y = damp(this.velocity.y, wish3.y * maxSpeed * 0.85, drag, dt);
    this.velocity.z = damp(this.velocity.z, wish3.z * maxSpeed, drag, dt);
    this.speed = this.velocity.length();
    if (!active && this.speed < 0.05) { this.velocity.set(0, 0, 0); this.speed = 0; }
    this.moving = active && this.speed > 0.35;
    this.onGround = false;

    p.x += this.velocity.x * dt; p.y += this.velocity.y * dt; p.z += this.velocity.z * dt;
    // Stay at the water surface (the swim clips put the body just below the root), and above the sea or cave floor.
    const wl = world.waterLevel ?? 0;
    if (p.y > wl - 0.05) { p.y = wl - 0.05; if (this.velocity.y > 0) this.velocity.y = 0; }
    const gh = world.getGroundHeight(p.x, p.z, p.y);
    if (p.y < gh + 0.78) { p.y = gh + 0.78; if (this.velocity.y < 0) this.velocity.y = 0; }
    const resolved = world.resolveCollisions(p.x, p.z, p.y, 0.5);
    p.x = resolved.x; p.z = resolved.z;
    this.swimBob += dt;
    this.state = 'swim';
  }

  updateClimb(dt, keys) {
    const g = this.game, z = this.climb, p = this.root.position;
    if (!z) { this.state = 'land'; return; }
    let up = 0, side = 0;
    if (keys.has('KeyW')) up += 1; if (keys.has('KeyS')) up -= 1;
    if (keys.has('KeyD')) side += 1; if (keys.has('KeyA')) side -= 1;
    // Measure how far the explorer really moves this frame. At the top or bottom of the ladder
    // the input is still held, but the body stops; the clip must hold a still clinging frame then.
    let moved = 0;
    if (up !== 0) {
      const climbSpeed = 1.85 * (1 + (g.state.skills.climber || 0) * 0.12);
      const ny = clamp(p.y + up * climbSpeed * dt, z.baseY + 0.1, z.topY + 0.2);
      moved = Math.max(moved, Math.abs(ny - p.y) / (climbSpeed * dt)); p.y = ny;
    }
    if (side !== 0) {
      const rx = Math.cos(z.yaw), rz = -Math.sin(z.yaw), sideSpeed = 1.25;
      const cur = (p.x - z.x) * rx + (p.z - z.z) * rz;
      const next = clamp(cur + side * sideSpeed * dt, -z.halfWidth, z.halfWidth);
      moved = Math.max(moved, Math.abs(next - cur) / (sideSpeed * dt));
      p.x = z.x + rx * next; p.z = z.z + rz * next;
    }
    moved = clamp(moved, 0, 1);
    // The Climb_Loop clip only advances while the explorer actually moves (in reverse when climbing down)
    // and holds on a clinging frame while he rests on the wall.
    this.climbMove = moved; this.climbPhase += dt * 5.0 * moved;
    if (moved > 0.05) this.anim.setTimeScale(up < 0 && side === 0 ? -1.0 : 1.05); else this.anim.setTimeScale(0.02);
    if (p.y >= z.topY - 0.32 && keys.has('KeyW')) {
      // Vault over the ledge with the ClimbUp_1m clip, then stand.
      p.set(z.exitX, z.topY + 0.06, z.exitZ); this.climb = null; this.state = 'land'; this.velocity.set(0, 0, 0); this.onGround = true;
      this.mantleT = 0.36;
      this.anim.play('ClimbUp_1m', 0.06, 1.9);
      if (this.anim.actions.ClimbUp_1m) this.anim.actions.ClimbUp_1m.time = 0.02;
      g.audio.play('land'); g.cameraController.shake = 0.06;
      return;
    }
    this.velocity.set(0, 0, 0); this.moving = (Math.abs(up) + Math.abs(side) > 0) && moved > 0.05; this.speed = this.moving ? 1.4 : 0;
  }

  updateResources(dt, world) {
    const g = this.game, st = g.state.player, stats = g.stats;
    st.health = Math.min(stats.maxHealth, st.health); st.stamina = Math.min(stats.maxStamina, st.stamina); st.chrono = Math.min(stats.maxChrono, st.chrono); st.oxygen = Math.min(stats.maxOxygen, st.oxygen);
    this.staminaDelay = Math.max(0, this.staminaDelay - dt);
    if (this.sprinting && this.moving) { st.stamina = Math.max(0, st.stamina - (this.isSwimming ? 9 : 14) * dt); this.staminaDelay = 0.75; if (st.stamina <= 0) this.sprinting = false; }
    else if (this.staminaDelay <= 0) st.stamina = Math.min(stats.maxStamina, st.stamina + (15 + (g.state.skills.climber || 0) * 3) * dt);
    st.chrono = Math.min(stats.maxChrono, st.chrono + (stats.energyRegen || 5) * dt);

    if (this.isSwimming) {
      // Surface air, or air pockets in underwater ruins, refill oxygen.
      const wl = world.waterLevel ?? 0;
      const nearSurface = this.root.position.y > wl - 1.05;
      let pocket = false;
      if (world.airPockets) for (const a of world.airPockets) { const dx = this.root.position.x - a.x, dz = this.root.position.z - a.z, dy = this.root.position.y - a.y; if (dx * dx + dz * dz < a.r * a.r && Math.abs(dy) < (a.h || 5)) { pocket = true; break; } }
      this.inAirPocket = pocket;
      if (nearSurface || pocket) { st.oxygen = Math.min(stats.maxOxygen, st.oxygen + 34 * dt); }
      else {
        st.oxygen -= 1.15 * dt;
        if (st.oxygen <= 0) { st.oxygen = 0; g.damageOverTime(11 * dt, 'drowning'); }
      }
    } else {
      st.oxygen = Math.min(stats.maxOxygen, st.oxygen + 40 * dt);
      if (st.health > 0 && performance.now() / 1000 - (g.lastDamageTime || -99) > 6) st.health = Math.min(stats.maxHealth, st.health + 1.3 * dt);
    }
  }

  // Whole-body offsets only: the clips pose the body themselves (swim, climb, jump, roll, crouch).
  // This adds the swim float height for each swim clip and small landing and hit accents.
  updatePose(dt) {
    const swim = this.state === 'swim';
    let tiltX = 0, tiltZ = 0, py = 0;
    if (swim) {
      // Clip offsets: Swim_Fwd_Loop lies prone with the body centre ~0.05m below the root;
      // Swim_Idle_Loop treads water upright with the body centre ~0.4m below the root.
      const stroking = this.speed > 0.4;
      py = stroking ? 0.08 + Math.sin(this.swimBob * 1.6) * 0.025 : 0.42 + Math.sin(this.swimBob * 1.4) * 0.05;
    }
    if (this.landT > 0) py -= 0.03 * this.landT;
    if (this.hurtT > 0) { tiltX -= 0.1 * this.hurtT; tiltZ += Math.sin(this.hurtT * 24) * 0.06; }
    const k = 1 - Math.exp(-Math.max(0, dt) * 10);
    this.pose.rotation.x += (tiltX - this.pose.rotation.x) * k;
    this.pose.rotation.z += (tiltZ - this.pose.rotation.z) * k;
    this.pose.position.y += (py - this.pose.position.y) * k;
  }
}

function disposeCharacter(obj) {
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) if (m && m.dispose) m.dispose();
  });
}

function izValue(keys) { return ((keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : 0) - ((keys.has('KeyS') || keys.has('ArrowDown')) ? 1 : 0); }
function ixValue(keys) { return ((keys.has('KeyD') || keys.has('ArrowRight')) ? 1 : 0) - ((keys.has('KeyA') || keys.has('ArrowLeft')) ? 1 : 0); }
