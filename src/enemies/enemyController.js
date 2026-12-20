import * as THREE from 'three';
import { createEnemyMesh } from './enemyFactory.js';
import { clamp, dampAngle, angleDelta } from '../core/rng.js';

export const ENEMY_TYPES = {
  sentinel: { name: 'Ancient Sentinel', health: 72, speed: 2.0, chaseSpeed: 3.7, detect: 17, fov: 1.35, attackRange: 2.4, damage: 13, interval: 1.55, hover: 0, hitRadius: 1.25, hitY: 1.2, sightY: 1.5, stunWeak: true, scale: 1.0 },
  drone: { name: 'Security Drone', health: 46, speed: 3.0, chaseSpeed: 5.1, detect: 19, fov: 1.6, attackRange: 3.0, damage: 9, interval: 1.35, hover: 3.1, hitRadius: 1.05, hitY: 0, sightY: 0, flying: true, stunWeak: true, scale: 1.0 },
  guardian: { name: 'Temple Guardian', health: 190, speed: 1.5, chaseSpeed: 2.7, detect: 18, fov: 1.2, attackRange: 3.2, damage: 23, interval: 1.95, hover: 0, hitRadius: 1.85, hitY: 1.8, sightY: 2.2, stunWeak: false, scale: 1.0 },
  usv: { name: 'Abyssal Security Unit', health: 58, speed: 2.8, chaseSpeed: 4.7, detect: 18, fov: 1.9, attackRange: 3.2, damage: 11, interval: 1.45, hover: 2.8, hitRadius: 1.35, hitY: 0, sightY: 0, flying: true, underwater: true, stunWeak: true, scale: 1.0 },
  prime: { name: 'The Prime Guardian', health: 330, speed: 1.9, chaseSpeed: 3.1, detect: 32, fov: 2.6, attackRange: 5.2, damage: 21, interval: 1.65, hover: 4.4, hitRadius: 3.2, hitY: 2.0, sightY: 1.5, flying: true, underwater: true, boss: true, stunWeak: false, scale: 1.0 },
};

export class EnemyController {
  constructor(game) {
    this.game = game; this.list = []; this.awareness = 0; this.chasing = false; this.suspicious = false; this._lastAlert = 0;
  }

  clear() { for (const e of this.list) e.mesh.removeFromParent(); this.list.length = 0; this.awareness = 0; this.chasing = false; this.suspicious = false; }

  spawn(world, type, x, z, patrol = [], opts = {}) {
    const cfg = { ...ENEMY_TYPES[type], ...opts };
    const mesh = createEnemyMesh(type);
    mesh.scale.setScalar(cfg.scale || 1);
    world.group.add(mesh);
    const y = world.heightAt(x, z) + cfg.hover;
    mesh.position.set(x, y, z);
    const e = {
      id: opts.id || `${type}_${this.list.length}`, type, cfg, mesh, parts: mesh.userData.parts,
      home: new THREE.Vector3(x, y, z), patrol: patrol.map((p) => new THREE.Vector3(p[0], 0, p[1])), patrolIndex: 0,
      state: 'PATROL', stateT: 0, detection: 0, health: cfg.health, maxHealth: cfg.health, attackCd: 0.8 + Math.random(),
      stunT: 0, dead: false, deathT: 0, facing: Math.random() * 6.28, lastSeen: new THREE.Vector3(x, y, z), hitFlash: 0,
      phase: Math.random() * 6.28, walkPhase: Math.random() * 6.28, alertCooldown: 0, targetIsClone: false, active: true,
    };
    this.list.push(e); world.enemies.push(e);
    return e;
  }

  update(dt) {
    const g = this.game, player = g.player, world = g.world;
    if (!world) return;
    let maxDet = 0, chasing = false, suspicious = false;
    const clones = g.timeSystem?.clones?.filter((c) => c.active) || [];
    for (const e of this.list) {
      if (e.active === false) { if (e.mesh.visible) e.mesh.visible = false; continue; }
      if (e.mesh.visible === false && !e.dead) e.mesh.visible = true;
      if (e.dead) { this.updateDead(e, dt); continue; }
      const cfg = e.cfg, pos = e.mesh.position;
      e.attackCd = Math.max(0, e.attackCd - dt); e.hitFlash = Math.max(0, e.hitFlash - dt * 3.5); e.alertCooldown = Math.max(0, e.alertCooldown - dt);
      e.phase += dt;
      if (e.stunT > 0) {
        e.stunT -= dt; e.state = 'STUNNED'; e.detection = 0;
        pos.x += Math.sin(e.phase * 55) * 0.008; e.mesh.rotation.z = Math.sin(e.phase * 38) * 0.07;
        if (e.parts.eye) e.parts.eye.scale.setScalar(0.55 + 0.25 * Math.sin(e.phase * 18));
        if (e.stunT <= 0) { e.state = 'RETURN'; e.stateT = 0; e.mesh.rotation.z = 0; if (e.parts.eye) e.parts.eye.scale.setScalar(1); }
        continue;
      }
      // Choose the most relevant target: a nearby time clone can pull attention away from the explorer.
      const pPos = player.root.position;
      let target = player.dead ? null : pPos, targetIsClone = false, targetDist = target ? pos.distanceTo(pPos) : 999;
      for (const c of clones) {
        const d = pos.distanceTo(c.root.position);
        if (d < 16 && d < targetDist + 2.5) { target = c.root.position; targetIsClone = true; targetDist = d; }
      }
      e.targetIsClone = targetIsClone;
      const targetY = target ? target.y + (targetIsClone ? 1.0 : 1.0) : pos.y;
      const dx = target ? target.x - pos.x : 0, dz = target ? target.z - pos.z : 0;
      const flatDist = Math.hypot(dx, dz);
      const eyeY = pos.y + cfg.hitY;
      const visible = target && flatDist < cfg.detect * (targetIsClone ? 1.05 : (player.crouching ? 0.62 : 1) * (player.sprinting ? 1.16 : 1) * g.stats.detectMul)
        && (Math.abs(angleDelta(e.facing, Math.atan2(dx, dz))) < cfg.fov * 0.5 || flatDist < 3.4 || e.state === 'CHASE' || targetIsClone)
        && !world.segmentBlocked(pos.x, pos.z, target.x, target.z, eyeY, targetY);
      if (visible) {
        const radius = cfg.detect * (targetIsClone ? 1.05 : (player.crouching ? 0.62 : 1) * (player.sprinting ? 1.16 : 1) * g.stats.detectMul);
        const rate = targetIsClone ? 2.4 : 0.85 + (1 - clamp(flatDist / radius, 0, 1)) * 1.7;
        e.detection = clamp(e.detection + rate * dt, 0, 1.5);
        e.lastSeen.set(target.x, target.y, target.z);
      } else {
        e.detection = Math.max(0, e.detection - dt * (e.state === 'CHASE' ? 0.16 : 0.38));
      }

      // State machine
      if (e.state === 'PATROL') {
        e.stateT += dt;
        if (e.patrol.length) {
          const pt = e.patrol[e.patrolIndex];
          const d = Math.hypot(pt.x - pos.x, pt.z - pos.z);
          if (d < 0.9) { e.patrolIndex = (e.patrolIndex + 1) % e.patrol.length; e.stateT = 0; }
          else this.moveToward(e, pt.x, pt.z, cfg.speed, dt, 0.5, world);
        } else {
          e.facing += Math.sin(e.phase * 0.35) * dt * 0.45;
        }
        if (e.detection > 0.42) { e.state = 'INVESTIGATE'; e.stateT = 0; if (e.alertCooldown <= 0) { g.audio.play('suspicious'); e.alertCooldown = 4; } }
        if (e.detection >= 1) this.enterChase(e);
      } else if (e.state === 'INVESTIGATE') {
        e.stateT += dt;
        const d = Math.hypot(e.lastSeen.x - pos.x, e.lastSeen.z - pos.z);
        if (d > 1.6) this.moveToward(e, e.lastSeen.x, e.lastSeen.z, cfg.speed * 0.9, dt, 1.2, world);
        else { e.facing += Math.sin(e.phase * 1.3) * dt * 0.9; }
        if (e.detection >= 1) this.enterChase(e);
        else if (e.stateT > 6.5 || (d <= 1.6 && e.stateT > 2.4)) { e.state = 'SEARCH'; e.stateT = 0; }
      } else if (e.state === 'CHASE') {
        e.stateT += dt;
        if (e.detection > 0.5) e.stateT = 0;
        if (!target || (targetIsClone && !clones.some((c) => c.root.position === target))) { e.state = 'SEARCH'; e.stateT = 0; }
        else {
          const stop = Math.max(0.8, cfg.attackRange * 0.72);
          if (flatDist > stop) this.moveToward(e, target.x, target.z, cfg.chaseSpeed, dt, stop, world);
          else e.facing = dampAngle(e.facing, Math.atan2(dx, dz), 8, dt);
          if (flatDist <= cfg.attackRange + 0.25 && e.attackCd <= 0) this.attack(e, target, targetIsClone, targetY);
          if (e.stateT > 7.5) { e.state = 'SEARCH'; e.stateT = 0; }
        }
      } else if (e.state === 'SEARCH') {
        e.stateT += dt;
        const d = Math.hypot(e.lastSeen.x - pos.x, e.lastSeen.z - pos.z);
        if (d > 2.0) this.moveToward(e, e.lastSeen.x, e.lastSeen.z, cfg.speed * 0.8, dt, 1.6, world);
        else e.facing += Math.sin(e.phase * 1.6) * dt * 1.15;
        if (e.detection >= 1) this.enterChase(e);
        else if (e.stateT > 6.5) { e.state = 'RETURN'; e.stateT = 0; }
      } else if (e.state === 'RETURN') {
        e.stateT += dt;
        const d = Math.hypot(e.home.x - pos.x, e.home.z - pos.z);
        if (d > 1.0) this.moveToward(e, e.home.x, e.home.z, cfg.speed, dt, 0.7, world);
        else { e.state = 'PATROL'; e.stateT = 0; e.detection = Math.min(e.detection, 0.2); }
        if (e.detection >= 1) this.enterChase(e);
      }

      // Pose and mechanical animation
      this.animate(e, dt, world);
      maxDet = Math.max(maxDet, e.detection);
      if (e.state === 'CHASE') chasing = true;
      if (e.state === 'INVESTIGATE' || e.state === 'SEARCH') suspicious = true;
    }
    this.awareness = maxDet; this.chasing = chasing; this.suspicious = suspicious;
  }

  enterChase(e) {
    if (e.state === 'CHASE') return;
    e.state = 'CHASE'; e.stateT = 0; e.detection = Math.max(e.detection, 1);
    if (e.alertCooldown <= 0) { this.game.audio.play('alert'); e.alertCooldown = 5; this.game.cameraController.shake = Math.max(this.game.cameraController.shake, 0.08); }
  }

  moveToward(e, tx, tz, speed, dt, stopDist, world) {
    const pos = e.mesh.position; const dx = tx - pos.x, dz = tz - pos.z; const dist = Math.hypot(dx, dz);
    if (dist > stopDist) {
      const step = Math.min(speed * dt, dist - stopDist);
      pos.x += (dx / dist) * step; pos.z += (dz / dist) * step;
      pos.x = clamp(pos.x, -72, 72); pos.z = clamp(pos.z, -72, 72);
      e.facing = dampAngle(e.facing, Math.atan2(dx, dz), 7, dt);
      e.walkPhase += dt * speed * 2.2;
    }
    const ground = world.heightAt(pos.x, pos.z);
    const targetY = ground + e.cfg.hover + (e.cfg.flying ? Math.sin(e.phase * 1.4) * 0.22 : 0);
    pos.y += (targetY - pos.y) * Math.min(1, dt * (e.cfg.flying ? 3.2 : 12));
  }

  attack(e, target, targetIsClone, targetY) {
    const g = this.game, cfg = e.cfg, pos = e.mesh.position;
    e.attackCd = cfg.interval;
    const from = new THREE.Vector3(pos.x, pos.y + cfg.hitY, pos.z);
    const to = new THREE.Vector3(target.x, targetY, target.z);
    g.chronoFX.bolt(from, to, cfg.boss ? 0xffc66b : 0xff6b52, cfg.boss ? 1.8 : 1.0);
    if (targetIsClone) {
      const c = g.timeSystem.clones.find((cl) => cl.root.position === target);
      if (c) { c.distractedT = 1.2; g.chronoFX.burst(to, 0x7cf2de, 12, 2.2, 0.1); }
      g.audio.play('enemyHit');
    } else {
      g.damagePlayer(cfg.damage, 'enemy');
      g.audio.play('playerHurt');
    }
  }

  animate(e, dt, world) {
    const cfg = e.cfg, mesh = e.mesh, p = e.parts, pos = mesh.position;
    mesh.rotation.y = e.facing;
    const moving = e.state === 'PATROL' || e.state === 'CHASE' || e.state === 'INVESTIGATE' || e.state === 'SEARCH' || e.state === 'RETURN';
    if (p.leftLeg && p.rightLeg) {
      const sw = moving ? Math.sin(e.walkPhase) * 0.52 : 0;
      p.leftLeg.rotation.x = sw; p.rightLeg.rotation.x = -sw;
      if (p.leftArm) p.leftArm.rotation.x = -sw * 0.65; if (p.rightArm) p.rightArm.rotation.x = sw * 0.65;
      if (p.torso) p.torso.position.y = (e.type === 'guardian' ? 2.05 : 1.42) + Math.abs(Math.sin(e.walkPhase)) * 0.035;
    }
    if (p.rotors) for (const r of p.rotors) r.rotation.y += dt * 38;
    if (p.ring) p.ring.rotation.z += dt * 1.6;
    if (p.rings) p.rings.forEach((r, i) => { r.rotation.z += dt * (0.35 + i * 0.22) * (i % 2 ? -1 : 1); r.rotation.x += dt * 0.12 * (i % 2 ? 1 : -1); });
    if (p.eye) { const s = 1 + Math.sin(e.phase * 4) * 0.08 + (e.state === 'CHASE' ? 0.28 : 0); p.eye.scale.setScalar(s); }
    if (p.core) p.core.rotation.z += dt * 0.8;
    mesh.rotation.z = e.hitFlash > 0 ? Math.sin(e.phase * 70) * 0.09 * e.hitFlash : 0;
    if (cfg.flying && e.state !== 'STUNNED') mesh.rotation.x = Math.sin(e.phase * 1.1) * 0.04;
  }

  updateDead(e, dt) {
    e.deathT += dt; const m = e.mesh;
    if (e.deathT < 2.8) {
      m.rotation.x = Math.min(Math.PI / 2, e.deathT * 2.4);
      if (!e.cfg.flying) m.position.y -= dt * 0.35 * Math.min(1, e.deathT);
      m.position.y = Math.max(m.position.y, this.game.world.heightAt(m.position.x, m.position.z) + 0.15);
    } else if (m.visible) { m.visible = false; }
  }

  damageEnemy(e, amount, { charged = false, from = null } = {}) {
    if (!e || e.dead) return false;
    const g = this.game;
    e.health -= amount; e.hitFlash = 1; e.detection = 1.5;
    if (from) e.lastSeen.copy(from);
    if (e.state !== 'CHASE' && e.state !== 'STUNNED') this.enterChase(e);
    if (charged) { e.stunT = Math.max(e.stunT, e.cfg.boss ? 0.85 : 2.5); e.state = 'STUNNED'; }
    g.audio.play('enemyHit');
    g.chronoFX.burst(new THREE.Vector3(e.mesh.position.x, e.mesh.position.y + e.cfg.hitY, e.mesh.position.z), charged ? 0xffd27a : 0x8ff7ff, charged ? 24 : 10, charged ? 4.5 : 2.6, 0.11);
    if (e.health <= 0) this.killEnemy(e);
    return true;
  }

  killEnemy(e) {
    const g = this.game;
    e.dead = true; e.deathT = 0; e.state = 'DEAD'; e.detection = 0;
    g.audio.play('enemyDown');
    g.chronoFX.burst(new THREE.Vector3(e.mesh.position.x, e.mesh.position.y + e.cfg.hitY, e.mesh.position.z), 0xffc66b, 34, 5, 0.14);
    g.addItem('Ancient Alloy', 1, true); g.state.kills = (g.state.kills || 0) + 1;
    if (e.cfg.boss) { g.emitEvent('boss_defeated'); g.toast('THE PRIME GUARDIAN FALLS', 'The rings fall silent. The Origin Chamber is open.', 'good'); g.cameraController.shake = 0.5; }
    else g.toast(e.cfg.name.toUpperCase() + ' DISABLED', 'Ancient Alloy recovered.', 'good');
  }

  stunNear(pos, radius, seconds = 2.2) {
    let n = 0;
    for (const e of this.list) {
      if (e.dead) continue;
      const d = e.mesh.position.distanceTo(pos);
      if (d <= radius) {
        e.detection = 0; e.stunT = Math.max(e.stunT, e.cfg.boss ? 0.7 : seconds); e.state = 'STUNNED'; n++;
      }
    }
    return n;
  }

  noise(pos, radius = 10, amount = 0.5) {
    for (const e of this.list) {
      if (e.dead || e.stunT > 0) continue;
      const d = Math.hypot(e.mesh.position.x - pos.x, e.mesh.position.z - pos.z);
      if (d < radius) {
        e.detection = Math.min(1.5, e.detection + amount * (1 - d / radius * 0.5));
        e.lastSeen.copy(pos);
        if (e.state === 'PATROL' || e.state === 'RETURN') { e.state = 'INVESTIGATE'; e.stateT = 0; }
      }
    }
  }

  // Ray-sphere test against all living enemies. Returns closest hit for the Aether device.
  raycast(origin, dir, maxDist = 60) {
    let best = null, bestT = maxDist;
    for (const e of this.list) {
      if (e.dead) continue;
      const c = new THREE.Vector3(e.mesh.position.x, e.mesh.position.y + e.cfg.hitY, e.mesh.position.z);
      const oc = c.clone().sub(origin); const t = oc.dot(dir);
      if (t < 0 || t > bestT) continue;
      const d2 = oc.lengthSq() - t * t; const r = e.cfg.hitRadius;
      if (d2 <= r * r) { bestT = t; best = e; }
    }
    return best ? { enemy: best, distance: bestT } : null;
  }
}
