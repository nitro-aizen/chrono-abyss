import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Expedition jeep: enter with E, drive with W/S/A/D, Shift boost, E to exit.
export class VehicleSystem {
  constructor(game) { this.game = game; this.active = false; this.speed = 0; this.yaw = 0; this.mesh = null; this.world = null; this.steer = 0; }

  attach(world, x, z, yaw = 0) {
    const g = this.game, mats = g.materials; const grp = new THREE.Group(); grp.name = 'ExpeditionJeep';
    const paint = new THREE.MeshStandardMaterial({ color: 0xb98a3c, roughness: 0.5, metalness: 0.45 }); const dark = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.7, metalness: 0.4 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.62, 3.7, 3, 0.16), paint); body.position.y = 0.86; body.castShadow = true; grp.add(body);
    const hood = new THREE.Mesh(new RoundedBoxGeometry(1.86, 0.34, 1.2, 2, 0.12), paint); hood.position.set(0, 1.2, 1.15); hood.castShadow = true; grp.add(hood);
    const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.74, 0.72, 1.7, 2, 0.12), dark); cabin.position.set(0, 1.48, -0.35); cabin.castShadow = true; grp.add(cabin);
    const glass = new THREE.MeshStandardMaterial({ color: 0x9fd4e0, roughness: 0.12, metalness: 0.6, transparent: true, opacity: 0.55 });
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.5, 0.06), glass); wind.position.set(0, 1.52, 0.52); wind.rotation.x = -0.22; grp.add(wind);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 1.5), dark); rack.position.set(0, 1.9, -0.35); grp.add(rack);
    for (const [cx, cz] of [[-0.52, 0.3], [0.52, 0.3], [-0.52, -1.05], [0.52, -1.05]]) { const crate = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.3, 0.42, 2, 0.05), paint); crate.position.set(cx, 2.08, cz); grp.add(crate); }
    const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.36, 16); wheelGeo.rotateZ(Math.PI / 2); const wheels = [];
    for (const [wx, wz] of [[-1.02, 1.2], [1.02, 1.2], [-1.02, -1.2], [1.02, -1.2]]) { const w = new THREE.Mesh(wheelGeo, dark); w.position.set(wx, 0.46, wz); w.castShadow = true; grp.add(w); wheels.push(w); }
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffe6a0, emissiveIntensity: 1.4 }); for (const lx of [-0.62, 0.62]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), lampMat); l.rotation.x = Math.PI / 2; l.position.set(lx, 1.0, 1.86); grp.add(l); }
    const y = world.heightAt(x, z); grp.position.set(x, y, z); grp.rotation.y = yaw; world.group.add(grp);
    world.addCircleCollider({ x, z, r: 1.5, minY: y, maxY: y + 1.9, blocksSight: false });
    const col = world.colliders[world.colliders.length - 1];
    this.mesh = grp; this.world = world; this.yaw = yaw; this.speed = 0; this.wheels = wheels; this.collider = col; this.active = false;
    world.interactables.push({ id: 'jeep_enter', position: new THREE.Vector3(x, y + 1.1, z), radius: 3.4, enabled: true, cloneAllowed: false, prompt: 'Drive the expedition jeep', handler: () => this.enter() });
    world.jeep = grp;
  }

  enter() {
    const g = this.game; if (this.active || !this.mesh) return; this.active = true; this.speed = 0; this.yaw = this.mesh.rotation.y;
    g.player.root.visible = false; g.player.velocity?.set(0, 0, 0); g.state.flags.droveJeep = true; g.audio.play('lever');
    g.toast('EXPEDITION JEEP', 'W / S throttle and brake · A / D steer · Shift boost · E exit', 'good');
  }
  exit() {
    const g = this.game, w = this.world; if (!this.active) return; this.active = false;
    const side = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar(2.3); const px = this.mesh.position.x + side.x, pz = this.mesh.position.z + side.z;
    g.player.root.visible = true; g.player.resetAt(new THREE.Vector3(px, w.heightAt(px, pz) + 0.1, pz), this.yaw); g.cameraController.snapBehind(g.player, w); g.audio.play('land'); g.toast('JEEP PARKED', 'Press E near the jeep to drive again.', 'info'); g.autosave();
  }
  resetForWorld() { this.active = false; this.mesh = null; this.world = null; this.speed = 0; }

  update(dt) {
    const g = this.game, w = this.world; if (!this.active || !this.mesh || !w) return;
    const keys = g.input.keys; const fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const steerIn = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
    const boost = keys.has('ShiftLeft') || keys.has('ShiftRight'); const maxF = boost ? 19 : 12.5, maxR = -6;
    if (fwd > 0) this.speed += (this.speed < 0 ? 22 : 9) * dt; else if (fwd < 0) this.speed -= (this.speed > 0 ? 20 : 6) * dt; else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 5.5 * dt);
    this.speed = Math.max(maxR, Math.min(maxF, this.speed));
    this.steer += (steerIn - this.steer) * Math.min(1, dt * 6);
    const turn = this.steer * (0.9 + Math.min(1, Math.abs(this.speed) / 8) * 0.9) * (this.speed >= 0 ? 1 : -1) * dt;
    this.yaw += turn;
    const p = this.mesh.position; let nx = p.x - Math.sin(this.yaw) * this.speed * dt, nz = p.z - Math.cos(this.yaw) * this.speed * dt;
    // Collide with world blockers using a small probe; bounce back and lose speed on impact.
    const hit = w.colliders.some((c) => { if (c === this.collider) return false; const cy = w.heightAt(nx, nz); if (c.maxY < cy + 0.4 || c.minY > cy + 1.8) return false; if (c.type === 'circle') return (nx - c.x) ** 2 + (nz - c.z) ** 2 < (c.r + 1.15) ** 2; return nx > c.minX - 1.15 && nx < c.maxX + 1.15 && nz > c.minZ - 1.15 && nz < c.maxZ + 1.15; });
    const lim = w.bounds - 3; if (Math.abs(nx) > lim || Math.abs(nz) > lim) { nx = p.x; nz = p.z; this.speed *= -0.25; }
    if (hit) { this.speed *= -0.28; g.audio.play('hit'); } else { p.x = nx; p.z = nz; }
    const gy = w.heightAt(p.x, p.z); p.y += (gy - p.y) * Math.min(1, dt * 10);
    // Slope pitch from the terrain ahead and behind.
    const ahead = w.heightAt(p.x - Math.sin(this.yaw) * 1.4, p.z - Math.cos(this.yaw) * 1.4), behind = w.heightAt(p.x + Math.sin(this.yaw) * 1.4, p.z + Math.cos(this.yaw) * 1.4);
    this.mesh.rotation.set(Math.atan2(behind - ahead, 2.8) * 0.8, this.yaw, 0);
    for (const wh of this.wheels) wh.rotation.x -= this.speed * dt / 0.46;
    // Keep the collider and the player in sync with the jeep.
    if (this.collider) { this.collider.x = p.x; this.collider.z = p.z; this.collider.minY = p.y; this.collider.maxY = p.y + 1.9; }
    const it = w.interactables.find((i) => i.id === 'jeep_enter'); if (it) it.position.set(p.x, p.y + 1.1, p.z);
    g.player.root.position.set(p.x, p.y + 1.0, p.z); g.player.root.rotation.y = this.yaw;
    if (Math.abs(this.speed) > 1.5 && Math.random() < dt * 6) g.chronoFX.burst(new THREE.Vector3(p.x + Math.sin(this.yaw) * 1.8, p.y + 0.2, p.z + Math.cos(this.yaw) * 1.8), 0xc9b48a, 2, 0.8, 0.05);
  }
}
