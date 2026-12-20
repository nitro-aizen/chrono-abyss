import * as THREE from 'three';
import { mulberry32 } from '../core/rng.js';
import { addInteractable, createColumn, createTower, createCrystalCluster, createStatue } from './common.js';
import { createArch, createRuinWall, createMural, createTomb, createVillage, createOldCamp, createShrine, createStatueRow } from './ruins.js';

// ---------------------------------------------------------------------------
// Outer wilds: remote regions far outside the main route of each world.
// Each world gets three distant landmarks with a waystone. The terrain, water
// and scatter fields were enlarged for these; every existing site stays intact.
// ---------------------------------------------------------------------------
const TABLES = {
  verdant: {
    mat: 'mossStone', trim: 'mossStoneLarge', glow: 0x7de8b4, silhouette: 0x27473c,
    sites: [
      { name: 'Elder Grove', desc: 'A remote grove of giant trees far west of the camp.', x: -84, z: -54, kind: 'village', count: 5, spread: 14 },
      { name: 'Moonfall Terrace', desc: 'A ruined terrace on the far eastern bank of the Jade River.', x: 90, z: 22, kind: 'ruin', len: 16, h: 6 },
      { name: 'The Lost Overlook', desc: 'A tall watchtower on the north-west ridge, far from the trail.', x: -76, z: 80, kind: 'tower' },
    ],
  },
  city: {
    mat: 'mossStoneLarge', trim: 'sandstone', glow: 0xffc66b, silhouette: 0x3d3b33,
    sites: [
      { name: 'Northern Gate District', desc: 'A forgotten gate and plaza beyond the north wall.', x: 72, z: -74, kind: 'arch' },
      { name: 'The Grand Library Ruins', desc: 'Fallen walls of an ancient library far to the east.', x: 86, z: 38, kind: 'ruin', len: 20, h: 7 },
      { name: 'West Watchtower', desc: 'A crumbling watchtower overlooking the far western ruins.', x: -82, z: 50, kind: 'tower' },
    ],
  },
  desert: {
    mat: 'sandstoneLarge', trim: 'sandstone', glow: 0xffc66b, silhouette: 0x8a6a48,
    sites: [
      { name: 'Hidden Oasis Shrine', desc: 'A sun shrine far to the south-west, beyond the dunes.', x: -82, z: 84, kind: 'shrine' },
      { name: 'The Far Tomb', desc: 'A buried tomb at the western edge of the great dune sea.', x: -94, z: -40, kind: 'tomb' },
      { name: 'The Eastern Caravanserai', desc: 'An abandoned caravan arch far east of the temple road.', x: 92, z: 54, kind: 'arch' },
    ],
  },
  hollow: {
    mat: 'caveRockLarge', trim: 'goldMetal', glow: 0x8bd8ff, silhouette: null,
    sites: [
      { name: 'Crystal Shore', desc: 'A crystal-lit shore far west of the underground river.', x: -78, z: 46, kind: 'crystals' },
      { name: 'Miners’ Deep Arch', desc: 'An old mine arch in the far northern cavern.', x: 64, z: -70, kind: 'arch' },
      { name: 'The Singing Vault', desc: 'A tomb-chamber at the far eastern wall of the cavern.', x: 82, z: 42, kind: 'tomb' },
    ],
  },
  frost: {
    mat: 'iceRock', trim: 'sandstone', glow: 0xbfe9ff, silhouette: 0x9fb4c6,
    sites: [
      { name: 'The Frozen Sanctuary', desc: 'An ice-bound shrine far south-west of the frozen lake.', x: -82, z: 80, kind: 'shrine' },
      { name: 'Glacier Gate', desc: 'A monumental gate standing alone on the far eastern ice.', x: 88, z: -24, kind: 'arch' },
      { name: 'The Lost Observatory Tower', desc: 'A watchtower on the far northern ridge.', x: -60, z: -80, kind: 'tower' },
    ],
  },
  temple: {
    mat: 'templeStone', trim: 'goldMetal', glow: 0x7fdcff, silhouette: 0x141c34,
    sites: [
      { name: 'The Outer Court', desc: 'A colossal colonnade far west of the Great Hall.', x: -78, z: 26, kind: 'columns' },
      { name: 'Vault of the First Astronomers', desc: 'A sealed tomb far east in the void.', x: 80, z: -28, kind: 'tomb' },
      { name: 'The Eastern Obelisk Way', desc: 'A statue avenue standing alone north-east of the hall.', x: 58, z: 76, kind: 'statues' },
    ],
  },
  coral: {
    mat: 'coralStone', trim: 'drownedStone', glow: 0x7ff0d8, silhouette: null,
    sites: [
      { name: 'The Deep Reef Valley', desc: 'A wide coral valley far south-east of the temple.', x: 78, z: 72, kind: 'columns' },
      { name: 'The Coral Gate', desc: 'A sunken arch on the far western shelf.', x: -84, z: 44, kind: 'arch' },
      { name: 'The Tide Tomb', desc: 'A lonely tomb on the far northern edge of the shelf.', x: 52, z: -78, kind: 'tomb' },
    ],
  },
  lab: {
    mat: 'labPanel', trim: 'darkMetal', glow: 0x6fe6d8, silhouette: null,
    sites: [
      { name: 'Abandoned Research Wing B', desc: 'A collapsed lab wing far east of the entry hub.', x: 74, z: 62, kind: 'arch' },
      { name: 'The Service Dock', desc: 'Fallen wall panels of the old docking bay far west.', x: -76, z: 26, kind: 'ruin', len: 14, h: 5 },
      { name: 'Sealed Storage Annex', desc: 'A maintenance tomb-structure far north of the hall.', x: 48, z: -76, kind: 'shrine' },
    ],
  },
  drowned: {
    mat: 'drownedStone', trim: 'coralStone', glow: 0x7fe9ff, silhouette: null,
    sites: [
      { name: 'The Garden District', desc: 'A far sunken colonnade south of the royal road.', x: -92, z: 24, kind: 'columns' },
      { name: 'The Eastern Palace Wing', desc: 'A ruined palace terrace far east of the central court.', x: 92, z: -56, kind: 'ruin', len: 20, h: 8 },
      { name: 'The Northern Gate', desc: 'A colossal sunken arch far north of the palaces.', x: -46, z: -92, kind: 'arch' },
    ],
  },
};

// Pick the flattest dry candidate near the requested point.
function flatness(world, x, z) {
  const h = world.heightAt(x, z);
  if (!world.underwater && world.waterLevel !== null && world.waterLevel !== undefined && h < world.waterLevel + 1.0) return 1e9;
  let spread = 0;
  for (const [dx, dz] of [[6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, -4]]) spread = Math.max(spread, Math.abs(world.heightAt(x + dx, z + dz) - h));
  return spread;
}
function pickSite(world, cx, cz) {
  let best = null;
  for (let ring = 0; ring <= 6; ring++) {
    const n = ring === 0 ? 1 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.7;
      const x = Math.round(cx + Math.cos(a) * ring * 6), z = Math.round(cz + Math.sin(a) * ring * 6);
      if (Math.abs(x) > world.bounds - 8 || Math.abs(z) > world.bounds - 8) continue;
      const q = flatness(world, x, z);
      if (!best || q < best.q) best = { x, z, q };
      if (q < 0.55) return best;
    }
  }
  return best || { x: cx, z: cz, q: 0 };
}

function foundation(world, x, y, z, r, mat) {
  const bottom = Math.min(world.heightAt(x + r * 0.7, z), world.heightAt(x - r * 0.7, z), world.heightAt(x, z + r * 0.7), world.heightAt(x, z - r * 0.7)) - 1.6;
  const h = Math.max(0.4, y + 0.08 - bottom);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 30), mat);
  m.position.set(x, bottom + h / 2, z); m.castShadow = false; m.receiveShadow = true; world.group.add(m);
}

// Visual far skyline beyond the terrain edge. No colliders: it is scenery only.
function skyline(world, color) {
  if (!color) return;
  const rnd = mulberry32(Math.round(color + world.bounds * 31));
  const mat = new THREE.MeshBasicMaterial({ color, fog: true });
  const group = new THREE.Group(); group.name = 'DistantSkyline';
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.45;
    const r = 200 + rnd() * 70, h = 55 + rnd() * 85, rad = 34 + rnd() * 34;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), mat);
    spire.position.set(Math.cos(a) * r, h / 2 - 22, Math.sin(a) * r);
    spire.rotation.y = rnd() * 6; spire.matrixAutoUpdate = false; spire.updateMatrix();
    group.add(spire);
    if (rnd() > 0.45) {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.55, h * 0.8, 6), mat);
      peak.position.set(Math.cos(a + 0.12) * (r + 22), h * 0.4 - 22, Math.sin(a + 0.12) * (r + 22));
      peak.matrixAutoUpdate = false; peak.updateMatrix(); group.add(peak);
    }
  }
  group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  world.group.add(group);
}

export function expandWilds(world, id, ctx, site, cp) {
  const cfg = TABLES[id]; if (!cfg) return;
  const m = ctx.game.materials;
  const mat = m.get(cfg.mat), trim = m.get(cfg.trim);
  world.wildSites = [];
  skyline(world, cfg.silhouette);

  cfg.sites.forEach((s, i) => {
    const p = pickSite(world, s.x, s.z); const x = p.x, z = p.z; const y = world.heightAt(x, z);
    const w = world;
    try {
      if (s.kind === 'arch') { foundation(w, x, y, z, 5.2, trim); createArch(w, { x, z, rot: 0.35 + i * 0.5, w: 7.2, h: 7.6, mat, trimMat: trim, color: cfg.glow }); }
      else if (s.kind === 'ruin') { foundation(w, x, y, z, 7.5, trim); createRuinWall(w, { x, z, len: s.len || 16, h: s.h || 6, axis: 'x', mat, trimMat: trim, seed: 200 + i, gap: 0, broken: false }); createMural(w, { x, z: z + 4.5, rot: 0.2, seed: 210 + i, mat, trimMat: trim, color: '#f0d49b' }); createColumn(w, x - 6, z - 3.5, y, 7.5, 0.58, mat, { trimMat: trim, collide: true, baseMat: trim }); createColumn(w, x + 6, z - 3.5, y, 7.5, 0.58, mat, { trimMat: trim, collide: true, baseMat: trim }); }
      else if (s.kind === 'tomb') { foundation(w, x, y, z, 8, trim); createTomb(w, { x, z, mat, trimMat: trim, w: 9, d: 8, h: 4.4, glow: cfg.glow }); }
      else if (s.kind === 'shrine') { foundation(w, x, y, z, 5.6, trim); createShrine(w, { x, z, mat, trimMat: trim, color: cfg.glow }); }
      else if (s.kind === 'village') { createVillage(w, { x, z, mat, trimMat: trim, seed: 220 + i, count: s.count || 4, spread: s.spread || 12 }); }
      else if (s.kind === 'camp') { createOldCamp(w, { x, z, seed: 230 + i, color: cfg.glow }); }
      else if (s.kind === 'statues') { foundation(w, x, y, z, 7.5, trim); createStatueRow(w, { x, z, count: 3, spacing: 7, axis: 'x', mat, trimMat: trim, height: 8.2, orbColor: cfg.glow }); createRuinWall(w, { x, z: z - 6, len: 18, h: 5.4, axis: 'x', mat, trimMat: trim, seed: 240 + i, gap: 4 }); }
      else if (s.kind === 'columns') {
        foundation(w, x, y, z, 8.5, trim);
        for (let c = 0; c < 6; c++) { const a = c / 6 * Math.PI * 2; const cx = x + Math.cos(a) * 6.4, cz = z + Math.sin(a) * 6.4; const broken = c % 3 === 1; createColumn(w, cx, cz, world.heightAt(cx, cz), broken ? 4.5 : 10.5, 0.78, mat, { trimMat: trim, broken, collide: true, baseMat: trim }); }
      }
      else if (s.kind === 'crystals') {
        const cols = [0x77dcff, 0x9ba8ff, 0x6ff0dd];
        for (let c = 0; c < 5; c++) { const a = c / 5 * Math.PI * 2 + i; const cx = x + Math.cos(a) * (4 + c * 1.1), cz = z + Math.sin(a) * (4 + c * 1.1); createCrystalCluster(w, cx, cz, world.heightAt(cx, cz) - 0.15, { color: cols[c % 3], height: 2.8 + (c % 2) * 1.4, count: 7, seed: 250 + i * 5 + c, collider: true }); }
      }
      else if (s.kind === 'tower') {
        const topY = y + 8.6; createTower(w, { x, z, baseY: y, topY, radius: 2.7, mat, trimMat: trim });
      }
    } catch (e) {
      console.warn(`Outer site ${id}/${s.name} failed:`, e);
    }

    // Waystone stele just outside the landmark.
    const wx = x + 3.6, wz = z + 3.2, wy = world.heightAt(wx, wz);
    const stele = new THREE.Group(); stele.position.set(wx, wy, wz); w.group.add(stele);
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 2.5, 7), trim); slab.position.y = 1.25; slab.castShadow = true; stele.add(slab);
    const glowMat = new THREE.MeshStandardMaterial({ color: cfg.glow, emissive: cfg.glow, emissiveIntensity: 1.5, roughness: 0.25, metalness: 0.2 });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), glowMat); gem.position.y = 2.75; stele.add(gem);
    w.addCircleCollider({ x: wx, z: wz, r: 0.55, minY: wy, maxY: wy + 2.7, blocksSight: false });
    w.addUpdater((dt, t) => { gem.rotation.y += dt * 0.7; gem.position.y = 2.75 + Math.sin(t * 1.6 + i) * 0.06; });

    const flag = `wild_${id}_${i}`;
    const region = { id: flag, name: s.name, desc: s.desc, x: Math.round(x), z: Math.round(z), r: 17 };
    w.regions.push(region);
    addInteractable(w, {
      id: 'waystone_' + flag,
      position: new THREE.Vector3(wx, wy + 1.4, wz),
      radius: 3.4,
      prompt: 'Read the waystone',
      handler: (src) => {
        if (src === 'clone') return;
        const g = w.game;
        if (!g.state.flags[flag]) {
          g.state.flags[flag] = true; g.addItem('Ancient Alloy', 2, true); g.audio.play('pickup');
          g.chronoFX.burst(new THREE.Vector3(wx, wy + 2.4, wz), cfg.glow, 26, 3.0, 0.12);
          g.toast('REMOTE WAYSTONE', `${s.name}. ${s.desc} Reward: +2 Ancient Alloy.`, 'good');
          g.autosave();
        } else {
          g.audio.play('interact'); g.toast('WAYSTONE', `${s.name}. ${s.desc}`, 'info');
        }
      },
    });
    world.wildSites.push({ name: s.name, x, z, kind: s.kind, waystone: { x: wx, z: wz } });
  });
  world.expandedWilds = true;
  return world;
}
