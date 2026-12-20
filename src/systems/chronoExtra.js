import * as THREE from 'three';
import { makeGlowTexture } from '../core/textures.js';

// Additional CHRONO CORE abilities:
//  V — Time Vision: highlights nearby mechanisms, secrets and relics for 8 s.
//  B — Time Bridge: forms a temporary Chrono platform across gaps (9 s).
//  G — Time Trap: a temporal snare that stuns enemies that step into it (14 s).
export const EXTRA_ABILITY = {
  vision: { key: 'vision', label: 'VISION', cost: 10, cooldown: 8, keyLabel: 'V' },
  bridge: { key: 'bridge', label: 'BRIDGE', cost: 18, cooldown: 6, keyLabel: 'B' },
  trap: { key: 'trap', label: 'TRAP', cost: 14, cooldown: 5, keyLabel: 'G' },
};

export class ChronoExtra {
  constructor(game) {
    this.game = game; this.cd = { vision: 0, bridge: 0, trap: 0 };
    this.visionT = 0; this.markers = []; this.bridges = []; this.traps = [];
    this.glow = makeGlowTexture();
  }
  resetForWorld() {
    for (const m of this.markers) m.sprite?.parent?.remove(m.sprite);
    for (const b of this.bridges) { b.mesh.parent?.remove(b.mesh); const i = this.game.world?.platforms?.indexOf(b.platform); if (i >= 0) this.game.world.platforms.splice(i, 1); }
    for (const t of this.traps) t.mesh.parent?.remove(t.mesh);
    this.markers = []; this.bridges = []; this.traps = []; this.visionT = 0;
  }
  _spend(key) {
    const g = this.game, a = EXTRA_ABILITY[key];
    if (this.cd[key] > 0) { g.toast('ABILITY RECHARGING', `${a.label} is ready in ${this.cd[key].toFixed(1)} s.`, 'info'); return false; }
    if ((g.state.player.chrono || 0) < a.cost) { g.toast('NOT ENOUGH CHRONO', `${a.label} needs ${a.cost} Chrono energy.`, 'info'); g.audio.play('puzzleFail'); return false; }
    g.state.player.chrono -= a.cost; this.cd[key] = a.cooldown; return true;
  }
  useVision() {
    const g = this.game, w = g.world; if (!this._spend('vision')) return;
    this.clearMarkers(); this.visionT = 8; g.audio.play('clone');
    const seen = new Set();
    const add = (pos, color) => {
      if (!pos) return; const key = `${Math.round(pos.x)},${Math.round(pos.y)},${Math.round(pos.z)}`; if (seen.has(key)) return; seen.add(key);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color, transparent: true, opacity: 0.9, depthTest: false, blending: THREE.AdditiveBlending })); sp.scale.setScalar(2.6); sp.position.set(pos.x, pos.y + 0.6, pos.z); sp.renderOrder = 30; w.group.add(sp); this.markers.push({ sprite: sp });
    };
    for (const it of w.interactables) { if (!it.enabled) continue; const isSecret = /cache|wall|vault|secret/.test(it.id); add(it.position, isSecret ? 0xffc65a : 0x7df0ff); }
    for (const key of Object.keys(w.puzzleRegistry || {})) { const reg = w.puzzleRegistry[key]; if (reg?.position) add(reg.position, 0x9b7dff); else if (reg?.anchor) add(reg.anchor, 0x9b7dff); }
    const p = g.player.root.position; g.chronoFX.burst(p.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x7df0ff, 28, 6, 0.14);
    g.toast('TIME VISION', `Chrono traces reveal ${this.markers.length} nearby points of interest.`, 'good');
  }
  useBridge() {
    const g = this.game, w = g.world, p = g.player; if (!this._spend('bridge')) return;
    // Axis-aligned temporary platform in front of the camera so the real platform system can carry the player.
    const dir = new THREE.Vector3(); g.camera.getWorldDirection(dir); dir.y = 0; if (dir.lengthSq() < 0.01) dir.set(0, 0, -1); dir.normalize();
    const alongX = Math.abs(dir.x) >= Math.abs(dir.z); const sign = alongX ? Math.sign(dir.x || 1) : Math.sign(dir.z || -1);
    const len = 9, width = 2.6, sx = p.root.position.x, sz = p.root.position.z; const startY = p.root.position.y; const feetY = w.heightAt(sx, sz);
    const off = 2.2 + len / 2; const cx = alongX ? sx + sign * off : sx, cz = alongX ? sz : sz + sign * off;
    const y = Math.max(startY, feetY) + 0.02;
    const mat = new THREE.MeshStandardMaterial({ color: 0x63e6ff, emissive: 0x2bb6d6, emissiveIntensity: 1.4, transparent: true, opacity: 0.72, roughness: 0.25, metalness: 0.2, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(alongX ? len : width, 0.2, alongX ? width : len), mat); mesh.position.set(cx, y - 0.1, cz); w.group.add(mesh);
    for (const end of [[0.3, 1], [0.7, -1]]) { const px = alongX ? cx + (end[1] * len / 2) * sign * -1 : cx; const pz = alongX ? cz : cz + (end[1] * len / 2) * sign * -1; const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.08, 8, 22), mat); ring.rotation.x = Math.PI / 2; ring.position.set(px, y + 0.25, pz); w.group.add(ring); mesh.userData.rings = mesh.userData.rings || []; mesh.userData.rings.push(ring); }
    const platform = { minX: cx - (alongX ? len : width) / 2, maxX: cx + (alongX ? len : width) / 2, minZ: cz - (alongX ? width : len) / 2, maxZ: cz + (alongX ? width : len) / 2, y };
    w.platforms.push(platform); this.bridges.push({ mesh, platform, life: 9 });
    g.audio.play('switchPhase'); g.chronoFX.burst(new THREE.Vector3(cx, y + 0.3, cz), 0x63e6ff, 30, 5, 0.16);
    g.toast('TIME BRIDGE', 'A Chrono platform holds for 9 seconds. Cross now.', 'good');
  }
  useTrap() {
    const g = this.game, w = g.world, p = g.player.root.position; if (!this._spend('trap')) return;
    const r = 3.4; const mat = new THREE.MeshBasicMaterial({ color: 0xffb45a, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09, 8, 40), mat); mesh.rotation.x = Math.PI / 2; mesh.position.set(p.x, w.heightAt(p.x, p.z) + 0.18, p.z); w.group.add(mesh);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color: 0xffb45a, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })); inner.rotation.x = -Math.PI / 2; inner.position.y = -0.04; mesh.add(inner);
    this.traps.push({ mesh, inner, x: p.x, z: p.z, y: mesh.position.y, r, life: 14, armed: true });
    g.audio.play('chronoStop'); g.toast('TIME TRAP SET', 'The snare stuns any enemy that enters for 4 seconds.', 'good');
  }
  clearMarkers() { for (const m of this.markers) m.sprite.parent?.remove(m.sprite); this.markers = []; }
  statuses() {
    const out = [];
    for (const k of Object.keys(EXTRA_ABILITY)) { const a = EXTRA_ABILITY[k]; out.push(`${a.label} ${this.cd[k] > 0 ? this.cd[k].toFixed(0) + 's' : 'READY'}`); }
    return out;
  }
  update(dt) {
    const g = this.game, w = g.world; if (!w) return;
    for (const k of Object.keys(this.cd)) this.cd[k] = Math.max(0, this.cd[k] - dt);
    if (this.visionT > 0) {
      this.visionT -= dt; const fade = Math.min(1, this.visionT / 1.2);
      for (const m of this.markers) { m.sprite.material.opacity = fade * (0.65 + 0.25 * Math.sin(g.elapsed * 5)); m.sprite.position.y += Math.sin(g.elapsed * 2 + m.sprite.id) * dt * 0.2; }
      if (this.visionT <= 0) this.clearMarkers();
    }
    for (let i = this.bridges.length - 1; i >= 0; i--) {
      const b = this.bridges[i]; b.life -= dt; b.mesh.material.opacity = Math.min(0.72, b.life * 0.9); b.mesh.material.emissiveIntensity = 1 + Math.sin(g.elapsed * 6) * 0.4;
      if (b.life <= 0) { b.mesh.parent?.remove(b.mesh); const pi = w.platforms.indexOf(b.platform); if (pi >= 0) w.platforms.splice(pi, 1); g.chronoFX.burst(new THREE.Vector3(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z), 0x63e6ff, 16, 3, 0.12); this.bridges.splice(i, 1); }
    }
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const t = this.traps[i]; t.life -= dt; t.mesh.rotation.z += dt * 0.6; t.mesh.material.opacity = 0.5 + 0.2 * Math.sin(g.elapsed * 6);
      if (t.armed) {
        const enemies = g.enemyController?.list || []; let hit = 0;
        for (const e of enemies) { if (e.dead || !e.mesh) continue; const dx = e.mesh.position.x - t.x, dz = e.mesh.position.z - t.z; if (dx * dx + dz * dz < t.r * t.r) { e.stunT = Math.max(e.stunT || 0, 4); e.state = 'STUNNED'; e.detection = 0; hit++; } }
        if (hit) { t.armed = false; g.audio.play('pulse'); g.chronoFX.burst(new THREE.Vector3(t.x, t.y + 0.6, t.z), 0xffb45a, 22, 4, 0.12); g.toast('TIME TRAP SPRUNG', `${hit} hostile${hit > 1 ? 's' : ''} frozen in time for 4 seconds.`, 'good'); t.life = Math.min(t.life, 1.2); }
      }
      if (t.life <= 0) { t.mesh.parent?.remove(t.mesh); this.traps.splice(i, 1); }
    }
  }
}
