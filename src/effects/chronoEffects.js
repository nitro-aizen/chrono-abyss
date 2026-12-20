import * as THREE from 'three';

// Short-lived world-space effects for the Chrono abilities.
export class ChronoFX {
  constructor(scene) {
    this.scene = scene; this.items = [];
    this.ringGeo = new THREE.RingGeometry(1, 1.055, 72);
    this.orbGeo = new THREE.SphereGeometry(1, 20, 14);
    this.boltGeo = new THREE.CylinderGeometry(0.035, 0.075, 1, 8, 1, true); this.boltGeo.translate(0, 0.5, 0); this.boltGeo.rotateX(Math.PI / 2);
  }

  pulse(position, range = 11, color = 0x7cf2de) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2; mesh.position.copy(position); mesh.position.y += 0.15; mesh.renderOrder = 6;
    this.scene.add(mesh);
    this.items.push({ mesh, t: 0, dur: 1.1, type: 'ring', range });
    const mat2 = mat.clone(); mat2.opacity = 0.35;
    const sphere = new THREE.Mesh(this.orbGeo, mat2); sphere.position.copy(position); sphere.position.y += 1; sphere.scale.setScalar(0.3); this.scene.add(sphere);
    this.items.push({ mesh: sphere, t: 0, dur: 0.8, type: 'orb', range });
  }

  burst(position, color = 0x7cf2de, count = 28, speed = 4, size = 0.12) {
    const pos = new Float32Array(count * 3); const vel = [];
    for (let i = 0; i < count; i++) {
      pos[i * 3] = position.x; pos[i * 3 + 1] = position.y; pos[i * 3 + 2] = position.z;
      const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), s = speed * (0.35 + Math.random() * 0.8);
      vel.push(new THREE.Vector3(Math.sin(b) * Math.cos(a) * s, Math.cos(b) * s, Math.sin(b) * Math.sin(a) * s));
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; this.scene.add(pts);
    this.items.push({ mesh: pts, t: 0, dur: 1.0, type: 'burst', vel, basePos: position.clone(), color: new THREE.Color(color) });
  }

  bolt(start, end, color = 0x8ff7ff, width = 1) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    const m = new THREE.Mesh(this.boltGeo, mat);
    const len = start.distanceTo(end);
    m.position.copy(start); m.scale.set(width, width, len); m.lookAt(end); this.scene.add(m);
    const glowMat = new THREE.SpriteMaterial({ map: this._glow || (this._glow = makeGlow()), color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const s = new THREE.Sprite(glowMat); s.position.copy(end); s.scale.setScalar(1.2 * width); this.scene.add(s);
    this.items.push({ mesh: m, t: 0, dur: 0.18, type: 'fade', mat });
    this.items.push({ mesh: s, t: 0, dur: 0.24, type: 'slowfade', mat: glowMat });
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]; it.t += dt;
      const k = Math.min(1, it.t / it.dur);
      if (it.type === 'ring') {
        const e = 1 - Math.pow(1 - k, 3); it.mesh.scale.setScalar(0.3 + e * it.range); it.mesh.material.opacity = (1 - k) * 0.85;
      } else if (it.type === 'orb') {
        it.mesh.scale.setScalar(0.3 + k * it.range * 0.45); it.mesh.material.opacity = (1 - k) * 0.35;
      } else if (it.type === 'burst') {
        const attr = it.mesh.geometry.attributes.position;
        for (let j = 0; j < it.vel.length; j++) {
          const v = it.vel[j]; v.y -= 3.2 * dt; v.multiplyScalar(1 - dt * 1.6);
          attr.array[j * 3] += v.x * dt; attr.array[j * 3 + 1] += v.y * dt; attr.array[j * 3 + 2] += v.z * dt;
        }
        attr.needsUpdate = true; it.mesh.material.opacity = 1 - k;
      } else if (it.type === 'fade') { it.mat.opacity = (1 - k) * 0.95; it.mesh.scale.x = it.mesh.scale.y = Math.max(0.05, 1 - k * 0.6); }
      else if (it.type === 'slowfade') { it.mat.opacity = (1 - k) * 0.9; it.mesh.scale.setScalar(0.6 + k * 1.4); }
      if (k >= 1) {
        it.mesh.removeFromParent();
        if (it.type === 'burst') it.mesh.geometry.dispose();
        if (it.mat) it.mat.dispose(); else if (it.mesh.material && it.type !== 'orb') it.mesh.material.dispose();
        this.items.splice(i, 1);
      }
    }
  }
}
function makeGlow() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.65)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
