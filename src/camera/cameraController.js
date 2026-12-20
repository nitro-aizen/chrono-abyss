import * as THREE from 'three';
import { clamp, damp } from '../core/rng.js';

export class CameraController {
  constructor(camera, canvas, game) {
    this.camera = camera; this.canvas = canvas; this.game = game;
    this.yaw = 0; this.pitch = 0.2; this.distance = 5.0; this.targetDistance = 5.0;
    this.current = new THREE.Vector3(0, 6, 50); this.target = new THREE.Vector3();
    this.fovBase = 60; this.shake = 0; this.lookOffset = new THREE.Vector3();
    this.cinematic = false; this.cinePos = new THREE.Vector3(); this.cineTarget = new THREE.Vector3();
    this._ray = new THREE.Raycaster(); this._dir = new THREE.Vector3(); this._desired = new THREE.Vector3(); this._look = new THREE.Vector3();
    this._bound = (e) => this.onMouseMove(e);
    document.addEventListener('mousemove', this._bound);
    this._wheel = (e) => { if (document.pointerLockElement === this.canvas) { this.targetDistance = clamp(this.targetDistance + Math.sign(e.deltaY) * 0.45, 3.0, 7.2); } };
    document.addEventListener('wheel', this._wheel, { passive: true });
  }

  onMouseMove(e) {
    if (document.pointerLockElement !== this.canvas) return;
    if (this.game.mode !== 'playing' || this.game.paused || this.panelOpen || this.cinematic) return;
    const sens = (this.game.settings.mouseSensitivity ?? 1) * 0.0021;
    this.yaw -= e.movementX * sens;
    this.pitch = clamp(this.pitch + e.movementY * sens * 0.86, -0.38, 1.12);
  }

  reset(yaw = 0, pitch = 0.22) { this.yaw = yaw; this.pitch = pitch; this.targetDistance = 5.0; this.distance = 5.0; this.shake = 0; }

  setCinematic(pos, target) { this.cinematic = true; this.cinePos.copy(pos); this.cineTarget.copy(target); }
  setCineTarget(target) { this.cineTarget.copy(target); }
  setCinePos(pos) { this.cinePos.copy(pos); }
  endCinematic() { this.cinematic = false; }

  getForward(out = new THREE.Vector3()) {
    return this.camera.getWorldDirection(out);
  }

  update(dt, player, world) {
    const cam = this.camera;
    if (this.cinematic) {
      cam.position.lerp(this.cinePos, 1 - Math.exp(-dt * 2.2));
      this._look.lerp(this.cineTarget, 1 - Math.exp(-dt * 2.2));
      cam.lookAt(this._look);
      cam.fov = damp(cam.fov, 46, 2.2, dt); cam.updateProjectionMatrix();
      return;
    }
    const root = player.root;
    const underwater = player.isSwimming;
    this.target.copy(root.position); this.target.y += underwater ? 0.45 : 1.5;
    // small over-the-shoulder shift
    this.target.x += Math.cos(this.yaw) * 0.35; this.target.z += -Math.sin(this.yaw) * 0.35;
    if (!underwater && player.state === 'crouch') this.target.y -= 0.42;

    const wantDist = player.aiming ? 2.8 : underwater ? 5.6 : this.targetDistance;
    const cosP = Math.cos(this.pitch), sinP = Math.sin(this.pitch);
    this._dir.set(Math.sin(this.yaw) * cosP, sinP, Math.cos(this.yaw) * cosP);
    let dist = wantDist;
    // camera collision against terrain and large structures
    if (world) {
      const obstacles = world.cameraObstacles || [];
      this._ray.set(this.target, this._dir); this._ray.far = wantDist + 0.4;
      const hits = this._ray.intersectObjects(obstacles, false);
      if (hits.length) dist = Math.min(dist, Math.max(1.1, hits[0].distance - 0.32));
      const gy = world.groundHeightAt ? world.groundHeightAt(this.target.x + this._dir.x * dist, this.target.z + this._dir.z * dist) : -999;
      const minY = gy + 0.45;
      if (this.target.y + this._dir.y * dist < minY) dist = Math.max(1.2, (minY - this.target.y) / Math.max(0.08, this._dir.y));
    }
    this.distance = damp(this.distance, dist, 9, dt);
    this._desired.copy(this.target).addScaledVector(this._dir, this.distance);
    if (world && world.groundHeightAt) {
      const gy = world.groundHeightAt(this._desired.x, this._desired.z) + 0.35;
      if (this._desired.y < gy) this._desired.y = gy;
    }
    const k = 1 - Math.exp(-dt * 14);
    this.current.lerp(this._desired, k);
    cam.position.copy(this.current);
    if (this.shake > 0.001) {
      const s = this.shake;
      cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s; cam.position.z += (Math.random() - 0.5) * s;
      this.shake = Math.max(0, this.shake - dt * 2.4);
    }
    this._look.copy(this.target); this._look.y += 0.15;
    cam.lookAt(this._look);
    const baseFov = this.game.settings.fov || 60;
    let targetFov = underwater ? baseFov + 7 : baseFov;
    if (player.aiming) targetFov = underwater ? baseFov - 5 : baseFov - 14;
    else if (player.sprinting && player.moving) targetFov = underwater ? baseFov + 12 : baseFov + 6;
    cam.fov = damp(cam.fov, targetFov, 5, dt); cam.updateProjectionMatrix();
  }

  snapBehind(player, world) {
    const root = player.root;
    this.target.copy(root.position); this.target.y += 1.5;
    this._dir.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    this.current.copy(this.target).addScaledVector(this._dir, this.distance);
    this.camera.position.copy(this.current);
    this.camera.lookAt(this.target);
    this._look.copy(this.target);
  }
}
