import * as THREE from 'three';
import { BUILDERS } from './builders.js';
import { LOCATION_BY_ID } from '../data/locations.js';
import { expandWorld } from './expansions.js';
import { damp } from '../core/rng.js';

export class WorldManager {
  constructor(game) { this.game = game; this.world = null; this.locationId = null; }

  async load(id) {
    this.unload();
    const loc = LOCATION_BY_ID[id];
    const builder = BUILDERS[loc.biome];
    const ctx = { game: this.game, scene: this.game.scene, loc, assets: this.game.assets, materials: this.game.materials };
    const world = builder(ctx);
    world.id = id; world.loc = loc; world.biome = loc.biome;
    if (id !== 'base') { expandWorld(world, id, ctx); this.game.clock.attachNightShrine(world); }
    this.finalize(world);
    if (id === 'base') this.game.vehicle.attach(world, 8.2, 7.4, 0.25);
    else if (id === 'desert') { const jx = world.spawnPoint.x - 5, jz = world.spawnPoint.z - 3.5; this.game.vehicle.attach(world, jx, jz, 0.4); }
    this.world = world; this.locationId = id;
    return world;
  }

  finalize(world) {
    world.groundHeightAt = (x, z) => world.heightAt(x, z);
    world.getGroundHeight = (x, z, currentY = Infinity) => {
      let h = world.heightAt(x, z);
      for (const p of world.platforms) {
        if (p.phase !== null && p.phase !== undefined && p.phase !== world.phase) continue;
        if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ && p.y > h && p.y <= currentY + 0.58) h = p.y;
      }
      return h;
    };
    world.resolveCollisions = (x, z, y, r) => {
      const cols = world.colliders;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i];
          if (c.phase !== null && c.phase !== undefined && c.phase !== world.phase) continue;
          if (y >= c.maxY - 0.28 || y + 1.65 <= c.minY) continue;
          if (c.type === 'circle') {
            const dx = x - c.x, dz = z - c.z; const min = c.r + r; const d2 = dx * dx + dz * dz;
            if (d2 < min * min) { const d = Math.sqrt(d2) || 0.0001; x = c.x + (dx / d) * min; z = c.z + (dz / d) * min; }
          } else {
            const qx = Math.max(c.minX, Math.min(x, c.maxX)), qz = Math.max(c.minZ, Math.min(z, c.maxZ));
            let dx = x - qx, dz = z - qz; const d2 = dx * dx + dz * dz;
            if (d2 < r * r) {
              if (d2 > 0.000001) { const d = Math.sqrt(d2); x = qx + (dx / d) * r; z = qz + (dz / d) * r; }
              else {
                // Centre is inside the box: push out through the nearest face.
                const dl = x - c.minX, dr = c.maxX - x, dn = z - c.minZ, df = c.maxZ - z; const m = Math.min(dl, dr, dn, df);
                if (m === dl) x = c.minX - r; else if (m === dr) x = c.maxX + r; else if (m === dn) z = c.minZ - r; else z = c.maxZ + r;
              }
            }
          }
        }
      }
      const b = world.bounds; x = Math.max(-b, Math.min(b, x)); z = Math.max(-b, Math.min(b, z));
      return { x, z };
    };
    world.segmentBlocked = (ax, az, bx, bz, ay = 0, by = 0) => {
      const lo = Math.min(ay, by) - 0.5, hi = Math.max(ay, by) + 0.5;
      const dx = bx - ax, dz = bz - az;
      for (const c of world.colliders) {
        if (!c.blocksSight) continue;
        if (c.phase !== null && c.phase !== undefined && c.phase !== world.phase) continue;
        if (hi < c.minY || lo > c.maxY) continue;
        if (c.type === 'circle') {
          const fx = ax - c.x, fz = az - c.z; const t = Math.max(0, Math.min(1, -(fx * dx + fz * dz) / (dx * dx + dz * dz || 1)));
          const px = fx + dx * t, pz = fz + dz * t; if (px * px + pz * pz < c.r * c.r * 0.92) return true;
        } else {
          // 2D slab test against the collider footprint
          let tmin = 0, tmax = 1;
          for (const [p, d, mn, mx] of [[ax, dx, c.minX, c.maxX], [az, dz, c.minZ, c.maxZ]]) {
            if (Math.abs(d) < 1e-6) { if (p < mn || p > mx) { tmin = 2; break; } }
            else { let t1 = (mn - p) / d, t2 = (mx - p) / d; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) { tmin = 2; break; } }
          }
          if (tmin <= tmax && tmin < 1 && tmax > 0) return true;
        }
      }
      return false;
    };
    world.update = (dt, t) => {
      for (const u of world.updaters) u(dt, t);
      const follow = this.game.player?.root?.position;
      for (const p of world.particles) p.update(dt, follow);
      // Gateway energy responds to mission completion.
      for (const p of world.portals) {
        p.mat.uniforms.uTime.value = t;
        const complete = this.game.missionSystem.isGatewayReady(world.id);
        p.target = complete ? 1.25 : 0.22;
        p.intensity = damp(p.intensity, p.target, 2.2, dt);
        p.mat.uniforms.uIntensity.value = p.intensity * (0.92 + Math.sin(t * 2.1) * 0.08);
        p.light.intensity = p.intensity * 14;
        p.ring.material.emissiveIntensity = p.intensity * 1.4;
        if (p.center && p.radius) {
          const dx = follow.x - p.center.x, dz = follow.z - p.center.z, d2 = dx * dx + dz * dz;
          if (complete && d2 < p.radius * p.radius * 0.55 && !world._portalNoted) { world._portalNoted = true; this.game.toast('GATEWAY OPEN', 'A path beyond is awake. Step through.', 'good'); }
        }
      }
      // Proximity zones for mission events.
      if (follow) {
        for (const z of world.zones) {
          if (world.firedZones.has(z.id)) continue;
          if (z.phase !== undefined && z.phase !== world.phase) continue;
          const dx = follow.x - z.x, dz = follow.z - z.z;
          if (dx * dx + dz * dz < z.r * z.r && (z.y === undefined || Math.abs(follow.y - z.y) < (z.ry ?? 8))) {
            world.firedZones.add(z.id); this.game.emitEvent(z.event);
          }
        }
      }
    };
    world.setPhase = (phase) => {
      world.phase = phase ? 1 : 0;
      for (const v of world.phaseVisuals) v.object.visible = (v.phases ? v.phases.includes(world.phase) : v.phase === world.phase);
    };
    world.dispose = () => {
      for (const p of world.particles) p.dispose();
      world.group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
      world.group.removeFromParent();
    };
  }

  unload() {
    if (this.world) { try { this.world.dispose(); } catch (e) { console.warn('World dispose:', e); } this.world = null; this.locationId = null; }
    this.game.scene.fog = null; this.game.scene.background = null; this.game.scene.environment = null;
    this.game.enemyController?.clear();
  }
}
