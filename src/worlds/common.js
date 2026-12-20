import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry32, fbm, smoothstep, clamp, lerp } from '../core/rng.js';
import {
  makeLeafTexture, makeInscriptionTexture, makeReliefTexture, makeScreenTexture, makeHazardTexture,
  makeGlowTexture, makeStrataTexture, canvasTexture,
} from '../core/textures.js';
import portalFrag from '../../shaders/portal.glsl?raw';
import { addParticles } from '../effects/particleSystem.js';
import { createWaterSurface, createGodRays } from '../effects/waterEffects.js';
import { QUALITY } from '../effects/postProcessing.js';

const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const cache = {};
function cached(key, fn) { return cache[key] || (cache[key] = fn()); }

export function qCount(game, n) {
  const q = QUALITY[game.settings.quality] || QUALITY.high;
  return Math.max(1, Math.round(n * clamp(q.particles, 0.5, 1.2)));
}

export function createWorldBase(ctx, opts = {}) {
  const { scene, loc, game } = ctx;
  const group = new THREE.Group(); group.name = 'World_' + loc.id; scene.add(group);
  const world = {
    id: loc.id, loc, biome: loc.biome, game, scene, group,
    underwater: !!opts.underwater, waterLevel: opts.waterLevel ?? null, bounds: opts.bounds ?? 74,
    footstepSurface: opts.footstepSurface || 'grass', exposure: opts.exposure ?? 1.0,
    colliders: [], platforms: [], cameraObstacles: [], interactables: [], zones: [], enemies: [], particles: [], updaters: [],
    portals: [], phaseVisuals: [], phase: 0, phaseEnabled: false, airPockets: [], firedZones: new Set(), puzzleRegistry: {},
    spawnPoint: new THREE.Vector3(0, 0, 48), spawnYaw: 0, sun: null, hemi: null, waterMeshes: [], echoHold: null,
    addBoxCollider({ x, z, w, d, minY, maxY, blocksSight = true, phase = null }) {
      this.colliders.push({ type: 'box', minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY, maxY, blocksSight, phase });
    },
    addCircleCollider({ x, z, r, minY, maxY, blocksSight = true, phase = null }) {
      this.colliders.push({ type: 'circle', x, z, r, minY, maxY, blocksSight, phase });
    },
    addPlatform({ x, z, w, d, y, phase = null }) { this.platforms.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y, phase }); },
    addParticles(kind, opts2) { const f = addParticles(this.group, kind, opts2); this.particles.push(f); return f; },
    addUpdater(fn) { this.updaters.push(fn); },
  };
  return world;
}

export function addInteractable(world, def) {
  const it = { radius: 3.0, enabled: true, cloneAllowed: false, prompt: 'Interact', ...def };
  if (!it.position) it.position = new THREE.Vector3();
  world.interactables.push(it); return it;
}

export function applyEnvironment(world, cfg) {
  const { scene, game } = world;
  scene.fog = new THREE.FogExp2(cfg.fogColor ?? 0x8fa9a0, cfg.fogDensity ?? 0.008);
  scene.background = new THREE.Color(cfg.background ?? 0x0a1412);
  scene.environment = cfg.env || null;
  game.renderer.toneMappingExposure = cfg.exposure ?? 1.0;
  if (cfg.sky) {
    const sunDir = cfg.sun ? new THREE.Vector3(cfg.sun.x, cfg.sun.y, cfg.sun.z).normalize() : new THREE.Vector3(0, 1, 0);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 40, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(cfg.sky.top) }, uHorizon: { value: new THREE.Color(cfg.sky.horizon) }, uBottom: { value: new THREE.Color(cfg.sky.bottom ?? cfg.sky.horizon) },
        uSunDir: { value: sunDir }, uSunColor: { value: new THREE.Color(cfg.sun?.color ?? 0xfff3d6) }, uSunPower: { value: cfg.sun ? 1.0 : 0.0 },
        uTime: { value: 0 }, uClouds: { value: cfg.clouds ?? 0.55 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uSunPower; uniform float uTime; uniform float uClouds; varying vec3 vDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
        float fbm(vec2 p){ float s = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.02 + vec2(13.7, 7.3); a *= 0.5; } return s; }
        void main(){
          vec3 d = normalize(vDir); float h = d.y;
          vec3 c = h > 0.0 ? mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.46)) : mix(uHorizon, uBottom, pow(clamp(-h, 0.0, 1.0), 0.4));
          float sd = max(dot(d, uSunDir), 0.0);
          c += uSunColor * (pow(sd, 6.0) * 0.16 + pow(sd, 42.0) * 0.36 + pow(sd, 320.0) * 0.9) * uSunPower;
          c += uSunColor * smoothstep(0.9993, 0.99975, sd) * 3.0 * uSunPower;
          if (h > 0.015) {
            vec2 cp = d.xz / (h + 0.22);
            float n = fbm(cp * 1.15 + vec2(uTime * 0.011, uTime * 0.004));
            float n2 = noise(cp * 3.4 + vec2(-uTime * 0.024, 3.1));
            float cover = smoothstep(0.42, 0.74, n * 0.8 + n2 * 0.24);
            float fade = smoothstep(0.015, 0.22, h);
            float lit = 0.55 + 0.6 * smoothstep(0.48, 0.86, n * 0.65 + n2 * 0.25 + sd * 0.22);
            vec3 cloudCol = mix(uHorizon * 0.72, mix(uHorizon, vec3(1.0, 0.98, 0.95), 0.88), lit);
            cloudCol += uSunColor * pow(sd, 8.0) * 0.35 * uSunPower;
            c = mix(c, cloudCol, cover * fade * uClouds);
          }
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    sky.renderOrder = -10; sky.frustumCulled = false; world.group.add(sky);
    world.addUpdater((dt, t) => { sky.material.uniforms.uTime.value = t; });
  }
  if (cfg.hemi) { world.hemi = new THREE.HemisphereLight(cfg.hemi.sky, cfg.hemi.ground, cfg.hemi.intensity); world.group.add(world.hemi); }
  if (cfg.ambient) { const a = new THREE.AmbientLight(cfg.ambient.color, cfg.ambient.intensity); world.group.add(a); }
  if (cfg.sun) {
    const s = cfg.sun; const light = new THREE.DirectionalLight(s.color, s.intensity);
    light.position.set(s.x, s.y, s.z); light.castShadow = s.shadow !== false;
    const q = QUALITY[game.settings.quality] || QUALITY.high;
    light.shadow.mapSize.set(q.shadow, q.shadow);
    light.shadow.camera.left = -62; light.shadow.camera.right = 62; light.shadow.camera.top = 62; light.shadow.camera.bottom = -62;
    light.shadow.camera.near = 1; light.shadow.camera.far = 210; light.shadow.bias = -0.00035; light.shadow.normalBias = 0.045;
    world.group.add(light); world.group.add(light.target); world.sun = light;
  }
  if (cfg.fill) { const f = new THREE.DirectionalLight(cfg.fill.color, cfg.fill.intensity); f.position.set(cfg.fill.x, cfg.fill.y, cfg.fill.z); world.group.add(f); }
}

export function createTerrain(world, { material, segments = 128, size = 200, colorFn = null }) {
  const geo = new THREE.PlaneGeometry(size, size, segments, segments); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position; const colors = colorFn ? new Float32Array(pos.count * 3) : null; const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i); const y = world.heightAt(x, z); pos.setY(i, y);
    if (colors) { colorFn(x, z, y, c); colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b; }
  }
  if (colors) geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, material); mesh.receiveShadow = true; mesh.castShadow = false; mesh.name = 'Terrain';
  world.group.add(mesh); world.terrainMesh = mesh; world.cameraObstacles.push(mesh);
  return mesh;
}

export function addWater(world, opts = {}) {
  const mesh = createWaterSurface(opts); world.group.add(mesh); world.waterMeshes.push(mesh);
  world.addUpdater((dt, t) => { mesh.material.uniforms.uTime.value = t; });
  return mesh;
}

export function addGodRays(world, opts) { const rays = createGodRays(world.group, opts); world.addUpdater((dt, t) => rays.update(t)); return rays; }

// ---------------------------------------------------------------------------
// Vegetation
// ---------------------------------------------------------------------------
export function createJungleTrees(world, { count = 36, seed = 1, area = 142, center = [0, 0], avoid = null, minH = 8, maxH = 15, palette = [0x4f7a3a, 0x3f6a33, 0x5d8a44, 0x355c2d], leafTint = 0xffffff, trunkMat = null, leafScale = 1 } = {}) {
  const rnd = mulberry32(seed); const trunkGeos = []; const cards = [];
  const leafTex = cached('leafTex', makeLeafTexture);
  const wind = { value: 0 };
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.88, metalness: 0, color: leafTint, envMapIntensity: 0.45 });
  leafMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = 'uniform float uWind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 iw = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float sw = sin(uWind * 1.15 + iw.x * 0.31 + iw.z * 0.23) * 0.085 + sin(uWind * 2.7 + iw.z * 0.7) * 0.03;
        transformed.x += sw * (0.35 + uv.y);
        transformed.z += sw * 0.55 * (0.35 + uv.y);
      #endif`);
  };
  leafMat.customProgramCacheKey = () => 'leafwind';
  const barkMat = trunkMat || world.game.materials.get('bark');
  const addCyl = (a, b, rA, rB, radial = 8) => {
    const dir = b.clone().sub(a); const len = dir.length(); if (len < 0.001) return;
    const geo = new THREE.CylinderGeometry(rB, rA, len, radial, 1, true);
    _q.setFromUnitVectors(UP, dir.clone().normalize()); _m.compose(a.clone().add(b).multiplyScalar(0.5), _q, _s.set(1, 1, 1)); geo.applyMatrix4(_m); trunkGeos.push(geo);
  };
  let placed = 0, attempts = 0;
  while (placed < count && attempts < count * 25) {
    attempts++;
    const x = center[0] + (rnd() - 0.5) * area, z = center[1] + (rnd() - 0.5) * area;
    if (Math.abs(x) > world.bounds || Math.abs(z) > world.bounds) continue;
    if (avoid && avoid(x, z)) continue;
    const y = world.heightAt(x, z); const h = lerp(minH, maxH, rnd()); const tr = h * 0.032 + 0.13;
    const leanX = (rnd() - 0.5) * 0.16, leanZ = (rnd() - 0.5) * 0.16; const segs = 6; const pts = [];
    for (let i = 0; i <= segs; i++) { const t = i / segs; pts.push(new THREE.Vector3(x + leanX * t * h * 0.35 + Math.sin(t * 4 + placed) * 0.12, y - 0.25 + t * h, z + leanZ * t * h * 0.35 + Math.cos(t * 3 + placed) * 0.1)); }
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const rA = tr * (1.35 - 0.78 * t0) * (i === 0 ? 1.55 : 1), rB = tr * (1.35 - 0.78 * t1);
      addCyl(pts[i], pts[i + 1], rA, rB, 9);
    }
    // buttress roots
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + rnd() * 0.8; addCyl(new THREE.Vector3(x, y + 0.9, z), new THREE.Vector3(x + Math.cos(a) * tr * 2.7, y - 0.15, z + Math.sin(a) * tr * 2.7), tr * 0.55, tr * 0.22, 6); }
    const clusters = [pts[segs].clone().add(new THREE.Vector3(0, 0.4, 0))];
    const nB = 3 + Math.floor(rnd() * 3);
    for (let b = 0; b < nB; b++) {
      const t = 0.58 + rnd() * 0.32; const idx = Math.min(segs - 1, Math.floor(t * segs)); const start = pts[idx].clone().lerp(pts[idx + 1], t * segs - idx);
      const a = rnd() * Math.PI * 2, len = h * (0.15 + rnd() * 0.13);
      const end = start.clone().add(new THREE.Vector3(Math.cos(a) * len, len * (0.35 + rnd() * 0.25), Math.sin(a) * len));
      addCyl(start, end, tr * 0.42, tr * 0.13, 6); clusters.push(end);
    }
    for (const c of clusters) {
      const n = 4 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) {
        const rr = (0.7 + rnd() * 1.7) * (h / 12) * leafScale;
        const p = c.clone().add(new THREE.Vector3((rnd() - 0.5) * 2.8 * (h / 12) * leafScale, (rnd() - 0.35) * 1.7 * (h / 12) * leafScale, (rnd() - 0.5) * 2.8 * (h / 12) * leafScale));
        const rot = new THREE.Euler((rnd() - 0.5) * 1.5, rnd() * Math.PI * 2, (rnd() - 0.5) * 1.2);
        const sc = (0.85 + rnd() * 0.75) * (h / 12) * leafScale;
        const col = new THREE.Color(palette[Math.floor(rnd() * palette.length)]); col.offsetHSL((rnd() - 0.5) * 0.025, (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.09);
        cards.push({ p, rot, sc, col });
      }
    }
    // Trunks are solid too, so the explorer cannot walk through the trees.
    world.addCircleCollider({ x, z, r: Math.max(0.42, tr * 1.75), minY: y - 0.6, maxY: y + h * 0.4 });
    placed++;
  }
  if (trunkGeos.length) {
    const merged = mergeGeometries(trunkGeos, false); trunkGeos.forEach((g) => g.dispose());
    const trunks = new THREE.Mesh(merged, barkMat); trunks.castShadow = true; trunks.receiveShadow = true; trunks.name = 'TreeTrunks'; world.group.add(trunks);
  }
  if (cards.length) {
    const cardGeo = new THREE.PlaneGeometry(2.7, 2.7, 1, 1);
    const inst = new THREE.InstancedMesh(cardGeo, leafMat, cards.length); const dummy = new THREE.Object3D();
    cards.forEach((c, i) => { dummy.position.copy(c.p); dummy.rotation.copy(c.rot); dummy.scale.setScalar(c.sc); dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix); inst.setColorAt(i, c.col); });
    inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.castShadow = true; inst.receiveShadow = false; inst.frustumCulled = false; inst.name = 'TreeCanopy'; world.group.add(inst);
    world.addUpdater((dt, t) => { wind.value = t; });
  }
  return { placed, cards: cards.length };
}

export function createPlantScatter(world, { name, count = 24, targetHeight = 0.9, area = 100, center = [0, 0], avoid = null, seed = 1, yOffset = 0, castShadow = true, scaleRange = [0.75, 1.3] } = {}) {
  const rnd = mulberry32(seed); const assets = world.game.assets; const n = qCount(world.game, count); let placed = 0, attempts = 0;
  while (placed < n && attempts < n * 20) {
    attempts++; const x = center[0] + (rnd() - 0.5) * area, z = center[1] + (rnd() - 0.5) * area;
    if (Math.abs(x) > world.bounds || Math.abs(z) > world.bounds) continue; if (avoid && avoid(x, z)) continue;
    const obj = assets.fitModel(name, targetHeight, { castShadow }); if (!obj.children.length) break;
    const y = world.heightAt(x, z) + yOffset; obj.position.set(x, y, z); obj.rotation.y = rnd() * Math.PI * 2; obj.scale.multiplyScalar(lerp(scaleRange[0], scaleRange[1], rnd()));
    world.group.add(obj); placed++;
  }
  return placed;
}

export function createRockScatter(world, { name = 'rock_moss_set_01', count = 10, targetHeight = 2.2, area = 110, center = [0, 0], avoid = null, seed = 1, yOffset = -0.08, collider = false, scaleRange = [0.7, 1.35] } = {}) {
  const rnd = mulberry32(seed); const assets = world.game.assets; const n = qCount(world.game, count); let placed = 0, attempts = 0;
  while (placed < n && attempts < n * 20) {
    attempts++; const x = center[0] + (rnd() - 0.5) * area, z = center[1] + (rnd() - 0.5) * area;
    if (Math.abs(x) > world.bounds || Math.abs(z) > world.bounds) continue; if (avoid && avoid(x, z)) continue;
    const obj = assets.fitModel(name, targetHeight); if (!obj.children.length) break;
    const sc = lerp(scaleRange[0], scaleRange[1], rnd()); const y = world.heightAt(x, z) + yOffset;
    obj.position.set(x, y, z); obj.rotation.y = rnd() * Math.PI * 2; obj.scale.multiplyScalar(sc); world.group.add(obj);
    if (collider) world.addCircleCollider({ x, z, r: targetHeight * 0.34 * sc, minY: y - 1, maxY: y + targetHeight * sc * 0.7 });
    placed++;
  }
  return placed;
}

export function createVines(world, x, y, z, width = 6, height = 5, count = 9, seed = 1) {
  const rnd = mulberry32(seed); const group = new THREE.Group(); group.position.set(x, y, z);
  const leafMat = new THREE.MeshStandardMaterial({ map: cached('leafTex', makeLeafTexture), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9, color: 0x9fbf88 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x33492b, roughness: 0.95 });
  for (let i = 0; i < count; i++) {
    const sx = (rnd() - 0.5) * width, len = height * (0.45 + rnd() * 0.55);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, len, 5), stemMat); stem.position.set(sx, -len / 2, 0.04 + rnd() * 0.05); stem.rotation.z = (rnd() - 0.5) * 0.16; group.add(stem);
    for (let k = 0; k < 4; k++) {
      const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), leafMat); leaf.position.set(sx + (rnd() - 0.5) * 0.55, -len * (0.15 + rnd() * 0.8), 0.12 + rnd() * 0.1); leaf.rotation.set((rnd() - 0.5) * 1.1, rnd() * 3, rnd() * 3); leaf.scale.setScalar(0.7 + rnd() * 0.7); group.add(leaf);
    }
  }
  world.group.add(group); return group;
}

// ---------------------------------------------------------------------------
// Underwater life
// ---------------------------------------------------------------------------
function buildCoralTemplate(kind) {
  const geos = [];
  const add = (geo, pos, quat = null, scale = null) => { _m.compose(pos, quat || new THREE.Quaternion(), scale || _s.set(1, 1, 1)); geo.applyMatrix4(_m); geos.push(geo); };
  if (kind === 'branching') {
    const rnd = mulberry32(77);
    const branch = (start, dir, len, rad, depth) => {
      const d = dir.clone().normalize(); const end = start.clone().addScaledVector(d, len);
      const geo = new THREE.CylinderGeometry(rad * 0.68, rad, len, 6, 1, false); _q.setFromUnitVectors(UP, d); _m.compose(start.clone().add(end).multiplyScalar(0.5), _q, _s.set(1, 1, 1)); geo.applyMatrix4(_m); geos.push(geo);
      const tip = new THREE.SphereGeometry(rad * 0.72, 6, 5); tip.translate(end.x, end.y, end.z); geos.push(tip);
      if (depth > 0) {
        const n = 2 + Math.floor(rnd() * 2);
        for (let k = 0; k < n; k++) { const nd = d.clone().add(new THREE.Vector3((rnd() - 0.5) * 1.5, 0.25 + rnd() * 0.5, (rnd() - 0.5) * 1.5)).normalize(); branch(end, nd, len * (0.62 + rnd() * 0.18), rad * 0.68, depth - 1); }
      }
    };
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.3; branch(new THREE.Vector3(Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18), new THREE.Vector3(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35), 1.25 + rnd() * 0.4, 0.17, 3); }
  } else if (kind === 'table') {
    add(new THREE.CylinderGeometry(0.28, 0.42, 0.7, 8), new THREE.Vector3(0, 0.35, 0));
    [[1.35, 0.22, 0.72], [1.02, 0.2, 0.95], [0.66, 0.18, 1.12]].forEach(([r, h, y], i) => { const g = new THREE.CylinderGeometry(r, r * 0.86, h, 14, 1); g.scale(1, 1, 0.82); add(g, new THREE.Vector3((i - 1) * 0.12, y, (i - 1) * 0.08)); });
  } else if (kind === 'brain') {
    const g = new THREE.SphereGeometry(1.05, 20, 14); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + 0.09 * Math.sin(x * 7.5) * Math.sin(z * 7.5) + 0.06 * Math.sin(y * 9 + x * 4); p.setXYZ(i, x * n, y * n, z * n); }
    g.computeVertexNormals(); g.scale(1.15, 0.72, 1.05); g.translate(0, 0.62, 0); geos.push(g);
  } else {
    const rnd = mulberry32(31);
    for (let i = 0; i < 8; i++) { const a = i * 0.8, r = 0.15 + rnd() * 0.4, h = 0.8 + rnd() * 1.5; const g = new THREE.CylinderGeometry(0.2 + rnd() * 0.1, 0.13, h, 9, 1, true); g.translate(0, h / 2, 0); add(g, new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.35, 0, (rnd() - 0.5) * 0.35))); }
  }
  const merged = mergeGeometries(geos, false); geos.forEach((g) => g.dispose()); return merged;
}

export function createCoralGarden(world, { count = 70, area = 120, center = [0, 0], avoid = null, seed = 1, height = 1, palette = null } = {}) {
  const rnd = mulberry32(seed); const kinds = ['branching', 'table', 'brain', 'tube']; const n = qCount(world.game, count); const per = Math.ceil(n / 4);
  const colors = palette || [0xe56b7a, 0xf0925b, 0xb77be8, 0x4fc7c1, 0xe8c15a, 0xd95f9a, 0x7fd0e8];
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.02, envMapIntensity: 0.6 });
  const dummy = new THREE.Object3D(); let placed = 0;
  kinds.forEach((kind, ki) => {
    const geo = cached('coral_' + kind, () => buildCoralTemplate(kind));
    const inst = new THREE.InstancedMesh(geo, mat, per); let c = 0, attempts = 0;
    while (c < per && attempts < per * 25) {
      attempts++; const x = center[0] + (rnd() - 0.5) * area, z = center[1] + (rnd() - 0.5) * area;
      if (Math.abs(x) > world.bounds || Math.abs(z) > world.bounds) continue; if (avoid && avoid(x, z)) continue;
      const y = world.heightAt(x, z) - 0.08; const sc = (0.7 + rnd() * 0.9) * height;
      dummy.position.set(x, y, z); dummy.rotation.set((rnd() - 0.5) * 0.16, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.16); dummy.scale.setScalar(sc); dummy.updateMatrix(); inst.setMatrixAt(c, dummy.matrix);
      const col = new THREE.Color(colors[Math.floor(rnd() * colors.length)]); col.offsetHSL((rnd() - 0.5) * 0.04, (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.1); inst.setColorAt(c, col); c++; placed++;
    }
    inst.count = c; inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; inst.castShadow = false; inst.receiveShadow = true; inst.frustumCulled = false; world.group.add(inst);
  });
  return placed;
}

export function createKelpField(world, { count = 40, area = 100, center = [0, 0], avoid = null, seed = 1, height = 8 } = {}) {
  const rnd = mulberry32(seed); const n = qCount(world.game, count);
  const tex = cached('kelpTex', () => canvasTexture(128, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); ctx.strokeStyle = '#3f6a2f'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(w / 2, h); ctx.bezierCurveTo(w * 0.3, h * 0.66, w * 0.7, h * 0.33, w * 0.48, 0); ctx.stroke();
    for (let i = 0; i < 15; i++) { const y = h - 20 - i * 31, side = i % 2 ? 1 : -1, x = w / 2 + side * 6; ctx.fillStyle = i % 3 === 0 ? '#6b9a45' : '#4f7d36'; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + side * 36, y - 26, x + side * 44, y - 4); ctx.quadraticCurveTo(x + side * 24, y + 8, x, y); ctx.fill(); }
  }));
  const wind = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.86, color: 0xffffff, envMapIntensity: 0.4 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = 'uniform float uWind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 iw = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float sw = sin(uWind * 0.8 + iw.x * 0.25 + iw.z * 0.2) * 0.55 + sin(uWind * 1.7 + iw.z * 0.5) * 0.2;
        transformed.x += sw * uv.y * uv.y;
        transformed.z += sw * 0.4 * uv.y * uv.y;
      #endif`);
  };
  mat.customProgramCacheKey = () => 'kelpwind';
  const geo = new THREE.PlaneGeometry(1.1, height, 1, 8); geo.translate(0, height / 2, 0);
  const inst = new THREE.InstancedMesh(geo, mat, n); const dummy = new THREE.Object3D(); let c = 0, attempts = 0;
  while (c < n && attempts < n * 25) {
    attempts++; const x = center[0] + (rnd() - 0.5) * area, z = center[1] + (rnd() - 0.5) * area;
    if (Math.abs(x) > world.bounds || Math.abs(z) > world.bounds) continue; if (avoid && avoid(x, z)) continue;
    dummy.position.set(x, world.heightAt(x, z) - 0.1, z); dummy.rotation.set(0, rnd() * Math.PI, (rnd() - 0.5) * 0.12); dummy.scale.set(0.8 + rnd() * 0.7, 0.65 + rnd() * 0.7, 1); dummy.updateMatrix(); inst.setMatrixAt(c, dummy.matrix);
    const col = new THREE.Color().setHSL(0.24 + rnd() * 0.1, 0.35 + rnd() * 0.2, 0.32 + rnd() * 0.16); inst.setColorAt(c, col); c++;
  }
  inst.count = c; inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; inst.frustumCulled = false; world.group.add(inst);
  world.addUpdater((dt, t) => { wind.value = t; });
  return c;
}

export function createFishSchool(world, { count = 36, center = [0, 0], radius = 9, height = 4, seed = 1, colors = [0xf0b24a, 0x6fd6e8, 0xe36b5c, 0xd8d2c2], speed = 0.32, size = 1 } = {}) {
  const rnd = mulberry32(seed); const n = qCount(world.game, count);
  const body = new THREE.SphereGeometry(0.2, 8, 6); body.scale(0.55, 0.95, 1.75);
  const tail = new THREE.ConeGeometry(0.2, 0.42, 4); tail.rotateX(Math.PI / 2); tail.translate(0, 0, -0.44);
  const fin = new THREE.ConeGeometry(0.1, 0.26, 4); fin.scale(0.35, 1, 1); fin.translate(0, 0.25, 0.02);
  const geo = mergeGeometries([body, tail, fin], false);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.35, envMapIntensity: 1.0 });
  const inst = new THREE.InstancedMesh(geo, mat, n); inst.frustumCulled = false; world.group.add(inst);
  const baseY = world.heightAt(center[0], center[1]) + height; const fish = [];
  for (let i = 0; i < n; i++) {
    fish.push({ phase: rnd() * Math.PI * 2, r: radius * (0.45 + rnd() * 0.65), speed: speed * (0.8 + rnd() * 0.45) * (rnd() < 0.5 ? 1 : 1), yOff: (rnd() - 0.5) * 4.5, scale: (0.75 + rnd() * 0.8) * size, wob: rnd() * 6.28 });
    const col = new THREE.Color(colors[Math.floor(rnd() * colors.length)]); col.offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.08); inst.setColorAt(i, col);
  }
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  const dummy = new THREE.Object3D();
  world.addUpdater((dt, t) => {
    for (let i = 0; i < n; i++) {
      const f = fish[i]; const a = f.phase + t * f.speed; const x = center[0] + Math.cos(a) * f.r, z = center[1] + Math.sin(a) * f.r * 0.82; const y = baseY + f.yOff + Math.sin(t * 1.1 + f.wob) * 0.7;
      dummy.position.set(x, y, z); dummy.rotation.set(0, Math.atan2(-Math.sin(a) * f.r, Math.cos(a) * f.r * 0.82), Math.sin(t * 3.2 + f.wob) * 0.1); dummy.scale.setScalar(f.scale); dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });
  return inst;
}

// ---------------------------------------------------------------------------
// Architecture
// ---------------------------------------------------------------------------
export function createColumn(world, x, z, baseY, height, radius, mat, opts = {}) {
  const g = new THREE.Group(); g.position.set(x, baseY, z);
  const baseMat = opts.baseMat || mat;
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(radius * 2.9, 0.34, radius * 2.9, 2, 0.05), baseMat); plinth.position.y = 0.17; g.add(plinth);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.32, radius * 1.55, 0.28, 20), mat); base.position.y = 0.48; g.add(base);
  const shaftH = height - 0.95;
  const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(radius * (1.0 - 0.11 * Math.sin(t * Math.PI) - 0.04 * t), t * shaftH)); }
  const shaft = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), mat); shaft.position.y = 0.62; g.add(shaft);
  if (!opts.broken) {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.12, radius * 0.95, 0.22, 20), mat); neck.position.y = 0.62 + shaftH + 0.11; g.add(neck);
    const cap = new THREE.Mesh(new RoundedBoxGeometry(radius * 2.7, 0.3, radius * 2.7, 2, 0.05), opts.trimMat || mat); cap.position.y = 0.62 + shaftH + 0.36; g.add(cap);
  } else {
    const jag = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.95, 0.9, 7), mat); jag.position.y = 0.62 + shaftH + 0.2; jag.rotation.z = 0.18; g.add(jag);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  world.group.add(g);
  if (opts.collide) world.addCircleCollider({ x, z, r: radius * 1.35, minY: baseY, maxY: baseY + height });
  return g;
}

export function createStairs(world, x, zNear, baseY, topY, width, mat, { stepDepth = 0.72, maxStep = 0.32, dir = -1 } = {}) {
  const rise = topY - baseY; const steps = Math.max(1, Math.ceil(rise / maxStep)); const stepH = rise / steps;
  for (let i = 0; i < steps; i++) {
    const top = baseY + (i + 1) * stepH; const zc = zNear + dir * (i + 0.5) * stepDepth; const h = top - baseY + 0.15;
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(width, h, stepDepth + 0.02, 2, 0.035), mat); mesh.position.set(x, baseY + h / 2 - 0.15, zc); mesh.castShadow = true; mesh.receiveShadow = true; world.group.add(mesh);
    world.addPlatform({ x, z: zc, w: width, d: stepDepth, y: top });
  }
  return { steps, stepH, stepDepth, endZ: zNear + dir * steps * stepDepth, topY };
}

export function createTemple(world, { x, z, topY, w = 24, d = 18, h = 11, mat, trimMat, stairsFrom = null, name = 'Temple', stairWidth = 6.5, columnRows = true }) {
  const trim = trimMat || mat; const baseY = topY - 0.6;
  const slab = new THREE.Mesh(new RoundedBoxGeometry(w, 0.6, d, 2, 0.08), mat); slab.position.set(x, topY - 0.3, z); slab.castShadow = true; slab.receiveShadow = true; world.group.add(slab);
  world.addPlatform({ x, z, w, d, y: topY }); world.cameraObstacles.push(slab);
  let stairs = null;
  if (stairsFrom !== null) {
    // Start the stair flight outside the platform so every tread stays visible.
    const rise = Math.max(0.05, topY - stairsFrom); const stepCount = Math.max(1, Math.ceil(rise / 0.32));
    const zStart = z + d / 2 + 0.05 + stepCount * 0.72;
    stairs = createStairs(world, x, zStart, stairsFrom, topY, stairWidth, mat, { dir: -1 });
  }
  const colXs = [-w / 2 + 1.5, -w / 4, w / 4, w / 2 - 1.5];
  const colZ = [z + d / 2 - 1.3, z - d / 2 + 1.3];
  if (columnRows) {
    for (const cz of colZ) for (const cx of colXs) createColumn(world, x + cx, cz, topY, h, 0.62, mat, { trimMat: trim, collide: true, baseMat: trim });
    const sideZ = [z - d / 4, z, z + d / 4];
    for (const sx of [-w / 2 + 1.3, w / 2 - 1.3]) for (const sz of sideZ) createColumn(world, x + sx, sz, topY, h, 0.58, mat, { trimMat: trim, collide: true, baseMat: trim });
  }
  // Entablature
  for (const cz of colZ) { const beam = new THREE.Mesh(new RoundedBoxGeometry(w + 1.4, 0.95, 1.55, 2, 0.08), mat); beam.position.set(x, topY + h + 0.48, cz); beam.castShadow = true; beam.receiveShadow = true; world.group.add(beam); const trimBeam = new THREE.Mesh(new RoundedBoxGeometry(w + 1.9, 0.2, 1.85, 2, 0.04), trim); trimBeam.position.set(x, topY + h + 1.03, cz); world.group.add(trimBeam); }
  for (const sx of [-w / 2 + 1.3, w / 2 - 1.3]) { const beam = new THREE.Mesh(new RoundedBoxGeometry(1.55, 0.95, d + 0.6, 2, 0.08), mat); beam.position.set(x + sx, topY + h + 0.48, z); beam.castShadow = true; world.group.add(beam); }
  // Gabled roof
  for (const s of [-1, 1]) { const roof = new THREE.Mesh(new RoundedBoxGeometry(w / 2 + 1.4, 0.34, d + 2.2, 2, 0.06), mat); roof.position.set(x + s * w / 4, topY + h + 1.95, z); roof.rotation.z = s * -0.2; roof.castShadow = true; roof.receiveShadow = true; world.group.add(roof); }
  const ridge = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.36, d + 2.4, 2, 0.05), trim); ridge.position.set(x, topY + h + 2.62, z); ridge.castShadow = true; world.group.add(ridge);
  // Back wall with a doorway
  const doorW = 4.2, wallZ = z - d / 2 + 0.45, wallT = 0.8, sideW = (w - 1.6 - doorW) / 2;
  for (const s of [-1, 1]) { const wall = new THREE.Mesh(new RoundedBoxGeometry(sideW, h, wallT, 2, 0.06), mat); wall.position.set(x + s * (doorW / 2 + sideW / 2), topY + h / 2, wallZ); wall.castShadow = true; wall.receiveShadow = true; world.group.add(wall); world.addBoxCollider({ x: x + s * (doorW / 2 + sideW / 2), z: wallZ, w: sideW, d: wallT, minY: topY, maxY: topY + h }); }
  const lintel = new THREE.Mesh(new RoundedBoxGeometry(doorW, h - 4.4, wallT, 2, 0.06), mat); lintel.position.set(x, topY + 4.4 + (h - 4.4) / 2, wallZ); lintel.castShadow = true; world.group.add(lintel); world.addBoxCollider({ x, z: wallZ, w: doorW, d: wallT, minY: topY + 4.4, maxY: topY + h });
  // Low side walls
  for (const s of [-1, 1]) { const lw = new THREE.Mesh(new RoundedBoxGeometry(0.65, 1.15, d - 2.6, 2, 0.06), mat); lw.position.set(x + s * (w / 2 - 0.4), topY + 0.58, z); lw.castShadow = true; lw.receiveShadow = true; world.group.add(lw); world.addBoxCollider({ x: x + s * (w / 2 - 0.4), z, w: 0.65, d: d - 2.6, minY: topY, maxY: topY + 1.15 }); }
  // Inscription band on the front entablature
  const insc = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w * 0.72, 15), 0.82), new THREE.MeshBasicMaterial({ map: cached('insc', () => makeInscriptionTexture(3)), transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }));
  insc.position.set(x, topY + h + 0.48, z + d / 2 - 0.49); world.group.add(insc);
  return { topY, entrance: new THREE.Vector3(x, topY, z + d / 2 - 2.2), interior: new THREE.Vector3(x, topY, z - d / 2 + 3.2), frontZ: z + d / 2, stairs };
}

export function createHouse(world, { x, z, baseY, w = 8, d = 9, h = 7, mat, trimMat, floors = 2, open = false, reliefSeed = 1, glow = 0x6fe6d8 }) {
  const trim = trimMat || mat; const floorY = baseY + 0.2; const floorH = h / floors; const t = 0.46;
  const slab = new THREE.Mesh(new RoundedBoxGeometry(w + 0.8, 0.5, d + 0.8, 2, 0.06), trim); slab.position.set(x, floorY - 0.25, z); slab.castShadow = true; slab.receiveShadow = true; world.group.add(slab);
  world.addPlatform({ x, z, w: w + 0.8, d: d + 0.8, y: floorY });
  const addWall = (wx, wz, ww, wd, y0, hh, collide = true) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(ww, hh, wd, 2, 0.05), mat); m.position.set(wx, y0 + hh / 2, wz); m.castShadow = true; m.receiveShadow = true; world.group.add(m);
    if (collide) world.addBoxCollider({ x: wx, z: wz, w: ww, d: wd, minY: y0, maxY: y0 + hh });
    return m;
  };
  if (open) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) createColumn(world, x + sx * (w / 2 - 0.7), z + sz * (d / 2 - 0.7), floorY, h, 0.5, mat, { trimMat: trim, collide: true, baseMat: trim });
  } else {
    const doorW = 2.3, frontZ = z + d / 2 - t / 2, sideW = (w - doorW) / 2;
    for (const s of [-1, 1]) addWall(x + s * (doorW / 2 + sideW / 2), frontZ, sideW, t, floorY, floorH);
    addWall(x, frontZ, doorW, t, floorY + 3.1, floorH - 3.1);
    for (const s of [-1, 1]) addWall(x + s * (w / 2 - t / 2), z, t, d, floorY, h);
    addWall(x, z - d / 2 + t / 2, w, t, floorY, h);
    for (let f = 1; f < floors; f++) {
      const y0 = floorY + f * floorH; const sill = 1.0, top = 0.9, winW = 1.5;
      for (const s of [-1, 1]) { addWall(x + s * (w / 4 + winW / 4), frontZ, w / 2 - winW / 2, t, y0, sill, false); addWall(x + s * (w / 4 + winW / 4), frontZ, w / 2 - winW / 2, t, y0 + floorH - top, top, false); }
      addWall(x, frontZ, winW, t, y0, sill, false); addWall(x, frontZ, winW, t, y0 + floorH - top, top, false);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(winW, floorH - sill - top), new THREE.MeshStandardMaterial({ color: 0x07100f, emissive: glow, emissiveIntensity: 0.35, roughness: 0.3 })); win.position.set(x, y0 + sill + (floorH - sill - top) / 2, frontZ + t / 2 + 0.012); world.group.add(win);
      const band = new THREE.Mesh(new RoundedBoxGeometry(w + 0.35, 0.22, d + 0.35, 2, 0.04), trim); band.position.set(x, y0, z); band.castShadow = true; world.group.add(band);
    }
    // door frame and lintel
    for (const s of [-1, 1]) { const post = new THREE.Mesh(new RoundedBoxGeometry(0.28, 3.2, 0.3, 2, 0.04), trim); post.position.set(x + s * (doorW / 2 + 0.05), floorY + 1.6, frontZ + 0.28); world.group.add(post); }
    const lint = new THREE.Mesh(new RoundedBoxGeometry(doorW + 0.7, 0.3, 0.34, 2, 0.04), trim); lint.position.set(x, floorY + 3.25, frontZ + 0.28); world.group.add(lint);
    // relief panel on the front
    const relief = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.3), new THREE.MeshBasicMaterial({ map: cached('relief' + reliefSeed, () => makeReliefTexture(reliefSeed)), transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false }));
    relief.position.set(x + w / 2 - 1.25, floorY + 1.7, frontZ + t / 2 + 0.015); world.group.add(relief);
  }
  // roof and parapet
  const roof = new THREE.Mesh(new RoundedBoxGeometry(w + 1.3, 0.42, d + 1.3, 2, 0.06), trim); roof.position.set(x, floorY + h + 0.21, z); roof.castShadow = true; roof.receiveShadow = true; world.group.add(roof);
  for (const s of [-1, 1]) { const p1 = new THREE.Mesh(new RoundedBoxGeometry(w + 1.3, 0.55, 0.35, 2, 0.05), mat); p1.position.set(x, floorY + h + 0.65, z + s * (d / 2 + 0.48)); p1.castShadow = true; world.group.add(p1); const p2 = new THREE.Mesh(new RoundedBoxGeometry(0.35, 0.55, d + 1.3, 2, 0.05), mat); p2.position.set(x + s * (w / 2 + 0.48), floorY + h + 0.65, z); p2.castShadow = true; world.group.add(p2); }
  return { floorY, interior: new THREE.Vector3(x, floorY, z), door: new THREE.Vector3(x, floorY, z + d / 2 + 1.2), roofY: floorY + h + 0.42 };
}

export function createStatue(world, { x, z, baseY, height = 8, mat, trimMat, rot = 0, pose = 'guardian', collider = true, orbColor = 0x6fe6d8 }) {
  const trim = trimMat || mat; const g = new THREE.Group(); g.position.set(x, baseY, z); g.rotation.y = rot; const s = height / 8;
  const add = (geo, m, px, py, pz, rx = 0, ry = 0, rz = 0) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(px, py, pz); mesh.rotation.set(rx, ry, rz); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh; };
  add(new RoundedBoxGeometry(3.4, 1.2, 3.4, 2, 0.1), trim, 0, 0.6, 0);
  add(new RoundedBoxGeometry(2.8, 0.5, 2.8, 2, 0.08), mat, 0, 1.45, 0);
  const robePts = [new THREE.Vector2(1.25, 0), new THREE.Vector2(1.2, 0.5), new THREE.Vector2(1.0, 2.0), new THREE.Vector2(0.82, 3.3), new THREE.Vector2(0.95, 4.1)];
  add(new THREE.LatheGeometry(robePts, 18), mat, 0, 1.7, 0);
  for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; add(new THREE.CylinderGeometry(0.06, 0.09, 2.9, 6), trim, Math.sin(a) * 0.92, 3.0, Math.cos(a) * 0.92, 0.12 * Math.cos(a), 0, -0.1 * Math.sin(a)); }
  add(new THREE.CapsuleGeometry(0.74, 1.15, 6, 14), mat, 0, 5.0, 0);
  add(new RoundedBoxGeometry(2.2, 0.42, 0.9, 2, 0.12), trim, 0, 5.72, 0);
  for (const sd of [-1, 1]) add(new THREE.SphereGeometry(0.42, 14, 10), trim, sd * 1.02, 5.72, 0);
  add(new THREE.CylinderGeometry(0.25, 0.32, 0.45, 12), mat, 0, 6.02, 0);
  add(new THREE.SphereGeometry(0.47, 18, 14), mat, 0, 6.48, 0.02).scale.set(0.88, 1.12, 0.95);
  add(new THREE.BoxGeometry(0.62, 0.13, 0.2), trim, 0, 6.62, 0.4);
  for (let i = -2; i <= 2; i++) add(new THREE.ConeGeometry(0.1, 0.55 + (2 - Math.abs(i)) * 0.16, 6), trim, i * 0.2, 7.05 + (2 - Math.abs(i)) * 0.06, 0.05, 0, 0, i * -0.16);
  // arms
  add(new THREE.CylinderGeometry(0.24, 0.2, 1.25, 10), mat, -1.05, 4.95, 0.1, 0, 0, -0.22);
  add(new THREE.CylinderGeometry(0.2, 0.17, 1.15, 10), mat, -1.28, 3.95, 0.3, 0.5, 0, -0.05);
  add(new THREE.CylinderGeometry(0.24, 0.2, 1.2, 10), mat, 1.05, 5.25, 0.15, 0, 0, 0.55);
  add(new THREE.CylinderGeometry(0.2, 0.17, 1.05, 10), mat, 1.55, 5.95, 0.35, -0.4, 0, 0.15);
  if (pose === 'guardian') {
    const orb = add(new THREE.IcosahedronGeometry(0.36, 1), new THREE.MeshStandardMaterial({ color: orbColor, emissive: orbColor, emissiveIntensity: 1.7, roughness: 0.2, metalness: 0.3 }), 1.62, 6.75, 0.55);
    const ring = add(new THREE.TorusGeometry(0.52, 0.045, 8, 28), trim, 1.62, 6.75, 0.55, 0.4, 0, 0.2);
    g.userData.orb = orb; g.userData.ring = ring;
  } else {
    add(new THREE.CylinderGeometry(0.06, 0.08, 3.6, 8), trim, 1.62, 5.7, 0.55);
    add(new THREE.ConeGeometry(0.24, 0.8, 6), trim, 1.62, 7.75, 0.55);
  }
  g.scale.setScalar(s); world.group.add(g);
  if (collider) world.addCircleCollider({ x, z, r: 1.8 * s, minY: baseY, maxY: baseY + height * 0.82 });
  return g;
}

export function createTower(world, { x, z, baseY, topY, radius = 2.4, mat, trimMat, style = 'stone' }) {
  const trim = trimMat || mat; const g = new THREE.Group(); g.position.set(x, baseY, z);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius, topY - baseY, 22, 4), mat); shaft.position.y = (topY - baseY) / 2; shaft.castShadow = true; shaft.receiveShadow = true; g.add(shaft);
  const band1 = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.97, 0.16, 8, 28), trim); band1.rotation.x = Math.PI / 2; band1.position.y = 0.6; g.add(band1);
  const band2 = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.9, 0.14, 8, 28), trim); band2.rotation.x = Math.PI / 2; band2.position.y = (topY - baseY) * 0.55; g.add(band2);
  const top = new THREE.Mesh(new RoundedBoxGeometry(radius * 2.5, 0.42, radius * 2.5, 2, 0.07), trim); top.position.y = topY - baseY - 0.21; top.castShadow = true; top.receiveShadow = true; g.add(top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const post = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.95, 0.5, 2, 0.05), mat); post.position.set(sx * (radius * 1.25 - 0.25), topY - baseY + 0.48, sz * (radius * 1.25 - 0.25)); post.castShadow = true; g.add(post); }
  // climbing rungs and ivy on the +Z face
  for (let i = 0; i < Math.floor((topY - baseY - 0.8) / 0.55); i++) { const rung = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, 0.16), trim); rung.position.set(0, 0.7 + i * 0.55, radius + 0.02 - i * 0.006); g.add(rung); }
  const ivyMat = new THREE.MeshStandardMaterial({ color: 0x3f5f35, roughness: 0.95 });
  for (const sx of [-0.72, 0.72]) { const ivy = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, topY - baseY - 0.8, 5), ivyMat); ivy.position.set(sx, (topY - baseY) / 2, radius + 0.06); g.add(ivy); }
  world.group.add(g);
  world.addPlatform({ x, z, w: radius * 2.5, d: radius * 2.5, y: topY });
  world.addCircleCollider({ x, z, r: radius * 1.02, minY: baseY, maxY: topY - 0.55 });
  const zone = { x, z: z + radius + 0.38, yaw: Math.PI, baseY, topY, halfWidth: 1.0, exitX: x, exitZ: z };
  addInteractable(world, { id: `climb_${world.id}_${Math.round(x)}_${Math.round(z)}`, position: new THREE.Vector3(x, baseY + 1.3, z + radius + 1.0), radius: 3.3, prompt: 'Climb the watchtower', handler: () => world.game.player.startClimb(zone) });
  return { zone, topY, center: new THREE.Vector3(x, topY, z) };
}

// ---------------------------------------------------------------------------
// Gameplay objects
// ---------------------------------------------------------------------------
export function createFragment(world, x, z, y, name, opts = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); const color = opts.color ?? 0x7cf2de;
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 0.9, 10), opts.mat || world.game.materials.get('mossStone')); ped.position.y = -1.25; ped.castShadow = true; ped.receiveShadow = true; g.add(ped);
  const crystalMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.9, roughness: 0.12, metalness: 0.35, envMapIntensity: 1.6 });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crystalMat); crystal.scale.set(0.8, 1.45, 0.8); g.add(crystal);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.035, 8, 32), new THREE.MeshStandardMaterial({ color: 0xd8b46a, emissive: 0x8a6a2a, emissiveIntensity: 0.7, metalness: 0.9, roughness: 0.3 })); ring.rotation.x = Math.PI / 2; g.add(ring);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: cached('glow', makeGlowTexture), color, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(3.2); g.add(glow);
  const light = new THREE.PointLight(color, 7, 16, 2); g.add(light);
  world.group.add(g);
  const it = addInteractable(world, {
    id: opts.id || 'fragment', position: new THREE.Vector3(x, y, z), radius: opts.radius ?? 3.6, prompt: `Recover the ${name}`, visualGroup: g, hideOnDisable: true,
    handler: (source) => {
      if (source === 'clone' || !it.enabled) return; it.enabled = false; g.visible = false;
      world.game.collectItem(name, { fragment: true }); world.game.emitEvent('fragment');
      world.game.chronoFX.burst(new THREE.Vector3(x, y, z), color, 42, 4.5, 0.14); world.game.audio.play('fragment'); world.game.cameraController.shake = 0.12;
    },
  });
  world.addCircleCollider({ x, z, r: 0.6, minY: y - 2.2, maxY: y - 0.7, blocksSight: false });
  world.addUpdater((dt, t) => { crystal.rotation.y += dt * 1.1; crystal.position.y = Math.sin(t * 1.6) * 0.12; ring.rotation.z += dt * 0.7; glow.material.opacity = 0.62 + Math.sin(t * 2.2) * 0.12; light.intensity = 6 + Math.sin(t * 2.2) * 1.4; });
  return { group: g, interactable: it };
}

export function createLore(world, x, z, y, loreId, opts = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); const mat = opts.mat || world.game.materials.get('mossStone'); const trim = opts.trimMat || mat;
  const ped = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.8, 0.9, 2, 0.06), trim); ped.position.y = 0.4; ped.castShadow = true; ped.receiveShadow = true; g.add(ped);
  const slab = new THREE.Mesh(new RoundedBoxGeometry(1.05, 1.5, 0.24, 2, 0.05), mat); slab.position.y = 1.55; slab.rotation.x = -0.12; slab.castShadow = true; g.add(slab);
  const relief = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.25), new THREE.MeshBasicMaterial({ map: cached('reliefLore' + loreId, () => makeReliefTexture(loreId.length + 7, opts.accent || '#e6c583')), transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false })); relief.position.set(0, 1.55, 0.135); relief.rotation.x = -0.12; g.add(relief);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: cached('glow', makeGlowTexture), color: opts.color || 0xffd58a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(1.8); glow.position.set(0, 1.6, 0.3); g.add(glow);
  world.group.add(g);
  const it = addInteractable(world, {
    id: opts.id || `lore_${loreId}`, position: new THREE.Vector3(x, y + 1.2, z), radius: 3.2, prompt: opts.prompt || 'Read the ancient record',
    handler: (source) => {
      if (source === 'clone' || !it.enabled) return; it.enabled = false; glow.visible = false;
      world.game.readLore(loreId, opts.side !== false); world.game.audio.play('interact');
    },
  });
  world.addCircleCollider({ x, z, r: 0.62, minY: y - 0.5, maxY: y + 2.2, blocksSight: false });
  world.addUpdater((dt, t) => { glow.material.opacity = 0.42 + Math.sin(t * 2 + x) * 0.12; });
  return { group: g, interactable: it };
}

export function createChest(world, x, z, y, itemName, opts = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = opts.rot || 0; const wood = world.game.materials.get('wood'); const trim = world.game.materials.get('goldMetal');
  const base = new THREE.Mesh(new RoundedBoxGeometry(1.25, 0.62, 0.82, 2, 0.06), wood); base.position.y = 0.31; base.castShadow = true; base.receiveShadow = true; g.add(base);
  for (const sx of [-0.48, 0.48]) { const band = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.66, 0.86, 2, 0.03), trim); band.position.set(sx, 0.33, 0); g.add(band); }
  const lid = new THREE.Group(); lid.position.set(0, 0.62, -0.41); g.add(lid);
  const lidMesh = new THREE.Mesh(new RoundedBoxGeometry(1.25, 0.26, 0.82, 2, 0.09), wood); lidMesh.position.set(0, 0.12, 0.41); lidMesh.castShadow = true; lid.add(lidMesh);
  for (const sx of [-0.48, 0.48]) { const band = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.3, 0.86, 2, 0.03), trim); band.position.set(sx, 0.13, 0.41); lid.add(band); }
  const lock = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.26, 0.08, 2, 0.03), trim); lock.position.set(0, 0.64, 0.43); g.add(lock);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: cached('glow', makeGlowTexture), color: opts.color || 0xffd58a, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(2.0); glow.position.y = 0.9; g.add(glow);
  world.group.add(g);
  let openT = 0, opening = false;
  const it = addInteractable(world, {
    id: opts.id || `chest_${world.id}_${Math.round(x)}_${Math.round(z)}`, position: new THREE.Vector3(x, y + 0.6, z), radius: 3.1, prompt: opts.prompt || 'Open the cache', visualGroup: g, hideOnDisable: true,
    handler: (source) => {
      if (source === 'clone' || !it.enabled) return; it.enabled = false; opening = true; glow.visible = false;
      world.game.collectItem(itemName, { side: true }); world.game.addItem('Ancient Alloy', opts.alloy ?? 2, true);
      if (opts.sideEvent !== false) world.game.emitEvent(opts.sideEvent || 'side_cache');
      world.game.chronoFX.burst(new THREE.Vector3(x, y + 0.8, z), 0xffd58a, 24, 3, 0.11); world.game.audio.play('pickup');
    },
  });
  world.addCircleCollider({ x, z, r: 0.82, minY: y - 0.5, maxY: y + 0.95, blocksSight: false });
  world.addUpdater((dt) => { if (opening && openT < 1) { openT = Math.min(1, openT + dt * 2.4); lid.rotation.x = -openT * 1.15; } });
  return { group: g, interactable: it };
}

const GLYPHS = ['◆', '●', '▲', '✦', '◈', '✧'];
function glyphTexture(char, color = '#8ff7e7') {
  return cached('glyph_' + char + color, () => canvasTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); ctx.font = '700 92px "Times New Roman", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = color; ctx.shadowBlur = 18; ctx.fillStyle = color; ctx.fillText(char, w / 2, h / 2 + 6);
  }));
}

export function createPuzzle(world, opts) {
  const { id, x, z, y, devices, event, title = 'Ancient mechanism', hint = '', color = 0x6fe6d8, cloneAllowed = true, flatY = null, onSolve = null, style = 'rings' } = opts;
  const mats = world.game.materials; const stone = opts.mat || mats.get('mossStone'); const trim = opts.trimMat || mats.get('goldMetal');
  const g = new THREE.Group(); g.position.set(x, y, z); world.group.add(g);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 0.55, 16), stone); base.position.y = 0.27; base.castShadow = true; base.receiveShadow = true; g.add(base);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.9, 1.15, 12), stone); pillar.position.y = 1.1; pillar.castShadow = true; g.add(pillar);
  const coreMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColorA: { value: new THREE.Color(color) }, uColorB: { value: new THREE.Color(0xf0c878) }, uIntensity: { value: 0.85 } },
    vertexShader: `varying vec2 vUv; varying vec3 vWorldPos; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: portalFrag,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 18), coreMat); core.position.y = 3.35; g.add(core);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xd8b46a, emissive: color, emissiveIntensity: 0.55, metalness: 0.85, roughness: 0.3, envMapIntensity: 1.2 });
  const rings = [];
  [[2.35, 0.075, 0.0, 0.35], [1.75, 0.06, 0.7, -0.45], [1.2, 0.05, -0.5, 0.25]].forEach(([r, t, rx, rz], i) => { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 56), ringMat); ring.position.y = 3.35; ring.rotation.set(Math.PI / 2 + rx, 0, rz); g.add(ring); rings.push(ring); });
  const light = new THREE.PointLight(color, 7, 20, 2); light.position.y = 3.4; g.add(light);
  world.addCircleCollider({ x, z, r: 1.75, minY: y, maxY: y + 2.2 });
  const registry = { id, solved: false, devices: [], event, coreMat, ringMat, light, rings, group: g };
  world.puzzleRegistry[id] = registry;

  devices.forEach((d, di) => {
    const px = x + d.dx, pz = z + d.dz; const by = flatY !== null ? flatY : world.heightAt(px, pz);
    const dg = new THREE.Group(); dg.position.set(px, by, pz); world.group.add(dg);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.72, 0.85, 10), stone); ped.position.y = 0.42; ped.castShadow = true; ped.receiveShadow = true; dg.add(ped);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.95, 10), stone); col.position.y = 1.3; col.castShadow = true; dg.add(col);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.42, 0.16, 12), trim); plate.position.y = 1.85; plate.castShadow = true; dg.add(plate);
    const glowMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5, roughness: 0.2, metalness: 0.25 });
    let indicator;
    if (style === 'rings') { indicator = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.075, 8, 28), glowMat); indicator.position.y = 2.35; indicator.rotation.x = Math.PI / 2; }
    else if (style === 'crystal') { indicator = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.8, 6), glowMat); indicator.position.y = 2.4; }
    else if (style === 'mirrors') { indicator = new THREE.Mesh(new THREE.CircleGeometry(0.36, 24), new THREE.MeshStandardMaterial({ color: 0xd9f4ff, emissive: color, emissiveIntensity: 0.8, metalness: 0.95, roughness: 0.08, side: THREE.DoubleSide })); indicator.position.y = 2.45; }
    else if (style === 'cipher') { indicator = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.2), glowMat); indicator.position.y = 2.4; }
    else { indicator = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), glowMat); indicator.position.y = 2.4; }
    dg.add(indicator);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyphTexture(GLYPHS[0]), transparent: true, depthWrite: false, depthTest: false })); sprite.scale.setScalar(0.72); sprite.position.y = 3.25; dg.add(sprite);
    const pips = []; for (let k = 0; k < d.options; k++) { const pip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: 0x2a3b38 })); const a = (k / d.options) * Math.PI * 2; pip.position.set(Math.cos(a) * 0.45, 1.96, Math.sin(a) * 0.45); dg.add(pip); pips.push(pip); }
    const dev = { index: di, value: d.start ?? 0, options: d.options, target: d.target, indicator, sprite, pips, glowMat, group: dg, label: d.label || `Mechanism ${di + 1}`, position: new THREE.Vector3(px, by + 1.5, pz), baseY: by };
    registry.devices.push(dev);
    const applyVisual = () => {
      const hue = (dev.value / dev.options); const c = new THREE.Color().setHSL(0.47 + hue * 0.35, 0.72, 0.58);
      dev.glowMat.color.copy(c); dev.glowMat.emissive.copy(c);
      dev.sprite.material.map = glyphTexture(GLYPHS[dev.value % GLYPHS.length], '#' + c.getHexString()); dev.sprite.material.needsUpdate = true;
      dev.pips.forEach((p, k) => p.material.color.setHex(k <= dev.value ? 0xf0d49b : 0x2a3b38));
    };
    dev.applyVisual = applyVisual; applyVisual();
    world.addCircleCollider({ x: px, z: pz, r: 0.52, minY: by - 0.3, maxY: by + 1.95, blocksSight: false });
    const it = addInteractable(world, {
      id: `${id}_${di}`, position: dev.position, radius: 2.9, cloneAllowed, prompt: `Turn the ${dev.label}`,
      handler: (source) => {
        if (registry.solved) return;
        if (source === 'clone' && !cloneAllowed) return;
        dev.value = (dev.value + 1) % dev.options; applyVisual(); world.game.audio.play('puzzleClick');
        world.game.chronoFX.burst(dev.position.clone(), 0x8ff7e7, 8, 1.8, 0.07);
        check();
      },
    });
    dev.interactable = it;
  });

  function check() {
    if (registry.solved) return;
    if (registry.devices.every((d) => d.value === d.target)) {
      registry.solved = true; registry.coreMat.uniforms.uIntensity.value = 2.2; registry.light.intensity = 16;
      world.game.audio.play('puzzleSuccess'); world.game.cameraController.shake = 0.2;
      world.game.chronoFX.burst(new THREE.Vector3(x, y + 3.4, z), color, 48, 5, 0.15);
      world.game.toast('MECHANISM RESTORED', title + ' awakens.', 'good');
      world.game.emitEvent(event); onSolve?.();
    }
  }

  // Hint stele in front of the mechanism
  const hintZ = z + 4.4; const hy = flatY !== null ? flatY : world.heightAt(x, hintZ);
  const hg = new THREE.Group(); hg.position.set(x, hy, hintZ); const hs = new THREE.Mesh(new RoundedBoxGeometry(1.0, 1.45, 0.25, 2, 0.05), stone); hs.position.y = 1.25; hs.rotation.x = -0.1; hs.castShadow = true; hg.add(hs);
  const hp = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.55, 0.7, 2, 0.05), stone); hp.position.y = 0.27; hg.add(hp);
  const hr = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.1), new THREE.MeshBasicMaterial({ map: cached('reliefHint' + id, () => makeReliefTexture(id.length + 11, '#f0d49b')), transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false })); hr.position.set(0, 1.25, 0.135); hr.rotation.x = -0.1; hg.add(hr); world.group.add(hg);
  world.addCircleCollider({ x, z: hintZ, r: 0.45, minY: hy - 0.3, maxY: hy + 1.85, blocksSight: false });
  addInteractable(world, { id: `${id}_hint`, position: new THREE.Vector3(x, hy + 1.2, hintZ), radius: 2.8, prompt: 'Study the ancient carvings', handler: (source) => { if (source === 'clone') return; world.game.audio.play('interact'); world.game.toast('THE CARVINGS READ', hint, 'info'); } });

  world.addUpdater((dt, t) => {
    coreMat.uniforms.uTime.value = t;
    const sp = registry.solved ? 2.2 : 0.45;
    rings.forEach((r, i) => { r.rotation.z += dt * sp * (i % 2 ? -1 : 1) * (0.6 + i * 0.25); r.rotation.x += dt * sp * 0.12 * (i % 2 ? 1 : -1); });
    registry.devices.forEach((d) => {
      const target = (d.value / d.options) * Math.PI * 2;
      if (style === 'rings') d.indicator.rotation.z += (target - d.indicator.rotation.z) * Math.min(1, dt * 7);
      else if (style === 'cipher') d.indicator.rotation.y += (target - d.indicator.rotation.y) * Math.min(1, dt * 7);
      else d.indicator.rotation.y += dt * (registry.solved ? 3 : 0.8) + (target - (d.indicator.userData.a || 0)) * 0.02;
      d.indicator.position.y = 2.4 + Math.sin(t * 1.8 + d.index) * 0.06;
      d.sprite.position.y = 3.25 + Math.sin(t * 1.4 + d.index) * 0.05;
    });
    core.position.y = 3.35 + Math.sin(t * 1.2) * 0.1;
    light.intensity = (registry.solved ? 14 : 6) + Math.sin(t * 2.3) * 1.2;
  });
  return registry;
}

export function createEchoSeal(world, x, z, y, opts = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); const color = opts.color || 0x7cf2de;
  const padMat = new THREE.MeshStandardMaterial({ color: 0x3a4a46, roughness: 0.55, metalness: 0.5 });
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 0.22, 32), padMat); pad.position.y = 0.11; pad.receiveShadow = true; g.add(pad);
  const ringMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.5 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 8, 48), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.25; g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 8, 40), ringMat); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.26; g.add(ring2);
  const light = new THREE.PointLight(color, 3, 10, 2); light.position.y = 0.8; g.add(light); world.group.add(g);
  world.addPlatform({ x, z, w: 2.8, d: 2.8, y: y + 0.22 });
  let solved = false;
  const it = addInteractable(world, {
    id: opts.id || 'echo_seal', position: new THREE.Vector3(x, y + 0.6, z), radius: 2.9, cloneAllowed: true, prompt: 'Activate the Echo Seal',
    handler: (source) => {
      if (solved) return;
      if (source === 'clone') { world.echoHold = { t: 0, needed: 3.0 }; world.game.toast('ECHO SEAL RESONATING', 'The memory holds the seal. Keep it steady.', 'good'); world.game.audio.play('puzzleClick'); }
      else { world.game.toast('THE SEAL NEEDS A MEMORY', 'Record yourself activating the seal [T], then replay the echo [T].', 'info'); world.game.audio.play('puzzleFail'); }
    },
  });
  world.addUpdater((dt, t) => {
    const active = !!world.echoHold;
    ringMat.emissiveIntensity = solved ? 2.4 : active ? 1.6 + Math.sin(t * 9) * 0.5 : 0.55 + Math.sin(t * 2) * 0.15;
    ring.rotation.z += dt * (solved ? 1.8 : active ? 2.6 : 0.35); ring2.rotation.z -= dt * (solved ? 1.2 : active ? 1.9 : 0.25);
    light.intensity = solved ? 9 : active ? 6 : 2.4;
    if (world.echoHold) {
      world.echoHold.t += dt; const k = Math.min(1, world.echoHold.t / world.echoHold.needed); ring.scale.setScalar(1 + k * 0.25);
      if (k >= 1) { solved = true; world.echoHold = null; it.enabled = false; world.game.audio.play('puzzleSuccess'); world.game.chronoFX.burst(new THREE.Vector3(x, y + 1, z), color, 40, 4.5, 0.14); world.game.emitEvent(opts.event || 'solve_echo'); world.game.toast('ECHO SEAL HELD', 'The memory carried the weight.', 'good'); }
    } else ring.scale.setScalar(1);
  });
  return { group: g, interactable: it };
}

export function createGateway(world, { x, z, baseY, next, label, mat, trimMat, colorA = 0x6fe6d8, colorB = 0xf0c878, radius = 3.1, id = null }) {
  const trim = trimMat || mat; const g = new THREE.Group(); g.position.set(x, baseY, z); world.group.add(g);
  const archH = radius * 2 + 2.4;
  for (const s of [-1, 1]) {
    const col = createColumn(world, x + s * (radius + 1.25), z, baseY, archH, 0.72, mat, { trimMat: trim, collide: true, baseMat: trim });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), trim); cap.position.set(x + s * (radius + 1.25), baseY + archH + 0.55, z); cap.castShadow = true; world.group.add(cap);
  }
  const lintel = new THREE.Mesh(new RoundedBoxGeometry((radius + 1.25) * 2 + 2.2, 1.15, 1.9, 2, 0.1), mat); lintel.position.set(x, baseY + archH + 0.55, z); lintel.castShadow = true; lintel.receiveShadow = true; world.group.add(lintel);
  const crest = new THREE.Mesh(new RoundedBoxGeometry(2.4, 1.0, 1.2, 2, 0.1), trim); crest.position.set(x, baseY + archH + 1.55, z); crest.castShadow = true; world.group.add(crest);
  const portalMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColorA: { value: new THREE.Color(colorA) }, uColorB: { value: new THREE.Color(colorB) }, uIntensity: { value: 0.3 } },
    vertexShader: `varying vec2 vUv; varying vec3 vWorldPos; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: portalFrag,
  });
  const portal = new THREE.Mesh(new THREE.CircleGeometry(radius, 56), portalMat); portal.position.set(x, baseY + radius + 0.75, z + 0.12); g.add(portal);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.12, 0.16, 10, 64), new THREE.MeshStandardMaterial({ color: 0xcaa45c, emissive: colorA, emissiveIntensity: 0.35, metalness: 0.9, roughness: 0.28 })); ring.position.set(x, baseY + radius + 0.75, z + 0.15); g.add(ring);
  const light = new THREE.PointLight(colorA, 2, 22, 2); light.position.set(x, baseY + radius + 0.8, z + 1.4); world.group.add(light);
  const insc = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(radius * 2.2, 7), 0.72), new THREE.MeshBasicMaterial({ map: cached('insc', () => makeInscriptionTexture(3)), transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false })); insc.position.set(x, baseY + archH + 0.55, z + 0.97); world.group.add(insc);
  const portalObj = { mat: portalMat, light, ring, center: new THREE.Vector3(x, baseY + radius + 0.75, z), radius, intensity: 0.3 };
  world.portals.push(portalObj);
  const it = addInteractable(world, {
    id: id || `gateway_${world.id}`, position: new THREE.Vector3(x, baseY + 1.4, z + 1.6), radius: radius + 1.8,
    prompt: () => world.game.missionSystem.isGatewayReady(world.id) ? label : 'Gateway dormant — finish your mission',
    handler: (source) => { if (source === 'clone') return; world.game.activateGateway(world, next); },
  });
  world.gateway = { x, z, y: baseY, next, portalObj, interactable: it };
  return world.gateway;
}

export function createAirPocket(world, x, z, y, { r = 5, h = 5, color = 0xbffcff } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); world.group.add(g);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.075, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); dome.scale.y = 0.72; g.add(dome);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 8, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); ring.rotation.x = Math.PI / 2; g.add(ring);
  const light = new THREE.PointLight(color, 4, r * 3, 2); light.position.y = 1.5; g.add(light);
  world.airPockets.push({ x, z, y, r: r * 0.95, h });
  world.addUpdater((dt, t) => { dome.scale.set(1 + Math.sin(t * 0.9 + x) * 0.025, 0.72 + Math.sin(t * 1.2 + z) * 0.02, 1 + Math.cos(t * 0.8 + z) * 0.025); ring.material.opacity = 0.35 + Math.sin(t * 1.5) * 0.12; });
  return g;
}

export function createWaterfall(world, x, z, topY, bottomY, width = 5, height = 16) {
  const tex = cached('waterfallTex', () => canvasTexture(256, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const sx = Math.random() * w, len = 60 + Math.random() * 220, sw = 2 + Math.random() * 9; const g = ctx.createLinearGradient(0, 0, 0, len); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.4, `rgba(225,248,250,${0.25 + Math.random() * 0.45})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(sx, Math.random() * h, sw, len); }
  }));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2.2);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide, color: 0xd9f4f4 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height, 1, 8), mat); mesh.position.set(x, topY - height / 2, z); world.group.add(mesh);
  const tex2 = tex.clone(); tex2.needsUpdate = true; tex2.repeat.set(3, 3.1);
  const mat2 = new THREE.MeshBasicMaterial({ map: tex2, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, color: 0xffffff, blending: THREE.AdditiveBlending });
  const mesh2 = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.72, height, 1, 8), mat2); mesh2.position.set(x, topY - height / 2, z + 0.15); world.group.add(mesh2);
  world.addUpdater((dt) => { tex.offset.y -= dt * 0.55; tex2.offset.y -= dt * 0.9; });
  return mesh;
}

export function createCrystalCluster(world, x, z, y, { color = 0x7fe9ff, height = 3, count = 7, seed = 1, light = true, collider = false } = {}) {
  const rnd = mulberry32(seed); const g = new THREE.Group(); g.position.set(x, y, z);
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.15, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.92, envMapIntensity: 1.6 });
  for (let i = 0; i < count; i++) {
    const h = height * (0.35 + rnd() * 0.75), r = height * (0.06 + rnd() * 0.07); const geo = new THREE.CylinderGeometry(r * 0.55, r, h, 6, 1); geo.translate(0, h / 2, 0);
    const m = new THREE.Mesh(geo, mat); const a = rnd() * Math.PI * 2, d = rnd() * height * 0.3; m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); m.rotation.set((rnd() - 0.5) * 0.8, rnd() * 3, (rnd() - 0.5) * 0.8); m.castShadow = true; g.add(m);
  }
  let l = null; if (light) { l = new THREE.PointLight(color, 7, height * 6, 2); l.position.y = height * 0.55; g.add(l); }
  world.group.add(g); if (collider) world.addCircleCollider({ x, z, r: height * 0.28, minY: y, maxY: y + height });
  world.addUpdater((dt, t) => { if (l) l.intensity = 5.5 + Math.sin(t * 1.7 + x) * 1.6; mat.emissiveIntensity = 1.0 + Math.sin(t * 1.3 + z) * 0.2; });
  return g;
}

export function createBrazier(world, x, z, y, { color = 0xffa64d, intensity = 7, distance = 16, height = 1.5, mat = null } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); const stone = mat || world.game.materials.get('mossStone');
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, height, 10), stone); ped.position.y = height / 2; ped.castShadow = true; g.add(ped);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.32, 0.34, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x6b5a3e, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide })); bowl.position.y = height + 0.12; g.add(bowl);
  const coals = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.2, roughness: 0.6 })); coals.scale.y = 0.35; coals.position.y = height + 0.22; g.add(coals);
  const light = new THREE.PointLight(color, intensity, distance, 2); light.position.y = height + 0.9; g.add(light);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: cached('glow', makeGlowTexture), color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(2.4); glow.position.y = height + 0.55; g.add(glow);
  world.group.add(g); world.addCircleCollider({ x, z, r: 0.55, minY: y, maxY: y + height + 0.4 });
  world.addUpdater((dt, t) => { const f = 0.86 + Math.sin(t * 11 + x) * 0.08 + Math.sin(t * 17 + z) * 0.06; light.intensity = intensity * f; glow.material.opacity = 0.42 + f * 0.16; });
  return { group: g, light };
}

export function createCamp(world, x, z, baseY, { seed = 4 } = {}) {
  const rnd = mulberry32(seed); const g = new THREE.Group(); g.position.set(x, baseY, z); world.group.add(g);
  const cloth = new THREE.MeshStandardMaterial({ color: 0x8b7b5d, roughness: 0.96, side: THREE.DoubleSide }); const cloth2 = new THREE.MeshStandardMaterial({ color: 0x5d6a58, roughness: 0.96, side: THREE.DoubleSide });
  const wood = world.game.materials.get('wood'); const metal = world.game.materials.get('metal');
  // two ridge tents
  for (const [tx, tz, rot, m] of [[-3.2, -1.2, 0.3, cloth], [3.4, -2.2, -0.4, cloth2]]) {
    const tent = new THREE.Group(); tent.position.set(tx, 0, tz); tent.rotation.y = rot;
    const geo = new THREE.ConeGeometry(2.3, 2.5, 4, 1, true); const canopy = new THREE.Mesh(geo, m); canopy.position.y = 1.25; canopy.rotation.y = Math.PI / 4; canopy.castShadow = true; tent.add(canopy);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.8, 6), wood); pole.position.y = 1.4; tent.add(pole);
    for (const s of [-1, 1]) { const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.4, 4), new THREE.MeshStandardMaterial({ color: 0xbfb28f, roughness: 1 })); rope.position.set(s * 1.0, 1.25, 0); rope.rotation.z = s * 0.95; tent.add(rope); }
    g.add(tent);
  }
  // crates and table
  for (const [cx, cz, s, ry] of [[1.2, 1.6, 0.9, 0.2], [2.2, 1.2, 0.7, -0.3], [1.6, 2.3, 0.55, 0.5]]) { const crate = new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 2, 0.04), wood); crate.position.set(cx, s / 2, cz); crate.rotation.y = ry; crate.castShadow = true; crate.receiveShadow = true; g.add(crate); }
  const tableTop = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.12, 1.0, 2, 0.03), wood); tableTop.position.set(-0.4, 0.86, 2.0); tableTop.castShadow = true; g.add(tableTop);
  for (const sx of [-1.35, 0.55]) for (const sz of [1.6, 2.4]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.84, 0.1), wood); leg.position.set(sx, 0.42, sz); g.add(leg); }
  // campfire
  const fire = new THREE.Group(); fire.position.set(0, 0, 0.2); g.add(fire);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2 + rnd() * 0.08, 0), world.game.materials.get('rockDark')); st.position.set(Math.cos(a) * 0.62, 0.12, Math.sin(a) * 0.62); st.castShadow = true; fire.add(st); }
  for (let i = 0; i < 4; i++) { const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.0, 7), wood); log.position.set((rnd() - 0.5) * 0.2, 0.22 + i * 0.05, (rnd() - 0.5) * 0.2); log.rotation.set(Math.PI / 2 + (rnd() - 0.5) * 0.5, i * 1.1, (rnd() - 0.5) * 0.5); fire.add(log); }
  const embers = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff8a3a, emissive: 0xff7a2a, emissiveIntensity: 2.6, roughness: 0.7 })); embers.scale.y = 0.45; embers.position.y = 0.2; fire.add(embers);
  const fl = new THREE.PointLight(0xff9a4a, 6, 16, 2); fl.position.set(0, 1.0, 0.2); g.add(fl);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: cached('glow', makeGlowTexture), color: 0xffa050, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(1.15); glow.position.set(0, 0.7, 0.2); g.add(glow);
  world.addUpdater((dt, t) => { fl.intensity = 5.5 + Math.sin(t * 12) * 0.9 + Math.sin(t * 19) * 0.6; glow.material.opacity = 0.13 + Math.sin(t * 10) * 0.035; });
  // Solid camp props: tents, crates, table and fire stones.
  world.addCircleCollider({ x: x - 3.2, z: z - 1.2, r: 1.7, minY: baseY - 2, maxY: baseY + 2.3 });
  world.addCircleCollider({ x: x + 3.4, z: z - 2.2, r: 1.7, minY: baseY - 2, maxY: baseY + 2.3 });
  world.addCircleCollider({ x: x + 1.65, z: z + 1.65, r: 1.15, minY: baseY - 2, maxY: baseY + 1.0 });
  world.addBoxCollider({ x: x - 0.4, z: z + 2.0, w: 2.4, d: 1.2, minY: baseY - 2, maxY: baseY + 1.0 });
  world.addCircleCollider({ x, z: z + 0.2, r: 0.72, minY: baseY - 2, maxY: baseY + 0.6, blocksSight: false });
  // expedition terminal
  const term = new THREE.Group(); term.position.set(-1.0, 0.92, 2.0); term.rotation.y = 0.15; g.add(term);
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.85, 0.55, 0.5, 2, 0.05), metal); body.position.y = 0.28; body.castShadow = true; term.add(body);
  const screen = makeScreenTexture('HELIX-7 // FIELD TERMINAL', '#6ee7d6'); screen.draw(['> EXPEDITION STATUS: NO SIGNAL', '> LAST UPLINK: 19 DAYS AGO', '> TEMPLE SEAL: LOCKED', '> POWER: 12%', '! DO NOT OPEN THE LOWER DOOR'], 'AWAITING INPUT');
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.4), new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false })); scr.position.set(0, 0.31, 0.256); term.add(scr);
  const tl = new THREE.PointLight(0x6ee7d6, 1.6, 5, 2); tl.position.set(0, 0.4, 0.5); term.add(tl);
  // tarp
  const tarp = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.0, 6, 4), cloth2); tarp.rotation.x = -Math.PI / 2 + 0.04; tarp.position.set(0.2, 2.35, -0.4); tarp.castShadow = true; g.add(tarp);
  for (const sx of [-1.9, 2.2]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 6), wood); pole.position.set(sx, 1.2, -0.4); g.add(pole); }
  return { group: g, terminalPos: new THREE.Vector3(x - 1.0, baseY + 1.4, z + 2.2), firePos: new THREE.Vector3(x, baseY + 0.5, z + 0.2) };
}
