import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createWorldBase, applyEnvironment, createTerrain, createCamp, addInteractable } from './common.js';

// The Expedition Base: an explorable 3D headquarters with ten working facilities.
export function buildBase(ctx) {
  const { materials } = ctx; const world = createWorldBase(ctx, { footstepSurface: 'gravel', bounds: 42, exposure: 1.04 });
  world.heightAt = () => 0.15;
  applyEnvironment(world, { fogColor: 0x9aa8a8, fogDensity: 0.008, background: 0x8aa0a8, env: ctx.assets.getEnv('day'), exposure: 1.04,
    sky: { top: 0x3d6f99, horizon: 0xd6d2bd, bottom: 0x5a6252 }, hemi: { sky: 0xe2eeff, ground: 0x4a4a38, intensity: 0.68 }, sun: { color: 0xffeccc, intensity: 2.6, x: 40, y: 58, z: 32 }, fill: { color: 0x8fb4c8, intensity: 0.3, x: -30, y: 20, z: -24 } });
  const groundMat = materials.pbr('forest_ground_04', { repeat: [14, 14], roughness: 1, normalScale: 1.2 });
  createTerrain(world, { material: groundMat, segments: 60, colorFn: (x, z, y, c) => { const n = Math.sin(x * 0.4) * Math.cos(z * 0.37) * 0.04; c.setRGB(0.72 + n, 0.68 + n, 0.58 + n); } });
  world.spawnPoint.set(0, 0.2, 15); world.spawnYaw = 0;

  const wood = materials.pbr('tree_bark_03', { repeat: [1, 2], color: 0x8a6a44, roughness: 0.85 }); const stone = materials.get('mossStone'); const metal = materials.get('goldMetal');
  const cloth = new THREE.MeshStandardMaterial({ color: 0xcfc3a4, roughness: 0.9 }); const screenMat = new THREE.MeshStandardMaterial({ color: 0x0b2a2e, emissive: 0x2fb8c8, emissiveIntensity: 0.6, roughness: 0.3 });
  const box = (w, h, d, x, y, z, mat, ry = 0) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.08, Math.min(w, h, d) * 0.2)), mat); m.position.set(x, 0.15 + y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; world.group.add(m); return m; };
  const table = (x, z, w, d, ry = 0) => { box(w, 0.12, d, x, 0.86, z, wood, ry); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.14, 0.8, 0.14, x + Math.cos(ry) * sx * (w / 2 - 0.2) - Math.sin(ry) * sz * (d / 2 - 0.2), 0.4, z + Math.sin(ry) * sx * (w / 2 - 0.2) + Math.cos(ry) * sz * (d / 2 - 0.2), wood, ry); };
  const term = (x, z, ry, label) => { box(1.0, 0.7, 0.12, x, 1.45, z, metal, ry); const sc = box(0.84, 0.5, 0.06, x - Math.sin(ry) * 0.05, 1.45, z - Math.cos(ry) * 0.05, screenMat, ry); return sc; };
  const station = (id, x, z, prompt, handler, radius = 2.6) => addInteractable(world, { id, position: new THREE.Vector3(x, 0.15 + 1.1, z), radius, prompt, handler: (src) => { if (src !== 'clone') handler(); } });
  const g = world.game;

  // 01 Character customization room — a field tailor's tent.
  createCamp(world, -9, -3, 0.15, { seed: 4 });
  box(1.2, 1.7, 0.5, -10.4, 0.85, -3.8, wood, 0.4); box(0.9, 0.5, 0.12, -10.4, 1.9, -4.0, metal, 0.4);
  station('base_customize', -8.6, -1.8, 'Change your explorer’s appearance', () => g.openCharacterCreator('edit'));
  // 02 Workshop.
  table(-5.2, -5.2, 2.6, 1.2, 0.1); term(-5.2, -5.95, 0, 'WORKSHOP');
  station('base_workshop', -5.2, -4.3, 'Equipment & upgrade workshop', () => {
    if ((g.state.unlocked || []).length < 2) { g.audio.play('puzzleFail'); g.toast('WORKSHOP DAMAGED', 'Restore the workshop by reaching a second lost world.', 'info'); return; }
    g.openPanel('skills');
  });
  // 03 Mission planning room.
  table(-1.8, -6.2, 2.2, 1.1, 0.05); term(-1.8, -6.9, 0, 'MISSIONS');
  station('base_missions', -1.8, -5.2, 'Mission planning board', () => g.openPanel('missions'));
  // 04 Interactive world map table.
  table(2.2, -6.0, 2.8, 1.6, 0); const holo = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.05, 28), new THREE.MeshStandardMaterial({ color: 0x1c6f7a, emissive: 0x37d6e0, emissiveIntensity: 0.9, transparent: true, opacity: 0.7 })); holo.position.set(2.2, 1.12, -6.0); world.group.add(holo);
  world.addUpdater((dt, t) => { holo.rotation.y += dt * 0.3; holo.material.emissiveIntensity = 0.7 + Math.sin(t * 2) * 0.25; });
  station('base_map', 2.2, -4.9, 'Open the interactive world map', () => g.openPanel('map'));
  // 05 Artefact exhibition — pedestals fill with collected relics.
  for (let i = 0; i < 6; i++) { const px = 5.2 + i * 1.25, pz = -4.2; box(0.62, 1.0, 0.62, px, 0.5, pz, stone); }
  const names = Object.keys(g.state.collected || {}).filter((k) => /relic|tablet|crown|mask|idol|core|seal|shard|helm|scroll/i.test(k)).slice(0, 6);
  const gems = [];
  names.forEach((name, i) => { const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshStandardMaterial({ color: 0x63e6ff, emissive: 0x2bb6d6, emissiveIntensity: 1.2, metalness: 0.5, roughness: 0.2 })); gem.position.set(5.2 + i * 1.25, 0.15 + 1.35, -4.2); world.group.add(gem); gems.push(gem); });
  world.addUpdater((dt, t) => { for (let i = 0; i < gems.length; i++) { gems[i].rotation.y += dt * 0.8; gems[i].position.y = 0.15 + 1.35 + Math.sin(t * 1.6 + i) * 0.06; } });
  station('base_artefacts', 8.4, -3.1, 'Inspect the artefact exhibition', () => g.openPanel('inventory'), 3.2);
  // 06 Research laboratory.
  table(10.2, -0.6, 2.4, 1.2, -0.12); term(10.2, -1.35, -0.12, 'LAB'); for (let i = 0; i < 3; i++) { const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 12), new THREE.MeshStandardMaterial({ color: 0x7de8b0, emissive: 0x3fcf8a, emissiveIntensity: 0.8, transparent: true, opacity: 0.8 })); tube.position.set(9.6 + i * 0.42, 0.15 + 1.18, -0.25); world.group.add(tube); }
  station('base_lab', 10.2, 0.5, 'Research laboratory — field research journal', () => {
    if (!(g.state.fragments || []).length) { g.audio.play('puzzleFail'); g.toast('LAB OFFLINE', 'Recover your first Chrono Core fragment to power the research laboratory.', 'info'); return; }
    g.openPanel('research');
  });
  // 07 Journal and discovery archive — shelves of records.
  for (let i = 0; i < 3; i++) { box(2.4, 2.1, 0.5, -10.2, 1.05, 2.4 + i * 0.72, wood); for (let k = 0; k < 4; k++) box(0.28, 0.36, 0.3, -11.1 + k * 0.6, 0.5 + (k % 2) * 0.6, 2.18 + i * 0.72, cloth); }
  station('base_archive', -9.0, 3.3, 'Journal and discovery archive', () => g.openPanel('journal'));
  // 08 Storage room — crates.
  for (const [cx, cz, s] of [[-10, -8, 1.1], [-8.6, -8.2, 0.9], [-9.3, -7.9, 0.8]]) box(s, s, s, cx, s / 2 + (s < 0.85 ? 0.85 : 0), cz, wood, cx * 0.3);
  station('base_storage', -9.2, -7.2, 'Storage and inventory', () => g.openPanel('inventory'));
  // 09 Vehicle preparation area.
  box(4.2, 0.1, 3.2, 8.2, 0.03, 7.4, stone); box(0.12, 2.2, 0.12, 6.3, 1.1, 9.0, metal); box(0.12, 2.2, 0.12, 10.1, 1.1, 9.0, metal); box(4.0, 0.12, 0.12, 8.2, 2.2, 9.0, metal);
  // 10 Rest and recovery area.
  box(1.9, 0.35, 0.9, -4.4, 0.32, 6.4, cloth); box(0.5, 0.18, 0.7, -5.15, 0.55, 6.4, cloth);
  station('base_rest', -4.4, 7.4, 'Rest at the cot (recover and wait for morning)', () => {
    g.resetVitals(true); g.clock.tod = 0.32; g.clock.save(); g.audio.play('pickup'); g.toast('RESTED', 'Vitality, Stamina, Chrono and Oxygen restored. Morning has come.', 'good'); g.autosave();
  });
  // Supporting character: Maya Chen by the radio fire.
  box(0.3, 0.9, 0.3, 3.4, 0.45, 6.2, wood); box(0.55, 0.42, 0.2, 3.4, 1.0, 6.2, metal);
  const maya = new THREE.Group(); const suit = new THREE.MeshStandardMaterial({ color: 0x6c7b4a, roughness: 0.8 }); const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.62, 6, 12), suit); torso.position.y = 1.0; maya.add(torso); const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), new THREE.MeshStandardMaterial({ color: 0xd6a37c, roughness: 0.75 })); head.position.y = 1.62; maya.add(head); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: 0x3d4a2c, roughness: 0.8 })); cap.position.y = 1.66; maya.add(cap);
  maya.position.set(2.6, 0.15, 5.2); maya.rotation.y = -0.6; world.group.add(maya); world.maya = maya;
  world.addUpdater((dt, t) => { maya.rotation.y = -0.6 + Math.sin(t * 0.6) * 0.12; maya.position.y = 0.15 + Math.sin(t * 1.4) * 0.012; });
  station('base_maya', 2.6, 5.9, 'Talk to Maya Chen', () => g.dialogue.open('maya'), 2.8);
  // Signpost at spawn.
  box(0.16, 1.9, 0.16, -1.8, 0.95, 11.6, wood); box(1.5, 0.42, 0.08, -1.8, 1.9, 11.6, cloth);
  return world;
}
