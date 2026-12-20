import * as THREE from 'three';
import waterFrag from '../../shaders/water.glsl?raw';
import { makeShaftTexture } from '../core/textures.js';

// Animated water surface (lake above, sea surface seen from below).
export function createWaterSurface({ width = 180, depth = 180, y = 0, shallow = 0x67c7bd, deep = 0x0c3942, murky = 0.15, opacity = 1, segments = 1 } = {}) {
  const geo = new THREE.PlaneGeometry(width, depth, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: {
      uTime: { value: 0 }, uShallow: { value: new THREE.Color(shallow) }, uDeep: { value: new THREE.Color(deep) }, uMurky: { value: murky },
    },
    vertexShader: `varying vec3 vWorldPos; varying vec2 vUv; varying vec3 vViewDir;
      void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vWorldPos = wp.xyz; vViewDir = cameraPosition - wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: waterFrag,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y; mesh.renderOrder = 2; mesh.receiveShadow = false;
  return mesh;
}

// Additive vertical light shafts that hang below the ocean surface.
export function createGodRays(scene, { count = 10, surfaceY = 0, depth = 22, area = 80, color = 0xb8fff4, opacity = 0.15, centerZ = -5 } = {}) {
  const tex = makeShaftTexture();
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(1, 1);
  const mats = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: opacity * (0.55 + Math.random() * 0.5), blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const w = 5 + Math.random() * 9, h = depth * (0.7 + Math.random() * 0.5);
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(w, h, 1);
    m.position.set((Math.random() - 0.5) * area, surfaceY - h * 0.44, centerZ + (Math.random() - 0.5) * area);
    m.rotation.z = (Math.random() - 0.5) * 0.32; m.rotation.y = (Math.random() - 0.5) * 1.2;
    m.renderOrder = 3;
    group.add(m); mats.push({ mat, base: mat.opacity, phase: Math.random() * 6.28 });
  }
  scene.add(group);
  return { group, update(t) { for (const s of mats) s.mat.opacity = s.base * (0.72 + 0.28 * Math.sin(t * 0.35 + s.phase)); } };
}
