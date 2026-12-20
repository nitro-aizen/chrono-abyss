import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeReliefTexture, makeGlowTexture } from '../core/textures.js';
import { mulberry32 } from '../core/rng.js';
import { addInteractable, createColumn, createStatue } from './common.js';

const cache = {};
const cached = (k, fn) => cache[k] || (cache[k] = fn());

// A monumental stone archway: two pillars and a spanning lintel, with a decorative crest.
export function createArch(world, { x, z, baseY = null, rot = 0, w = 6, h = 6.5, mat, trimMat, color = 0x6fe6d8, rune = true }) {
  const base = baseY ?? world.heightAt(x, z); const trim = trimMat || mat;
  const g = new THREE.Group(); g.position.set(x, base, z); g.rotation.y = rot; world.group.add(g);
  const colH = h - 1.4;
  for (const s of [-1, 1]) {
    const col = new THREE.Mesh(new RoundedBoxGeometry(1.15, colH, 1.15, 2, 0.08), mat); col.position.set(s * w / 2, colH / 2, 0); col.castShadow = true; col.receiveShadow = true; g.add(col);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.5, 1.5, 2, 0.07), trim); foot.position.set(s * w / 2, 0.25, 0); foot.castShadow = true; g.add(foot);
    const cap = new THREE.Mesh(new RoundedBoxGeometry(1.45, 0.4, 1.45, 2, 0.06), trim); cap.position.set(s * w / 2, colH + 0.2, 0); cap.castShadow = true; g.add(cap);
  }
  const top = new THREE.Mesh(new RoundedBoxGeometry(w + 2.2, 1.3, 1.5, 2, 0.1), mat); top.position.set(0, colH + 1.0, 0); top.castShadow = true; top.receiveShadow = true; g.add(top);
  const crown = new THREE.Mesh(new RoundedBoxGeometry(w * 0.5, 0.6, 1.2, 2, 0.08), trim); crown.position.set(0, colH + 1.95, 0); crown.castShadow = true; g.add(crown);
  if (rune) { const rm = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5, roughness: 0.2 })); rm.position.set(0, colH + 1.0, 0.85); g.add(rm); g.userData.rune = rm; }
  const c = Math.cos(rot), sn = Math.sin(rot);
  for (const s of [-1, 1]) {
    const wx = x + c * s * w / 2, wz = z - sn * s * w / 2;
    world.addBoxCollider({ x: wx, z: wz, w: Math.abs(c) > 0.5 ? 1.2 : 1.3, d: Math.abs(c) > 0.5 ? 1.3 : 1.2, minY: base, maxY: base + colH });
  }
  if (g.userData.rune) world.addUpdater((dt, t) => { g.userData.rune.rotation.y += dt * 0.8; g.userData.rune.position.y = colH + 1.0 + Math.sin(t * 1.5 + x) * 0.06; });
  return g;
}

// Ruined stone wall, axis aligned. `axis` is 'x' or 'z'; an optional doorway gap splits it.
export function createRuinWall(world, { x, z, baseY = null, len = 12, h = 4.5, t = 0.9, axis = 'x', mat, trimMat, gap = 0, seed = 1, broken = true }) {
  const base = baseY ?? world.heightAt(x, z); const trim = trimMat || mat; const rnd = mulberry32(seed);
  const g = new THREE.Group(); g.position.set(x, base, z); world.group.add(g);
  const segs = gap > 0 ? [-(len / 2 + gap / 2), (len / 2 + gap / 2)] : [0];
  const segLen = gap > 0 ? len - gap : len;
  for (const off of segs) {
    const hh = broken ? h * (0.55 + rnd() * 0.35) : h;
    const L = segLen;
    const wall = new THREE.Mesh(new RoundedBoxGeometry(axis === 'x' ? L : t, hh, axis === 'x' ? t : L, 2, 0.07), mat);
    const ox = axis === 'x' ? off : 0, oz = axis === 'x' ? 0 : off;
    wall.position.set(ox, hh / 2, oz); wall.castShadow = true; wall.receiveShadow = true; g.add(wall);
    const cap = new THREE.Mesh(new RoundedBoxGeometry(axis === 'x' ? L + 0.4 : t + 0.35, 0.3, axis === 'x' ? t + 0.35 : L + 0.4, 2, 0.05), trim);
    cap.position.set(ox, hh + 0.15, oz); cap.castShadow = true; g.add(cap);
    // fall keep to the cube turned by 90 degrees around x (it is 1.8 x len x 0.9 before rotation) so the AABB matches the visual.
    world.addBoxCollider({ x: x + ox, z: z + oz, w: axis === 'x' ? L : t, d: axis === 'x' ? t : L, minY: base, maxY: base + hh });
  }
  if (gap > 0) {
    const L = gap;
    const lin = new THREE.Mesh(new RoundedBoxGeometry(axis === 'x' ? L + 1.2 : t + 0.3, h - 3.4, axis === 'x' ? t + 0.3 : L + 1.2, 2, 0.07), mat);
    lin.position.set(0, 3.4 + (h - 3.4) / 2, 0); lin.castShadow = true; g.add(lin);
    world.addBoxCollider({ x, z, w: axis === 'x' ? L + 1.2 : t + 0.3, d: axis === 'x' ? t + 0.3 : L + 1.2, minY: base + 3.4, maxY: base + h });
  }
  return g;
}

// Carved mural slab with a glowing relief panel.
export function createMural(world, { x, z, y = null, rot = 0, seed = 3, mat, trimMat, color = '#f0d49b', w = 3.2, h = 2.2 }) {
  const base = y ?? world.heightAt(x, z); const trim = trimMat || mat;
  const g = new THREE.Group(); g.position.set(x, base, z); g.rotation.y = rot; world.group.add(g);
  const backing = new THREE.Mesh(new RoundedBoxGeometry(w + 0.7, h + 0.7, 0.35, 2, 0.06), trim); backing.position.y = 1.5; backing.castShadow = true; g.add(backing);
  const relief = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: cached('mural' + seed + w, () => makeReliefTexture(seed, color)), transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false })); relief.position.set(0, 1.5, 0.19); g.add(relief);
  world.addBoxCollider({ x, z, w: Math.abs(Math.cos(rot)) > 0.5 ? w + 0.7 : 0.5, d: Math.abs(Math.cos(rot)) > 0.5 ? 0.5 : w + 0.7, minY: base, maxY: base + h + 0.8 });
  return g;
}

// Stone bridge spanning along Z (`axis:'z'`, from zNear to zFar at x) or along X (`axis:'x'`, from xNear to xFar at z).
export function createBridge(world, { x, z, axis = 'z', zNear, zFar, width = 5, y, mat, trimMat, rails = true }) {
  const trim = trimMat || mat; const a0 = zNear, a1 = zFar; const mid = (a0 + a1) / 2, len = Math.abs(a1 - a0);
  const alongZ = axis === 'z'; const cx = alongZ ? x : mid, cz = alongZ ? mid : z;
  const g = new THREE.Group(); world.group.add(g);
  const deck = new THREE.Mesh(new RoundedBoxGeometry(alongZ ? width : len, 0.55, alongZ ? len : width, 2, 0.08), mat); deck.position.set(cx, y - 0.275, cz); deck.castShadow = true; deck.receiveShadow = true; g.add(deck);
  world.addPlatform({ x: cx, z: cz, w: alongZ ? width : len, d: alongZ ? len : width, y });
  // Three arches under the deck for a monumental silhouette.
  for (let i = 0; i < 3; i++) {
    const ac = a0 + (i + 0.5) * (a1 - a0) / 3; const r = Math.min(width * 0.42, len / 6);
    const a = new THREE.Mesh(new THREE.TorusGeometry(r, 0.42, 8, 18, Math.PI), trim);
    a.position.set(alongZ ? x : ac, y - 0.6, alongZ ? ac : z); a.rotation.y = Math.PI / 2; a.rotation.z = alongZ ? 0 : Math.PI / 2; a.scale.set(0.9, 1.4, 1); a.castShadow = true; g.add(a);
  }
  for (const s of [-1, 1]) {
    const lat = s * (width / 2 - 0.28);
    const px = alongZ ? x + lat : cx, pz = alongZ ? cz : z + lat;
    const beam = new THREE.Mesh(new RoundedBoxGeometry(alongZ ? 0.32 : len, 0.22, alongZ ? len : 0.32, 2, 0.05), trim); beam.position.set(px, y + 1.0, pz); beam.castShadow = true; g.add(beam);
    const n = Math.max(1, Math.floor(len / 2.4));
    for (let k = 0; k <= n; k++) {
      const ac = a0 + (k / n) * (a1 - a0); const post = new THREE.Mesh(new RoundedBoxGeometry(0.34, 1.15, 0.34, 2, 0.05), mat);
      post.position.set(alongZ ? x + lat : ac, y + 0.52, alongZ ? ac : z + lat); post.castShadow = true; g.add(post);
      if (rails) world.addBoxCollider({ x: post.position.x, z: post.position.z, w: 0.36, d: 0.36, minY: y, maxY: y + 1.05, blocksSight: false });
    }
    if (rails) world.addBoxCollider({ x: px, z: pz, w: alongZ ? 0.2 : len, d: alongZ ? len : 0.2, minY: y + 0.5, maxY: y + 1.1, blocksSight: false });
  }
  return { mid, len, x: cx, z: cz };
}

// Fallen tree trunk used as a natural bridge. Axis aligned along X or Z.
export function createFallenLog(world, { x1, z1, x2, z2, y = null, radius = 0.55, barkMat = null }) {
  const mid = new THREE.Vector3((x1 + x2) / 2, 0, (z1 + z2) / 2); const alongX = Math.abs(x2 - x1) > Math.abs(z2 - z1);
  const len = alongX ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
  const deckY = (y ?? world.heightAt(mid.x, mid.z)) + radius * 1.6;
  const mat = barkMat || new THREE.MeshStandardMaterial({ color: 0x5a4832, roughness: 0.95 });
  const log = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.08, len + 1.2, 12, 1), mat);
  log.rotation.z = Math.PI / 2; if (!alongX) log.rotation.y = Math.PI / 2;
  log.position.set(mid.x, deckY - radius * 0.9, mid.z); log.castShadow = true; log.receiveShadow = true; world.group.add(log);
  const moss = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.85, radius * 0.9, len * 0.6, 10, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x4f6a3a, roughness: 0.95, side: THREE.DoubleSide }));
  moss.rotation.copy(log.rotation); moss.position.copy(log.position); moss.position.y += 0.08; world.group.add(moss);
  world.addPlatform({ x: mid.x, z: mid.z, w: alongX ? len : radius * 1.9, d: alongX ? radius * 1.9 : len, y: deckY });
  // Root stumps at both ends.
  for (const [ex, ez] of [[x1, z1], [x2, z2]]) { const stump = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.5, radius * 1.9, 0.9, 9), mat); stump.position.set(ex, world.heightAt(ex, ez) + 0.35, ez); stump.castShadow = true; world.group.add(stump); }
  return { deckY };
}

// A dark burial chamber with an open front, sarcophagus and urns. Floor is walkable.
export function createTomb(world, { x, z, baseY = null, w = 9, d = 8, h = 4.2, mat, trimMat, axis = 'z', glow = 0x6fe6d8 }) {
  const base = baseY ?? world.heightAt(x, z); const trim = trimMat || mat;
  const g = new THREE.Group(); g.position.set(x, base, z); world.group.add(g);
  const floor = new THREE.Mesh(new RoundedBoxGeometry(w + 1.4, 0.5, d + 1.4, 2, 0.08), mat); floor.position.y = -0.1; floor.receiveShadow = true; floor.castShadow = true; g.add(floor);
  world.addPlatform({ x, z, w: w + 1.4, d: d + 1.4, y: base + 0.15 });
  const wallT = 0.7, doorW = 3.0;
  const wall = (wx, wz, ww, wd, hh) => { const m = new THREE.Mesh(new RoundedBoxGeometry(ww, hh, wd, 2, 0.06), mat); m.position.set(wx, hh / 2 + 0.15, wz); m.castShadow = true; m.receiveShadow = true; g.add(m); world.addBoxCollider({ x: x + wx, z: z + wz, w: ww, d: wd, minY: base + 0.15, maxY: base + hh + 0.15 }); };
  wall(-w / 2, 0, wallT, d, h); wall(w / 2, 0, wallT, d, h); wall(0, -d / 2, w, wallT, h);
  // Front wall with doorway
  const side = (w - doorW) / 2;
  wall(-(doorW / 2 + side / 2), d / 2, side, wallT, h); wall(doorW / 2 + side / 2, d / 2, side, wallT, h);
  const lint = new THREE.Mesh(new RoundedBoxGeometry(doorW + 1.0, h - 2.6, wallT + 0.3, 2, 0.08), trim); lint.position.set(0, 2.6 + (h - 2.6) / 2 + 0.15, d / 2); lint.castShadow = true; g.add(lint);
  const roof = new THREE.Mesh(new RoundedBoxGeometry(w + 1.6, 0.6, d + 1.6, 2, 0.08), mat); roof.position.y = h + 0.5; roof.castShadow = true; roof.receiveShadow = true; g.add(roof);
  // Sarcophagus and urns
  const sarc = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.9, 3.0, 2, 0.1), trim); sarc.position.set(0, 0.6, -d / 2 + 2.0); sarc.castShadow = true; g.add(sarc);
  const lid = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.22, 3.2, 2, 0.08), mat); lid.position.set(0, 1.15, -d / 2 + 2.0); g.add(lid);
  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: glow, emissive: glow, emissiveIntensity: 1.6, roughness: 0.2 })); emblem.position.set(0, 1.45, -d / 2 + 2.0); g.add(emblem);
  for (const [ux, uz] of [[-w / 2 + 1.2, -d / 2 + 1.2], [w / 2 - 1.2, -d / 2 + 1.2], [-w / 2 + 1.2, 0.4], [w / 2 - 1.2, 0.4]]) { const urn = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.12, 0), new THREE.Vector2(0.28, 0.25), new THREE.Vector2(0.3, 0.55), new THREE.Vector2(0.18, 0.82), new THREE.Vector2(0.22, 0.92)], 10), trim); urn.position.set(ux, 0.15, uz); urn.castShadow = true; g.add(urn); }
  world.addCircleCollider({ x, z: z - d / 2 + 2.0, r: 1.5, minY: base, maxY: base + 1.3, blocksSight: false });
  world.addUpdater((dt, t) => { emblem.rotation.y += dt * 0.9; emblem.position.y = 1.45 + Math.sin(t * 1.6) * 0.05; });
  return { center: new THREE.Vector3(x, base + 0.15, z), interior: new THREE.Vector3(x, base + 0.15, z - d / 2 + 2.6) };
}

// Group of broken huts and standing stones: a small abandoned village.
export function createVillage(world, { x, z, mat, trimMat, seed = 1, count = 4, spread = 11 }) {
  const rnd = mulberry32(seed); const trim = trimMat || mat; const mats = world.game.materials;
  const huts = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rnd() * 0.5, d = spread * (0.45 + rnd() * 0.55);
    const hx = x + Math.cos(a) * d, hz = z + Math.sin(a) * d; const by = world.heightAt(hx, hz);
    const w = 4.2 + rnd() * 1.6, dd = 4.2 + rnd() * 1.6, h = 2.6 + rnd() * 0.8; const rot = a + Math.PI / 2;
    const g = new THREE.Group(); g.position.set(hx, by, hz); g.rotation.y = rot; world.group.add(g);
    // Three low walls + a collapsed roof corner.
    const walls = [[0, dd / 2, w, 0.45], [w / 2, 0, 0.45, dd], [0, -dd / 2, w, 0.45]];
    for (const [wx, wz, ww, wd] of walls) { const m = new THREE.Mesh(new RoundedBoxGeometry(ww, h, wd, 2, 0.05), mat); m.position.set(wx, h / 2, wz); m.castShadow = true; m.receiveShadow = true; g.add(m); g.userData; }
    const beam = new THREE.Mesh(new RoundedBoxGeometry(w + 0.4, 0.28, 0.34, 2, 0.04), trim); beam.position.set(0, h + 0.1, -dd / 2); beam.castShadow = true; g.add(beam);
    const roofSlab = new THREE.Mesh(new RoundedBoxGeometry(w * 0.7, 0.24, dd * 0.8, 2, 0.05), mat); roofSlab.position.set(-0.4, h - 0.5, 0.2); roofSlab.rotation.x = 0.16; roofSlab.castShadow = true; g.add(roofSlab);
    const c = Math.cos(rot), s = Math.sin(rot);
    for (const [wx, wz, ww, wd] of walls) { const cxp = hx + c * wx + s * wz, czp = hz - s * wx + c * wz; world.addBoxCollider({ x: cxp, z: czp, w: Math.abs(c) > 0.5 ? ww : wd, d: Math.abs(c) > 0.5 ? wd : ww, minY: by, maxY: by + h }); }
    huts.push({ x: hx, z: hz, y: by, rot });
  }
  // A central standing stone with a glow.
  const sy = world.heightAt(x, z); const stone = new THREE.Mesh(new RoundedBoxGeometry(1.2, 3.6, 0.7, 2, 0.08), trim); stone.position.set(x, sy + 1.8, z); stone.castShadow = true; world.group.add(stone); world.addCircleCollider({ x, z, r: 0.75, minY: sy, maxY: sy + 3.6, blocksSight: false });
  return huts;
}

// Abandoned expedition camp: torn canvas, cold fire, crates, a flag and a field board.
export function createOldCamp(world, { x, z, baseY = null, seed = 3, color = 0xd8b26a }) {
  const rnd = mulberry32(seed); const base = baseY ?? world.heightAt(x, z); const mats = world.game.materials; const wood = mats.get('wood'); const metal = mats.get('metal');
  const g = new THREE.Group(); g.position.set(x, base, z); world.group.add(g);
  const cloth = new THREE.MeshStandardMaterial({ color: 0x7d745c, roughness: 0.96, side: THREE.DoubleSide });
  // Torn tent: one sloped cloth panel held by a leaning pole.
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.6, 6), wood); pole.position.set(0, 1.25, 0); pole.rotation.z = 0.22; pole.castShadow = true; g.add(pole);
  const clothPanel = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.9, 4, 3), cloth); clothPanel.position.set(1.0, 1.15, 0.2); clothPanel.rotation.set(-0.5, 0.2, 0.25); clothPanel.castShadow = true; g.add(clothPanel);
  for (const [cx, cz, s, ry] of [[-1.8, 1.0, 0.85, 0.3], [-1.2, 1.5, 0.62, -0.4], [1.9, -1.2, 0.7, 0.1]]) { const crate = new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 2, 0.04), wood); crate.position.set(cx, s / 2, cz); crate.rotation.y = ry; crate.castShadow = true; crate.receiveShadow = true; g.add(crate); world.addBoxCollider({ x: x + cx, z: z + cz, w: s, d: s, minY: base, maxY: base + s, blocksSight: false }); }
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + rnd() * 0.06, 0), mats.get('rockDark')); st.position.set(-0.2 + Math.cos(a) * 0.55, 0.1, -1.0 + Math.sin(a) * 0.55); g.add(st); }
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.4, 6), metal); flagPole.position.set(2.4, 1.7, 1.2); flagPole.castShadow = true; g.add(flagPole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7, 5, 1), new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide })); flag.position.set(1.82, 2.9, 1.2); g.add(flag); g.userData.flag = flag;
  const board = new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.0, 0.12, 2, 0.04), wood); board.position.set(-1.6, 1.2, -0.6); board.rotation.x = -0.18; board.rotation.y = 0.3; board.castShadow = true; g.add(board);
  world.addCircleCollider({ x: x - 1.6, z: z - 0.6, r: 0.7, minY: base, maxY: base + 1.9, blocksSight: false });
  world.addUpdater((dt, t) => { flag.rotation.y = Math.sin(t * 2.0) * 0.25; });
  return { group: g, boardPos: new THREE.Vector3(x - 1.6, base + 1.3, z - 0.4) };
}

// Shrine with a floating relic orb and two braziers — a landmark.
export function createShrine(world, { x, z, baseY = null, mat, trimMat, color = 0xffc66b, rot = 0 }) {
  const base = baseY ?? world.heightAt(x, z); const trim = trimMat || mat;
  const g = new THREE.Group(); g.position.set(x, base, z); g.rotation.y = rot; world.group.add(g);
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(3.0, 0.5, 3.0, 2, 0.08), trim); plinth.position.y = 0.25; plinth.castShadow = true; plinth.receiveShadow = true; g.add(plinth);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.95, 1.3, 12), mat); drum.position.y = 1.15; drum.castShadow = true; g.add(drum);
  const orbMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.8, roughness: 0.2, metalness: 0.3 });
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), orbMat); orb.position.y = 2.6; g.add(orb);
  const light = new THREE.PointLight(color, 5, 16, 2); light.position.y = 2.7; g.add(light);
  world.addBoxCollider({ x, z, w: 3.0, d: 3.0, minY: base, maxY: base + 1.0, blocksSight: false });
  world.addUpdater((dt, t) => { orb.rotation.y += dt * 0.8; orb.position.y = 2.6 + Math.sin(t * 1.4 + x) * 0.08; light.intensity = 4.5 + Math.sin(t * 2.1 + z) * 1.2; });
  return g;
}

// Guardian statue pair along an avenue.
export function createStatueRow(world, { x, z, count = 2, spacing = 6, axis = 'z', mat, trimMat, height = 6, orbColor = 0x6fe6d8, rot = 0 }) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const off = (i - (count - 1) / 2) * spacing;
    const sx = axis === 'x' ? x + off : x, sz = axis === 'z' ? z + off : z;
    out.push(createStatue(world, { x: sx, z: sz, baseY: world.heightAt(sx, sz), height, mat, trimMat, rot, orbColor }));
  }
  return out;
}
