import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EXPLORATION } from '../data/exploration.js';
import { addInteractable, createFishSchool } from './common.js';
import {
  createMonolithMatch, createGearMachine, createSoundSequence, createPressurePlates, createConduitCircuit,
  createMirrorBeam, createHiddenPassage, createLiftPlatform, createBarrier, createEchoGate, createClimbFace,
  glowSprite,
} from './puzzles.js';
import { createArch, createRuinWall, createMural, createBridge, createFallenLog, createTomb, createVillage, createOldCamp, createShrine, createStatueRow } from './ruins.js';
import { createWildlife } from './wildlife.js';
import { expandWilds } from './wilds.js';

// ---------------------------------------------------------------------------
// Site helpers: find a free patch of ground away from existing colliders.
// ---------------------------------------------------------------------------
function isFree(world, x, z, r) {
  const lim = world.bounds - 7;
  if (Math.abs(x) > lim || Math.abs(z) > lim) return false;
  if (!world.underwater && world.waterLevel !== null && world.waterLevel !== undefined && world.heightAt(x, z) < world.waterLevel + 0.5) return false;
  const cols = world.colliders;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c.type === 'circle') { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < (c.r + r) * (c.r + r)) return false; }
    else { const qx = Math.max(c.minX, Math.min(x, c.maxX)), qz = Math.max(c.minZ, Math.min(z, c.maxZ)); const dx = x - qx, dz = z - qz; if (dx * dx + dz * dz < r * r) return false; }
  }
  return true;
}

function makeSite(world) {
  const taken = [];
  return function site(cx, cz, r = 6) {
    for (let ring = 0; ring <= 7; ring++) {
      const n = ring === 0 ? 1 : 12;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.4;
        const x = Math.round(cx + Math.cos(a) * ring * 6), z = Math.round(cz + Math.sin(a) * ring * 6);
        if (!isFree(world, x, z, r + 1)) continue;
        if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < 12.5)) continue;
        taken.push({ x, z, r }); return { x, z };
      }
    }
    return { x: cx, z: cz };
  };
}

const addFlow = (world, sites, cb) => { for (const s of sites) cb(world, s); };

// Climb-face overlook with a chest. Returns nothing; chest reward uses the existing cache item.
function overlook(world, site, { mat, trim, id, item = 'Ancient Alloy', alloy = 2, prompt = 'Open the overlook cache' }) {
  const p = site(0, 0, 6); const baseY = world.heightAt(p.x, p.z); const topY = baseY + 4.2;
  createClimbFace(world, { id, x: p.x, z: p.z, baseY, topY, mat, wallW: 4.6, wallD: 1.0 });
  const c = world.game.materials.get('wood'); const gold = world.game.materials.get('goldMetal');
  const g = new THREE.Group(); g.position.set(p.x + 0.9, topY, p.z - 1.7); world.group.add(g);
  const box = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.6, 0.78, 2, 0.06), c); box.position.y = 0.3; box.castShadow = true; g.add(box);
  for (const sx of [-0.42, 0.42]) { const band = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.64, 0.82, 2, 0.03), gold); band.position.set(sx, 0.32, 0); g.add(band); }
  addInteractable(world, { id: id + '_cache', position: new THREE.Vector3(p.x + 0.9, topY + 0.7, p.z - 1.7), radius: 2.8, prompt, handler: (src) => { if (src === 'clone') return; const g2 = world.game; if (g2._overlookDone?.[id]) return; (g2._overlookDone ||= {})[id] = true; g2.addItem(item, alloy, true); g2.collectItem('Ancient Alloy', { side: true }); g2.audio.play('pickup'); g2.toast('OVERLOOK CACHE', 'Supplies hidden above the trail by an earlier expedition.', 'good'); } });
  return p;
}

// ---------------------------------------------------------------------------
// 01 — VERDANT EXPANSE
// ---------------------------------------------------------------------------
function xVerdant(world, ctx, site, cp) {
  const m = ctx.game.materials; const stone = m.get('mossStone'), trim = m.get('mossStoneLarge');
  // Overgrown village and ruined archway
  const v = site(-34, 24, 10); createVillage(world, { x: v.x, z: v.z, mat: stone, trimMat: trim, seed: 4, count: 5, spread: 11 });
  const a = site(-18, 36, 6); createArch(world, { x: a.x, z: a.z, rot: 0.4, w: 6, h: 6, mat: stone, trimMat: trim, color: 0x7de8b4 });
  createMural(world, { x: a.x + 5, z: a.z + 2, rot: -0.6, seed: 12, mat: stone, trimMat: trim });
  const w = site(22, 44, 6); createRuinWall(world, { x: w.x, z: w.z, len: 10, h: 4.2, axis: 'x', mat: stone, trimMat: trim, seed: 6 });
  // Ancient stone bridge over the Jade River (spans along X) and a fallen log crossing to the north.
  const bz = 26; const yL = world.heightAt(15, bz), yR = world.heightAt(37, bz); const by = Math.max(yL, yR, 2.6) + 0.2;
  createBridge(world, { x: 0, z: bz, axis: 'x', zNear: 15, zFar: 37, width: 4.6, y: by, mat: stone, trimMat: trim, rails: true });
  world.addPlatform({ x: 13.8, z: bz, w: 2.8, d: 4.6, y: by - 0.3 });
  world.addPlatform({ x: 38.2, z: bz, w: 2.8, d: 4.6, y: by - 0.3 });
  world.zones.push({ id: 'cross_river', x: 40, z: bz, r: 6.5, event: 'cross_river' });
  const lg = site(-14, 44, 5); createFallenLog(world, { x1: lg.x - 6, z1: lg.z, x2: lg.x + 6, z2: lg.z, y: world.heightAt(lg.x, lg.z) });
  // Required puzzles: root gearworks, Choir Stones, temple ward (echo gate + barrier)
  const g1 = site(-26, -14, 7);
  createGearMachine(world, { id: 'root_gear', x: g1.x, z: g1.z, event: 'solve_root_gate', title: 'Root Gearworks', hint: 'The vines show: first gear turns twice, second gear once, third gear three times.', targets: [2, 1, 3], color: 0x9fe08a, mat: stone, trimMat: trim });
  const s1 = site(20, 30, 7);
  createSoundSequence(world, { id: 'song_verdant', x: s1.x, z: s1.z, event: 'solve_song_verdant', title: 'Choir Stones', hint: 'Touch the listening stone and repeat the tones in the same order.', sequence: [0, 2, 1, 3], color: 0x7fd8ff, mat: stone, trimMat: trim, cloneAllowed: false });
  const barrier = createBarrier(world, { id: 'ward_verdant', x: 0, z: -34.2, w: 12, h: 4.2, mat: stone, trimMat: trim, color: 0x7cf2de, label: 'vine ward' });
  const eg = createEchoGate(world, { id: 'ward_seal_verdant', x: -4.9, z: -30.6, event: 'solve_ward', barrier, color: 0x7cf2de, prompt: 'Activate the temple ward seal' });
  cp({ event: 'solve_ward', run: () => { eg.reopen(); } });
  // Optional: glyph monoliths and hidden vault
  const o1 = site(6, 34, 7);
  createMonolithMatch(world, { id: 'mono_verdant', x: o1.x, z: o1.z, event: 'solve_monolith_verdant', title: 'Glyphs of the Grove', hint: 'The stele shows: ● then ▲ then ◆.', target: [1, 2, 0], color: 0x7de8b4, mat: stone, trimMat: trim });
  const hv = site(37, 6, 6);
  const vault = createHiddenPassage(world, { id: 'vault_verdant', x: hv.x, z: hv.z, event: 'vault_verdant', title: 'The root-bound vault', hint: 'Someone hid supplies behind Veil Falls.', reward: 'Ancient Relic', alloy: 3, mat: stone, trimMat: trim });
  cp({ event: 'vault_verdant', run: () => vault.reopen() });
  overlook(world, (x, z, r) => site(x - 8, z + 8, r), { mat: stone, trim: trim, id: 'climb_verdant', alloy: 2 });
  createOldCamp(world, { x: o1.x - 8, z: o1.z - 5, seed: 7, color: 0xd8b26a });
  createShrine(world, { x: v.x, z: v.z, mat: stone, trimMat: trim, color: 0x9fe08a });
  createWildlife(world, [
    { kind: 'parrot', count: 5, center: [-6, 10], radius: 18, y: world.heightAt(0, 10) + 11 },
    { kind: 'bird', count: 5, center: [20, 28], radius: 16, y: world.heightAt(20, 28) + 10 },
    { kind: 'butterfly', count: 10, center: [2, 24], radius: 14 },
    { kind: 'deer', count: 4, center: [-22, 28], radius: 14 },
    { kind: 'monkey', count: 4, center: [12, -6], radius: 12 },
    { kind: 'frog', count: 5, center: [18, 26], radius: 9 },
  ], 101);
}

// ---------------------------------------------------------------------------
// 02 — THE FORGOTTEN CITY
// ---------------------------------------------------------------------------
function xCity(world, ctx, site, cp) {
  const m = ctx.game.materials; const stone = m.get('mossStoneLarge'), trim = m.get('sandstone'), gold = m.get('goldMetal');
  const e = site(28, 6, 8); createRuinWall(world, { x: e.x, z: e.z + 6, len: 12, h: 5, axis: 'x', mat: stone, trimMat: trim, seed: 21 }); createMural(world, { x: e.x - 4, z: e.z - 5, rot: 0.25, seed: 22, mat: stone, trimMat: trim });
  const wv = site(-28, 6, 8); createRuinWall(world, { x: wv.x, z: wv.z + 6, len: 12, h: 5, axis: 'x', mat: stone, trimMat: trim, seed: 23, gap: 3.2 }); createMural(world, { x: wv.x + 4, z: wv.z - 5, rot: -0.25, seed: 24, mat: stone, trimMat: trim });
  createTomb(world, { x: e.x, z: e.z, mat: stone, trimMat: trim, w: 8, d: 8, h: 4, glow: 0xffc66b });
  const ar = site(22, 44, 6); createArch(world, { x: ar.x, z: ar.z, rot: 0, w: 6.5, h: 6.8, mat: stone, trimMat: trim, color: 0xffc66b });
  createStatueRow(world, { x: -26, z: -24, count: 2, spacing: 5, mat: stone, trimMat: trim, height: 5.8 });
  // Required: conduits (east), glyph monoliths (west), echo gate to temple district
  const c1 = site(26, 22, 7);
  createConduitCircuit(world, { id: 'conduit_city', x: c1.x, z: c1.z, event: 'solve_conduit_city', title: 'Aether Conduits', hint: 'The carvings read: third relay, first relay, fourth relay, second relay.', count: 4, order: [2, 0, 3, 1], color: 0x6fe6ff, mat: stone, trimMat: trim });
  const mg = site(-26, 22, 7);
  createMonolithMatch(world, { id: 'mono_city', x: mg.x, z: mg.z, event: 'solve_symbols_city', title: 'Glyph Monoliths', hint: 'The tablet shows: ▲ then ◆ then ●.', target: [2, 0, 1], color: 0xffc66b, mat: stone, trimMat: trim });
  const barrier = createBarrier(world, { id: 'ward_city', x: 0, z: -34.4, w: 12, h: 4.4, mat: stone, trimMat: trim, color: 0xffc66b, label: 'temple district gate' });
  const eg = createEchoGate(world, { id: 'ward_seal_city', x: -4.8, z: -31.4, event: 'solve_echo_city', barrier, color: 0x7cf2de, prompt: 'Activate the district gate seal' });
  cp({ event: 'solve_echo_city', run: () => { eg.reopen(); } });
  // Optional: mirror court in the east quarter and a hidden workshop in the west
  const mr = site(34, 14, 8);
  createMirrorBeam(world, { id: 'mirror_city', x: mr.x - 5, z: mr.z, event: 'solve_mirror_city', title: 'Light of the East Court', hint: 'The first mirror turns the light back; the second sends it across.', dir: [1, 0], mirrors: [{ dx: 5, dz: 0, start: 1, target: 0 }, { dx: 5, dz: 5, start: 1, target: 0 }], receiver: { dx: 10, dz: 5 }, color: 0xffe6a0, mat: stone, trimMat: trim });
  const hv = site(-34, -8, 6);
  const vault = createHiddenPassage(world, { id: 'vault_city', x: hv.x, z: hv.z, event: 'vault_city', title: 'The mason’s sealed room', hint: 'The masons of the city hid their tools here.', reward: 'Ancient Mason’s Kit', alloy: 3, mat: stone, trimMat: trim });
  cp({ event: 'vault_city', run: () => vault.reopen() });
  createShrine(world, { x: 0, z: 40, mat: stone, trimMat: trim, color: 0xffc66b });
  createWildlife(world, [
    { kind: 'bird', count: 6, center: [0, 10], radius: 22, y: 14 },
    { kind: 'lizard', count: 6, center: [12, 8], radius: 14 },
    { kind: 'rabbit', count: 4, center: [-18, 38], radius: 10 },
  ], 102);
}

// ---------------------------------------------------------------------------
// 03 — SANDVEIL DESERT
// ---------------------------------------------------------------------------
function xDesert(world, ctx, site, cp) {
  const m = ctx.game.materials; const stone = m.get('sandstoneLarge'), trim = m.get('sandstone'), gold = m.get('goldMetal');
  const r1 = site(28, -16, 9);
  createRuinWall(world, { x: r1.x, z: r1.z + 6, len: 12, h: 4.6, axis: 'x', mat: stone, trimMat: trim, seed: 31 }); createRuinWall(world, { x: r1.x + 7, z: r1.z, len: 10, h: 3.8, axis: 'z', mat: stone, trimMat: trim, seed: 32 }); createMural(world, { x: r1.x - 3, z: r1.z - 2, rot: 0.3, seed: 33, mat: stone, trimMat: trim });
  const t1 = site(-26, -22, 10); createTomb(world, { x: t1.x, z: t1.z, mat: stone, trimMat: trim, w: 9, d: 8, h: 4.2, glow: 0xffc66b });
  const ar = site(-10, 36, 6); createArch(world, { x: ar.x, z: ar.z, rot: 0.2, w: 6.5, h: 6.8, mat: stone, trimMat: trim, color: 0xffc66b });
  createStatueRow(world, { x: 4, z: 30, count: 2, spacing: 5, mat: stone, trimMat: trim, height: 5.6, axis: 'x' });
  // Required: pressure plates in the western dunes, Choir Stones east, glyph monoliths by the sunken tombs
  const p1 = site(-24, 34, 8);
  createPressurePlates(world, { id: 'plates_desert', x: p1.x, z: p1.z, event: 'solve_plates_desert', title: 'Burden Stones', hint: 'Both sun discs must be held down at once. Leave a time echo on one of them [T].', plates: [{ dx: -2.2, dz: 0 }, { dx: 2.2, dz: 0 }], hold: 1.2, color: 0xffc66b, mat: stone, trimMat: trim });
  const s1 = site(26, 6, 7);
  createSoundSequence(world, { id: 'sound_desert', x: s1.x, z: s1.z, event: 'solve_sound_desert', title: 'Choir Stones', hint: 'Touch the listening stone and repeat the tones in the same order.', sequence: [1, 3, 0, 2], color: 0xffd58a, mat: stone, trimMat: trim });
  const mg = site(-34, -20, 7);
  createMonolithMatch(world, { id: 'mono_desert', x: mg.x, z: mg.z, event: 'solve_symbols_desert', title: 'Glyph Monoliths', hint: 'The tablet shows: ◆ then ● then ▲.', target: [0, 1, 2], color: 0xffc66b, mat: stone, trimMat: trim });
  // Optional: gearworks in the western dunes and a buried treasury in the north-east ruins
  const g1 = site(-36, 6, 7);
  createGearMachine(world, { id: 'gear_desert', x: g1.x, z: g1.z, event: 'solve_gear_desert', title: 'Sand Gearworks', hint: 'The carvings show: first gear turns twice, second gear once, third gear three times.', targets: [2, 1, 3], color: 0xffc66b, mat: stone, trimMat: trim });
  const hv = site(36, -28, 6);
  const vault = createHiddenPassage(world, { id: 'vault_desert', x: hv.x, z: hv.z, event: 'vault_desert', title: 'The buried treasury', hint: 'A tomb robber sealed this cache in the north-east ruins.', reward: 'Sun Reliquary', alloy: 3, mat: stone, trimMat: trim });
  cp({ event: 'vault_desert', run: () => vault.reopen() });
  createShrine(world, { x: t1.x + 7, z: t1.z, mat: stone, trimMat: trim, color: 0xffc66b });
  createWildlife(world, [
    { kind: 'lizard', count: 7, center: [18, 10], radius: 18 },
    { kind: 'scarab', count: 10, center: [-16, -4], radius: 16 },
    { kind: 'bird', count: 4, center: [0, -10], radius: 24, y: 16 },
    { kind: 'rabbit', count: 3, center: [-20, 34], radius: 10 },
  ], 103);
}

// ---------------------------------------------------------------------------
// 04 — HOLLOW MOUNTAINS
// ---------------------------------------------------------------------------
function xHollow(world, ctx, site, cp) {
  const m = ctx.game.materials; const stone = m.get('caveRockLarge'), trim = m.get('caveRock'), gold = m.get('goldMetal');
  const a = site(-10, 34, 6); createArch(world, { x: a.x, z: a.z, rot: 0.3, w: 6, h: 6.2, mat: stone, trimMat: gold, color: 0x8bd8ff });
  const w = site(14, 36, 7); createRuinWall(world, { x: w.x, z: w.z, len: 11, h: 4.4, axis: 'x', mat: stone, trimMat: gold, seed: 41, gap: 3 }); createMural(world, { x: w.x - 4, z: w.z + 4, rot: 0.2, seed: 42, mat: stone, trimMat: gold, color: '#9fdcff' });
  const t = site(26, 8, 9); createTomb(world, { x: t.x, z: t.z, mat: stone, trimMat: gold, w: 8.5, d: 8, h: 4.0, glow: 0x8bd8ff });
  // Crystal lift to a high ledge with the ledge rune (required objective reach_ledge_hollow)
  const lp = site(-30, -10, 7); const baseY = world.heightAt(lp.x, lp.z); const y1 = baseY + 7.0;
  const liftY0 = baseY - 0.25;
  const plat = createLiftPlatform(world, { x: lp.x, z: lp.z, w: 3.2, d: 3.2, y0: liftY0, y1, period: 14, mat: stone, trimMat: gold, color: 0x8bd8ff });
  const land = new THREE.Mesh(new RoundedBoxGeometry(6, 0.7, 5.2, 2, 0.1), stone); land.position.set(lp.x, y1 - 0.35, lp.z - 4.1); land.castShadow = true; land.receiveShadow = true; world.group.add(land);
  world.addPlatform({ x: lp.x, z: lp.z - 4.1, w: 6, d: 5.2, y: y1 });
  const runeMat = new THREE.MeshStandardMaterial({ color: 0x8bd8ff, emissive: 0x59b8ef, emissiveIntensity: 1.8, roughness: 0.2, metalness: 0.3 });
  const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), runeMat); rune.position.set(lp.x, y1 + 1.3, lp.z - 4.6); world.group.add(rune);
  const rglow = glowSprite(0x8bd8ff, 2.6, 0.35); rglow.position.set(lp.x, y1 + 1.3, lp.z - 4.6); world.group.add(rglow);
  addInteractable(world, { id: 'ledge_rune', position: new THREE.Vector3(lp.x, y1 + 1.0, lp.z - 4.2), radius: 3.2, prompt: 'Read the ledge rune', handler: (src) => { if (src === 'clone') return; const g = world.game; g.audio.play('interact'); g.toast('THE LEDGE RUNE', 'The old miners carved a warning and a promise: “The light remembers the way down.”', 'info'); g.emitEvent('reach_ledge_hollow'); } });
  world.addUpdater((dt, t2) => { rune.rotation.y += dt * 0.9; rune.position.y = y1 + 1.3 + Math.sin(t2 * 1.7) * 0.08; rglow.material.opacity = 0.3 + Math.sin(t2 * 2.2) * 0.1; });
  // Required: mirror alignment in the crystal gallery, Choir Stones in the western cave, sanctuary echo seal
  const mp = site(28, -20, 9);
  createMirrorBeam(world, { id: 'mirror_hollow', x: mp.x - 5, z: mp.z, event: 'solve_mirror_hollow', title: 'Crystal Gallery Mirrors', hint: 'The first mirror flips the beam back on itself; the second swaps its axis.', dir: [1, 0], mirrors: [{ dx: 5, dz: 0, start: 1, target: 0 }, { dx: 5, dz: 5, start: 1, target: 0 }], receiver: { dx: 10, dz: 5 }, color: 0x8bd8ff, mat: stone, trimMat: gold });
  const s1 = site(-18, 28, 7);
  createSoundSequence(world, { id: 'song_hollow', x: s1.x, z: s1.z, event: 'solve_song_hollow', title: 'Choir Stones', hint: 'Touch the listening stone and repeat the tones in the same order.', sequence: [3, 1, 2, 0], color: 0x8bd8ff, mat: stone, trimMat: gold });
  const barrier = createBarrier(world, { id: 'ward_hollow', x: 0, z: -34.4, w: 12, h: 4.2, mat: stone, trimMat: gold, color: 0x7cf2de, label: 'sanctuary ward' });
  const eg = createEchoGate(world, { id: 'ward_seal_hollow', x: 4.9, z: -31.2, event: 'solve_echo_hollow', barrier, color: 0x7cf2de, prompt: 'Activate the sanctuary seal' });
  cp({ event: 'solve_echo_hollow', run: () => { eg.reopen(); } });
  // Optional: mining gearworks and the foreman's vault
  const g1 = site(-34, 28, 7);
  createGearMachine(world, { id: 'gear_hollow', x: g1.x, z: g1.z, event: 'solve_gear_hollow', title: 'Mining Gearworks', hint: 'The carvings show: first gear turns twice, second gear once, third gear three times.', targets: [2, 1, 3], color: 0xc9a45c, mat: stone, trimMat: gold });
  const hv = site(-34, -26, 6);
  const vault = createHiddenPassage(world, { id: 'vault_hollow', x: hv.x, z: hv.z, event: 'vault_hollow', title: 'The foreman’s vault', hint: 'The foreman walled up the mine stores before the cave-in.', reward: 'Miner’s Resonance Coil', alloy: 3, mat: stone, trimMat: gold });
  cp({ event: 'vault_hollow', run: () => vault.reopen() });
  createShrine(world, { x: t.x - 6, z: t.z + 2, mat: stone, trimMat: gold, color: 0x8bd8ff });
  createWildlife(world, [
    { kind: 'bat', count: 7, center: [0, 20], radius: 16, y: world.heightAt(0, 20) + 13 },
    { kind: 'firefly', count: 12, center: [-8, 8], radius: 14 },
    { kind: 'scarab', count: 8, center: [16, -8], radius: 14 },
    { kind: 'frog', count: 4, center: [4, 2], radius: 8 },
  ], 104);
}

// ---------------------------------------------------------------------------
// 05 — FROSTBOUND PEAKS
// ---------------------------------------------------------------------------
function xFrost(world, ctx, site, cp) {
  const m = ctx.game.materials; const stone = m.get('iceRock'), trim = m.get('sandstone'), gold = m.get('goldMetal'), wood = m.get('wood');
  const vp = site(-30, 8, 10); createVillage(world, { x: vp.x, z: vp.z, mat: stone, trimMat: trim, seed: 51, count: 4, spread: 10 });
  const r1 = site(26, -28, 9); createRuinWall(world, { x: r1.x, z: r1.z + 6, len: 12, h: 4.8, axis: 'x', mat: stone, trimMat: trim, seed: 52, gap: 3.2 }); createMural(world, { x: r1.x - 4, z: r1.z - 2, rot: 0.25, seed: 53, mat: stone, trimMat: trim, color: '#d6ecff' });
  const ar = site(16, 42, 6); createArch(world, { x: ar.x, z: ar.z, rot: 0.2, w: 6, h: 6.4, mat: stone, trimMat: trim, color: 0x9fe9ff });
  const lg = site(36, 10, 5); createFallenLog(world, { x1: lg.x - 6, z1: lg.z, x2: lg.x + 6, z2: lg.z, y: world.heightAt(lg.x, lg.z), barkMat: wood });
  // Required: frozen mirrors east of the bridge, snow plates below the ridge, summit ward echo gate
  const mp = site(24, 6, 9);
  createMirrorBeam(world, { id: 'mirror_frost', x: mp.x - 5, z: mp.z, event: 'solve_mirror_frost', title: 'Frozen Mirrors', hint: 'The first mirror flips the beam back; the second sends it across.', dir: [1, 0], mirrors: [{ dx: 5, dz: 0, start: 1, target: 0 }, { dx: 5, dz: 5, start: 1, target: 0 }], receiver: { dx: 10, dz: 5 }, color: 0xbfe9ff, mat: stone, trimMat: trim });
  const p1 = site(-28, 38, 8);
  createPressurePlates(world, { id: 'plates_frost', x: p1.x, z: p1.z, event: 'solve_plates_frost', title: 'Burden Stones', hint: 'Hold both ice discs down at once. Leave a time echo on one of them [T].', plates: [{ dx: -2.2, dz: 0 }, { dx: 2.2, dz: 0 }], hold: 1.2, color: 0xbfe9ff, mat: stone, trimMat: trim });
  const barrier = createBarrier(world, { id: 'ward_frost', x: 0, z: -38.6, w: 10, h: 4.2, mat: stone, trimMat: trim, color: 0x7cf2de, label: 'summit ward' });
  const eg = createEchoGate(world, { id: 'ward_seal_frost', x: 4.6, z: -35.6, event: 'solve_echo_frost', barrier, color: 0x7cf2de, prompt: 'Activate the summit seal' });
  cp({ event: 'solve_echo_frost', run: () => { eg.reopen(); } });
  // Optional: frozen gearworks and the ice vault
  const g1 = site(-34, -6, 7);
  createGearMachine(world, { id: 'gear_frost', x: g1.x, z: g1.z, event: 'solve_gear_frost', title: 'Icebound Gearworks', hint: 'The carvings show: first gear turns twice, second gear once, third gear three times.', targets: [2, 1, 3], color: 0xbfe9ff, mat: stone, trimMat: trim });
  const hv = site(36, 34, 6);
  const vault = createHiddenPassage(world, { id: 'vault_frost', x: hv.x, z: hv.z, event: 'vault_frost', title: 'The sealed ice vault', hint: 'The observers stored their instruments here before the freeze.', reward: 'Frostbitten Astrolabe', alloy: 3, mat: stone, trimMat: trim });
  cp({ event: 'vault_frost', run: () => vault.reopen() });
  overlook(world, (x, z, r) => site(x - 6, z - 34, r), { mat: stone, trim: trim, id: 'climb_frost', alloy: 3 });
  createShrine(world, { x: 0, z: 12, mat: stone, trimMat: trim, color: 0xbfe9ff });
  createWildlife(world, [
    { kind: 'owl', count: 4, center: [0, 20], radius: 20, y: 14 },
    { kind: 'goat', count: 5, center: [-28, 32], radius: 14 },
    { kind: 'fox', count: 3, center: [22, 6], radius: 12 },
    { kind: 'rabbit', count: 4, center: [-10, 38], radius: 10 },
  ], 105);
}
// ---------------------------------------------------------------------------
// 06 — THE TEMPLE OF TIME
// ---------------------------------------------------------------------------
function xTemple(world, ctx, site, cp) {
  const m = ctx.game.materials; const stone = m.get('templeStone'), trim = m.get('templeDark'), gold = m.get('goldMetal');
  const a = site(-16, 32, 6); createArch(world, { x: a.x, z: a.z, rot: 0.4, w: 6.5, h: 7, mat: stone, trimMat: gold, color: 0x7fdcff });
  const w1 = site(16, 34, 7); createRuinWall(world, { x: w1.x, z: w1.z, len: 11, h: 4.8, axis: 'x', mat: stone, trimMat: gold, seed: 61, gap: 3.2 }); createMural(world, { x: w1.x - 3, z: w1.z + 4, rot: 0.3, seed: 62, mat: stone, trimMat: gold, color: '#cfe4ff' });
  const w2 = site(-22, -4, 7); createRuinWall(world, { x: w2.x, z: w2.z, len: 10, h: 5, axis: 'z', mat: stone, trimMat: gold, seed: 63 }); createMural(world, { x: w2.x + 4, z: w2.z - 2, rot: -0.3, seed: 64, mat: stone, trimMat: gold, color: '#cfe4ff' });
  createStatueRow(world, { x: 22, z: -6, count: 2, spacing: 5, mat: stone, trimMat: gold, height: 6.4, axis: 'x' });
  // Required: glyph monoliths on the approach, conduits in the east cloister, Choir Stones in the west archives
  const mg = site(12, 34, 7);
  createMonolithMatch(world, { id: 'mono_temple', x: mg.x, z: mg.z, event: 'solve_symbols_temple', title: 'Glyph Monoliths of the Approach', hint: 'The tablet shows: ● then ◆ then ▲.', target: [1, 0, 2], color: 0x7fdcff, mat: stone, trimMat: gold });
  const c1 = site(22, 14, 8);
  createConduitCircuit(world, { id: 'conduit_temple', x: c1.x, z: c1.z, event: 'solve_conduit_temple', title: 'Cloister Conduits', hint: 'The carvings read: third relay, first relay, fourth relay, second relay.', count: 4, order: [2, 0, 3, 1], color: 0x6fe6ff, mat: stone, trimMat: gold });
  const s1 = site(-22, 12, 7);
  createSoundSequence(world, { id: 'sound_temple', x: s1.x, z: s1.z, event: 'solve_sound_temple', title: 'Choir Stones of the Archives', hint: 'Touch the listening stone and repeat the tones in the same order.', sequence: [2, 0, 3, 1], color: 0x9fe4ff, mat: stone, trimMat: gold });
  // Optional: great clock gears in the east cloister and the astronomer's vault in the archives
  const g1 = site(24, 28, 7);
  createGearMachine(world, { id: 'gear_temple', x: g1.x, z: g1.z, event: 'solve_gear_temple', title: 'Gears of the Great Clock', hint: 'The carvings show: first gear turns twice, second gear once, third gear three times.', targets: [2, 1, 3], color: 0xd8b46a, mat: stone, trimMat: gold });
  const hv = site(-32, 16, 6);
  const vault = createHiddenPassage(world, { id: 'vault_temple', x: hv.x, z: hv.z, event: 'vault_temple', title: 'The astronomer’s vault', hint: 'The first astronomers hid their working papers in the archives.', reward: 'Astronomer’s Star Chart', alloy: 4, mat: stone, trimMat: gold });
  cp({ event: 'vault_temple', run: () => vault.reopen() });
  createShrine(world, { x: 24, z: 40, mat: stone, trimMat: gold, color: 0x7fdcff });
  createWildlife(world, [
    { kind: 'bat', count: 5, center: [0, 24], radius: 18, y: 15 },
    { kind: 'firefly', count: 10, center: [-18, 8], radius: 12 },
    { kind: 'firefly', count: 8, center: [18, 20], radius: 12 },
  ], 106);
}

// ---------------------------------------------------------------------------
// 07 — CORAL KINGDOM (underwater)
// ---------------------------------------------------------------------------
function xCoral(world, ctx, site, cp) {
  const m = ctx.game.materials; const stone = m.get('coralStone'), trim = m.get('drownedStone'), gold = m.get('goldMetal');
  const w1 = site(26, 6, 8); createRuinWall(world, { x: w1.x, z: w1.z, len: 11, h: 4.4, axis: 'x', mat: stone, trimMat: trim, seed: 71, gap: 3.2 }); createMural(world, { x: w1.x - 3, z: w1.z + 4, rot: 0.3, seed: 72, mat: stone, trimMat: trim, color: '#bff4ee' });
  const a = site(-14, 32, 6); createArch(world, { x: a.x, z: a.z, rot: 0.3, w: 6, h: 6.4, mat: stone, trimMat: trim, color: 0x7ff0d8 });
  const t = site(-26, -28, 9); createTomb(world, { x: t.x, z: t.z, mat: stone, trimMat: trim, w: 8.5, d: 8, h: 4.2, glow: 0x7ff0d8 });
  // Required: pressure seals in the reef garden, conduits in the sunken market, echo seal to the tide temple
  const p1 = site(-24, 16, 8);
  createPressurePlates(world, { id: 'plates_coral', x: p1.x, z: p1.z, event: 'solve_plates_coral', title: 'Pressure Seals', hint: 'Hold both shells down at once. Leave a time echo on one of them [T].', plates: [{ dx: -2.2, dz: 0 }, { dx: 2.2, dz: 0 }], hold: 1.2, color: 0x7ff0d8, mat: stone, trimMat: trim });
  const c1 = site(26, -2, 8);
  createConduitCircuit(world, { id: 'conduit_coral', x: c1.x, z: c1.z, event: 'solve_conduit_coral', title: 'Market Conduits', hint: 'The carvings read: third relay, first relay, fourth relay, second relay.', count: 4, order: [2, 0, 3, 1], color: 0x6fe6ff, mat: stone, trimMat: trim });
  const barrier = createBarrier(world, { id: 'ward_coral', x: 0, z: -18.9, w: 12, h: 4.2, mat: stone, trimMat: trim, color: 0x7cf2de, label: 'tide temple ward' });
  const eg = createEchoGate(world, { id: 'ward_seal_coral', x: 4.8, z: -15.8, event: 'solve_echo_coral', barrier, color: 0x7cf2de, prompt: 'Activate the tide temple seal' });
  cp({ event: 'solve_echo_coral', run: () => { eg.reopen(); } });
  // Optional: Choir Stones on the southern shelf and the tide vault in the eastern garden
  const s1 = site(-32, 40, 7);
  createSoundSequence(world, { id: 'sound_coral', x: s1.x, z: s1.z, event: 'solve_song_coral', title: 'Choir Stones of the Shelf', hint: 'Touch the listening stone and repeat the tones in the same order.', sequence: [1, 2, 0, 3], color: 0x7fd8ff, mat: stone, trimMat: trim });
  const hv = site(34, 16, 6);
  const vault = createHiddenPassage(world, { id: 'vault_coral', x: hv.x, z: hv.z, event: 'vault_coral', title: 'The tide vault', hint: 'The tide keepers hid their offerings behind this wall.', reward: 'Tidecaller’s Conch', alloy: 3, mat: stone, trimMat: trim });
  cp({ event: 'vault_coral', run: () => vault.reopen() });
  createShrine(world, { x: -26, z: 8, mat: stone, trimMat: trim, color: 0x7ff0d8 });
  createFishSchool(world, { count: 30, center: [22, 34], radius: 9, height: 4.5, seed: 84, colors: [0xf0b24a, 0x69d3d0, 0xe6d7a6], speed: 0.34, size: 0.8 });
  createWildlife(world, [
    { kind: 'turtle', count: 5, center: [8, 28], radius: 18, y: -8.2 },
    { kind: 'ray', count: 4, center: [10, -8], radius: 20, y: -7.2 },
    { kind: 'jelly', count: 8, center: [-18, -20], radius: 14, y: -8.0 },
  ], 107);
}

// ---------------------------------------------------------------------------
// 08 — ABYSSAL RESEARCH FACILITY (underwater)
// ---------------------------------------------------------------------------
function xLab(world, ctx, site, cp) {
  const m = ctx.game.materials; const panel = m.get('labPanel'), dark = m.get('darkMetal'), rust = m.get('rustMetal');
  // Fallen outer panels act as landmarks on the seabed.
  const dp = site(26, 44, 7); createRuinWall(world, { x: dp.x, z: dp.z, len: 9, h: 3.4, axis: 'x', mat: panel, trimMat: dark, seed: 81 });
  const dp2 = site(-26, 30, 7); createRuinWall(world, { x: dp2.x, z: dp2.z, len: 8, h: 3.0, axis: 'z', mat: panel, trimMat: rust, seed: 82 });
  // Required: service deck conduits, research glyph monoliths west of the entry hub, echo seal before the trench deck
  const c1 = site(20, 34, 8);
  createConduitCircuit(world, { id: 'conduit_lab', x: c1.x, z: c1.z, event: 'solve_conduit_lab', title: 'External Service Conduits', hint: 'The service tags read: third relay, first relay, fourth relay, second relay.', count: 4, order: [2, 0, 3, 1], color: 0x6fe6ff, mat: panel, trimMat: rust });
  const mg = site(-20, 46, 7);
  createMonolithMatch(world, { id: 'mono_lab', x: mg.x, z: mg.z, event: 'solve_symbols_lab', title: 'Research Glyph Monoliths', hint: 'The research tag shows: ◆ then ▲ then ●.', target: [0, 2, 1], color: 0x6fe6d8, mat: panel, trimMat: dark });
  const barrier = createBarrier(world, { id: 'ward_lab', x: 0, z: -35.2, w: 12, h: 4.0, mat: panel, trimMat: dark, color: 0x6fe6d8, label: 'trench deck seal' });
  const eg = createEchoGate(world, { id: 'ward_seal_lab', x: 4.8, z: -31.4, event: 'solve_echo_lab', barrier, color: 0x7cf2de, prompt: 'Activate the trench deck seal' });
  cp({ event: 'solve_echo_lab', run: () => { eg.reopen(); } });
  // Optional: pressure seals outside the control room and a sealed lab store east of the entry hub
  const p1 = site(-14, 26, 8);
  createPressurePlates(world, { id: 'plates_lab', x: p1.x, z: p1.z, event: 'solve_plates_lab', title: 'Pressure Seals', hint: 'Hold both seals down at once. Leave a time echo on one of them [T].', plates: [{ dx: -2.2, dz: 0 }, { dx: 2.2, dz: 0 }], hold: 1.2, color: 0x6fe6d8, mat: panel, trimMat: dark });
  const hv = site(32, -8, 6);
  const vault = createHiddenPassage(world, { id: 'vault_lab', x: hv.x, z: hv.z, event: 'vault_lab', title: 'The sealed lab store', hint: 'A maintenance store was sealed when the quarantine began.', reward: 'Meridian Maintenance Key', alloy: 3, mat: panel, trimMat: dark });
  cp({ event: 'vault_lab', run: () => vault.reopen() });
  createShrine(world, { x: -30, z: 50, mat: dark, trimMat: m.get('goldMetal'), color: 0x6fe6d8 });
  createFishSchool(world, { count: 26, center: [24, 44], radius: 8, height: 4.0, seed: 85, colors: [0x7fb6c8, 0x9cd8d0, 0xd8d2c2], speed: 0.3, size: 0.75 });
  createWildlife(world, [
    { kind: 'ray', count: 2, center: [-16, 20], radius: 16, y: world.heightAt(-16, 20) + 6 },
    { kind: 'jelly', count: 4, center: [22, -4], radius: 10, y: world.heightAt(22, -4) + 6 },
    { kind: 'turtle', count: 2, center: [20, 10], radius: 12, y: world.heightAt(20, 10) + 3 },
  ], 108);
}

// ---------------------------------------------------------------------------
// 09 — THE DROWNED KINGDOM (underwater)
// ---------------------------------------------------------------------------
function xDrowned(world, ctx, site, cp) {
  const m = ctx.game.materials; const stone = m.get('drownedStone'), trim = m.get('coralStone'), gold = m.get('goldMetal');
  const w1 = site(-26, -6, 9); createRuinWall(world, { x: w1.x, z: w1.z + 6, len: 11, h: 4.8, axis: 'x', mat: stone, trimMat: trim, seed: 91, gap: 3.2 }); createMural(world, { x: w1.x - 3, z: w1.z - 3, rot: 0.22, seed: 92, mat: stone, trimMat: trim, color: '#c9ecff' });
  const t = site(-28, -36, 9); createTomb(world, { x: t.x, z: t.z, mat: stone, trimMat: gold, w: 9, d: 8, h: 4.4, glow: 0x7fe9ff });
  const a = site(10, 34, 6); createArch(world, { x: a.x, z: a.z, rot: 0.2, w: 6.8, h: 7.2, mat: stone, trimMat: gold, color: 0x7fe9ff });
  // Required: outer district mirrors, royal tomb conduits, eastern garden Choir Stones, palace pressure seals
  const mp = site(-28, -2, 9);
  createMirrorBeam(world, { id: 'mirror_drowned', x: mp.x - 5, z: mp.z, event: 'solve_mirror_drowned', title: 'Mirrors of the Outer District', hint: 'The first mirror flips the beam back; the second sends it across.', dir: [1, 0], mirrors: [{ dx: 5, dz: 0, start: 1, target: 0 }, { dx: 5, dz: 5, start: 1, target: 0 }], receiver: { dx: 10, dz: 5 }, color: 0xffe6a0, mat: stone, trimMat: trim });
  const s1 = site(26, 8, 8);
  createSoundSequence(world, { id: 'sound_drowned', x: s1.x, z: s1.z, event: 'solve_song_drowned', title: 'Choir Stones of the Gardens', hint: 'Touch the listening stone and repeat the tones in the same order.', sequence: [0, 3, 1, 2], color: 0x8fe6ff, mat: stone, trimMat: trim });
  const c1 = site(-24, -34, 8);
  createConduitCircuit(world, { id: 'conduit_drowned', x: c1.x, z: c1.z, event: 'solve_conduit_drowned', title: 'Royal Tomb Conduits', hint: 'The carvings read: third relay, first relay, fourth relay, second relay.', count: 4, order: [2, 0, 3, 1], color: 0x6fe6ff, mat: stone, trimMat: trim });
  const p1 = site(24, -34, 8);
  createPressurePlates(world, { id: 'plates_drowned', x: p1.x, z: p1.z, event: 'solve_plates_drowned', title: 'Royal Pressure Seals', hint: 'Hold both crown discs down at once. Leave a time echo on one of them [T].', plates: [{ dx: -2.2, dz: 0 }, { dx: 2.2, dz: 0 }], hold: 1.2, color: 0xffe1a0, mat: stone, trimMat: trim });
  // Optional: water gears in the outer district and the royal vault in the eastern gardens
  const g1 = site(-36, 16, 7);
  createGearMachine(world, { id: 'gear_drowned', x: g1.x, z: g1.z, event: 'solve_gear_drowned', title: 'Royal Water Gears', hint: 'The carvings show: first gear turns twice, second gear once, third gear three times.', targets: [2, 1, 3], color: 0xc9a45c, mat: stone, trimMat: gold });
  const hv = site(34, 2, 6);
  const vault = createHiddenPassage(world, { id: 'vault_drowned', x: hv.x, z: hv.z, event: 'vault_drowned', title: 'The royal vault', hint: 'The last king hid the crown jewels behind this wall.', reward: 'Crown of the Deep', alloy: 4, mat: stone, trimMat: gold });
  cp({ event: 'vault_drowned', run: () => vault.reopen() });
  createShrine(world, { x: -24, z: 24, mat: stone, trimMat: gold, color: 0x7fe9ff });
  createFishSchool(world, { count: 34, center: [22, 30], radius: 10, height: 5.0, seed: 124, colors: [0xf2b24c, 0x6ad3e8, 0xe36b5c, 0xe8d5a8], speed: 0.3, size: 0.85 });
  createWildlife(world, [
    { kind: 'turtle', count: 5, center: [-14, 12], radius: 18, y: world.heightAt(-14, 12) + 6 },
    { kind: 'ray', count: 4, center: [18, -20], radius: 20, y: world.heightAt(18, -20) + 8 },
    { kind: 'jelly', count: 8, center: [-28, -20], radius: 14, y: world.heightAt(-28, -20) + 7 },
  ], 109);
}

// Also fix required puzzle data for the mirror courts in the earlier worlds (target 0 on both mirrors).
function patchMirrors(world) {
  for (const key of Object.keys(world.puzzleRegistry)) {
    const reg = world.puzzleRegistry[key]; if (reg.kind !== 'mirrorbeam') continue;
    for (const d of reg.devices) { d.value = 1; d.applyVisual?.(); }
  }
}

const BUILDERS = { verdant: xVerdant, city: xCity, desert: xDesert, hollow: xHollow, frost: xFrost, temple: xTemple, coral: xCoral, lab: xLab, drowned: xDrowned };

// Entry point called by WorldManager after a location builder finishes.
export function expandWorld(world, id, ctx) {
  const site = makeSite(world); world.checkpoints = []; world.regions = (EXPLORATION[id]?.regions || []).map((r) => ({ ...r }));
  const cp = (c) => world.checkpoints.push(c);
  const fn = BUILDERS[id]; if (!fn) return world;
  try { fn(world, ctx, site, cp); patchMirrors(world); world.expanded = true; }
  catch (e) { world.expansionError = String(e?.stack || e); console.warn('Expansion failed for ' + id + ':', e); }
  try { expandWilds(world, id, ctx, site, cp); }
  catch (e) { world.wildsError = String(e?.stack || e); console.warn('Outer wilds failed for ' + id + ':', e); }
  return world;
}
