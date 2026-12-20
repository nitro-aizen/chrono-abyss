import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, makeGlowTexture, makeReliefTexture } from '../core/textures.js';
import { addInteractable } from './common.js';

const cache = {};
const cached = (k, fn) => cache[k] || (cache[k] = fn());
const GLYPHS = ['◆', '●', '▲', '✦', '◈', '✧'];

function glyphTex(char, color = '#8ff7e7') {
  return cached('pg_' + char + color, () => canvasTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); ctx.font = '700 92px "Times New Roman", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = color; ctx.shadowBlur = 18; ctx.fillStyle = color; ctx.fillText(char, w / 2, h / 2 + 6);
  }));
}
function glowSprite(color, scale = 1.6, opacity = 0.45) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cached('pglow', makeGlowTexture), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(scale); return s;
}
function register(world, id, event, extra = {}) { const reg = { id, solved: false, devices: [], event, ...extra }; world.puzzleRegistry[id] = reg; return reg; }
function succeed(world, reg, pos, color, title, extra = {}) {
  if (reg.solved) return; reg.solved = true;
  const g = world.game; g.audio.play('puzzleSuccess'); g.cameraController.shake = 0.18;
  g.chronoFX.burst(pos, color, 42, 4.5, 0.14); g.toast('MECHANISM RESTORED', title + ' awakens.', 'good');
  g.emitEvent(reg.event); extra.onSolve?.();
}
function flatBase(world, x, z, flatY) { return flatY !== null && flatY !== undefined ? flatY : world.heightAt(x, z); }
function pedestal(world, x, y, z, mat, trim) {
  const dg = new THREE.Group(); dg.position.set(x, y, z); world.group.add(dg);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.72, 0.85, 10), mat); ped.position.y = 0.42; ped.castShadow = true; ped.receiveShadow = true; dg.add(ped);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.95, 10), mat); col.position.y = 1.3; col.castShadow = true; dg.add(col);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.42, 0.16, 12), trim); plate.position.y = 1.85; plate.castShadow = true; dg.add(plate);
  world.addCircleCollider({ x, z, r: 0.5, minY: y - 0.3, maxY: y + 1.95, blocksSight: false });
  return dg;
}
function hintStele(world, x, z, y, hint, title) {
  const stone = world.game.materials.get('mossStone');
  const g = new THREE.Group(); g.position.set(x, y, z); world.group.add(g);
  const slab = new THREE.Mesh(new RoundedBoxGeometry(1.0, 1.45, 0.25, 2, 0.05), stone); slab.position.y = 1.25; slab.rotation.x = -0.1; slab.castShadow = true; g.add(slab);
  const base = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.55, 0.7, 2, 0.05), stone); base.position.y = 0.27; g.add(base);
  addInteractable(world, { id: 'hint_' + title, position: new THREE.Vector3(x, y + 1.2, z), radius: 2.6, prompt: 'Study the ancient carvings', handler: (src) => { if (src === 'clone') return; world.game.audio.play('interact'); world.game.toast('THE CARVINGS READ', hint, 'info'); } });
  world.addCircleCollider({ x, z, r: 0.45, minY: y - 0.3, maxY: y + 1.85, blocksSight: false });
}

// 1. Symbol monoliths: rotate standing stones until their glyphs match the clue tablet.
export function createMonolithMatch(world, { id, x, z, y = null, event, title = 'Glyph Monoliths', hint, target = [1, 2, 0], color = 0x7de8b4, mat = null, trimMat = null, radius = 2.9 }) {
  const mats = world.game.materials; const stone = mat || mats.get('mossStone'); const trim = trimMat || stone;
  const by = flatBase(world, x, z, y); const reg = register(world, id, event, { kind: 'monoliths' });
  const n = target.length;
  const clue = new THREE.Group(); clue.position.set(x, by, z + 5.2); world.group.add(clue);
  const slab = new THREE.Mesh(new RoundedBoxGeometry(2.4, 1.5, 0.3, 2, 0.06), stone); slab.position.y = 1.5; slab.rotation.x = -0.14; slab.castShadow = true; clue.add(slab);
  target.forEach((g, i) => {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), new THREE.MeshBasicMaterial({ map: glyphTex(GLYPHS[g % GLYPHS.length], '#f2d79c'), transparent: true, depthWrite: false, toneMapped: false }));
    pl.position.set((i - (n - 1) / 2) * 0.62, 1.52, 0.17); pl.rotation.x = -0.14; clue.add(pl);
  });
  addInteractable(world, { id: id + '_clue', position: new THREE.Vector3(x, by + 1.4, z + 5.2), radius: 2.7, prompt: 'Read the glyph tablet', handler: (src) => { if (src === 'clone') return; world.game.audio.play('interact'); world.game.toast(title.toUpperCase(), hint, 'info'); } });
  world.addCircleCollider({ x, z: z + 5.2, r: 1.0, minY: by - 0.2, maxY: by + 2.2, blocksSight: false });
  target.forEach((t, i) => {
    const px = x + (i - (n - 1) / 2) * 3.4, pz = z - 3.2, py = flatBase(world, px, pz, y);
    const mono = new THREE.Group(); mono.position.set(px, py, pz); world.group.add(mono);
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.95, 2.5, 0.55, 2, 0.07), stone); body.position.y = 1.25; body.castShadow = true; body.receiveShadow = true; mono.add(body);
    const cap = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.26, 0.75, 2, 0.05), trim); cap.position.y = 2.6; cap.castShadow = true; mono.add(cap);
    const wheelMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1, roughness: 0.25, metalness: 0.35 });
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 24), wheelMat); wheel.position.set(0, 1.55, 0.33); mono.add(wheel);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyphTex(GLYPHS[0]), transparent: true, depthWrite: false })); sprite.scale.setScalar(0.66); sprite.position.set(0, 1.55, 0.46); mono.add(sprite);
    world.addCircleCollider({ x: px, z: pz, r: 0.6, minY: py - 0.3, maxY: py + 2.7, blocksSight: false });
    const dev = { index: i, value: (i + 3) % GLYPHS.length, options: GLYPHS.length, target: t, sprite, wheelMat, wheel };
    const apply = () => {
      const c = new THREE.Color().setHSL(0.45 + (dev.value / GLYPHS.length) * 0.32, 0.7, 0.6);
      dev.wheelMat.color.copy(c); dev.wheelMat.emissive.copy(c);
      dev.sprite.material.map = glyphTex(GLYPHS[dev.value % GLYPHS.length], '#' + c.getHexString()); dev.sprite.material.needsUpdate = true;
      dev.wheel.rotation.z = (dev.value / GLYPHS.length) * Math.PI * 2;
    };
    dev.applyVisual = apply; apply(); reg.devices.push(dev);
    addInteractable(world, {
      id: `${id}_${i}`, position: new THREE.Vector3(px, py + 1.5, pz), radius, cloneAllowed: true, prompt: `Turn the monolith ${i + 1}`,
      handler: () => {
        if (reg.solved) return;
        dev.value = (dev.value + 1) % dev.options; apply(); world.game.audio.play('puzzleClick');
        world.game.chronoFX.burst(new THREE.Vector3(px, py + 1.6, pz), 0x8ff7e7, 8, 1.6, 0.07);
        if (reg.devices.every((d) => d.value === d.target)) succeed(world, reg, new THREE.Vector3(x, by + 3, z), color, title);
      },
    });
  });
  hintStele(world, x, z + 3.4, flatBase(world, x, z + 3.4, y), hint, id);
  world.addUpdater((dt, t) => { for (const d of reg.devices) { d.sprite.position.y = 1.55 + Math.sin(t * 1.7 + d.index) * 0.05; d.wheel.rotation.y = Math.sin(t * 1.2 + d.index) * 0.12; } });
  return reg;
}

// 2. Gear machinery: turning one wheel also turns the next one in the line.
function makeGearMesh(radius, teeth, mat, trim) {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.26, 28), mat); disc.rotation.x = Math.PI / 2; disc.castShadow = true; g.add(disc);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const tooth = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.3, 0.28, 2, 0.04), trim); tooth.position.set(Math.cos(a) * (radius + 0.1), Math.sin(a) * (radius + 0.1), 0); tooth.rotation.z = a + Math.PI / 2; tooth.castShadow = true; g.add(tooth);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.3, radius * 0.3, 0.42, 16), trim); hub.rotation.x = Math.PI / 2; hub.castShadow = true; g.add(hub);
  for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.7, 0.12, 0.1), trim); sp.rotation.z = i * Math.PI / 4; sp.position.z = 0.15; g.add(sp); }
  return g;
}

export function createGearMachine(world, { id, x, z, y = null, event, title = 'Ancient Gearworks', hint, targets = [2, 1, 3], color = 0xc9a45c, mat = null, trimMat = null }) {
  const mats = world.game.materials; const stone = mat || mats.get('mossStone'); const trim = trimMat || mats.get('goldMetal');
  const by = flatBase(world, x, z, y); const reg = register(world, id, event, { kind: 'gears' });
  const n = targets.length;
  const frameW = n * 2.5 + 1.4;
  const frame = new THREE.Mesh(new RoundedBoxGeometry(frameW, 3.8, 0.5, 2, 0.08), stone); frame.position.set(x, by + 2.1, z - 0.42); frame.castShadow = true; frame.receiveShadow = true; world.group.add(frame);
  const baseP = new THREE.Mesh(new RoundedBoxGeometry(frameW + 0.8, 0.45, 1.9, 2, 0.08), stone); baseP.position.set(x, by + 0.22, z - 0.1); baseP.castShadow = true; baseP.receiveShadow = true; world.group.add(baseP);
  world.addBoxCollider({ x, z: z - 0.42, w: frameW, d: 0.6, minY: by, maxY: by + 4.0, blocksSight: false });
  const goalMarks = [];
  targets.forEach((t, i) => {
    const gx = x + (i - (n - 1) / 2) * 2.45, gy = by + 2.25, gz = z + 0.12;
    const wheel = new THREE.Group(); wheel.position.set(gx, gy, gz); world.group.add(wheel);
    wheel.add(makeGearMesh(0.92, 12, stone, trim));
    const mark = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.4, 3), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.4 })); mark.position.set(gx, gy + 1.28, gz); mark.rotation.z = Math.PI; world.group.add(mark); goalMarks.push(mark);
    const dev = { index: i, value: 0, options: 4, target: t % 4, wheel };
    dev.applyVisual = () => { wheel.rotation.z = (dev.value / 4) * Math.PI / 2; };
    dev.applyVisual(); reg.devices.push(dev);
    addInteractable(world, {
      id: `${id}_${i}`, position: new THREE.Vector3(gx, by + 2.2, gz + 1.0), radius: 2.6, prompt: `Turn gear wheel ${i + 1}`, cloneAllowed: false,
      handler: () => {
        if (reg.solved) return;
        for (let k = i; k < n; k++) { reg.devices[k].value = (reg.devices[k].value + 1) % 4; reg.devices[k].applyVisual(); }
        world.game.audio.play('lever'); world.game.chronoFX.burst(new THREE.Vector3(gx, by + 2.2, gz + 0.4), color, 7, 1.4, 0.06);
        if (reg.devices.every((d) => d.value === d.target)) succeed(world, reg, new THREE.Vector3(x, by + 3.2, z), color, title);
      },
    });
  });
  hintStele(world, x, z + 4.2, flatBase(world, x, z + 4.2, y), hint, id);
  world.addUpdater((dt, t) => { for (let i = 0; i < goalMarks.length; i++) { const d = reg.devices[i]; goalMarks[i].rotation.y += dt * 0.8; const done = d.value === d.target; goalMarks[i].material.emissiveIntensity = reg.solved ? 2.2 : done ? 1.7 + Math.sin(t * 5) * 0.4 : 0.5; } });
  return reg;
}

export { GLYPHS, glyphTex, glowSprite, hintStele, register, succeed, flatBase, pedestal };

// 3. Sound / tone sequence: watch and listen to the stones, then repeat the order.
export function createSoundSequence(world, { id, x, z, y = null, event, title = 'Choir Stones', hint, sequence = [0, 2, 1, 3], color = 0x7fd8ff, mat = null, trimMat = null, freqs = [261.6, 329.6, 392.0, 523.3], cloneAllowed = false }) {
  const mats = world.game.materials; const stone = mat || mats.get('mossStone'); const trim = trimMat || mats.get('goldMetal');
  const by = flatBase(world, x, z, y); const reg = register(world, id, event, { kind: 'tones' }); reg.sequence = sequence;
  const n = freqs.length; const stones = []; let progress = 0, playing = false, playT = 0, queue = [];
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.15 + (i / (n - 1)) * 0.7) + Math.PI;
    const sx = x + Math.cos(a) * 4.4, sz = z + Math.sin(a) * 4.4, sy = flatBase(world, sx, sz, y);
    const dg = pedestal(world, sx, sy, sz, stone, trim);
    const hue = new THREE.Color().setHSL((i / n) * 0.8, 0.75, 0.6);
    const glowMat = new THREE.MeshStandardMaterial({ color: hue, emissive: hue, emissiveIntensity: 0.4, roughness: 0.2, metalness: 0.3 });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), glowMat); crystal.position.y = 2.5; crystal.scale.y = 1.5; dg.add(crystal);
    const halo = glowSprite(hue.getHex(), 1.5, 0.0); halo.position.y = 2.5; dg.add(halo);
    const st = { i, glowMat, halo, crystal, pos: new THREE.Vector3(sx, sy + 1.4, sz), flash: 0, hue };
    stones.push(st);
    reg.devices.push({ index: i, value: 0, options: 2, target: 1, applyVisual: () => {} });
    addInteractable(world, {
      id: `${id}_${i}`, position: new THREE.Vector3(sx, sy + 1.5, sz), radius: 2.6, prompt: `Strike the ${title} ${i + 1}`, cloneAllowed,
      handler: () => {
        if (reg.solved || playing) return;
        st.flash = 1; world.game.audio.tone({ freq: freqs[i], dur: 0.5, type: 'sine', gain: 0.16 }); world.game.audio.play('puzzleClick');
        if (i === sequence[progress]) {
          progress++; st.glowMat.emissiveIntensity = 1.8; world.game.audio.play('puzzleSuccess');
          if (progress >= sequence.length) succeed(world, reg, new THREE.Vector3(x, by + 3, z - 2), color, title);
        } else { progress = 0; world.game.audio.play('puzzleFail'); world.game.toast('THE STONES FALL SILENT', 'The order was wrong. Listen to the stones again.', 'info'); startPlay(); }
      },
    });
  }
  function startPlay() {
    if (reg.solved) return; playing = true; playT = 0; queue = sequence.map((s, k) => ({ s, at: 0.5 + k * 0.85, done: false })); progress = 0;
    for (const st of stones) { st.glowMat.emissiveIntensity = 0.4; }
    world.game.toast('THE STONES BEGIN TO SING', 'Listen and watch. Repeat the order on the stones.', 'info');
  }
  const ls = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.5, 1.1, 2, 0.07), stone); ls.position.set(x, by + 0.25, z + 2.6); ls.castShadow = true; world.group.add(ls);
  world.addCircleCollider({ x, z: z + 2.6, r: 0.75, minY: by, maxY: by + 0.55, blocksSight: false });
  addInteractable(world, { id: id + '_listen', position: new THREE.Vector3(x, by + 0.8, z + 2.6), radius: 4.2, prompt: 'Touch the listening stone', handler: (src) => { if (src === 'clone') return; startPlay(); } });
  hintStele(world, x - 3.2, z + 4.0, flatBase(world, x - 3.2, z + 4.0, y), hint, id);
  world.addUpdater((dt, t) => {
    if (playing && !reg.solved) {
      playT += dt;
      for (const q of queue) {
        if (!q.done && playT >= q.at) {
          q.done = true; const st = stones[q.s];
          world.game.audio.tone({ freq: freqs[q.s], dur: 0.5, type: 'sine', gain: 0.16 });
          world.game.chronoFX.burst(st.pos, st.hue.getHex(), 8, 1.6, 0.07);
        }
      }
      if (playT > queue[queue.length - 1].at + 0.6) playing = false;
    }
    for (const st of stones) {
      const active = st.flash > 0 || (playing && queue.some((q) => q.s === st.i && playT >= q.at - 0.35 && playT < q.at + 0.45));
      st.flash = Math.max(0, st.flash - dt * 2.5);
      const target = reg.solved ? 2.0 : active ? 6.5 : 0.4 + Math.sin(t * 1.6 + st.i) * 0.12;
      st.glowMat.emissiveIntensity += (target - st.glowMat.emissiveIntensity) * Math.min(1, dt * (active ? 16 : 6));
      st.halo.material.opacity = Math.min(0.6, st.glowMat.emissiveIntensity * 0.12);
      st.crystal.rotation.y += dt * (active ? 3.2 : 0.5); st.crystal.position.y = 2.5 + Math.sin(t * 1.8 + st.i) * 0.05;
    }
  });
  return reg;
}

// 4. Pressure plates: every plate must be held at once. Use a time echo to hold the far plate.
export function createPressurePlates(world, { id, x, z, y = null, event, title = 'Burden Stones', hint, plates = [{ dx: -1.4, dz: 0 }, { dx: 1.4, dz: 0 }], hold = 1.4, color = 0xffc66b, mat = null, trimMat = null }) {
  const mats = world.game.materials; const stone = mat || mats.get('mossStone'); const trim = trimMat || mats.get('goldMetal');
  const by = flatBase(world, x, z, y); const reg = register(world, id, event, { kind: 'plates' });
  const list = plates.map((p, i) => {
    const px = x + p.dx, pz = z + p.dz, py = flatBase(world, px, pz, y);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x3a4a46, roughness: 0.5, metalness: 0.5, emissive: color, emissiveIntensity: 0.15 });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.16, 28), ringMat); plate.position.set(px, py + 0.08, pz); plate.receiveShadow = true; plate.castShadow = true; world.group.add(plate);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.06, 8, 36), trim); rim.rotation.x = Math.PI / 2; rim.position.set(px, py + 0.17, pz); world.group.add(rim);
    const glow = glowSprite(color, 2.0, 0.0); glow.position.set(px, py + 0.6, pz); world.group.add(glow);
    reg.devices.push({ index: i, value: 0, options: 2, target: 1, applyVisual: () => {} });
    return { x: px, z: pz, y: py + 0.16, ringMat, rim, glow, held: 0 };
  });
  reg.plates = list.map((pl) => ({ x: pl.x, y: pl.y, z: pl.z }));
  hintStele(world, x, z + 4.2, flatBase(world, x, z + 4.2, y), hint, id);
  world.addUpdater((dt, t) => {
    if (reg.solved) return;
    const g = world.game, p = g.player?.root?.position; const clones = g.timeSystem?.clones || [];
    let all = true, any = false;
    for (const pl of list) {
      let on = false;
      if (p && Math.hypot(p.x - pl.x, p.z - pl.z) < 1.0 && Math.abs(p.y - pl.y) < 1.5) on = true;
      if (!on) for (const c of clones) { if (!c.active || c.t > c.recDuration) continue; const cp = c.root.position; if (Math.hypot(cp.x - pl.x, cp.z - pl.z) < 1.0 && Math.abs(cp.y - pl.y) < 1.7) { on = true; break; } }
      any = any || on;
      pl.held = on ? pl.held + dt : Math.max(0, pl.held - dt * 1.5);
      const k = Math.min(1, pl.held / hold);
      pl.ringMat.emissiveIntensity = 0.15 + k * (1.8 + Math.sin(t * 8) * 0.3);
      pl.rim.rotation.z += dt * (on ? 1.6 : 0.2);
      pl.glow.material.opacity = k * 0.45;
      if (pl.held < hold) all = false;
    }
    if (all && any) succeed(world, reg, new THREE.Vector3(x, by + 1.5, z), color, title);
  });
  return reg;
}

// 5. Energy circuit: activate the relay pillars in the correct order.
export function createConduitCircuit(world, { id, x, z, y = null, event, title = 'Aether Conduits', hint, count = 4, order = [2, 0, 3, 1], color = 0x6fe6ff, mat = null, trimMat = null, spacing = 3.2 }) {
  const mats = world.game.materials; const stone = mat || mats.get('mossStone'); const trim = trimMat || mats.get('goldMetal');
  const by = flatBase(world, x, z, y); const reg = register(world, id, event, { kind: 'conduit' }); reg.order = order;
  const nodes = []; let progress = 0;
  const lineMat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95, toneMapped: false });
  const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 2 * 3), 3));
  const line = new THREE.LineSegments(lineGeo, lineMat); line.frustumCulled = false; world.group.add(line);
  for (let i = 0; i < count; i++) {
    const px = x + (i - (count - 1) / 2) * spacing, pz = z - Math.abs(i - (count - 1) / 2) * 0.4, py = flatBase(world, px, pz, y);
    const dg = pedestal(world, px, py, pz, stone, trim);
    const glowMat = new THREE.MeshStandardMaterial({ color: 0x223330, emissive: color, emissiveIntensity: 0.15, roughness: 0.25, metalness: 0.4 });
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), glowMat); orb.position.y = 2.5; dg.add(orb);
    const halo = glowSprite(color, 2.0, 0); halo.position.y = 2.5; dg.add(halo);
    const node = { i, px, py, pz, glowMat, orb, halo, lit: false };
    nodes.push(node);
    reg.devices.push({ index: i, value: 0, options: 2, target: 1, applyVisual: () => {} });
    addInteractable(world, {
      id: `${id}_${i}`, position: new THREE.Vector3(px, py + 1.5, pz), radius: 2.7, prompt: `Channel energy into relay ${i + 1}`, cloneAllowed: true,
      handler: () => {
        if (reg.solved || node.lit) return;
        if (i === order[progress]) { node.lit = true; progress++; world.game.audio.tone({ freq: 330 + progress * 90, dur: 0.3, type: 'triangle', gain: 0.12 }); world.game.audio.play('puzzleClick'); world.game.chronoFX.burst(new THREE.Vector3(px, py + 2, pz), color, 10, 2, 0.08); if (progress >= order.length) succeed(world, reg, new THREE.Vector3(x, by + 3, z), color, title); }
        else { for (const nd of nodes) nd.lit = false; progress = 0; world.game.audio.play('puzzleFail'); world.game.toast('THE CIRCUIT BREAKS', 'The relays reset. The carvings show the order: ' + hint, 'info'); }
      },
    });
  }
  hintStele(world, x, z + 4.4, flatBase(world, x, z + 4.4, y), hint, id);
  world.addUpdater((dt, t) => {
    const pos = lineGeo.attributes.position.array; let seg = 0;
    for (const nd of nodes) {
      const target = reg.solved ? 2.2 : nd.lit ? 2.0 + Math.sin(t * 6 + nd.i) * 0.4 : 0.12;
      nd.glowMat.emissiveIntensity += (target - nd.glowMat.emissiveIntensity) * Math.min(1, dt * 8);
      nd.halo.material.opacity = nd.lit || reg.solved ? 0.4 : 0;
      nd.orb.rotation.y += dt * (nd.lit ? 2.4 : 0.4); nd.orb.position.y = 2.5 + Math.sin(t * 1.6 + nd.i) * 0.05;
    }
    for (let k = 0; k < order.length - 1; k++) {
      const a = nodes[order[k]], b = nodes[order[k + 1]]; const show = reg.solved || (a.lit && b.lit);
      const o = seg * 6; pos[o] = show ? a.px : 0; pos[o + 1] = show ? a.py + 2.2 : -999; pos[o + 2] = show ? a.pz : 0; pos[o + 3] = show ? b.px : 0; pos[o + 4] = show ? b.py + 2.2 : -999; pos[o + 5] = show ? b.pz : 0; seg++;
    }
    lineGeo.attributes.position.needsUpdate = true;
  });
  return reg;
}
// 6. Light reflection: rotate mirrors until the beam reaches the receiver.
export function createMirrorBeam(world, { id, x, z, y = null, event, title = 'Mirror Alignment', hint, dir = [1, 0], mirrors = [], receiver = { dx: 14, dz: 0 }, color = 0xffe6a0, mat = null, trimMat = null }) {
  const mats = world.game.materials; const stone = mat || mats.get('mossStone'); const trim = trimMat || mats.get('goldMetal');
  const by = flatBase(world, x, z, y); const reg = register(world, id, event, { kind: 'mirrorbeam' });
  const emit = new THREE.Group(); emit.position.set(x, by, z); world.group.add(emit);
  const base = new THREE.Mesh(new RoundedBoxGeometry(1.1, 1.8, 1.1, 2, 0.08), stone); base.position.y = 0.9; base.castShadow = true; emit.add(base);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: color, emissiveIntensity: 2.2, roughness: 0.2 });
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), stoneMat); orb.position.y = 2.05; emit.add(orb);
  const egl = glowSprite(color, 2.4, 0.4); egl.position.y = 2.05; emit.add(egl);
  world.addCircleCollider({ x, z, r: 0.7, minY: by, maxY: by + 2.4, blocksSight: false });

  const rx = x + receiver.dx, rz = z + receiver.dz, ry = flatBase(world, rx, rz, y);
  const recMat = new THREE.MeshStandardMaterial({ color: 0x223330, emissive: color, emissiveIntensity: 0.3, roughness: 0.2, metalness: 0.4 });
  const rec = new THREE.Group(); rec.position.set(rx, ry, rz); world.group.add(rec);
  const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.95, 0.7, 8), stone); rp.position.y = 0.35; rp.castShadow = true; rec.add(rp);
  const rcryst = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), recMat); rcryst.position.y = 1.55; rcryst.scale.y = 1.5; rec.add(rcryst);
  const rglow = glowSprite(color, 2.2, 0.08); rglow.position.y = 1.55; rec.add(rglow);
  world.addCircleCollider({ x: rx, z: rz, r: 0.7, minY: ry, maxY: ry + 2.2, blocksSight: false });

  const mirrorData = mirrors.map((m, i) => {
    const mx = x + m.dx, mz = z + m.dz, my = flatBase(world, mx, mz, y);
    pedestal(world, mx, my, mz, stone, trim);
    const piv = new THREE.Group(); piv.position.set(mx, my + 2.48, mz); world.group.add(piv);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.08), new THREE.MeshStandardMaterial({ color: 0xd9f4ff, emissive: color, emissiveIntensity: 0.7, metalness: 0.95, roughness: 0.06 })); panel.castShadow = true; piv.add(panel);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.05, 6, 24), trim); piv.add(frame);
    const dev = { index: i, value: (m.start ?? 0) % 2, options: 2, target: m.target ?? 0, piv };
    dev.applyVisual = () => { piv.rotation.y = dev.value === 0 ? Math.PI / 4 : -Math.PI / 4; };
    dev.applyVisual(); reg.devices.push(dev);
    const md = { x: mx, z: mz, dev };
    addInteractable(world, { id: `${id}_${i}`, position: new THREE.Vector3(mx, my + 1.6, mz), radius: 2.6, prompt: `Rotate mirror ${i + 1}`, cloneAllowed: true,
      handler: () => { if (reg.solved) return; dev.value = (dev.value + 1) % 2; dev.applyVisual(); world.game.audio.play('puzzleClick'); recalc(); } });
    return md;
  });
  const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const beamGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 6, 1, true);
  const beams = []; for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(beamGeo, beamMat); b.visible = false; world.group.add(b); beams.push(b); }
  const ey = by + 2.05, ryBeam = ry + 1.55;
  function recalc() {
    let px = x, pz = z, dirX = dir[0], dirZ = dir[1], hit = false, bi = 0;
    for (let bounce = 0; bounce < 7; bounce++) {
      const len = Math.hypot(dirX, dirZ) || 1; dirX /= len; dirZ /= len;
      let best = null, bestT = 999, bestKind = null;
      for (const m of mirrorData) { const t = (m.x - px) * dirX + (m.z - pz) * dirZ; if (t < 0.2) continue; const cx = px + dirX * t, cz = pz + dirZ * t; if (Math.hypot(cx - m.x, cz - m.z) < 0.8 && t < bestT) { bestT = t; best = m; bestKind = 'mirror'; } }
      { const t = (rx - px) * dirX + (rz - pz) * dirZ; if (t > 0.2) { const cx = px + dirX * t, cz = pz + dirZ * t; if (Math.hypot(cx - rx, cz - rz) < 1.0 && t < bestT) { bestT = t; best = { x: rx, z: rz }; bestKind = 'receiver'; } } }
      const ex = best ? px + dirX * bestT : px + dirX * 24, ez = best ? pz + dirZ * bestT : pz + dirZ * 24;
      if (bi < beams.length) {
        const b = beams[bi++]; const dx = ex - px, dz = ez - pz; const L = Math.hypot(dx, dz);
        b.visible = true; b.position.set((px + ex) / 2, bounce === 0 ? ey : ryBeam, (pz + ez) / 2);
        b.scale.set(1, Math.max(0.01, L), 1);
        b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / (L || 1), 0, dz / (L || 1)));
      }
      if (!best) break;
      if (bestKind === 'receiver') { hit = true; break; }
      // Mirror reflection across a diagonal mirror: state 0 swaps the axes ('/'), state 1 negates and swaps ('\\').
      if (best.dev.value === 0) { const t = dirX; dirX = dirZ; dirZ = t; } else { const t = dirX; dirX = -dirZ; dirZ = -t; }
      px = best.x + dirX * 0.35; pz = best.z + dirZ * 0.35;
    }
    for (let k = bi; k < beams.length; k++) beams[k].visible = false;
    recMat.emissiveIntensity = hit ? 2.2 : 0.3; rglow.material.opacity = hit ? 0.45 : 0.08;
    if (hit) succeed(world, reg, new THREE.Vector3(rx, ry + 1.6, rz), color, title);
    return hit;
  }
  hintStele(world, x, z + 4.6, flatBase(world, x, z + 4.6, y), hint, id);
  recalc();
  world.addUpdater((dt, t) => { orb.rotation.y += dt * 1.2; rcryst.rotation.y += dt * 0.9; rcryst.position.y = 1.55 + Math.sin(t * 1.8) * 0.06; beamMat.opacity = 0.7 + Math.sin(t * 4) * 0.15; });
  return reg;
}

// 7. Hidden passage: a cracked wall that slides away when examined.
export function createHiddenPassage(world, { id, x, z, y = null, event, title = 'Hidden Passage', hint = 'A hairline crack runs through the stone.', reward = 'Ancient Relic', alloy = 3, color = 0xffd58a, mat = null, trimMat = null, reveal = { dx: 0, dz: -3.2 } }) {
  const mats = world.game.materials; const stone = mat || mats.get('mossStone'); const trim = trimMat || mats.get('goldMetal');
  const by = flatBase(world, x, z, y); const reg = register(world, id, event, { kind: 'secret' });
  const wallMat = stone.clone(); wallMat.transparent = true; wallMat.opacity = 1;
  const wall = new THREE.Group(); wall.position.set(x, by, z); world.group.add(wall);
  const frame = new THREE.Mesh(new RoundedBoxGeometry(4.2, 4.0, 0.5, 2, 0.08), trim); frame.position.set(x, by + 2.0, z - 0.22); frame.castShadow = true; frame.receiveShadow = true; world.group.add(frame);
  const slab = new THREE.Mesh(new RoundedBoxGeometry(3.3, 3.5, 0.55, 2, 0.06), wallMat); slab.position.set(0, 1.78, 0); slab.castShadow = true; slab.receiveShadow = true; wall.add(slab);
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.8), new THREE.MeshBasicMaterial({ map: cached('crack' + id, () => makeReliefTexture(id.length + 23, '#d9c08a')), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false })); crack.position.set(0.2, 1.8, 0.29); wall.add(crack);
  const glow = glowSprite(color, 2.2, 0.25); glow.position.set(0, 1.9, 0.5); wall.add(glow);
  const collider = { type: 'box', minX: x - 1.7, maxX: x + 1.7, minZ: z - 0.35, maxZ: z + 0.35, minY: by - 0.3, maxY: by + 3.6, blocksSight: true, phase: null };
  world.colliders.push(collider);
  const ax = x + reveal.dx, az = z + reveal.dz, ay = flatBase(world, ax, az, y);
  const cache = new THREE.Group(); cache.position.set(ax, ay, az); world.group.add(cache);
  const cb = new THREE.Mesh(new RoundedBoxGeometry(1.25, 0.62, 0.82, 2, 0.06), mats.get('wood')); cb.position.y = 0.31; cb.castShadow = true; cache.add(cb);
  for (const sx of [-0.48, 0.48]) { const band = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.66, 0.86, 2, 0.03), trim); band.position.set(sx, 0.33, 0); cache.add(band); }
  const lid = new THREE.Mesh(new RoundedBoxGeometry(1.25, 0.26, 0.82, 2, 0.09), mats.get('wood')); lid.position.set(0, 0.74, -0.3); lid.rotation.x = -0.4; cache.add(lid);
  const cglow = glowSprite(color, 2.0, 0.35); cglow.position.y = 0.8; cache.add(cglow);
  world.addCircleCollider({ x: ax, z: az, r: 0.8, minY: ay - 0.3, maxY: ay + 0.9, blocksSight: false });
  let opened = false, anim = 0, searched = false;
  reg.reopen = () => { reg.solved = true; opened = true; anim = 1; slab.position.set(2.8, 1.78 - 3.3, 0); wallMat.opacity = 0.3; crack.material.opacity = 0; const ci = world.colliders.indexOf(collider); if (ci >= 0) world.colliders.splice(ci, 1); };
  addInteractable(world, {
    id: id + '_wall', position: new THREE.Vector3(x, by + 1.5, z + 1.4), radius: 2.7, prompt: 'Examine the cracked wall',
    handler: (src) => {
      if (src === 'clone' || reg.solved) return; reg.solved = true; opened = true;
      const ci = world.colliders.indexOf(collider); if (ci >= 0) world.colliders.splice(ci, 1);
      world.game.audio.play('door'); world.game.audio.play('puzzleSuccess'); world.game.cameraController.shake = 0.2;
      world.game.chronoFX.burst(new THREE.Vector3(x, by + 1.8, z + 0.4), color, 34, 3.4, 0.12);
      world.game.collectItem(reward, { side: true }); world.game.addItem('Ancient Alloy', alloy, true);
      world.game.toast('HIDDEN PASSAGE FOUND', title + '. ' + hint, 'good');
      world.game.emitEvent(event);
    },
  });
  addInteractable(world, { id: id + '_cache', position: new THREE.Vector3(ax, ay + 0.7, az), radius: 2.8, prompt: 'Search the hidden cache', handler: (src) => { if (src === 'clone' || !reg.solved || searched) return; searched = true; cglow.visible = false; world.game.audio.play('pickup'); world.game.toast('HIDDEN CACHE', 'Supplies left by those who came before.', 'info'); world.game.addItem('Ancient Alloy', 2, true); } });
  world.addUpdater((dt, t) => {
    glow.material.opacity = 0.2 + Math.sin(t * 2.2 + x) * 0.08;
    if (opened && anim < 1) { anim = Math.min(1, anim + dt * 0.9); slab.position.y = 1.78 - anim * 3.3; slab.position.x = anim * 2.8; wallMat.opacity = 1 - anim * 0.7; crack.material.opacity = 0.55 * (1 - anim); }
  });
  return reg;
}

// 8. Moving lift platform: rides between two levels; step on at the bottom, off at the top.
export function createLiftPlatform(world, { x, z, w = 3.2, d = 3.2, y0, y1, period = 12, phase = 0, mat = null, trimMat = null, color = 0x8bd8ff }) {
  const mats = world.game.materials; const stone = mat || mats.get('stoneBlock') || mats.get('mossStone'); const trim = trimMat || mats.get('goldMetal');
  const mesh = new THREE.Group(); mesh.position.set(x, y0, z); world.group.add(mesh);
  const deck = new THREE.Mesh(new RoundedBoxGeometry(w, 0.34, d, 2, 0.06), stone); deck.castShadow = true; deck.receiveShadow = true; mesh.add(deck);
  for (const sx of [-1, 1]) { const rail = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.16, d, 2, 0.04), trim); rail.position.set(sx * (w / 2 - 0.1), 0.62, 0); mesh.add(rail); for (const sz of [-1, 1]) { const post = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.9, 0.18, 2, 0.04), trim); post.position.set(sx * (w / 2 - 0.1), 0.42, sz * (d / 2 - 0.1)); mesh.add(post); } }
  const under = new THREE.Mesh(new THREE.TorusGeometry(Math.min(w, d) * 0.32, 0.06, 8, 32), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.5 })); under.rotation.x = Math.PI / 2; under.position.y = -0.3; mesh.add(under);
  const ug = glowSprite(color, 2.6, 0.28); ug.position.y = -0.35; mesh.add(ug);
  const plat = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y: y0, phase: null };
  world.platforms.push(plat);
  const mid = (y0 + y1) / 2, amp = Math.abs(y1 - y0) / 2;
  world.addUpdater((dt, t) => {
    const y = mid + Math.sin((t / period) * Math.PI * 2 + phase) * amp;
    plat.y = y + 0.17; mesh.position.y = y; under.rotation.z += dt * 1.2;
  });
  return plat;
}

// 9. Barrier door: opens when its puzzle or echo seal is solved.
export function createBarrier(world, { id, x, z, y = null, w = 5, h = 4.2, d = 0.7, rot = 0, mat = null, trimMat = null, color = 0x6fe6d8, label = 'sealed door' }) {
  const mats = world.game.materials; const stone = mat || mats.get('mossStone'); const trim = trimMat || mats.get('goldMetal');
  const by = flatBase(world, x, z, y);
  const g = new THREE.Group(); g.position.set(x, by, z); g.rotation.y = rot; world.group.add(g);
  for (const s of [-1, 1]) { const col = new THREE.Mesh(new RoundedBoxGeometry(0.8, h + 0.5, 1.2, 2, 0.08), stone); col.position.set(s * (w / 2 + 0.3), (h + 0.5) / 2, 0); col.castShadow = true; g.add(col); }
  const lintel = new THREE.Mesh(new RoundedBoxGeometry(w + 1.8, 0.8, 1.4, 2, 0.08), trim); lintel.position.set(0, h + 0.35, 0); lintel.castShadow = true; g.add(lintel);
  const panel = new THREE.Group(); g.add(panel);
  const slab = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.06), stone); slab.position.set(0, h / 2, 0); slab.castShadow = true; slab.receiveShadow = true; panel.add(slab);
  const glowMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.3 });
  for (let i = 0; i < 3; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.14, d + 0.06), glowMat); bar.position.set(0, h * (0.25 + i * 0.25), 0); panel.add(bar); }
  const sg = glowSprite(color, 3.2, 0.28); sg.position.set(0, h * 0.55, 0.6); g.add(sg);
  const hw = rot ? d / 2 + 0.1 : w / 2 + 0.3, hd = rot ? w / 2 + 0.3 : d / 2 + 0.1;
  const collider = { type: 'box', minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, minY: by - 0.3, maxY: by + h + 0.3, blocksSight: true, phase: null };
  world.colliders.push(collider);
  let openT = 0, opening = false;
  const barrier = {
    id, center: new THREE.Vector3(x, by + 1.6, z), collider, opened: false,
    open() {
      if (this.opened) return; this.opened = true; opening = true;
      const i = world.colliders.indexOf(collider); if (i >= 0) world.colliders.splice(i, 1);
      world.game.audio.play('door'); world.game.audio.play('puzzleSuccess'); world.game.cameraController.shake = 0.16;
      world.game.chronoFX.burst(new THREE.Vector3(x, by + 1.6, z), color, 30, 3.4, 0.12);
      world.game.toast('PASSAGE OPEN', 'The ' + label + ' slides open.', 'good');
    },
    forceOpen() { this.opened = true; opening = true; openT = 1; const i = world.colliders.indexOf(collider); if (i >= 0) world.colliders.splice(i, 1); panel.visible = false; sg.visible = false; },
  };
  world.addUpdater((dt, t) => {
    sg.material.opacity = 0.22 + Math.sin(t * 2.6 + x) * 0.08;
    glowMat.emissiveIntensity = 1.4 + Math.sin(t * 3 + z) * 0.3;
    if (opening && openT < 1) { openT = Math.min(1, openT + dt * 0.9); panel.position.y = -openT * (h + 0.4); }
    panel.visible = openT < 0.98; sg.visible = openT < 0.6;
  });
  return barrier;
}

// 10. Echo gate: an Echo Seal that opens a barrier. Record a walk onto the seal, replay the echo.
export function createEchoGate(world, { id, x, z, y = null, event, barrier, color = 0x7cf2de, prompt = 'Activate the Echo Seal' }) {
  const by = flatBase(world, x, z, y); const reg = register(world, id, event, { kind: 'echogate' });
  const g = new THREE.Group(); g.position.set(x, by, z); world.group.add(g);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 0.22, 32), new THREE.MeshStandardMaterial({ color: 0x3a4a46, roughness: 0.55, metalness: 0.5 })); pad.position.y = 0.11; pad.receiveShadow = true; g.add(pad);
  const ringMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.5 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 8, 48), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.25; g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 8, 40), ringMat); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.26; g.add(ring2);
  const light = new THREE.PointLight(color, 3, 10, 2); light.position.y = 0.8; g.add(light);
  const halo = glowSprite(color, 2.4, 0.2); halo.position.y = 0.9; g.add(halo);
  world.addPlatform({ x, z, w: 2.8, d: 2.8, y: by + 0.22 });
  let solved = false, holdT = 0, active = false;
  reg.reopen = () => { solved = true; reg.solved = true; active = false; barrier?.forceOpen?.(); };
  addInteractable(world, {
    id, position: new THREE.Vector3(x, by + 0.6, z), radius: 2.9, cloneAllowed: true, prompt,
    handler: (source) => {
      if (solved) return;
      if (source === 'clone') { active = true; holdT = 0; world.game.toast('ECHO GATE RESONATING', 'The echo holds the seal steady. Stay close for three seconds.', 'good'); world.game.audio.play('puzzleClick'); }
      else { world.game.toast('THE SEAL NEEDS A MEMORY', 'Record yourself activating the seal [T], then replay the echo [T].', 'info'); world.game.audio.play('puzzleFail'); }
    },
  });
  world.addUpdater((dt, t) => {
    const on = active && !solved;
    ringMat.emissiveIntensity = solved ? 2.4 : on ? 1.6 + Math.sin(t * 9) * 0.5 : 0.55 + Math.sin(t * 2) * 0.15;
    halo.material.opacity = solved ? 0.5 : on ? 0.4 : 0.16;
    ring.rotation.z += dt * (solved ? 1.8 : on ? 2.6 : 0.35); ring2.rotation.z -= dt * (solved ? 1.2 : on ? 1.9 : 0.25);
    light.intensity = solved ? 9 : on ? 6 : 2.4;
    if (on) {
      holdT += dt; const k = Math.min(1, holdT / 3.0); ring.scale.setScalar(1 + k * 0.25);
      if (k >= 1) {
        solved = true; reg.solved = true; active = false; world.game.audio.play('puzzleSuccess'); world.game.toast('ECHO SEAL HELD', 'The memory carried the weight.', 'good');
        world.game.chronoFX.burst(new THREE.Vector3(x, by + 1, z), color, 40, 4.5, 0.14);
        barrier?.open?.(); world.game.emitEvent(event);
      }
    } else if (!solved) { holdT = Math.max(0, holdT - dt); ring.scale.setScalar(1); }
  });
  return reg;
}

// 11. Climbable rock face with roots/rungs leading to a ledge.
export function createClimbFace(world, { id, x, z, baseY, topY, halfWidth = 1.1, exitX = x, exitZ = null, wallW = 5, wallD = 1.0, mat = null, prompt = 'Climb the rock face' }) {
  const yaw = Math.PI; if (exitZ === null) exitZ = z - (wallD / 2 + 1.1);
  const mats = world.game.materials; const stone = mat || mats.get('mossStone');
  const g = new THREE.Group(); g.position.set(x, baseY, z); g.rotation.y = yaw; world.group.add(g);
  const wall = new THREE.Mesh(new RoundedBoxGeometry(wallW, topY - baseY + 1.2, wallD, 2, 0.15), stone); wall.position.set(0, (topY - baseY + 1.2) / 2 - 0.2, -wallD / 2 - 0.12); wall.castShadow = true; wall.receiveShadow = true; g.add(wall);
  for (let i = 0; i < Math.floor((topY - baseY) / 0.5); i++) {
    const rung = new THREE.Mesh(new RoundedBoxGeometry(halfWidth * 2, 0.1, 0.16, 2, 0.03), mats.get('wood')); rung.position.set((i % 2) ? 0.12 : -0.12, 0.45 + i * 0.5, 0.02); g.add(rung);
  }
  for (const sx of [-0.8, 0.8]) { const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, topY - baseY, 5), new THREE.MeshStandardMaterial({ color: 0x3f5f35, roughness: 0.95 })); vine.position.set(sx, (topY - baseY) / 2, 0.05); vine.rotation.z = sx * 0.08; g.add(vine); }
  const ledge = new THREE.Mesh(new RoundedBoxGeometry(wallW, 0.5, 2.6, 2, 0.1), stone); ledge.position.set(0, topY - 0.25, -wallD / 2 - 1.1); ledge.castShadow = true; ledge.receiveShadow = true; g.add(ledge);
  world.addPlatform({ x, z: z - (wallD / 2 + 1.1), w: wallW, d: 2.6, y: topY });
  world.addBoxCollider({ x, z: z - wallD / 2 - 0.12, w: wallW, d: wallD, minY: baseY, maxY: topY });
  const zone = { x, z: z + 0.42, yaw, baseY, topY, halfWidth, exitX, exitZ };
  addInteractable(world, { id, position: new THREE.Vector3(x, baseY + 1.3, z + 1.0), radius: 3.2, prompt, handler: () => world.game.player.startClimb(zone) });
  return { zone, topY };
}
