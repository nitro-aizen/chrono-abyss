import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fbm, smoothstep, clamp, lerp, mulberry32 } from '../core/rng.js';
import { makeScreenTexture, makeHazardTexture } from '../core/textures.js';
import {
  createWorldBase, applyEnvironment, createTerrain, addWater, addGodRays, createRockScatter, createCoralGarden, createKelpField,
  createFishSchool, createColumn, createTemple, createStatue, createFragment, createLore, createChest, createPuzzle, createGateway,
  createAirPocket, createCrystalCluster, createBrazier, addInteractable, qCount,
} from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function flat(h, x, z, sites) { for (const [cx, cz, r, target, blend = 0.92] of sites) { const d = Math.hypot(x - cx, z - cz); h = lerp(h, target, (1 - smoothstep(r * 0.62, r * 1.36, d)) * blend); } return h; }
const arc3 = (targets, labels = null, options = 3) => targets.map((target, i) => ({ dx: i === 0 ? -5.0 : i === 1 ? 0 : 5.0, dz: i === 1 ? -4.8 : 0.5, options, target, label: labels ? labels[i] : `Mechanism ${i + 1}` }));

// ===========================================================================
// 07 — CORAL KINGDOM
// ===========================================================================
export function buildCoral(ctx) {
  const { game, materials } = ctx; const world = createWorldBase(ctx, { underwater: true, waterLevel: 0, footstepSurface: 'sand', bounds: 112, exposure: 1.15 });
  const sites = [[0, 48, 15, -10.6], [0, -13, 18, -10.5], [0, -27, 15, -10.9], [-22, 12, 11, -11.2], [-24, -30, 10, -11.0]];
  const heightAt = (x, z) => { let h = -11.8 + (fbm(x * 0.03 + 3, z * 0.03 + 7, 61, 4) - 0.5) * 5.2 + (fbm(x * 0.08, z * 0.08, 17, 3) - 0.5) * 1.4; h = flat(h, x, z, sites); return h; };
  world.heightAt = heightAt;
  applyEnvironment(world, { fogColor: 0x0f6572, fogDensity: 0.0185, background: 0x0a4656, env: ctx.assets.getEnv('day'), exposure: 1.15,
    hemi: { sky: 0x7fe3df, ground: 0x0a2c3a, intensity: 0.95 }, sun: { color: 0xa8f0ff, intensity: 2.1, x: 16, y: 52, z: 12 }, fill: { color: 0x3b96b0, intensity: 0.5, x: -26, y: 12, z: -24 }, ambient: { color: 0x1b5a68, intensity: 0.3 } });
  const gm = materials.pbr('coral_ground_02', { repeat: [22, 22], roughness: 0.88, normalScale: 1.3 }); gm.vertexColors = true;
  createTerrain(world, { material: gm, segments: 140, size: 300, colorFn: (x, z, y, c) => { const n = clamp((-y - 9) / 6, 0, 1); const k = fbm(x * 0.05, z * 0.05, 8, 2); c.setRGB(lerp(0.9, 0.68, n) * (0.92 + k * 0.08), lerp(0.95, 0.84, n) * (0.93 + k * 0.07), lerp(0.96, 0.92, n)); } });
  addWater(world, { width: 420, depth: 420, y: 0, shallow: 0x8fe6de, deep: 0x0a3d4c, murky: 0.1 });
  addGodRays(world, { count: 13, surfaceY: 0, depth: 27, area: 92, color: 0xc8fff8, opacity: 0.14, centerZ: -6 });
  world.addParticles('plankton', { count: 900, area: 46, height: 28, center: V3(0, -11, -5) });
  world.addParticles('bubbles', { count: 150, area: 36, height: 26, center: V3(0, -8, 0) });
  world.spawnPoint.set(0, heightAt(0, 49) + 2.1, 49); world.spawnYaw = 0;

  const coralStone = materials.pbr('coral_ground_02', { repeat: [2.6, 2.4], color: 0xc0cfc0, roughness: 0.82, normalScale: 1.25 });
  const coralTrim = materials.pbr('coral_ground_02', { repeat: [1.4, 1.4], color: 0xe0d8bf, roughness: 0.78, normalScale: 1.15 });
  const avoid = (x, z) => (Math.abs(x) < 4.8 && z > -36 && z < 54) || Math.hypot(x, z + 13) < 8.5 || Math.hypot(x, z + 27) < 15 || Math.hypot(x + 22, z - 12) < 5.5 || Math.hypot(x + 24, z + 30) < 7;
  createCoralGarden(world, { count: 116, area: 250, center: [0, -4], seed: 71, height: 1.15, avoid });
  createCoralGarden(world, { count: 42, area: 66, center: [-22, -20], seed: 75, height: 1.25, avoid, palette: [0xf0a35a, 0x9f7ce8, 0xf06f96, 0x66d9c8, 0xf2d06b] });
  createKelpField(world, { count: 54, area: 220, center: [-14, 0], seed: 73, height: 9.5, avoid });
  createRockScatter(world, { name: 'boulder_01', count: 12, targetHeight: 4.2, area: 250, center: [0, -4], seed: 72, avoid, collider: true, yOffset: -0.3 });
  createFishSchool(world, { count: 40, center: [9, -9], radius: 10.5, height: 5.5, seed: 81, colors: [0xf0b24a, 0xe36b5c, 0xf2d27a, 0xd7d0bd], speed: 0.3 });
  createFishSchool(world, { count: 30, center: [-15, -27], radius: 8.5, height: 5.0, seed: 82, colors: [0x72d6e8, 0x8fe0c8, 0xc6d9e8, 0x5aaed6], speed: 0.36, size: 0.8 });
  createFishSchool(world, { count: 24, center: [16, 28], radius: 7, height: 4.4, seed: 83, colors: [0xf09b6a, 0x69d3d0, 0xe6d7a6], speed: 0.4, size: 0.72 });

  // Broken columns and the outpost temple
  for (const [x, z, broken] of [[-11.5, -2, false], [11.5, -3, true], [-13.5, -16, true], [13.5, -17, false], [-15, 14, true], [15, 16, true], [-11, 30, false], [11, 32, true]]) createColumn(world, x, z, heightAt(x, z), broken ? 4.2 : 8.8, 0.7, coralStone, { trimMat: coralTrim, broken, collide: true, baseMat: coralTrim });
  const tZ = -27, topY = heightAt(0, -27) + 1.4;
  createTemple(world, { x: 0, z: tZ, topY, w: 20, d: 14, h: 9.2, mat: coralStone, trimMat: coralTrim, stairsFrom: heightAt(0, tZ + 7.05), stairWidth: 6.6 });
  for (const s of [-1, 1]) createStatue(world, { x: s * 8.2, z: -21.6, baseY: heightAt(s * 8.2, -21.6), height: 6.8, mat: coralStone, trimMat: materials.get('goldMetal'), rot: 0, orbColor: 0x6fe6d8 });
  createAirPocket(world, 0, -10, -8.6, { r: 6.5, h: 8 });
  createAirPocket(world, 0, topY + 4.1, -28.5, { r: 5.4, h: 6 });
  // Tide Mechanism
  const tide = createPuzzle(world, { id: 'tide_mechanism', style: 'symbols', x: 0, z: -13, y: heightAt(0, -13), devices: arc3([2, 1, 1], ['Tide Valve I', 'Tide Valve II', 'Tide Valve III']), event: 'solve_tide', title: 'Tide Mechanism', hint: 'Three valves remember the tide: third shell, second shell, second shell.', color: 0x7ff0d8, mat: coralStone, trimMat: coralTrim });
  createFragment(world, 5.0, tZ - 4.6, topY + 1.75, 'Coral Fragment', { mat: coralStone, color: 0x7ff0d8 });
  createGateway(world, { x: 0, z: tZ - 5.5, baseY: topY, next: 'lab', label: 'Enter the Abyssal Facility', mat: coralStone, trimMat: coralTrim, colorA: 0x6fe6d8, colorB: 0xf0c878, radius: 3.2 });
  world.zones.push({ id: 'reach_ruins', x: 0, z: -6, r: 8, event: 'reach_ruins' });
  // Side cache in the reef garden
  createChest(world, -22, 12, heightAt(-22, 12) + 0.08, 'Survey Probe Cache', { prompt: 'Recover the survey probe cache', sideEvent: 'side_cache', color: 0x9fe9ff, rot: 0.5, alloy: 3 });
  createAirPocket(world, -22, 12, heightAt(-22, 12) + 2.6, { r: 4.4, h: 5 });
  const probe = new THREE.Group(); probe.position.set(-20.3, heightAt(-20.3, 13.4) + 0.2, 13.4); const pm = materials.get('metal'); const pglass = materials.get('glass');
  const pb = new THREE.Mesh(new THREE.SphereGeometry(0.75, 18, 12), pm); pb.scale.y = 0.72; pb.castShadow = true; probe.add(pb); const pg = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 10), pglass); pg.position.set(0, 0.08, 0.4); probe.add(pg); world.group.add(probe);

  game.enemyController.spawn(world, 'usv', -6, 2, [[-6, 2], [6, 0], [8, -10], [-7, -12]], { id: 'k_usv_1' });
  game.enemyController.spawn(world, 'usv', 7, -9, [[7, -9], [7, -24], [-7, -24], [-7, -10]], { id: 'k_usv_2' });
  game.enemyController.spawn(world, 'usv', 0, -40, [[-7, -39], [7, -39], [7, -46], [-7, -46]], { id: 'k_usv_3' });
  return world;
}

// ===========================================================================
// 08 — ABYSSAL RESEARCH FACILITY
// ===========================================================================
function labRoom(world, materials, opts) {
  const { x, z, w, d, h = 5.8, doors = ['south', 'north'], floorY: explicitFloor = null, name = 'MODULE' } = opts;
  const floorY = explicitFloor ?? world.heightAt(x, z) + 1.15; const metal = materials.get('labPanel'); const dark = materials.get('darkMetal'); const glass = materials.get('glass'); const rust = materials.get('rustMetal'); const g = new THREE.Group(); world.group.add(g);
  const slab = new THREE.Mesh(new RoundedBoxGeometry(w + 1.2, 0.55, d + 1.2, 2, 0.08), dark); slab.position.set(x, floorY - 0.275, z); slab.castShadow = true; slab.receiveShadow = true; g.add(slab);
  world.addPlatform({ x, z, w: w + 1.2, d: d + 1.2, y: floorY });
  // Floor grating inside the room
  const grate = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, d - 0.4), materials.get('labFloor')); grate.rotation.x = -Math.PI / 2; grate.position.set(x, floorY + 0.012, z); grate.receiveShadow = true; g.add(grate);
  const roof = new THREE.Mesh(new RoundedBoxGeometry(w + 1.4, 0.46, d + 1.4, 2, 0.08), metal); roof.position.set(x, floorY + h + 0.24, z); roof.castShadow = true; roof.receiveShadow = true; g.add(roof); world.cameraObstacles.push(roof);
  const frame = (fx, fy, fz, fw, fh, fd) => { const m = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fd), dark); m.position.set(fx, fy, fz); m.castShadow = true; g.add(m); };
  // Perimeter frame beams
  for (const sx of [-1, 1]) { frame(x + sx * (w / 2), floorY + h / 2, z, 0.42, h, 0.42); frame(x + sx * (w / 2), floorY + 0.16, z, 0.5, 0.3, d + 0.4); frame(x + sx * (w / 2), floorY + h, z, 0.5, 0.3, d + 0.4); for (let i = -1; i <= 1; i++) frame(x + sx * (w / 2), floorY + h / 2, z + i * d / 3.2, 0.34, h, 0.34); }
  for (const sz of [-1, 0, 1]) frame(x, floorY + 0.16, z + sz * d / 2, w + 0.4, 0.3, 0.44);
  // Walls and doorways
  const wallSide = (side) => {
    const isZ = side === 'south' || side === 'north'; const hasDoor = doors.includes(side); const length = isZ ? w : d; const pos = side === 'south' ? z + d / 2 : side === 'north' ? z - d / 2 : side === 'west' ? x - w / 2 : x + w / 2;
    const doorW = 3.2; const segL = hasDoor ? (length - doorW) / 2 : length;
    const segs = hasDoor ? [[-(doorW / 2 + segL / 2), segL], [doorW / 2 + segL / 2, segL]] : [[0, length]];
    for (const [off, len] of segs) {
      if (len <= 0.05) continue; const cx = isZ ? x + off : pos, cz = isZ ? pos : z + off;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(isZ ? len : 0.16, h, isZ ? 0.16 : len), glass); panel.position.set(cx, floorY + h / 2, cz); g.add(panel);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(isZ ? len : 0.26, 0.5, isZ ? 0.26 : len), metal); sill.position.set(cx, floorY + 0.25, cz); g.add(sill);
      const head = new THREE.Mesh(new THREE.BoxGeometry(isZ ? len : 0.26, 0.34, isZ ? 0.26 : len), metal); head.position.set(cx, floorY + h - 0.17, cz); g.add(head);
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(isZ ? 0.24 : 0.3, h, isZ ? 0.3 : 0.24), dark); p1.position.set(isZ ? cx - (off < 0 ? len / 2 : -len / 2) * 0 : cx, floorY + h / 2, cz); g.add(p1);
      world.addBoxCollider({ x: cx, z: cz, w: isZ ? len : 0.3, d: isZ ? 0.3 : len, minY: floorY, maxY: floorY + h });
    }
    if (hasDoor) { for (const sx of isZ ? [-1, 1] : [0]) { const fx = isZ ? x + sx * (doorW / 2 + 0.15) : pos, fz = isZ ? pos : z + sx * (doorW / 2 + 0.15); frame(fx, floorY + h / 2, fz, isZ ? 0.34 : 0.46, h, isZ ? 0.46 : 0.34); } const head = new THREE.Mesh(new RoundedBoxGeometry(isZ ? doorW + 0.7 : 0.42, 0.36, isZ ? 0.42 : doorW + 0.7, 2, 0.05), dark); head.position.set(isZ ? x : pos, floorY + h - 0.18, isZ ? pos : z); g.add(head); const stripe = new THREE.Mesh(new THREE.PlaneGeometry(isZ ? doorW + 0.3 : 0.34, 0.28), new THREE.MeshBasicMaterial({ map: hazardTex(), toneMapped: false })); stripe.position.set(isZ ? x : pos - (side === 'west' ? 0.02 : side === 'east' ? 0.02 : 0), floorY + h - 0.5, isZ ? (side === 'south' ? pos + 0.23 : pos - 0.23) : z); if (!isZ) stripe.rotation.y = Math.PI / 2; g.add(stripe); }
  };
  wallSide('south'); wallSide('north'); wallSide('west'); wallSide('east');
  // Ceiling light bars and emergency lamp
  const lights = [];
  for (const lx of w > 12 ? [-w / 4, w / 4] : [0]) {
    const panelMat = new THREE.MeshStandardMaterial({ color: 0xd8f6f3, emissive: 0x9fe8e0, emissiveIntensity: 1.4, roughness: 0.4 }); const panel = new THREE.Mesh(new THREE.BoxGeometry(Math.min(5.2, w * 0.36), 0.1, 0.55), panelMat); panel.position.set(x + lx, floorY + h - 0.18, z); g.add(panel);
    const pl = new THREE.PointLight(0xbfeee8, 13, Math.max(w, d) * 1.9, 2); pl.position.set(x + lx, floorY + h - 0.8, z); g.add(pl); lights.push({ light: pl, mat: panelMat });
  }
  const em = new THREE.PointLight(0xff5a48, 4, 14, 2); em.position.set(x + w / 2 - 1.2, floorY + h - 1.0, z - d / 2 + 1.2); g.add(em); world.emergencyLights.push(em);
  return { floorY, lights, center: V3(x, floorY, z), name };
}
function hazardTex() { return hazardTex.t || (hazardTex.t = makeHazardTexture()); }

function createTube(world, materials, x, z1, z2, floorY) {
  const len = Math.abs(z2 - z1), zc = (z1 + z2) / 2, yc = floorY + 2.6; const glass = materials.get('glass'), dark = materials.get('darkMetal');
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, len, 24, 1, true), glass); tube.rotation.x = Math.PI / 2; tube.position.set(x, yc, zc); tube.renderOrder = 1; world.group.add(tube);
  for (let i = 0; i <= 4; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(2.52, 0.16, 8, 32), dark); rib.position.set(x, yc, z1 + (z2 - z1) * i / 4); rib.castShadow = true; world.group.add(rib); }
  const floor = new THREE.Mesh(new RoundedBoxGeometry(2.9, 0.22, len, 2, 0.05), materials.get('labFloor')); floor.position.set(x, floorY + 0.02, zc); floor.receiveShadow = true; world.group.add(floor);
  for (const sx of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, len), dark); rail.position.set(x + sx * 2.34, yc - 1.5, zc); world.group.add(rail); }
  const stripMat = new THREE.MeshStandardMaterial({ color: 0xbff4ef, emissive: 0x7ee6dd, emissiveIntensity: 1.2, roughness: 0.4 }); for (let i = 0; i < 4; i++) { const strip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 1.8), stripMat); strip.position.set(x, yc + 2.15, z1 + (z2 - z1) * (0.15 + 0.23 * i)); world.group.add(strip); }
  const l = new THREE.PointLight(0x9fe8e2, 6, 16, 2); l.position.set(x, yc + 0.8, zc); world.group.add(l); world.tubeLights.push(l);
}

function createConsole(world, materials, x, z, y, { rot = 0, title = 'AETHERIAN OS', lines = [], accent = '#6ee7d6', prompt = null, onUse = null, id = null, w = 1.9 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; world.group.add(g); const dark = materials.get('darkMetal'), metal = materials.get('labPanel');
  const desk = new THREE.Mesh(new RoundedBoxGeometry(w, 0.9, 0.75, 2, 0.06), dark); desk.position.y = 0.45; desk.castShadow = true; desk.receiveShadow = true; g.add(desk);
  const top = new THREE.Mesh(new RoundedBoxGeometry(w + 0.16, 0.1, 0.92, 2, 0.04), metal); top.position.y = 0.95; g.add(top);
  const scr = makeScreenTexture(title, accent); scr.draw(lines, 'STANDBY');
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.78, w * 0.47), new THREE.MeshBasicMaterial({ map: scr.texture, toneMapped: false })); screen.position.set(0, 1.38, 0.06); screen.rotation.x = -0.16; g.add(screen);
  const back = new THREE.Mesh(new RoundedBoxGeometry(w * 0.86, w * 0.54, 0.12, 2, 0.04), dark); back.position.set(0, 1.37, -0.03); back.rotation.x = -0.16; g.add(back);
  const glow = new THREE.PointLight(new THREE.Color(accent), 1.6, 5, 2); glow.position.set(0, 1.4, 0.5); g.add(glow);
  world.addCircleCollider({ x, z, r: 0.75, minY: y, maxY: y + 1.9, blocksSight: false });
  let it = null;
  if (prompt && onUse) {
    const wp = new THREE.Vector3(x + Math.sin(rot) * 1.05, y + 1.15, z + Math.cos(rot) * 1.05);
    it = addInteractable(world, { id: id || `console_${world.id}_${Math.round(x)}`, position: wp, radius: 2.8, prompt, handler: (src) => { if (src === 'clone') return; if (onUse) onUse({ it, screen, scr }); } });
  }
  return { group: g, screen, scr, interactable: it };
}

export function buildLab(ctx) {
  const { game, materials } = ctx; const world = createWorldBase(ctx, { underwater: true, waterLevel: 0, footstepSurface: 'stone', bounds: 104, exposure: 0.98 });
  world.emergencyLights = []; world.tubeLights = []; world.powerLevel = 0; world.powerOn = false;
  const sites = [[0, 54, 13, -19.0], [0, 42, 12, -19.2], [0, 30, 12, -19.2], [0, 14, 20, -19.2], [0, -2, 10, -19.2], [0, -14, 15, -19.2], [14, -27, 11, -19.2], [0, -40, 11, -19.2]];
  const heightAt = (x, z) => { let h = -19.6 + (fbm(x * 0.04 + 4, z * 0.04 + 2, 91, 4) - 0.5) * 4.6 + (fbm(x * 0.1, z * 0.1, 19, 2) - 0.5) * 0.9; return flat(h, x, z, sites); };
  world.heightAt = heightAt;
  applyEnvironment(world, { fogColor: 0x061f2b, fogDensity: 0.031, background: 0x02121a, env: ctx.assets.getEnv('day'), exposure: 0.98,
    hemi: { sky: 0x3d8a9a, ground: 0x02080c, intensity: 0.45 }, sun: { color: 0x8fd0df, intensity: 1.15, x: 12, y: 48, z: 16 }, fill: { color: 0x1e6178, intensity: 0.22, x: -24, y: 10, z: -22 }, ambient: { color: 0x16414e, intensity: 0.32 } });
  const gm = materials.pbr('rock_ground_02', { repeat: [20, 20], roughness: 0.86, normalScale: 1.2 }); gm.vertexColors = true;
  createTerrain(world, { material: gm, segments: 136, size: 292, colorFn: (x, z, y, c) => { const n = fbm(x * 0.06, z * 0.06, 9, 2); c.setRGB(lerp(0.28, 0.46, n), lerp(0.34, 0.5, n), lerp(0.42, 0.6, n)); } });
  addWater(world, { width: 400, depth: 400, y: 0, shallow: 0x2b6a78, deep: 0x021018, murky: 0.55 });
  addGodRays(world, { count: 4, surfaceY: 0, depth: 32, area: 90, color: 0x8fdfe8, opacity: 0.05, centerZ: -2 });
  world.addParticles('plankton', { count: 520, area: 42, height: 28, center: V3(0, -12, -2), size: 0.05, opacity: 0.52 });
  world.addParticles('bubbles', { count: 110, area: 34, height: 28, center: V3(0, -10, 0) });
  world.spawnPoint.set(0, heightAt(0, 55) + 2.15, 55); world.spawnYaw = 0;
  createRockScatter(world, { name: 'boulder_01', count: 12, targetHeight: 4.0, area: 220, center: [0, -8], seed: 94, yOffset: -0.3, avoid: (x, z) => Math.abs(x) < 13 && z > -50 && z < 58, collider: false });
  createCoralGarden(world, { count: 26, area: 112, center: [0, -5], seed: 95, height: 0.9, avoid: (x, z) => Math.abs(x) < 10 && z > -48 && z < 58, palette: [0x7d8fb8, 0x6f9fa6, 0xb07a9e, 0x8d9a86] });

  const entry = labRoom(world, materials, { x: 0, z: 42, w: 10, d: 9, doors: ['south', 'north'], name: 'ENTRY HUB' });
  const hall = labRoom(world, materials, { x: 0, z: 14, w: 22, d: 18, doors: ['south', 'north'], name: 'RESEARCH HALL' });
  const control = labRoom(world, materials, { x: 0, z: -14, w: 13, d: 11, doors: ['south'], name: 'CONTROL ROOM' });
  const gen = labRoom(world, materials, { x: 14, z: -27, w: 10, d: 9, doors: ['south'], name: 'GENERATOR' });
  createTube(world, materials, 0, entry.center.z - 4.5, hall.center.z + 9, entry.floorY);
  createTube(world, materials, 0, hall.center.z - 9, control.center.z + 5.5, entry.floorY);
  // External cable conduit from control room to the generator building
  const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 15, 12), materials.get('rustMetal')); conduit.position.set(8.4, entry.floorY + 0.75, -20.5); conduit.rotation.z = Math.PI / 2; conduit.rotation.y = -0.55; world.group.add(conduit);
  createConsole(world, materials, -8.9, 42, entry.floorY, { rot: Math.PI / 2, title: 'ABYSSAL FACILITY // ENTRY', lines: ['> PRESSURE: 412 bar', '> QUARANTINE: ACTIVE', '> SECURITY: 3 UNITS ONLINE', '! POWER GRID OFFLINE', '> GENERATOR: EAST SERVICE DECK'], accent: '#6ee7d6' });
  // Consoles along the hall aisles
  for (const [x, z, rot, title, lines] of [[-9.2, 20.2, Math.PI / 2, 'MERIDIAN TRIAL 01', ['> TEMPORAL DISPLACEMENT: 0.4%', '> OBSERVED ENTITY: GROWING', '> REVERSALS: 12', '! ENTITY FOLLOWS EVERY REWIND']], [-9.2, 10.2, Math.PI / 2, 'PERSONNEL', ['> VOSS, E. — LEAD', '> CHEN, M. — SURVEY LIAISON', '> STATUS: MISSING', '> EVACUATION: DENIED']], [9.2, 20.0, -Math.PI / 2, 'POWER GRID', ['> MAIN BUS: OFFLINE', '> GENERATOR: SERVICE DECK EAST', '> ELEVATOR: LOCKED', '> MANUAL RESTART REQUIRED']], [9.2, 9.8, -Math.PI / 2, 'CONTAINMENT', ['> SECURITY CIPHER: 4 KEYS', '> HALL TERMINAL: ACTIVE', '> GUARD UNITS: 2', '! LETHAL FORCE AUTHORISED']]]) createConsole(world, materials, x, z, hall.floorY, { rot, title, lines, accent: '#6ee7d6' });
  // Security cipher puzzle in the hall
  createPuzzle(world, { id: 'security_cipher', style: 'cipher', x: 0, z: 14, y: hall.floorY, flatY: hall.floorY, devices: [{ dx: -5.5, dz: 0.3, options: 4, target: 2, label: 'Cipher Key A' }, { dx: -2.2, dz: -5.4, options: 4, target: 1, label: 'Cipher Key B' }, { dx: 2.2, dz: -5.4, options: 4, target: 3, label: 'Cipher Key C' }, { dx: 5.5, dz: 0.3, options: 4, target: 0, label: 'Cipher Key D' }], event: 'hack_security', title: 'Security Cipher', hint: 'The cipher reads: third key, second key, fourth key, first key.', color: 0x6fe6d8, mat: materials.get('labPanel'), trimMat: materials.get('darkMetal'), cloneAllowed: true });
  createAirPocket(world, 0, 23.6, hall.floorY + 2.4, { r: 4.2, h: 4.5 });
  // Control room
  createConsole(world, materials, 0, -18.3, control.floorY, { rot: 0, title: 'MERIDIAN // CONTROL', lines: ['> OBJECTIVE: REWIND THE FALL', '> RESULT: CATASTROPHE FOLLOWS', '> CONTAINMENT: FAILED', '> VOSS: “STOP TRYING TO UNDO IT.”'], accent: '#f0d49b', prompt: 'Read the Meridian control terminal', id: 'meridian_terminal', onUse: () => { game.audio.play('interact'); game.toast('MERIDIAN CONTROL', 'The Core was built to hold a moment still. Every attempt to reverse the fall carried the disaster forward.', 'info'); } });
  createLore(world, -4.4, -17.0, control.floorY + 0.03, 'lore_lab', { side: true, mat: materials.get('labPanel'), trimMat: materials.get('darkMetal'), prompt: 'Play Dr. Voss’s private recording', accent: '#6ee7d6' });
  createFragment(world, 4.1, -16.6, control.floorY + 1.75, 'Research Fragment', { mat: materials.get('labPanel'), color: 0x6fe6d8, radius: 3.2 });
  // Generator
  const gx = 14, gz = -27, gy = gen.floorY; const genGroup = new THREE.Group(); genGroup.position.set(gx, gy, gz); world.group.add(genGroup); const dark = materials.get('darkMetal'), gold = materials.get('goldMetal');
  const genBase = new THREE.Mesh(new RoundedBoxGeometry(4.2, 1.1, 2.6, 2, 0.08), dark); genBase.position.y = 0.55; genBase.castShadow = true; genGroup.add(genBase);
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x6fe6d8, emissive: 0x6fe6d8, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.4 });
  for (const ox of [-1.35, 0, 1.35]) { const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.7, 16), coreMat); coil.position.set(ox, 1.95, 0); coil.castShadow = true; genGroup.add(coil); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.08, 8, 24), gold); ring.rotation.x = Math.PI / 2; ring.position.set(ox, 2.15, 0); genGroup.add(ring); }
  const rotor = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.12, 10, 32), gold); rotor.position.set(0, 3.2, 0); rotor.rotation.x = Math.PI / 2; genGroup.add(rotor);
  const genLight = new THREE.PointLight(0x6fe6d8, 1.5, 18, 2); genLight.position.set(0, 3.0, 0); genGroup.add(genLight);
  world.addCircleCollider({ x: gx, z: gz, r: 2.0, minY: gy, maxY: gy + 3.2, blocksSight: false });
  addInteractable(world, { id: 'generator', position: new THREE.Vector3(gx, gy + 1.3, gz + 2.0), radius: 3.4, prompt: 'Restart the facility generator', handler: (src) => { if (src === 'clone' || world.powerOn) return; world.powerOn = true; game.audio.play('lever'); game.audio.play('door'); game.cameraController.shake = 0.22; game.chronoFX.burst(V3(gx, gy + 2, gz), 0x7feeff, 40, 4.5, 0.14); game.toast('POWER RESTORED', 'The facility wakes. Emergency lights are switching over.', 'good'); game.emitEvent('restore_power'); } });
  world.addUpdater((dt, t) => { world.powerLevel += ((world.powerOn ? 1 : 0) - world.powerLevel) * Math.min(1, dt * 1.5); const p = world.powerLevel; coreMat.emissiveIntensity = 0.3 + p * (2.0 + Math.sin(t * 4) * 0.4); genLight.intensity = 1 + p * 14; rotor.rotation.z += dt * (0.3 + p * 3.2); world.emergencyLights.forEach((l, i) => l.intensity = 4 * (1 - p * 0.75) * (0.7 + Math.sin(t * 3 + i) * 0.3)); for (const room of [hall, entry, control]) for (const { light, mat } of room.lights) { light.intensity = 3.5 + p * 11; mat.emissiveIntensity = 0.35 + p * 1.25; } world.tubeLights.forEach((l) => { l.intensity = 2 + p * 5; }); });
  // Elevator / trench gateway
  const ex = 0, ez = -40, ey = heightAt(0, -40) + 1.2; world.addPlatform({ x: ex, z: ez, w: 9, d: 9, y: ey });
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 6.0, 0.9, 12), dark); dais.position.set(ex, ey - 0.45, ez); dais.castShadow = true; dais.receiveShadow = true; world.group.add(dais);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const post = new THREE.Mesh(new RoundedBoxGeometry(0.7, 11, 0.7, 2, 0.08), materials.get('labPanel')); post.position.set(ex + sx * 5.0, ey + 5.4, ez + sz * 2.4); post.castShadow = true; world.group.add(post); const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 7.5, 0.12), coreMat); strip.position.set(ex + sx * 4.62, ey + 5.2, ez + sz * 2.03); world.group.add(strip); }
  const topBeam = new THREE.Mesh(new RoundedBoxGeometry(11.2, 0.9, 5.8, 2, 0.1), materials.get('labPanel')); topBeam.position.set(ex, ey + 10.85, ez); topBeam.castShadow = true; world.group.add(topBeam);
  const warn = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.6), new THREE.MeshBasicMaterial({ map: hazardTex(), toneMapped: false })); warn.position.set(ex, ey + 10.3, ez + 2.92); world.group.add(warn);
  createGateway(world, { x: ex, z: ez - 0.4, baseY: ey, next: 'drowned', label: 'Unlock the Trench Elevator', mat: materials.get('labPanel'), trimMat: materials.get('darkMetal'), colorA: 0x6fe6d8, colorB: 0xf0c878, radius: 3.1 });
  createAirPocket(world, 0, -34.4, ey + 3.2, { r: 4.4, h: 4.5 });

  game.enemyController.spawn(world, 'usv', -7.5, 52, [[-7.5, 52], [7.5, 50], [8.5, 30], [-8.5, 28]], { id: 'l_usv_1' });
  game.enemyController.spawn(world, 'usv', -7.2, 9.5, [[-7.2, 9.5], [-7.2, 19.5], [7.2, 19.5], [7.2, 9.5]], { id: 'l_usv_2' });
  game.enemyController.spawn(world, 'usv', 0, -31.5, [[-6, -33], [6, -35], [10, -29], [-4, -28]], { id: 'l_usv_3' });
  return world;
}

// ===========================================================================
// 09 — THE DROWNED KINGDOM
// ===========================================================================
export function buildDrowned(ctx) {
  const { game, materials } = ctx; const world = createWorldBase(ctx, { underwater: true, waterLevel: 0, footstepSurface: 'sand', bounds: 126, exposure: 1.08 });
  const sites = [[0, 50, 15, -27.4], [0, -13, 21, -27.0], [0, -44, 26, -27.0], [-24, -28, 14, -27.5], [22, -18, 11, -27.4], [-22, 16, 12, -27.6]];
  const heightAt = (x, z) => { let h = -28.6 + (fbm(x * 0.03 + 9, z * 0.03 + 6, 101, 4) - 0.5) * 6.8 + (fbm(x * 0.08, z * 0.08, 27, 3) - 0.5) * 1.8; const trench = 1 - smoothstep(34, 52, Math.abs(z + 44)); h -= trench * 2.4; return flat(h, x, z, sites); };
  world.heightAt = heightAt;
  applyEnvironment(world, { fogColor: 0x061f38, fogDensity: 0.0235, background: 0x041525, env: ctx.assets.getEnv('day'), exposure: 1.08,
    hemi: { sky: 0x4c9bc4, ground: 0x03101c, intensity: 0.72 }, sun: { color: 0x9bdcff, intensity: 1.85, x: 10, y: 52, z: 8 }, fill: { color: 0x2a679a, intensity: 0.5, x: -24, y: 12, z: -24 }, ambient: { color: 0x123a58, intensity: 0.34 } });
  const gm = materials.pbr('rock_ground_02', { repeat: [22, 22], color: 0x7c93a6, roughness: 0.82, normalScale: 1.28 }); gm.vertexColors = true;
  createTerrain(world, { material: gm, segments: 144, size: 330, colorFn: (x, z, y, c) => { const n = fbm(x * 0.05, z * 0.05, 18, 2); const deep = clamp((-y - 26) / 6, 0, 1); c.setRGB(lerp(0.5, 0.76, n) * (1 - deep * 0.22), lerp(0.62, 0.84, n) * (1 - deep * 0.15), lerp(0.8, 0.96, n)); } });
  addWater(world, { width: 440, depth: 440, y: 0, shallow: 0x6fc3de, deep: 0x031b33, murky: 0.2 });
  addGodRays(world, { count: 16, surfaceY: 0, depth: 36, area: 100, color: 0xa8dcff, opacity: 0.12, centerZ: -22 });
  world.addParticles('plankton', { count: 950, area: 48, height: 32, center: V3(0, -14, -12), color: 0x9fd8ff, size: 0.055, opacity: 0.55 });
  world.addParticles('bubbles', { count: 170, area: 38, height: 32, center: V3(0, -12, -10), color: 0xc9eaff });
  world.spawnPoint.set(0, heightAt(0, 51) + 2.2, 51); world.spawnYaw = 0;

  const dStone = materials.pbr('sandstone_blocks_05', { repeat: [2.7, 2.5], color: 0x7f9fa2, roughness: 0.7, normalScale: 1.3 });
  const dTrim = materials.pbr('coral_ground_02', { repeat: [1.5, 1.5], color: 0xc1cfc5, roughness: 0.72, normalScale: 1.2 });
  const gold = materials.get('goldMetal');
  const avoid = (x, z) => (Math.abs(x) < 6 && z > -34 && z < 56) || Math.hypot(x, z + 13) < 9.5 || Math.hypot(x, z + 44) < 24 || Math.hypot(x - 22, z + 18) < 6 || Math.hypot(x + 24, z + 28) < 9 || Math.hypot(x + 22, z - 16) < 6;
  createCoralGarden(world, { count: 124, area: 270, center: [0, -8], seed: 111, height: 1.35, avoid, palette: [0xd46b8f, 0x5bc9c8, 0x9d7ce8, 0xe0b85a, 0xd86b5e, 0x6fd3e8, 0xbb78c9] });
  createCoralGarden(world, { count: 40, area: 62, center: [24, -24], seed: 113, height: 1.4, avoid, palette: [0x7c9be8, 0x58c5c9, 0xe6a45c, 0xd06c9a] });
  createKelpField(world, { count: 52, area: 230, center: [16, -14], seed: 115, height: 11, avoid });
  createRockScatter(world, { name: 'boulder_01', count: 14, targetHeight: 5.0, area: 260, center: [0, -6], seed: 112, avoid, collider: true, yOffset: -0.4 });
  createFishSchool(world, { count: 48, center: [-12, -8], radius: 12, height: 6, seed: 121, colors: [0xf2b24c, 0xe36b5c, 0x6ad3e8, 0xe8d5a8], speed: 0.28 });
  createFishSchool(world, { count: 34, center: [15, -32], radius: 10, height: 7.5, seed: 122, colors: [0x78b8e8, 0x9ce0d0, 0xf0a66a, 0xcad8e8], speed: 0.33, size: 0.86 });
  createFishSchool(world, { count: 28, center: [-22, -26], radius: 8, height: 6, seed: 123, colors: [0xe86f9a, 0x6cd6d2, 0xf2d06b], speed: 0.38, size: 0.76 });

  // Processional columns and ruined bridges
  for (const sx of [-14.5, 14.5]) for (let i = 0; i < 5; i++) { const cz = 30 - i * 9.5; const broken = (i + (sx > 0 ? 2 : 1)) % 4 === 0; createColumn(world, sx, cz, heightAt(sx, cz), broken ? 5.5 : 12.5, 0.95, dStone, { trimMat: dTrim, broken, collide: true, baseMat: dTrim }); }
  // Collapsed bridge spans on both sides of the plaza
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const bx = s * (23 + i * 4.2), bz = 4.5 - i * 1.2; const slab = new THREE.Mesh(new RoundedBoxGeometry(4.4, 0.6, 4.4, 2, 0.08), dStone); slab.position.set(bx, heightAt(bx, bz) + 1.6 + i * 0.35, bz); slab.rotation.set(0.1 * i, 0.2 * i, s * 0.18); slab.castShadow = true; slab.receiveShadow = true; world.group.add(slab); }
  // Colossal statues
  for (const s of [-1, 1]) createStatue(world, { x: s * 11.6, z: -28.6, baseY: heightAt(s * 11.6, -28.6), height: 14.2, mat: dStone, trimMat: dTrim, rot: 0, orbColor: 0x7fe9ff });
  // Palace
  const tZ = -44, topY = heightAt(0, -44) + 2.45;
  createTemple(world, { x: 0, z: tZ, topY, w: 34, d: 20, h: 17, mat: dStone, trimMat: dTrim, stairsFrom: heightAt(0, -33.95), stairWidth: 11.0 });
  for (const sx of [-8.4, 8.4]) for (const cz of [-26, -3, 6]) createCrystalCluster(world, sx, cz, heightAt(sx, cz) - 0.1, { color: 0x7fe9ff, height: 3.4, count: 6, seed: Math.round(sx * 3 + cz), light: true });
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(2.2, 1), new THREE.MeshStandardMaterial({ color: 0x8feaff, emissive: 0x59d8ef, emissiveIntensity: 1.7, roughness: 0.15, metalness: 0.35 })); crest.position.set(0, topY + 17 + 4.3, tZ); crest.scale.y = 1.3; world.group.add(crest); const crestLight = new THREE.PointLight(0x8fe6ff, 16, 40, 2); crestLight.position.copy(crest.position); world.group.add(crestLight);
  world.addUpdater((dt, t) => { crest.rotation.y += dt * 0.35; crest.position.y = topY + 17 + 4.5 + Math.sin(t * 0.9) * 0.35; crestLight.intensity = 14 + Math.sin(t * 2) * 3; });
  // Abyss Rings puzzle on the plaza
  const abyss = createPuzzle(world, { id: 'abyss_rings', style: 'rings', x: 0, z: -13, y: heightAt(0, -13), devices: arc3([0, 2, 1], ['Abyss Ring I', 'Abyss Ring II', 'Abyss Ring III']), event: 'solve_abyss', title: 'Abyss Rings', hint: 'The three rings turn back: first mark, third mark, second mark.', color: 0x7fe9ff, mat: dStone, trimMat: dTrim, cloneAllowed: true });
  // Boss awakens when the rings align
  const boss = game.enemyController.spawn(world, 'prime', 0, -24.5, [[0, -24.5]], { id: 'prime_guardian' }); boss.active = false; boss.mesh.visible = false;
  world.activateBoss = () => { if (boss.active) return; boss.active = true; boss.mesh.visible = true; boss.state = 'PATROL'; boss.detection = 0.55; boss.home.set(0, heightAt(0, -24.5) + boss.cfg.hover, -24.5); game.audio.play('boss'); game.cameraController.shake = 0.45; game.chronoFX.pulse(boss.home.clone(), 14, 0x7fe9ff); game.toast('THE PRIME GUARDIAN AWAKENS', 'It has waited four thousand years for someone to open the rings.', 'info'); };
  abyss.onBoss = world.activateBoss;
  // Wrap the solved state: createPuzzle calls onSolve synchronously when solved, so register through its core update.
  world.addUpdater(() => { if (abyss.solved && world.activateBoss) world.activateBoss(); });
  createAirPocket(world, 0, -7, heightAt(0, -7) + 3.6, { r: 6.2, h: 7 });
  createAirPocket(world, 0, topY + 4.2, tZ - 1, { r: 5.4, h: 6 });
  world.zones.push({ id: 'reach_palace', x: 0, z: -23.2, r: 6, event: 'reach_palace' });
  createAirPocket(world, 0, topY + 3.6, -40, { r: 4.0, h: 5 });
  createFragment(world, 8.3, tZ - 6.6, topY + 1.75, 'Origin Key', { mat: dStone, color: 0xffe1a0, radius: 3.4 });
  createGateway(world, { x: 0, z: tZ - 8.7, baseY: topY, next: null, label: 'Enter the Origin Chamber', mat: dStone, trimMat: gold, colorA: 0x8fe6ff, colorB: 0xf4d08a, radius: 3.7, id: 'gateway_drowned' });
  // Optional royal record and treasury in the western district
  createLore(world, -24, -29, heightAt(-24, -29) + 0.04, 'lore_drowned', { side: true, mat: dStone, trimMat: dTrim, prompt: 'Recover the last royal record', accent: '#a9e6ff' });
  createAirPocket(world, -24, -29, heightAt(-24, -29) + 3.2, { r: 5.2, h: 6 });
  createChest(world, 22, -18, heightAt(22, -18) + 0.08, 'Royal Treasury', { prompt: 'Open the sealed royal treasury', sideEvent: 'side_cache', color: 0xffdc9a, rot: -0.4, alloy: 4 });
  for (const [x, z, h, seed, col] of [[-18, 12, 4.5, 131, 0x7fe9ff], [18, 8, 4.0, 132, 0x8fbcff], [-28, -14, 3.6, 133, 0x7fe9ff], [30, -30, 5.2, 134, 0x9fe6ff]]) createCrystalCluster(world, x, z, heightAt(x, z) - 0.1, { color: col, height: h, count: 7, seed, collider: true });

  game.enemyController.spawn(world, 'usv', -8, 2, [[-8, 2], [8, 0], [8, -18], [-8, -18]], { id: 'w_usv_1' });
  game.enemyController.spawn(world, 'usv', 8, -2, [[8, -2], [-8, -3], [-8, -20], [8, -19]], { id: 'w_usv_2' });
  game.enemyController.spawn(world, 'usv', -6, -34, [[-6, -34], [6, -34], [7, -40], [-7, -40]], { id: 'w_usv_3' });
  return world;
}
