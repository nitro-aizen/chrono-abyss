import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fbm, smoothstep, clamp, lerp, mulberry32 } from '../core/rng.js';
import {
  createWorldBase, applyEnvironment, createTerrain, addWater, addGodRays, createJungleTrees, createPlantScatter,
  createRockScatter, createVines, createColumn, createStairs, createTemple, createHouse, createStatue, createTower,
  createFragment, createLore, createChest, createPuzzle, createEchoSeal, createGateway, createWaterfall,
  createCrystalCluster, createBrazier, createCamp, addInteractable, qCount,
} from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function flat(h, x, z, sites) {
  for (const [cx, cz, r, target, blend = 0.9] of sites) { const d = Math.hypot(x - cx, z - cz); h = lerp(h, target, (1 - smoothstep(r * 0.62, r * 1.36, d)) * blend); }
  return h;
}
const arc3 = (targets, labels = null) => targets.map((target, i) => ({ dx: i === 0 ? -4.7 : i === 1 ? 0 : 4.7, dz: i === 1 ? -4.7 : 0.5, options: 3, target, label: labels ? labels[i] : `Mechanism ${i + 1}` }));

// ===========================================================================
// 01 — VERDANT EXPANSE
// ===========================================================================
export function buildVerdant(ctx) {
  const { game, materials } = ctx; const world = createWorldBase(ctx, { waterLevel: 1.2, footstepSurface: 'grass', bounds: 120, exposure: 1.06 });
  const heightAt = (x, z) => {
    let h = 2.9 + (fbm(x * 0.018 + 3.1, z * 0.018 + 1.7, 11, 4) - 0.5) * 6.6 + (fbm(x * 0.06, z * 0.06, 5, 3) - 0.5) * 1.5;
    const path = 1 - smoothstep(0, 12, Math.abs(x - 1.1 * Math.sin(z * 0.08))); h = lerp(h, 2.75 + (fbm(z * 0.034, 4.2, 9, 2) - 0.5) * 0.8, path * 0.8);
    const rx = 24 + Math.sin(z * 0.075) * 4.5; h -= (1 - smoothstep(2.0, 6.0, Math.abs(x - rx))) * 4.9;
    const hill = 1 - smoothstep(8, 27, Math.hypot(x * 0.8, z + 45)); h += hill * 3.4;
    return h;
  };
  world.heightAt = heightAt;
  applyEnvironment(world, { fogColor: 0x91ab9c, fogDensity: 0.0082, background: 0x7d998e, env: ctx.assets.getEnv('day'), exposure: 1.06,
    sky: { top: 0x3c7499, horizon: 0xc9d9ca, bottom: 0x4f6655 }, hemi: { sky: 0xd6e9ff, ground: 0x3f4d33, intensity: 0.62 }, sun: { color: 0xfff0d2, intensity: 2.75, x: 44, y: 64, z: 30 }, fill: { color: 0x7fb6c8, intensity: 0.3, x: -30, y: 22, z: -24 } });
  const groundMat = materials.pbr('forest_ground_04', { repeat: [24, 24], roughness: 1, normalScale: 1.35 }); groundMat.vertexColors = true;
  createTerrain(world, { material: groundMat, segments: 144, size: 320, colorFn: (x, z, y, c) => { const n = fbm(x * 0.045, z * 0.045, 4, 2); const wet = 1 - smoothstep(1.2, 3.0, y); c.setRGB(lerp(0.72, 0.92, n) * (1 - wet * 0.25), lerp(0.86, 1.0, n) * (1 - wet * 0.18), lerp(0.62, 0.78, n) * (1 - wet * 0.28)); } });
  addWater(world, { width: 380, depth: 380, y: 1.2, shallow: 0x6ecbb6, deep: 0x123b37, murky: 0.3 });
  const spawnX = 0, spawnZ = 47; world.spawnPoint.set(spawnX, heightAt(spawnX, spawnZ) + 0.1, spawnZ); world.spawnYaw = 0;

  // Expedition camp
  const campX = -7.2, campZ = 22; const campY = heightAt(campX, campZ);
  const camp = createCamp(world, campX, campZ, campY, { seed: 4 });
  addInteractable(world, { id: 'camp_terminal', position: camp.terminalPos, radius: 2.8, prompt: 'Read the Helix-7 terminal', handler: (s) => { if (s === 'clone') return; game.audio.play('interact'); game.toast('HELIX-7 FIELD TERMINAL', 'Day 19: the temple gate opened by itself. Maya took the survey team below. “If we are not back, find the Core.”', 'info'); } });
  world.zones.push({ id: 'reach_camp', x: -3.5, z: 23, r: 11, event: 'reach_camp' });

  // Forest
  const avoid = (x, z) => (Math.abs(x - 1.1 * Math.sin(z * 0.08)) < 6.6 && z > -31 && z < 53) || Math.hypot(x, z + 45) < 16 || Math.hypot(x, z + 12) < 7.5 || Math.hypot(x - campX, z - campZ) < 7 || Math.hypot(x + 18, z - 4) < 5 || (x > 14 && x < 38 && z > 2 && z < 18);
  const giantPalette = [0x3d6a33, 0x4b7a3a, 0x365f2f, 0x5b8b45];
  createJungleTrees(world, { count: 10, seed: 27, area: 250, center: [0, -6], avoid: (x, z) => avoid(x, z) || Math.abs(x) < 15, minH: 17, maxH: 23, leafScale: 1.35, palette: giantPalette });
  createJungleTrees(world, { count: 54, seed: 11, area: 270, center: [0, -4], avoid, minH: 9, maxH: 16, leafScale: 1.05, palette: giantPalette });
  createPlantScatter(world, { name: 'fern_02', count: 58, targetHeight: 0.95, area: 236, center: [0, 0], seed: 5, avoid: (x, z) => (Math.abs(x) < 3.0 && z > -32 && z < 53) || Math.hypot(x - campX, z - campZ) < 5 || Math.hypot(x, z + 12) < 5.5 });
  createPlantScatter(world, { name: 'calathea_orbifolia_01', count: 44, targetHeight: 0.9, area: 226, center: [0, 0], seed: 9, avoid: (x, z) => (Math.abs(x) < 2.7 && z > -32 && z < 53) || Math.hypot(x - campX, z - campZ) < 5 || Math.hypot(x, z + 12) < 5.2 });
  createRockScatter(world, { name: 'rock_moss_set_01', count: 17, targetHeight: 2.1, area: 250, center: [0, 0], seed: 6, avoid: (x, z) => (Math.abs(x) < 3.8 && z > -32 && z < 53) || Math.hypot(x, z + 12) < 5.5 || Math.hypot(x - campX, z - campZ) < 5.5, collider: true });
  createRockScatter(world, { name: 'boulder_01', count: 12, targetHeight: 3.1, area: 246, center: [0, 0], seed: 8, avoid: (x, z) => (Math.abs(x) < 4.5 && z > -32 && z < 53) || Math.hypot(x, z + 12) < 6 || Math.hypot(x - campX, z - campZ) < 6, collider: true });
  // Waterfall cliff beside the river
  const fallBase = heightAt(30, 10); const fallTop = fallBase + 9.5;
  createRockScatter(world, { name: 'boulder_01', count: 4, targetHeight: 8.5, area: 12, center: [32.5, 13], seed: 19, yOffset: -0.6, avoid: null });
  createWaterfall(world, 29.4, 9.2, fallTop, heightAt(29.4, 9.2) + 1.2, 5.2, fallTop - heightAt(29.4, 9.2) - 1.2);
  addWaterfallMist(world, 29.4, 2.2, 8.4);
  world.addParticles('rain', { count: 520, area: 46, height: 26, opacity: 0.24, size: 0.1, center: V3(0, 11, 5) });
  world.addParticles('leaves', { count: 75, area: 44, height: 20, center: V3(0, 12, 0) });
  world.addParticles('spores', { count: 120, area: 34, height: 12, center: V3(0, 5, -10), opacity: 0.55 });
  world.addParticles('dust', { count: 200, area: 42, height: 16, center: V3(0, 8, 0), opacity: 0.34 });

  // Climbable watchtower with optional journal and crate
  const twX = -18, twZ = 4; const twBase = heightAt(twX, twZ); const tower = createTower(world, { x: twX, z: twZ, baseY: twBase, topY: twBase + 6.4, radius: 2.4, mat: materials.get('mossStone'), trimMat: materials.get('mossStone') });
  createLore(world, twX - 1.1, twZ - 1.2, tower.topY + 0.03, 'lore_verdant', { side: true, mat: materials.get('mossStone'), prompt: 'Pick up Maya Chen’s field journal', accent: '#f4dc9e' });
  createChest(world, twX + 1.4, twZ + 0.8, tower.topY + 0.04, 'Ancient Alloy', { sideEvent: false, prompt: 'Open the survey crate', alloy: 2 });

  // Vine Seal puzzle
  const pzX = 0, pzZ = -12, pzY = heightAt(pzX, pzZ);
  const seal = createPuzzle(world, { id: 'vine_seal', style: 'symbols', x: pzX, z: pzZ, y: pzY, devices: arc3([1, 2, 0], ['Vine Dial I', 'Vine Dial II', 'Vine Dial III']), event: 'solve_seal', title: 'Vine Seal', hint: 'The vines coil around three signs: ● first, ▲ second, ◆ third.', color: 0x7de8b4, mat: materials.get('mossStone'), trimMat: materials.get('mossStone') });

  // Temple, fragment and gateway
  const tX = 0, tZ = -45, topY = heightAt(0, -44) + 0.55; const tMat = materials.get('mossStoneLarge');
  const temple = createTemple(world, { x: tX, z: tZ, topY, w: 22, d: 16, h: 10, mat: tMat, trimMat: materials.get('mossStone'), stairsFrom: heightAt(0, -36.95), stairWidth: 6.6 });
  createVines(world, tX - 8.2, topY + 7.4, tZ - 1.2, 5.5, 7.5, 11, 3); createVines(world, tX + 8.0, topY + 8.0, tZ - 4.0, 5.0, 8.0, 10, 9); createVines(world, tX - 10.4, topY + 7.2, tZ - 4.2, 4.2, 6.8, 9, 15);
  createBrazier(world, tX - 5.0, tZ + 11.4, heightAt(tX - 5, tZ + 11.4), { color: 0xffa552, intensity: 6, height: 1.4 });
  createBrazier(world, tX + 5.0, tZ + 11.4, heightAt(tX + 5, tZ + 11.4), { color: 0xffa552, intensity: 6, height: 1.4 });
  createFragment(world, 5.1, tZ - 5.3, topY + 1.75, 'Verdant Fragment', { mat: materials.get('mossStone'), color: 0x6ff0b8, radius: 3.2 });
  createGateway(world, { x: tX, z: tZ - 6.0, baseY: topY, next: 'city', label: 'Enter the Temple Gate', mat: tMat, trimMat: materials.get('mossStone'), colorA: 0x6fe6c8, colorB: 0xf0c878 });

  // Enemies
  game.enemyController.spawn(world, 'sentinel', -7, 3, [[-7, 3], [-3, -4], [4, -5], [8, 5]], { id: 'v_sentinel_1' });
  game.enemyController.spawn(world, 'drone', 9, -20, [[9, -20], [-7, -22], [-8, -7], [8, -6]], { id: 'v_drone_1' });
  return world;
}

function addWaterfallMist(world, x, y, z) {
  const n = 26, pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) { pos[i * 3] = x + (Math.random() - 0.5) * 5; pos[i * 3 + 1] = y + Math.random() * 2.5; pos[i * 3 + 2] = z + Math.random() * 2.2; vel.push([(Math.random() - 0.5) * 1.4, 0.7 + Math.random() * 1.4, (Math.random() - 0.2) * 1.0]); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tex = ctxGlow(); const mat = new THREE.PointsMaterial({ map: tex, color: 0xe6ffff, size: 0.55, transparent: true, opacity: 0.28, depthWrite: false, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; world.group.add(pts); world.waterfallMist = { pts, vel, base: V3(x, y, z) };
  world.addUpdater((dt, t) => { const a = geo.attributes.position.array; for (let i = 0; i < n; i++) { const v = vel[i]; a[i * 3] += v[0] * dt; a[i * 3 + 1] += v[1] * dt; a[i * 3 + 2] += v[2] * dt; if (a[i * 3 + 1] > y + 3.2) { a[i * 3] = x + (Math.random() - 0.5) * 5; a[i * 3 + 1] = y; a[i * 3 + 2] = z + Math.random() * 2.2; } } geo.attributes.position.needsUpdate = true; });
}
function ctxGlow() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0.85)'); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; }

// ===========================================================================
// 02 — THE FORGOTTEN CITY
// ===========================================================================
export function buildCity(ctx) {
  const { game, materials } = ctx; const world = createWorldBase(ctx, { footstepSurface: 'stone', bounds: 118, exposure: 1.02 });
  const sites = [[0, 46, 13, 2.0], [0, 22, 17, 2.0], [0, 3, 22, 2.0], [0, -20, 17, 2.0], [0, -45, 18, 2.2]];
  const heightAt = (x, z) => { let h = 2.05 + (fbm(x * 0.02 + 5.3, z * 0.02 + 2.2, 23, 3) - 0.5) * 2.4 + (fbm(x * 0.07, z * 0.07, 3, 2) - 0.5) * 0.35; const path = 1 - smoothstep(4, 10, Math.abs(x)); h = lerp(h, 2.0 + (fbm(z * 0.03, 1.7, 7, 2) - 0.5) * 0.35, path * 0.94); return flat(h, x, z, sites); };
  world.heightAt = heightAt;
  applyEnvironment(world, { fogColor: 0xc0b295, fogDensity: 0.0066, background: 0xc7b79a, env: ctx.assets.getEnv('sunset'), exposure: 1.02,
    sky: { top: 0x3f6f9a, horizon: 0xf0cf9e, bottom: 0x5f5c52 }, hemi: { sky: 0xffe8c6, ground: 0x47473a, intensity: 0.55 }, sun: { color: 0xffd09a, intensity: 2.8, x: -42, y: 52, z: 26 }, fill: { color: 0x7aa4c4, intensity: 0.28, x: 34, y: 26, z: -22 } });
  const gm = materials.pbr('mossy_rock', { repeat: [20, 20], roughness: 0.95, normalScale: 1.3 }); gm.vertexColors = true;
  createTerrain(world, { material: gm, segments: 140, size: 310, colorFn: (x, z, y, c) => { const n = fbm(x * 0.04, z * 0.04, 9, 2); const g = fbm(x * 0.07 + 1, z * 0.07, 14, 2); c.setRGB(lerp(0.56, 0.72, n), lerp(0.58, 0.72, n) + g * 0.03, lerp(0.5, 0.62, n)); } });
  world.spawnPoint.set(0, heightAt(0, 47) + 0.1, 47);
  const matA = materials.pbr('mossy_rock', { repeat: [3, 2.4], color: 0xb3ad99, roughness: 0.92, normalScale: 1.32 });
  const matB = materials.pbr('sandstone_blocks_05', { repeat: [2.2, 2.2], color: 0x979b90, roughness: 0.9, normalScale: 1.3 });
  const trim = materials.pbr('sandstone_blocks_05', { repeat: [1.5, 1.5], color: 0xbdb197, roughness: 0.88, normalScale: 1.2 });
  // Plazas
  for (const [px, pz, r] of [[0, 22, 15], [0, 3, 19], [0, -24, 13]]) { const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 56), materials.pbr('mossy_rock', { repeat: [r / 2.6, r / 2.6], color: 0xa6a08d, roughness: 0.86, normalScale: 1.2 })); disc.rotation.x = -Math.PI / 2; disc.position.set(px, heightAt(px, pz) + 0.035, pz); disc.receiveShadow = true; world.group.add(disc); }
  // Buildings along the avenue and districts
  const houses = [
    [-13.2, 31, 10, 10, 8, 2, 0, 51], [13.2, 31, 10, 10, 9, 2, 1, 52],
    [-13.6, 17, 10, 11, 9, 2, 1, 53], [13.2, 17, 10, 11, 8, 2, 0, 54],
    [-13.4, 1, 10, 10, 8, 2, 0, 55], [12.2, 2, 9, 10, 8, 2, 1, 56],
    [-14.0, -15, 11, 10, 10, 3, 1, 57], [14.0, -13, 10, 10, 9, 2, 0, 58],
    [-25, 23, 11, 12, 9, 2, 1, 59, true], [25, 23, 10, 11, 8, 2, 0, 60],
    [-27, -5, 10, 10, 8, 2, 0, 61, true], [27, -9, 10, 10, 9, 2, 1, 62],
    [-14.5, -29, 10, 9, 8, 2, 0, 63], [14.5, -29, 10, 9, 8, 2, 1, 64],
    [-25, 40, 9, 9, 7, 2, 0, 65, true], [25, 40, 9, 9, 8, 2, 1, 66],
  ];
  let eastHouse = null;
  for (const [x, z, w, d, h, floors, matIdx, seed, open] of houses) {
    const baseY = heightAt(x, z) + 0.16;
    const hs = createHouse(world, { x, z, baseY, w, d, h, floors, open: !!open, mat: matIdx ? matB : matA, trimMat: trim, reliefSeed: seed, glow: matIdx ? 0x6fe6d8 : 0xffc66b });
    if (x === 12.2 && z === 2) eastHouse = hs;
    if (open) createBrazier(world, x, z, hs.floorY, { color: 0xffb060, intensity: 5, distance: 15, height: 1.25, mat: materials.get('mossStone') });
  }
  // Avenue columns (some broken)
  for (const sx of [-6.0, 6.0]) for (let i = 0; i < 8; i++) { const cz = 34 - i * 8.2; if (Math.abs(cz + 24) < 5) continue; const brokenCols = (i + (sx > 0 ? 1 : 0)) % 3 === 0; createColumn(world, sx, cz, heightAt(sx, cz), brokenCols ? 4.2 : 8.4, 0.56, i % 2 ? matB : matA, { trimMat: trim, broken: brokenCols, collide: true, baseMat: trim }); }
  createVines(world, -8.8, heightAt(-8.8, 17) + 8.8, 12.2, 5, 6.8, 9, 4); createVines(world, 8.2, heightAt(8.2, 2) + 8.9, 7.5, 5, 6.5, 9, 8); createVines(world, -8.5, heightAt(-8.5, -3.5) + 8.6, -4.4, 5, 7.2, 10, 12);

  // Sun Mechanism
  const pzX = 0, pzZ = 3.2; const sun = createPuzzle(world, { id: 'sun_mechanism', style: 'symbols', x: pzX, z: pzZ, y: heightAt(pzX, pzZ), devices: arc3([2, 1, 0], ['Sun Dial I', 'Sun Dial II', 'Sun Dial III']), event: 'solve_mechanism', title: 'Sun Mechanism', hint: 'The dials remember dawn, noon and dusk: third light, second light, first light.', color: 0xffc66b, mat: matA, trimMat: trim });
  // Side strongbox inside the east house
  if (eastHouse) createChest(world, 12.9, 2.6, eastHouse.floorY + 0.05, 'Merchant’s Strongbox', { prompt: 'Open the merchant’s strongbox', sideEvent: 'side_cache', color: 0xffd58a, rot: 0.2 });
  // Statues, fragment and temple gate
  for (const s of [-1, 1]) createStatue(world, { x: s * 9.3, z: -30.6, baseY: heightAt(s * 9.3, -30.6), height: 5.8, mat: matA, trimMat: trim, rot: 0, orbColor: 0xffc66b });
  createFragment(world, 8.8, -36.2, heightAt(8.8, -36.2) + 1.75, 'City Fragment', { mat: matA, color: 0xffc66b });
  const tZ = -45, topY = heightAt(0, -44) + 1.55;
  const temple = createTemple(world, { x: 0, z: tZ, topY, w: 22, d: 12, h: 10, mat: matB, trimMat: trim, stairsFrom: heightAt(0, tZ + 6.05), stairWidth: 6.8 });
  createGateway(world, { x: 0, z: tZ - 5.2, baseY: topY, next: 'desert', label: 'Open the Collapsed Bridge Gate', mat: matB, trimMat: trim, colorA: 0xffc66b, colorB: 0x7de8e0 });
  world.zones.push({ id: 'reach_city', x: 0, z: 34, r: 10, event: 'reach_city' });

  game.enemyController.spawn(world, 'sentinel', -2.5, 28, [[-2.5, 28], [2.5, 20], [2.2, 11], [-2.4, 12]], { id: 'c_sentinel_1' });
  game.enemyController.spawn(world, 'sentinel', 2.6, -22, [[2.6, -22], [-2.5, -14], [-2.5, 9], [2.5, 10]], { id: 'c_sentinel_2' });
  game.enemyController.spawn(world, 'drone', -10, 10, [[-10, 10], [-10, 24], [10, 24], [10, 10]], { id: 'c_drone_1' });
  game.enemyController.spawn(world, 'drone', 8, -10, [[8, -10], [-8, -18], [-8, -28], [8, -26]], { id: 'c_drone_2' });
  world.addParticles('dust', { count: 320, area: 44, height: 16, center: V3(0, 8, 0), opacity: 0.35 });
  world.addParticles('leaves', { count: 55, area: 40, height: 16, center: V3(0, 10, 4), opacity: 0.7 });
  return world;
}

// ===========================================================================
// 03 — SANDVEIL DESERT
// ===========================================================================
export function buildDesert(ctx) {
  const { game, materials } = ctx; const world = createWorldBase(ctx, { footstepSurface: 'sand', bounds: 124, exposure: 1.05 });
  const sites = [[0, 49, 14, 2.3], [0, -2, 14, 2.5], [0, -28, 14, 2.7], [0, -45, 21, 2.7], [-25, 6, 14, 1.9], [23, 22, 10, 2.7]];
  const heightAt = (x, z) => { let h = 2.2 + (fbm(x * 0.029 + 5, z * 0.029 + 9, 21, 4) - 0.5) * 8.4 + Math.sin(x * 0.055 + z * 0.034) * 0.75 + (fbm(x * 0.09, z * 0.09, 6, 2) - 0.5) * 0.8; const path = 1 - smoothstep(3.5, 11, Math.abs(x)); h = lerp(h, 2.45 + (fbm(z * 0.035, 2.4, 8, 2) - 0.5) * 0.6, path * 0.9); return flat(h, x, z, sites); };
  world.heightAt = heightAt;
  applyEnvironment(world, { fogColor: 0xd8b183, fogDensity: 0.0054, background: 0xe0b783, env: ctx.assets.getEnv('sunset'), exposure: 1.05,
    sky: { top: 0x2e6fa8, horizon: 0xf4cb96, bottom: 0xb28c63 }, hemi: { sky: 0xffe6c2, ground: 0x9b6e43, intensity: 0.6 }, sun: { color: 0xffdfae, intensity: 3.25, x: -44, y: 52, z: 28 }, fill: { color: 0x6fa5cf, intensity: 0.24, x: 30, y: 24, z: -20 } });
  const gm = materials.pbr('sand_01', { repeat: [24, 24], roughness: 0.96, normalScale: 1.3 }); gm.vertexColors = true;
  createTerrain(world, { material: gm, segments: 144, size: 330, colorFn: (x, z, y, c) => { const n = clamp((y - 0.5) / 8, 0, 1); const v = 0.88 + fbm(x * 0.05, z * 0.05, 3, 2) * 0.12; c.setRGB(1.0 * v, (0.84 - n * 0.06) * v, (0.68 - n * 0.08) * v); } });
  world.spawnPoint.set(0, heightAt(0, 49) + 0.1, 49);
  const sandMat = materials.pbr('sandstone_blocks_05', { repeat: [2.3, 2.3], color: 0xf2cf9f, roughness: 0.93, normalScale: 1.35 });
  const sandMatB = materials.pbr('sandstone_blocks_05', { repeat: [2.6, 2.0], color: 0xe3b884, roughness: 0.93, normalScale: 1.35 });
  const trim = materials.pbr('sandstone_blocks_05', { repeat: [1.4, 1.4], color: 0xf5d8aa, roughness: 0.86, normalScale: 1.2 });
  // Ruined columns and shrine with the caravan log
  for (const [cx, cz, broken] of [[-7.5, 8, false], [7.5, 8, true], [-7.5, -4, true], [7.5, -4, false], [-13, -17, true], [13, -17, false], [-16, 20, true], [16, 20, true]]) createColumn(world, cx, cz, heightAt(cx, cz), broken ? 3.8 : 8.2, 0.62, sandMatB, { trimMat: trim, broken, collide: true, baseMat: trim });
  const shrineBase = heightAt(-25, 6) + 0.15; const shrine = createHouse(world, { x: -25, z: 6, baseY: shrineBase, w: 10, d: 10, h: 7.2, floors: 2, open: true, mat: sandMatB, trimMat: trim });
  createLore(world, -25, 6, shrine.floorY + 0.03, 'lore_desert', { side: true, mat: sandMatB, trimMat: trim, prompt: 'Pick up the caravan log', accent: '#f6dca8' });
  createBrazier(world, -21.3, 9.4, heightAt(-21.3, 9.4), { color: 0xffb05a, intensity: 6, height: 1.35, mat: sandMatB });
  createRockScatter(world, { name: 'boulder_01', count: 17, targetHeight: 4.2, area: 270, center: [0, -4], seed: 22, avoid: (x, z) => (Math.abs(x) < 5 && z > -36 && z < 52) || Math.hypot(x, z + 17) < 7 || Math.hypot(x + 25, z - 6) < 7 || Math.hypot(x - 23, z - 22) < 5, collider: true });
  createRockScatter(world, { name: 'dead_tree_trunk_02', count: 9, targetHeight: 3.0, area: 260, center: [0, -4], seed: 14, avoid: (x, z) => (Math.abs(x) < 5 && z > -36 && z < 52) || Math.hypot(x, z + 17) < 6 });
  // Dune drifts against the temple
  const tZ = -45, topY = heightAt(0, -44) + 1.75;
  const sandMatSide = new THREE.MeshStandardMaterial({ color: 0xd9ab74, roughness: 0.97 });
  for (const [dx, dz, s] of [[-10, 8, 4.2], [10, 8, 3.8], [-11, 2, 3.2], [11, 0, 3.5]]) { const dune = new THREE.Mesh(new THREE.SphereGeometry(s, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), sandMatSide); dune.scale.y = 0.32; dune.position.set(dx, heightAt(dx, tZ + dz) - 0.2, tZ + dz); dune.receiveShadow = true; world.group.add(dune); }
  const temple = createTemple(world, { x: 0, z: tZ, topY, w: 22, d: 16, h: 11, mat: sandMat, trimMat: trim, stairsFrom: heightAt(0, tZ + 8.05), stairWidth: 6.8 });
  for (const s of [-1, 1]) createStatue(world, { x: s * 8.8, z: -31.6, baseY: heightAt(s * 8.8, -31.6), height: 6.3, mat: sandMatB, trimMat: trim, rot: 0, pose: 'spear', orbColor: 0xffc66b });
  // Sun Mirror puzzle
  const mirror = createPuzzle(world, { id: 'sun_mirror', style: 'mirrors', x: 0, z: -17, y: heightAt(0, -17), devices: arc3([1, 3, 2], ['Mirror of Dawn', 'Mirror of Noon', 'Mirror of Dusk']), event: 'solve_tomb', title: 'Sun Mirror', hint: 'Dawn shows two lights. Noon shows four lights. Dusk shows three lights.', color: 0xffc66b, mat: sandMatB, trimMat: trim });
  // Hint stele and puzzle target conflict guard: devices sit at dz 0.5 / -4.7, stele at +4.4 (clear).
  createFragment(world, 5.1, tZ - 5.2, topY + 1.75, 'Desert Fragment', { mat: sandMat, color: 0xffc66b });
  createGateway(world, { x: 0, z: tZ - 5.9, baseY: topY, next: 'hollow', label: 'Open the Sand Gate', mat: sandMat, trimMat: trim, colorA: 0xffc66b, colorB: 0x7de8e0 });
  world.zones.push({ id: 'reach_temple', x: 0, z: -29, r: 10, event: 'reach_temple' });
  // Climbable sandstone watchtower
  const twX = 23, twZ = 22; const twBase = heightAt(twX, twZ); const tower = createTower(world, { x: twX, z: twZ, baseY: twBase, topY: twBase + 6.2, radius: 2.4, mat: sandMatB, trimMat: trim });
  createChest(world, twX, twZ - 1.5, tower.topY + 0.04, 'Ancient Alloy', { sideEvent: false, prompt: 'Open the buried strongbox', alloy: 3 });
  createBrazier(world, 4.8, -31.5, heightAt(4.8, -31.5), { color: 0xffb05a, intensity: 6, height: 1.45, mat: sandMatB }); createBrazier(world, -4.8, -31.5, heightAt(-4.8, -31.5), { color: 0xffb05a, intensity: 6, height: 1.45, mat: sandMatB });
  world.addParticles('sand', { count: 650, area: 55, height: 20, opacity: 0.32, center: V3(0, 8, 0) });
  world.addParticles('dust', { count: 260, area: 48, height: 14, opacity: 0.32, center: V3(0, 7, -4) });
  game.enemyController.spawn(world, 'sentinel', -4.5, -6, [[-4.5, -6], [4.5, -8], [5, -23], [-4.5, -24]], { id: 'd_sentinel_1' });
  game.enemyController.spawn(world, 'sentinel', 4.5, -24, [[4.5, -24], [4.5, -11], [-4.5, -9], [-4.5, -22]], { id: 'd_sentinel_2' });
  game.enemyController.spawn(world, 'drone', -9, -27, [[-9, -27], [9, -28], [9, -36], [-9, -36]], { id: 'd_drone_1' });
  return world;
}

// ===========================================================================
// 04 — HOLLOW MOUNTAINS
// ===========================================================================
export function buildHollow(ctx) {
  const { game, materials } = ctx; const world = createWorldBase(ctx, { waterLevel: -2.35, footstepSurface: 'stone', bounds: 112, exposure: 1.0 });
  const sites = [[0, 48, 15, 1.15], [0, -19, 15, 1.5], [0, -45, 19, 1.65], [-24, 14, 12, 1.1], [22, 20, 8, 1.4]];
  const heightAt = (x, z) => {
    let h = 1.15 + (fbm(x * 0.036 + 2, z * 0.036 + 5, 31, 4) - 0.5) * 7.2 + (fbm(x * 0.095, z * 0.095, 7, 3) - 0.5) * 1.6;
    if (z > 3 || z < -8) { const w = 1 - smoothstep(4.5, 12.5, Math.abs(x)); h = lerp(h, 1.05 + (fbm(z * 0.04, 3, 5, 2) - 0.5) * 0.7, w * 0.86); }
    h = flat(h, x, z, sites);
    const rz = -2 + Math.sin(x * 0.055) * 2.4; const ch = 1 - smoothstep(3.3, 7.8, Math.abs(z - rz)); h -= ch * 6.4;
    return h;
  };
  world.heightAt = heightAt;
  applyEnvironment(world, { fogColor: 0x0a1618, fogDensity: 0.0112, background: 0x020606, env: null, exposure: 1.0,
    sky: { top: 0x010303, horizon: 0x071012, bottom: 0x010202 }, hemi: { sky: 0x6a98a6, ground: 0x182224, intensity: 1.15 }, sun: { color: 0xb6dcec, intensity: 2.1, x: 18, y: 64, z: 22 }, fill: { color: 0x4992a6, intensity: 0.55, x: -24, y: 18, z: -20 }, ambient: { color: 0x456673, intensity: 0.62 } });
  const gm = materials.pbr('rock_face_03', { repeat: [18, 18], color: 0xb2ada2, roughness: 0.93, normalScale: 1.5 }); gm.vertexColors = true;
  createTerrain(world, { material: gm, segments: 140, size: 300, colorFn: (x, z, y, c) => { const n = fbm(x * 0.05, z * 0.05, 12, 2); const low = 1 - smoothstep(-1.5, 1.2, y); c.setRGB(lerp(0.62, 0.86, n) * (1 - low * 0.3), lerp(0.64, 0.84, n) * (1 - low * 0.24), lerp(0.64, 0.85, n) * (1 - low * 0.16)); } });
  addWater(world, { width: 360, depth: 360, y: -2.35, shallow: 0x2c6c76, deep: 0x06151d, murky: 0.62 });
  world.spawnPoint.set(0, heightAt(0, 48) + 0.1, 48);
  // Cave ceiling and stalactites (non-shadowing so the cavern stays readable)
  const ceilGeo = new THREE.PlaneGeometry(310, 310, 40, 40); ceilGeo.rotateX(Math.PI / 2); const cp = ceilGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) cp.setY(i, 26.5 + fbm(cp.getX(i) * 0.035, cp.getZ(i) * 0.035, 19, 3) * 6);
  ceilGeo.computeVertexNormals(); const ceilMat = materials.pbr('rock_face_03', { repeat: [10, 10], color: 0x4b5052, roughness: 0.95, normalScale: 1.4, side: THREE.DoubleSide });
  const ceiling = new THREE.Mesh(ceilGeo, ceilMat); ceiling.castShadow = false; ceiling.receiveShadow = false; world.group.add(ceiling);
  const stalGeo = new THREE.ConeGeometry(1.5, 10, 7); stalGeo.rotateX(Math.PI); stalGeo.translate(0, -5, 0);
  const stal = new THREE.InstancedMesh(stalGeo, materials.get('caveRock'), 30); const dummy = new THREE.Object3D(); const rnd = mulberry32(42);
  for (let i = 0; i < 30; i++) { let x = (rnd() - 0.5) * 200, z = (rnd() - 0.5) * 200; if (Math.abs(x) < 8 && Math.abs(z) < 20) x += x < 0 ? -12 : 12; dummy.position.set(x, 24 + rnd() * 4.5, z); dummy.rotation.set((rnd() - 0.5) * 0.16, rnd() * 6, (rnd() - 0.5) * 0.16); dummy.scale.set(0.6 + rnd() * 1.3, 0.6 + rnd() * 1.1, 0.6 + rnd() * 1.3); dummy.updateMatrix(); stal.setMatrixAt(i, dummy.matrix); }
  stal.instanceMatrix.needsUpdate = true; stal.frustumCulled = false; world.group.add(stal);
  // Cavern boulders and crystal light
  createRockScatter(world, { name: 'boulder_01', count: 19, targetHeight: 7.2, area: 240, center: [0, -4], seed: 33, avoid: (x, z) => (Math.abs(x) < 7.5 && z > -37 && z < 53) || Math.hypot(x, z + 19) < 8.5 || Math.hypot(x + 24, z - 14) < 7 || Math.hypot(x - 22, z - 20) < 6 || Math.abs(z + 2 - Math.sin(x * 0.055) * 2.4) < 5, collider: true, scaleRange: [0.7, 1.25] });
  createRockScatter(world, { name: 'rock_moss_set_01', count: 11, targetHeight: 2.0, area: 230, center: [0, -4], seed: 18, avoid: (x, z) => (Math.abs(x) < 4 && z > -37 && z < 53) || Math.hypot(x, z + 19) < 6 || Math.abs(z + 2 - Math.sin(x * 0.055) * 2.4) < 5, collider: true });
  const crystals = [[-9.5, -12, 4.2, 0x77dcff, 31], [9.5, -13, 3.8, 0x9ba8ff, 32], [-8.2, -24.5, 3.4, 0x6ff0dd, 33], [8.4, -25.5, 4.4, 0x77dcff, 34], [-17, 5, 3.0, 0x8fb5ff, 35], [18, -11, 3.4, 0x6ff0dd, 36], [-31, 22, 2.8, 0x77dcff, 37], [31, -23, 3.2, 0x9ba8ff, 38], [-11, 36, 2.4, 0x77dcff, 39], [12, 38, 2.6, 0x6ff0dd, 40]];
  for (const [x, z, h, col, seed] of crystals) createCrystalCluster(world, x, z, heightAt(x, z) - 0.1, { color: col, height: h, count: 7, seed, collider: true });
  // Mine-lift watchtower and optional foreman note
  const twX = 22, twZ = 20; const twBase = heightAt(twX, twZ); const tower = createTower(world, { x: twX, z: twZ, baseY: twBase, topY: twBase + 6.3, radius: 2.4, mat: materials.get('caveRock'), trimMat: materials.get('goldMetal') });
  createChest(world, twX, twZ - 1.4, tower.topY + 0.04, 'Ancient Alloy', { sideEvent: false, prompt: 'Open the miner’s crate', alloy: 3 });
  createLore(world, -24, 14, heightAt(-24, 14) + 0.03, 'lore_hollow', { side: true, mat: materials.get('caveRock'), trimMat: materials.get('caveRock'), prompt: 'Read the foreman’s note', accent: '#a9e6ff' });
  createBrazier(world, -26.5, 16.5, heightAt(-26.5, 16.5), { color: 0xffb060, intensity: 6, height: 1.35, mat: materials.get('caveRock') });
  createBrazier(world, 5.2, -31.5, heightAt(5.2, -31.5), { color: 0xffb060, intensity: 7, height: 1.5, mat: materials.get('caveRock') }); createBrazier(world, -5.2, -31.5, heightAt(-5.2, -31.5), { color: 0xffb060, intensity: 7, height: 1.5, mat: materials.get('caveRock') });
  world.zones.push({ id: 'reach_deep', x: 0, z: -10.2, r: 6, event: 'reach_deep' });
  const cTempleMat = materials.pbr('rock_face_03', { repeat: [3, 2.4], color: 0x99958e, roughness: 0.84, normalScale: 1.35 });
  const tZ = -45, topY = heightAt(0, -44) + 1.15;
  createTemple(world, { x: 0, z: tZ, topY, w: 20, d: 14, h: 10, mat: cTempleMat, trimMat: materials.get('goldMetal'), stairsFrom: heightAt(0, tZ + 7.05), stairWidth: 6.6 });
  createPuzzle(world, { id: 'crystal_resonance', style: 'crystal', x: 0, z: -19, y: heightAt(0, -19), devices: arc3([2, 0, 1], ['Crystal Lens I', 'Crystal Lens II', 'Crystal Lens III']), event: 'solve_crystal', title: 'Crystal Resonance', hint: 'The seam sings in three notes: third lens, first lens, second lens.', color: 0x8bd8ff, mat: materials.get('caveRock'), trimMat: materials.get('goldMetal') });
  createFragment(world, 5.0, tZ - 4.8, topY + 1.75, 'Mountain Fragment', { mat: cTempleMat, color: 0x8bd8ff });
  createGateway(world, { x: 0, z: tZ - 5.4, baseY: topY, next: 'frost', label: 'Open the Deep Gate', mat: cTempleMat, trimMat: materials.get('goldMetal'), colorA: 0x8bd8ff, colorB: 0xf0c878 });
  world.addParticles('dust', { count: 380, area: 44, height: 18, center: V3(0, 5, 0), color: 0xbfe4ff, size: 0.06, opacity: 0.28 });
  world.addParticles('embers', { count: 60, area: 24, height: 10, center: V3(0, 2, -32), opacity: 0.75 });
  game.enemyController.spawn(world, 'sentinel', -6, -11, [[-6, -11], [5.5, -12], [6.5, -23], [-6.5, -24]], { id: 'h_sentinel_1' });
  game.enemyController.spawn(world, 'sentinel', 6.5, -23, [[6.5, -23], [5, -13], [-6, -12], [-6.5, -23]], { id: 'h_sentinel_2' });
  game.enemyController.spawn(world, 'guardian', 0, -28, [[-4.2, -29], [4.2, -29], [4.2, -25], [-4.2, -25]], { id: 'h_guardian_1' });
  game.enemyController.spawn(world, 'drone', 10, 10, [[10, 10], [-10, 8], [-10, -8], [10, -6]], { id: 'h_drone_1' });
  return world;
}

// ===========================================================================
// 05 — FROSTBOUND PEAKS
// ===========================================================================
export function buildFrost(ctx) {
  const { game, materials } = ctx; const world = createWorldBase(ctx, { footstepSurface: 'snow', bounds: 116, exposure: 0.99 });
  const sites = [[0, 50, 15, 2.5], [0, -2, 12, 2.65], [0, -8.5, 6, 2.7], [0, -35, 7, 2.7], [0, -49, 20, 3.4], [-22, 12, 9, 2.9], [-16, 28, 8, 2.8], [25, 25, 10, 2.7]];
  const heightAt = (x, z) => {
    let h = 2.5 + (fbm(x * 0.023 + 8, z * 0.023 + 4, 41, 4) - 0.5) * 10.5 + (fbm(x * 0.06, z * 0.06, 13, 3) - 0.5) * 2.2;
    const path = 1 - smoothstep(3.5, 10, Math.abs(x)); h = lerp(h, 2.65 + (fbm(z * 0.03, 3.3, 12, 2) - 0.5) * 0.5, path * 0.9);
    h = flat(h, x, z, sites);
    const inZ = 1 - smoothstep(8.5, 12.5, Math.abs(z + 21)); const inX = 1 - smoothstep(13, 22, Math.abs(x)); h -= inZ * inX * 11.5;
    return h;
  };
  world.heightAt = heightAt;
  applyEnvironment(world, { fogColor: 0xc5d7e5, fogDensity: 0.0102, background: 0xc8d7e2, env: ctx.assets.getEnv('day'), exposure: 0.99,
    sky: { top: 0x355a85, horizon: 0xd7e3ee, bottom: 0x94a7b7 }, hemi: { sky: 0xe2f0ff, ground: 0x64758a, intensity: 0.72 }, sun: { color: 0xf2f7ff, intensity: 2.65, x: 30, y: 56, z: 26 }, fill: { color: 0x7fa8d4, intensity: 0.34, x: -28, y: 22, z: -18 } });
  const gm = materials.pbr('snow_02', { repeat: [22, 22], roughness: 0.82, normalScale: 1.3 }); gm.vertexColors = true;
  createTerrain(world, { material: gm, segments: 140, size: 310, colorFn: (x, z, y, c) => { const low = 1 - smoothstep(-6, 1.8, y); const n = fbm(x * 0.05, z * 0.05, 14, 2); c.setRGB(lerp(0.96, 0.74, low) * (0.96 + n * 0.04), lerp(0.98, 0.82, low) * (0.97 + n * 0.03), 1.0); } });
  world.spawnPoint.set(0, heightAt(0, 51) + 0.1, 51);
  const snowStone = materials.pbr('sandstone_blocks_05', { repeat: [2.4, 2.4], color: 0x9daebd, roughness: 0.72, normalScale: 1.25 });
  const stoneTrim = materials.pbr('sandstone_blocks_05', { repeat: [1.4, 1.4], color: 0xc0ccd7, roughness: 0.62, normalScale: 1.2 });
  const iceMat = materials.get('ice');
  // Trees and boulders
  const avoid = (x, z) => (Math.abs(x) < 7.5 && z > -38 && z < 55) || Math.hypot(x, z + 21) < 16 || Math.hypot(x, z + 49) < 15 || Math.hypot(x + 22, z - 12) < 6 || Math.hypot(x + 16, z - 28) < 6 || Math.hypot(x - 25, z - 25) < 11;
  createJungleTrees(world, { count: 32, seed: 53, area: 250, center: [0, -4], avoid, minH: 7, maxH: 12, palette: [0x3d5a55, 0x46635d, 0x334d4a, 0x4b6b64], leafTint: 0xdfeaf0, leafScale: 0.86 });
  createRockScatter(world, { name: 'boulder_01', count: 18, targetHeight: 3.8, area: 250, center: [0, -4], seed: 28, avoid, collider: true, scaleRange: [0.65, 1.25] });
  for (const [x, z, h, seed] of [[-9, 31, 3.4, 61], [10, 36, 2.8, 62], [-10, -37, 3.0, 63], [10, -39, 3.6, 64], [-30, -12, 4.2, 65], [31, -4, 3.8, 66]]) createCrystalCluster(world, x, z, heightAt(x, z) - 0.15, { color: 0xbfe9ff, height: h, count: 6, seed, light: false });
  // Ice lake
  const lake = new THREE.Mesh(new THREE.CircleGeometry(8.5, 44), iceMat); lake.rotation.x = -Math.PI / 2; lake.position.set(25, heightAt(25, 25) + 0.06, 25); lake.receiveShadow = true; world.group.add(lake);
  const lakeRim = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.22, 7, 48), materials.get('iceRock')); lakeRim.rotation.x = Math.PI / 2; lakeRim.position.copy(lake.position); world.group.add(lakeRim);

  // Phase bridge: broken present (phase 0) and intact past (phase 1)
  world.phaseEnabled = true;
  const present = new THREE.Group(); world.group.add(present);
  for (const [zc, len] of [[-10.25, 4.5], [-31.75, 4.5]]) {
    const deck = new THREE.Mesh(new RoundedBoxGeometry(4.2, 0.42, len, 2, 0.06), snowStone); deck.position.set(0, 2.79, zc); deck.castShadow = true; deck.receiveShadow = true; present.add(deck);
    const ice = new THREE.Mesh(new RoundedBoxGeometry(4.0, 0.06, len - 0.2, 2, 0.03), iceMat); ice.position.set(0, 3.02, zc); present.add(ice);
    const h = Math.max(1, 2.79 - heightAt(0, zc));
    const support = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.8, h, 8), snowStone); support.position.set(0, 2.79 - h / 2, zc); support.castShadow = true; present.add(support);
    for (const sx of [-1.95, 1.95]) { const post = new THREE.Mesh(new RoundedBoxGeometry(0.28, 1.0, 0.28, 2, 0.04), stoneTrim); post.position.set(sx, 3.5, zc + len / 2 - 0.25); post.castShadow = true; present.add(post); }
    world.addPlatform({ x: 0, z: zc, w: 4.2, d: len, y: 3.05, phase: 0 });
  }
  const past = new THREE.Group(); past.visible = false; world.group.add(past);
  const deck = new THREE.Mesh(new RoundedBoxGeometry(4.2, 0.42, 26, 2, 0.06), snowStone); deck.position.set(0, 2.79, -21); deck.castShadow = true; deck.receiveShadow = true; past.add(deck);
  const iceDeck = new THREE.Mesh(new RoundedBoxGeometry(4.0, 0.06, 25.7, 2, 0.03), iceMat); iceDeck.position.set(0, 3.02, -21); past.add(iceDeck);
  for (const sx of [-1.95, 1.95]) {
    const rail = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.16, 26, 2, 0.04), stoneTrim); rail.position.set(sx, 4.15, -21); rail.castShadow = true; past.add(rail);
    for (let i = 0; i <= 6; i++) { const post = new THREE.Mesh(new RoundedBoxGeometry(0.26, 1.1, 0.26, 2, 0.04), snowStone); post.position.set(sx, 3.55, -34 + i * 26 / 6); post.castShadow = true; past.add(post); }
  }
  world.addPlatform({ x: 0, z: -21, w: 4.2, d: 26, y: 3.06, phase: 1 });
  world.phaseVisuals.push({ object: present, phase: 0 }, { object: past, phase: 1 });
  present.visible = true; past.visible = false; world.phase = 0;
  // Bridge warning lore
  createLore(world, 3.3, -6.8, heightAt(3.3, -6.8) + 0.03, 'lore_frost', { side: true, mat: snowStone, trimMat: snowStone, prompt: 'Read the bridge warning', accent: '#c9ecff' });
  createBrazier(world, -3.4, -6.3, heightAt(-3.4, -6.3), { color: 0xffb463, intensity: 6, height: 1.35, mat: snowStone });
  createBrazier(world, -3.4, -36.2, heightAt(-3.4, -36.2), { color: 0xffb463, intensity: 6, height: 1.35, mat: snowStone });
  world.zones.push({ id: 'reach_observatory', x: 0, z: -2, r: 8, event: 'reach_observatory' });
  world.zones.push({ id: 'phase_puzzle', x: 0, z: -36.6, r: 5.5, event: 'phase_puzzle' });

  // Climbable tower
  const twX = -16, twZ = 28; const twBase = heightAt(twX, twZ); const tower = createTower(world, { x: twX, z: twZ, baseY: twBase, topY: twBase + 6.3, radius: 2.4, mat: snowStone, trimMat: stoneTrim });
  createChest(world, twX, twZ - 1.4, tower.topY + 0.04, 'Ancient Alloy', { sideEvent: false, prompt: 'Open the frozen crate', alloy: 3 });
  // Frozen supply cache
  createChest(world, -22, 12, heightAt(-22, 12) + 0.05, 'Frozen Supply Cache', { prompt: 'Open the frozen supply cache', sideEvent: 'side_cache', color: 0xbfe9ff, rot: 0.4, alloy: 2 });
  for (const [dx, dz, s] of [[-1.6, 0.8, 0.9], [-1.2, 1.8, 0.65]]) { const crate = new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 2, 0.05), materials.get('wood')); crate.position.set(-22 + dx, heightAt(-22, 12) + s / 2 + 0.05, 12 + dz); crate.rotation.y = 0.3; crate.castShadow = true; world.group.add(crate); }
  // Observatory
  const tZ = -49, topY = heightAt(0, -48) + 1.65;
  createTemple(world, { x: 0, z: tZ, topY, w: 22, d: 13, h: 10, mat: snowStone, trimMat: materials.get('iceRock'), stairsFrom: heightAt(0, tZ + 6.55), stairWidth: 6.8 });
  const arm = new THREE.Group(); arm.position.set(0, topY + 10 + 4.6, tZ); world.group.add(arm);
  const armMat = new THREE.MeshStandardMaterial({ color: 0xc7d9e6, metalness: 0.85, roughness: 0.28, envMapIntensity: 1.4 });
  const armRings = []; [[3.1, 0, 0.4, 0.25], [2.3, 0.7, 0.9, 0], [1.55, -0.5, 0.2, 0.7]].forEach(([r, rx, ry, rz]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.11, 10, 64), armMat); m.rotation.set(rx, ry, rz); m.castShadow = true; arm.add(m); armRings.push(m); });
  const armCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), new THREE.MeshStandardMaterial({ color: 0x9fe9ff, emissive: 0x59d8ef, emissiveIntensity: 2.0, roughness: 0.15, metalness: 0.3 })); arm.add(armCore);
  const armLight = new THREE.PointLight(0x8fe6ff, 12, 30, 2); arm.add(armLight);
  world.addUpdater((dt, t) => { armRings.forEach((r, i) => { r.rotation.x += dt * (0.16 + i * 0.07) * (i % 2 ? -1 : 1); r.rotation.y += dt * (0.1 + i * 0.05); }); armCore.rotation.y += dt * 0.8; armLight.intensity = 10 + Math.sin(t * 2) * 2.5; });
  createFragment(world, 5.1, tZ - 4.4, topY + 1.75, 'Frost Fragment', { mat: snowStone, color: 0x9fe9ff });
  createGateway(world, { x: 0, z: tZ - 5.0, baseY: topY, next: 'temple', label: 'Open the Ice Gate', mat: snowStone, trimMat: materials.get('iceRock'), colorA: 0x9fe9ff, colorB: 0xf0d49b });
  world.addParticles('snow', { count: 1050, area: 48, height: 26, center: V3(0, 10, 0) });
  world.addParticles('dust', { count: 260, area: 44, height: 16, color: 0xeaf6ff, opacity: 0.42, center: V3(0, 8, 0) });
  game.enemyController.spawn(world, 'sentinel', -4.5, 22, [[-4.5, 22], [4.5, 21], [4.5, 5], [-4.5, 5]], { id: 'f_sentinel_1' });
  game.enemyController.spawn(world, 'guardian', -3, -35.6, [[-3, -35.6], [3.2, -35.6], [3.2, -38.2], [-3, -38.2]], { id: 'f_guardian_1' });
  game.enemyController.spawn(world, 'drone', 8, -4, [[8, -4], [-8, -3], [-8, -34], [8, -35]], { id: 'f_drone_1' });
  game.enemyController.spawn(world, 'drone', 0, 14, [[0, 14], [-9, 18], [9, 24], [0, 8]], { id: 'f_drone_2' });
  return world;
}

// ===========================================================================
// 06 — THE TEMPLE OF TIME
// ===========================================================================
export function buildTemple(ctx) {
  const { game, materials } = ctx; const world = createWorldBase(ctx, { footstepSurface: 'stone', bounds: 104, exposure: 0.98 });
  const heightAt = (x, z) => { let h = 0.35 + (fbm(x * 0.04 + 3, z * 0.04 + 8, 71, 3) - 0.5) * 1.3 + (fbm(x * 0.1, z * 0.1, 5, 2) - 0.5) * 0.35; return flat(h, x, z, [[0, 40, 18, 0.45], [0, 0, 34, 0.35]]); };
  world.heightAt = heightAt;
  applyEnvironment(world, { fogColor: 0x0c1224, fogDensity: 0.0092, background: 0x05070f, env: ctx.assets.getEnv('sunset'), exposure: 0.98,
    sky: { top: 0x03040c, horizon: 0x101b36, bottom: 0x02030a }, hemi: { sky: 0x5f7fb4, ground: 0x1a1714, intensity: 0.5 }, sun: { color: 0xa8c4ff, intensity: 1.55, x: 26, y: 58, z: 34 }, fill: { color: 0xcf9a5a, intensity: 0.26, x: -28, y: 20, z: -30 } });
  const gm = materials.pbr('rock_ground_02', { repeat: [20, 20], color: 0x62647a, roughness: 0.62, metalness: 0.14, normalScale: 1.25 }); gm.vertexColors = true;
  createTerrain(world, { material: gm, segments: 136, size: 300, colorFn: (x, z, y, c) => { const n = fbm(x * 0.06, z * 0.06, 12, 2); c.setRGB(lerp(0.36, 0.56, n), lerp(0.38, 0.55, n), lerp(0.5, 0.72, n)); } });
  // Star field above the void
  const starGeo = new THREE.BufferGeometry(); const starPos = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) { const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI * 0.48 + 0.04, r = 280; starPos[i * 3] = Math.cos(a) * Math.cos(e) * r; starPos[i * 3 + 1] = Math.sin(e) * r; starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3)); const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.1, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false, fog: false })); stars.frustumCulled = false; world.group.add(stars);
  world.spawnPoint.set(0, heightAt(0, 43) + 0.1, 43);
  const tMat = materials.pbr('sandstone_blocks_05', { repeat: [2.5, 2.5], color: 0x9294a8, roughness: 0.72, metalness: 0.08, normalScale: 1.3 });
  const stone = materials.pbr('sandstone_blocks_05', { repeat: [1.5, 1.5], color: 0xb5ad9a, roughness: 0.76, normalScale: 1.25 });
  const gold = materials.get('goldMetal');
  // Colossal approach colonnade
  for (const sx of [-9.5, 9.5]) for (let i = 0; i < 4; i++) { const cz = 35 - i * 7.5; createColumn(world, sx, cz, heightAt(sx, cz), 11.5, 0.85, i % 2 ? tMat : stone, { trimMat: gold, broken: (i + (sx > 0 ? 1 : 0)) % 4 === 3, collide: true, baseMat: stone }); }
  createBrazier(world, -6.6, 34, heightAt(-6.6, 34), { color: 0xffb463, intensity: 7, distance: 22, height: 1.7, mat: stone });
  createBrazier(world, 6.6, 34, heightAt(6.6, 34), { color: 0xffb463, intensity: 7, distance: 22, height: 1.7, mat: stone });
  createBrazier(world, -6.6, 16.5, heightAt(-6.6, 16.5), { color: 0xffb463, intensity: 7, distance: 22, height: 1.7, mat: stone });
  createBrazier(world, 6.6, 16.5, heightAt(6.6, 16.5), { color: 0xffb463, intensity: 7, distance: 22, height: 1.7, mat: stone });
  for (const [x, z, h, seed] of [[-21, 12, 4.5, 81], [21, 14, 5.0, 82], [-25, -14, 4.0, 83], [25, -10, 4.8, 84], [-17, 32, 3.4, 85], [18, 34, 3.8, 86]]) createCrystalCluster(world, x, z, heightAt(x, z) - 0.1, { color: 0x93b6ff, height: h, count: 7, seed, collider: true });
  // Great Hall
  const hallZ = -2, topY = heightAt(0, hallZ) + 0.5;
  const hall = createTemple(world, { x: 0, z: hallZ, topY, w: 30, d: 30, h: 15, mat: tMat, trimMat: gold, stairsFrom: heightAt(0, hallZ + 15.05), stairWidth: 10.5 });
  // Huge clock above the gateway
  const clock = new THREE.Group(); clock.position.set(0, topY + 11.8, hallZ - 13.4); world.group.add(clock);
  const cRing = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.24, 12, 80), new THREE.MeshStandardMaterial({ color: 0xc9a45c, metalness: 0.9, roughness: 0.28, emissive: 0x3b6f88, emissiveIntensity: 0.55, envMapIntensity: 1.3 })); clock.add(cRing);
  const cRing2 = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.08, 8, 72), materials.get('goldMetal')); clock.add(cRing2);
  const hands = new THREE.Group(); clock.add(hands);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const tick = new THREE.Mesh(new THREE.BoxGeometry(0.16, i % 3 === 0 ? 0.85 : 0.45, 0.14), gold); tick.position.set(Math.cos(a) * 4.62, Math.sin(a) * 4.62, 0.1); tick.rotation.z = a + Math.PI / 2; clock.add(tick); }
  const hand1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.12), gold); hand1.position.y = 1.55; const hg1 = new THREE.Group(); hg1.add(hand1); hands.add(hg1);
  const hand2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.5, 0.12), materials.get('goldMetal')); hand2.position.y = 1.05; const hg2 = new THREE.Group(); hg2.add(hand2); hands.add(hg2);
  const clockCore = new THREE.Mesh(new THREE.CircleGeometry(0.75, 32), new THREE.MeshStandardMaterial({ color: 0x8fe6ff, emissive: 0x59d8ef, emissiveIntensity: 1.8, roughness: 0.2 })); clockCore.position.z = 0.05; clock.add(clockCore);
  const clockLight = new THREE.PointLight(0x8bc8ff, 10, 26, 2); clockLight.position.z = 2; clock.add(clockLight);
  world.addUpdater((dt, t) => { hands.rotation.z -= dt * 0.12; hg2.rotation.z -= dt * 0.55; clockLight.intensity = 9 + Math.sin(t * 2.2) * 2; clockCore.material.emissiveIntensity = 1.7 + Math.sin(t * 4) * 0.35; });
  // Seals and mechanisms inside the hall
  createPuzzle(world, { id: 'great_rings', style: 'rings', x: 0, z: -2, y: topY, flatY: topY, devices: arc3([1, 2, 0], ['Ring Dial I', 'Ring Dial II', 'Ring Dial III']), event: 'solve_rings', title: 'Great Chrono Rings', hint: 'The rings turn in an old order: second mark, third mark, first mark.', color: 0x7fdcff, mat: tMat, trimMat: gold, cloneAllowed: true });
  createEchoSeal(world, -6.2, 5.8, topY + 0.02, { event: 'solve_echo', color: 0x7cf2de });
  createBrazier(world, 6.2, 5.8, topY, { color: 0x7cc9ff, intensity: 7, distance: 20, height: 1.6, mat: stone });
  createBrazier(world, -11.8, 9.2, topY, { color: 0xffb463, intensity: 6, distance: 20, height: 1.6, mat: stone });
  createLore(world, -11.2, 2.6, topY + 0.03, 'lore_temple', { side: true, mat: tMat, trimMat: gold, prompt: 'Read the First Astronomer’s record', accent: '#bfe9ff' });
  // Raise the echo seal onto a small dais visually already handled by its pad; fragment absent in this world.
  createGateway(world, { x: 0, z: hallZ - 12.6, baseY: topY, next: 'coral', label: 'Open the Underwater Gateway', mat: tMat, trimMat: gold, colorA: 0x6fd8ff, colorB: 0x3b7bd8, radius: 3.4 });
  world.zones.push({ id: 'reach_hall', x: 0, z: 8.5, r: 7.5, event: 'reach_hall' });
  world.addParticles('dust', { count: 520, area: 44, height: 20, center: V3(0, 8, 0), color: 0xcfd8ff, size: 0.065, opacity: 0.45 });
  world.addParticles('embers', { count: 85, area: 30, height: 14, center: V3(0, 6, -8), opacity: 0.8 });
  game.enemyController.spawn(world, 'sentinel', -2.8, 26, [[-2.8, 26], [2.8, 24], [2.8, 15], [-2.8, 14]], { id: 't_sentinel_1' });
  game.enemyController.spawn(world, 'guardian', -9.6, 22, [[-9.6, 22], [-9.6, 28], [-16, 26], [-16, 20]], { id: 't_guardian_1' });
  game.enemyController.spawn(world, 'sentinel', -10.2, 8.5, [[-10.2, 8.5], [-10.2, -7], [-11.6, -7], [-11.6, 7]], { id: 't_sentinel_2' });
  game.enemyController.spawn(world, 'sentinel', 10.2, -7, [[10.2, -7], [10.2, 8.5], [11.7, 8.5], [11.7, -6]], { id: 't_sentinel_3' });
  game.enemyController.spawn(world, 'drone', -8, 38, [[-8, 38], [8, 40], [8, 30], [-8, 28]], { id: 't_drone_1' });
  game.enemyController.spawn(world, 'drone', 7, 11, [[7, 11], [-7, 12], [-8, 0], [8, -2]], { id: 't_drone_2' });
  return world;
}
