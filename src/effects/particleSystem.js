import * as THREE from 'three';
import { makeGlowTexture, canvasTexture } from '../core/textures.js';
import { QUALITY } from './postProcessing.js';

function makeSoftDot() {
  return canvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}
function makeStreak() {
  return canvasTexture(32, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, 'rgba(255,255,255,0.85)'); g.addColorStop(0.7, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(10, 0, 12, h);
  });
}
let _dot, _streak, _glow;
function textures() {
  if (!_dot) { _dot = makeSoftDot(); _streak = makeStreak(); _glow = makeGlowTexture(); }
  return { dot: _dot, streak: _streak, glow: _glow };
}

// CPU-updated particle volume that follows the active camera/player. Cheap enough for thousands of points.
export class ParticleField {
  constructor(scene, { kind = 'dust', count = 600, area = 60, height = 22, center = new THREE.Vector3(), color = 0xffffff, size = 0.08, additive = false, opacity = 0.65, speed = 1 } = {}) {
    this.kind = kind; this.baseCount = count; this.count = count; this.area = area; this.height = height; this.center = center.clone(); this.speed = speed;
    this.positions = new Float32Array(count * 3); this.vel = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) this._spawn(i, true);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    const tx = textures();
    const isStreak = kind === 'rain';
    const mat = new THREE.PointsMaterial({
      map: isStreak ? tx.streak : kind === 'bubble' ? tx.dot : tx.dot, color, size: isStreak ? size * 2.6 : size,
      transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      sizeAttenuation: true, alphaTest: 0.02, fog: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false; this.points.renderOrder = kind === 'bubble' ? 4 : 3;
    scene.add(this.points);
    this.setQuality('high');
  }

  _spawn(i, initial = false) {
    const k = this.kind, p = this.positions, v = this.vel, A = this.area, H = this.height, c = this.center;
    const x = c.x + (Math.random() - 0.5) * A, z = c.z + (Math.random() - 0.5) * A;
    let y = c.y + (Math.random() - 0.5) * H;
    p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
    let vx = 0, vy = 0, vz = 0, phase = Math.random() * 6.28;
    switch (k) {
      case 'rain': vx = 3 + Math.random() * 2; vy = -26 - Math.random() * 12; vz = 1 + Math.random() * 2; break;
      case 'snow': vx = 0.9 + Math.random() * 1.1; vy = -1.2 - Math.random() * 1.3; vz = 0.3 + Math.random() * 0.5; break;
      case 'sand': vx = 10 + Math.random() * 9; vy = -0.3 + Math.random() * 0.5; vz = 2.4 + Math.random() * 2.4; break;
      case 'bubble': vx = (Math.random() - 0.5) * 0.5; vy = 0.8 + Math.random() * 1.5; vz = (Math.random() - 0.5) * 0.5; break;
      case 'plankton': vx = (Math.random() - 0.5) * 0.25; vy = (Math.random() - 0.5) * 0.14; vz = (Math.random() - 0.5) * 0.25; break;
      case 'embers': vx = (Math.random() - 0.5) * 0.8; vy = 1.5 + Math.random() * 2.0; vz = (Math.random() - 0.5) * 0.8; break;
      case 'leaves': vx = 0.7 + Math.random() * 0.9; vy = -0.9 - Math.random() * 0.6; vz = 0.3 + Math.random() * 0.6; break;
      case 'spores': vx = (Math.random() - 0.5) * 0.35; vy = 0.08 + Math.random() * 0.22; vz = (Math.random() - 0.5) * 0.35; break;
      default: vx = (Math.random() - 0.5) * 0.28; vy = (Math.random() - 0.2) * 0.22; vz = (Math.random() - 0.5) * 0.28;
    }
    v[i * 4] = vx; v[i * 4 + 1] = vy; v[i * 4 + 2] = vz; v[i * 4 + 3] = phase;
    if (initial) {
      if (k === 'rain' || k === 'snow') p[i * 3 + 1] = c.y + Math.random() * H;
    }
  }

  setQuality(name) {
    const q = QUALITY[name] || QUALITY.high;
    this.count = Math.max(40, Math.floor(this.baseCount * q.particles));
    this.points.geometry.setDrawRange(0, this.count);
  }

  setCenter(v) { this.center.copy(v); }
  setColors(color) { this.points.material.color.set(color); }

  update(dt, follow = null) {
    if (follow) {
      const dx = follow.x - this.center.x, dz = follow.z - this.center.z;
      if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) {
        // Move the volume only when the follow point drifts far enough from its center.
        if (dx * dx + dz * dz > 36) { this.center.x += dx * 0.8; this.center.z += dz * 0.8; this.points.position.set(this.center.x, this.center.y, this.center.z); }
      }
    }
    const p = this.positions, v = this.vel, A = this.area, H = this.height, c = this.center, k = this.kind, t = performance.now() * 0.001;
    const local = this.points.position;
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3, i4 = i * 4;
      const ph = v[i4 + 3];
      let x = p[i3], y = p[i3 + 1], z = p[i3 + 2];
      if (k === 'snow' || k === 'leaves' || k === 'plankton' || k === 'spores' || k === 'dust') {
        x += (v[i4] + Math.sin(t * 0.7 + ph) * 0.45) * this.speed * dt;
        y += (v[i4 + 1] + Math.cos(t * 0.6 + ph * 1.7) * 0.16) * this.speed * dt;
        z += (v[i4 + 2] + Math.cos(t * 0.5 + ph) * 0.38) * this.speed * dt;
      } else {
        x += v[i4] * this.speed * dt; y += v[i4 + 1] * this.speed * dt; z += v[i4 + 2] * this.speed * dt;
      }
      // wrap in local box around center
      const relX = x - local.x, relZ = z - local.z, relY = y - local.y;
      if (relX > A / 2) x -= A; else if (relX < -A / 2) x += A;
      if (relZ > A / 2) z -= A; else if (relZ < -A / 2) z += A;
      if (relY > H / 2) { y -= H; if (k === 'bubble') { x = local.x + (Math.random() - 0.5) * A; z = local.z + (Math.random() - 0.5) * A; } }
      else if (relY < -H / 2) y += H;
      p[i3] = x; p[i3 + 1] = y; p[i3 + 2] = z;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }

  dispose() { this.points.geometry.dispose(); this.points.material.dispose(); this.points.removeFromParent(); }
}

export function addParticles(scene, kind, opts = {}) {
  const presets = {
    dust: { color: 0xfff1cf, size: 0.065, opacity: 0.38, additive: false, count: 500, area: 42, height: 18 },
    rain: { color: 0xcfe6ee, size: 0.11, opacity: 0.34, additive: false, count: 950, area: 46, height: 26, speed: 1 },
    snow: { color: 0xffffff, size: 0.13, opacity: 0.85, additive: false, count: 1100, area: 48, height: 24 },
    sand: { color: 0xe6ba7f, size: 0.11, opacity: 0.42, additive: false, count: 950, area: 52, height: 20, speed: 1.15 },
    bubbles: { color: 0xc9fbff, size: 0.13, opacity: 0.7, additive: true, count: 180, area: 28, height: 26 },
    plankton: { color: 0xa8f5e5, size: 0.055, opacity: 0.62, additive: true, count: 800, area: 42, height: 26 },
    embers: { color: 0xffb45e, size: 0.075, opacity: 0.9, additive: true, count: 100, area: 20, height: 12 },
    leaves: { color: 0x9bc46b, size: 0.12, opacity: 0.75, additive: false, count: 110, area: 40, height: 20 },
    spores: { color: 0xd8ffb0, size: 0.07, opacity: 0.7, additive: true, count: 220, area: 34, height: 14 },
  };
  const kindKey = kind === 'bubbles' ? 'bubble' : kind;
  const merged = { kind: kindKey, ...(presets[kind] || presets.dust), ...opts };
  return new ParticleField(scene, merged);
}
