import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  normalizeCharacter, SKIN_TONES, FACES, HAIR_COLORS, BEARDS, EYE_COLORS, EYEBROWS,
  JACKETS, CLOTH_COLORS, LEATHER_COLORS, PACKS, ACCESSORIES, CORE_COLORS,
} from '../data/character.js';

const LOCOMOTION = { Walk_Loop: true, Jog_Fwd_Loop: true, Sprint_Loop: true };
const UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Handles skeletal animation playback and blending for both the explorer and time clones.
export class AnimationController {
  constructor(visual, animations) {
    this.visual = visual;
    this.mixer = new THREE.AnimationMixer(visual);
    this.actions = {}; this.durations = {};
    this.current = null;
    this.currentName = '';
    this.targetTimeScale = 1; this.timeScale = 1;
    for (const clip of animations || []) {
      const action = this.mixer.clipAction(clip);
      action.enabled = true; action.setEffectiveWeight(0); action.setEffectiveTimeScale(1);
      this.actions[clip.name] = action; this.durations[clip.name] = clip.duration || 1;
    }
    this.has = (name) => !!this.actions[name];
  }

  play(name, fade = 0.24, timeScale = 1) {
    const next = this.actions[name] || this.actions.Idle_Loop || Object.values(this.actions)[0];
    if (!next) return;
    const target = Math.max(0.01, timeScale);
    if (this.current === next) { this.targetTimeScale = target; return; }
    const prev = this.current, prevName = this.currentName;
    next.reset(); next.enabled = true; next.setEffectiveTimeScale(target); next.setEffectiveWeight(1).play();
    // Walk, jog and sprint are stride cycles: start the new clip at the same point of the stride
    // so the feet stay in step while the two clips cross-fade.
    if (prev && LOCOMOTION[prevName] && LOCOMOTION[name]) {
      const phase = ((prev.time / (this.durations[prevName] || 1)) % 1 + 1) % 1;
      next.time = phase * (this.durations[name] || 1);
    }
    // Switching from/to Idle uses a slightly longer fade so the first step eases in.
    if (prev) prev.crossFadeTo(next, Math.max(0.01, fade), false); else next.fadeIn(Math.max(0.01, fade));
    this.current = next; this.currentName = name; this.targetTimeScale = target; this.timeScale = target;
  }

  // Negative values play a clip backwards (used when climbing down); keep a small floor on the size.
  setTimeScale(scale) {
    if (!Number.isFinite(scale)) return;
    const mag = Math.max(0.02, Math.abs(scale));
    this.targetTimeScale = scale < 0 ? -mag : mag;
  }

  update(dt) {
    if (this.current && dt > 0) {
      // Ease playback speed changes instead of snapping, so speed-ups and slow-downs flow.
      this.timeScale += (this.targetTimeScale - this.timeScale) * (1 - Math.exp(-dt * 9));
      this.current.setEffectiveTimeScale(this.timeScale);
    }
    this.mixer.update(dt);
  }
}

// ---------------------------------------------------------------------------
// Body measurement: reads the real skeleton and body mesh of the selected male
// or female model in its bind pose, so every garment is cut to that body.
// ---------------------------------------------------------------------------
function measureBody(visual) {
  // Measure in the visual's own space and in bind pose, so the fitted clothing
  // is correct wherever the character stands in the world.
  visual.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.pose(); });
  if (visual.parent) visual.parent.updateWorldMatrix(true, false);
  visual.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(visual.matrixWorld).invert();
  let body = null, best = 0;
  visual.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const isBody = mats.some((m) => /superhero|skin/i.test(m?.name || ''));
    const n = o.geometry.attributes.position.count;
    if (isBody) { if (!body || n > best) { body = o; best = n; } }
    else if (!body && n > best) { best = n; body = o; }
  });
  if (!body) return null;
  const pos = body.geometry.attributes.position, m = new THREE.Matrix4().multiplyMatrices(inv, body.matrixWorld), tmp = new THREE.Vector3();
  const pts = new Float32Array(pos.count * 3);
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    tmp.fromBufferAttribute(pos, i).applyMatrix4(m);
    pts[i * 3] = tmp.x; pts[i * 3 + 1] = tmp.y; pts[i * 3 + 2] = tmp.z;
    if (tmp.y < minY) minY = tmp.y; if (tmp.y > maxY) maxY = tmp.y;
  }
  const slice = (y0, y1, xMin = -9, xMax = 9, zMin = -9, zMax = 9) => {
    let mnx = 9, mxx = -9, mnz = 9, mxz = -9, n = 0;
    for (let i = 0; i < pts.length; i += 3) {
      const x = pts[i], y = pts[i + 1], z = pts[i + 2];
      if (y < y0 || y > y1 || x < xMin || x > xMax || z < zMin || z > zMax) continue;
      if (x < mnx) mnx = x; if (x > mxx) mxx = x; if (z < mnz) mnz = z; if (z > mxz) mxz = z; n++;
    }
    if (!n) return null;
    return { minX: mnx, maxX: mxx, minZ: mnz, maxZ: mxz, rx: Math.max(Math.abs(mnx), Math.abs(mxx)), halfZ: (mxz - mnz) / 2, cz: (mnz + mxz) / 2, n };
  };
  const bp = (name, fallback) => { const b = visual.getObjectByName(name); return b ? b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv) : fallback; };
  const head = bp('Head', V(0, 1.6, 0));
  const neck = bp('neck_01', V(0, 1.52, -0.02));
  const spine3 = bp('spine_03', V(0, 1.31, 0));
  const spine2 = bp('spine_02', V(0, 1.17, 0));
  const spine1 = bp('spine_01', V(0, 1.07, 0));
  const pelvis = bp('pelvis', V(0, 0.95, 0));
  const shoulder = bp('upperarm_l', V(0.2, 1.45, -0.05));
  const elbow = bp('lowerarm_l', V(0.45, 1.45, -0.06));
  const hip = bp('thigh_l', V(0.11, 0.96, -0.04));
  const knee = bp('calf_l', V(0.11, 0.54, -0.04));
  const ankle = bp('foot_l', V(0.11, 0.08, -0.08));
  const height = Math.max(1.4, maxY - minY);
  const k = height / 1.8;

  const torsoTop = shoulder.y - 0.11;
  const chest = slice(torsoTop - 0.11, torsoTop, -0.32, 0.32) || { rx: 0.15, halfZ: 0.1, cz: 0, minZ: -0.12, maxZ: 0.1 };
  const waist = slice(spine1.y - 0.02, spine1.y + 0.08, -0.32, 0.32) || chest;
  const hips = slice(pelvis.y - 0.02, pelvis.y + 0.06, -0.32, 0.32) || chest;
  // Arm thickness measured along the horizontal bind-pose arm.
  const armSlice = (x0, x1) => {
    let mny = 9, mxy = -9, mnz = 9, mxz = -9, n = 0;
    for (let i = 0; i < pts.length; i += 3) {
      const x = pts[i], y = pts[i + 1], z = pts[i + 2];
      if (x < x0 || x > x1 || Math.abs(y - shoulder.y) > 0.14 || Math.abs(z - shoulder.z) > 0.15) continue;
      if (y < mny) mny = y; if (y > mxy) mxy = y; if (z < mnz) mnz = z; if (z > mxz) mxz = z; n++;
    }
    if (!n) return { y: shoulder.y, z: shoulder.z, r: 0.055 * k };
    return { y: (mny + mxy) / 2, z: (mnz + mxz) / 2, r: Math.max(0.036, Math.min(0.085, Math.max((mxy - mny) / 2, (mxz - mnz) / 2))) };
  };
  const shX = Math.abs(shoulder.x);
  const armUpper = armSlice(shX + 0.055, Math.max(shX + 0.09, Math.abs(elbow.x) - 0.05));
  const armFore = armSlice(Math.abs(elbow.x) + 0.04, Math.max(Math.abs(elbow.x) + 0.08, Math.abs(bp('hand_l', V(0.7, shoulder.y, shoulder.z)).x) - 0.06));
  // Leg thickness per side, measured below the hip.
  const legSlice = (side, y0, y1, xCenter) => {
    let mnz = 9, mxz = -9, x0 = 9, x1 = -9, n = 0;
    for (let i = 0; i < pts.length; i += 3) {
      const x = pts[i], y = pts[i + 1], z = pts[i + 2];
      if (y < y0 || y > y1 || x * side < Math.abs(xCenter) * 0.35) continue;
      if (z < mnz) mnz = z; if (z > mxz) mxz = z; if (x < x0) x0 = x; if (x > x1) x1 = x; n++;
    }
    if (!n) return { cx: side * Math.abs(xCenter), cz: -0.03, rx: 0.075, rz: 0.075 };
    return { cx: (x0 + x1) / 2, cz: (mnz + mxz) / 2, rx: Math.max(0.045, Math.min(0.12, (x1 - x0) / 2)), rz: Math.max(0.045, Math.min(0.12, (mxz - mnz) / 2)) };
  };
  const thighL = legSlice(1, hip.y - 0.14, hip.y - 0.05, hip.x);
  const kneeL = legSlice(1, knee.y - 0.03, knee.y + 0.06, hip.x);
  const calfL = legSlice(1, ankle.y + 0.1, ankle.y + 0.24, hip.x);
  const bootL = slice(minY, ankle.y * 0.72, 0.02, 0.3) || { minZ: -0.14, maxZ: 0.12, minX: 0.05, maxX: 0.19 };
  // Head measurements.
  const headSlice = slice(head.y + 0.02, maxY, -0.22, 0.22) || { rx: 0.11, halfZ: 0.11, cz: 0, minZ: -0.11, maxZ: 0.11 };
  const headRx = headSlice.rx, headRz = headSlice.halfZ, headCz = headSlice.cz, headFront = headSlice.maxZ, headBack = headSlice.minZ, headH = Math.max(0.17, maxY - head.y);
  const neckSlice = slice(neck.y - 0.035, neck.y + 0.035, -0.14, 0.14) || { rx: 0.06, halfZ: 0.06, cz: neck.z, maxZ: neck.z + 0.06 };
  const handWrist = bp('hand_l', V(0.7, shoulder.y, shoulder.z));
  let armReach = Math.abs(handWrist.x) + 0.18 * k;
  for (let i = 0; i < pts.length; i += 3) {
    if (Math.abs(pts[i + 1] - shoulder.y) < 0.09 && Math.abs(pts[i + 2] - shoulder.z) < 0.12 && Math.abs(pts[i]) > armReach) armReach = Math.abs(pts[i]);
  }
  const handLen = Math.max(0.15, armReach - Math.abs(handWrist.x));
  return {
    body, ptCount: pos.count, minY, maxY, height, k, head, neck, spine3, spine2, spine1, pelvis,
    shoulder, elbow, wrist: handWrist, hip, knee, ankle,
    shX, shoulderZ: shoulder.z, armUpper, armFore, armHandLen: Math.max(0.15, handLen),
    torsoTop, chest, waist, hips, thighL, kneeL, calfL, bootL,
    headRx, headRz, headCz, headFront, headBack, headH, neckSlice,
  };
}

// Elliptical tube lofted through rings [{ y, rx, rz, cz }] in bind-pose space.
function loftGeometry(rings, seg = 22, closeEnds = true) {
  const pos = [], idx = [];
  for (const r of rings) for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pos.push(Math.cos(a) * r.rx, r.y, (r.cz || 0) + Math.sin(a) * r.rz);
  }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * seg + i, b = j * seg + ((i + 1) % seg), c = a + seg, d = b + seg;
    idx.push(a, c, b, b, c, d);
  }
  if (closeEnds) {
    const bottom = rings[0], top = rings[rings.length - 1], n = rings.length;
    const bi = pos.length / 3; pos.push(0, bottom.y, bottom.cz || 0);
    const ti = bi + 1; pos.push(0, top.y, top.cz || 0);
    for (let i = 0; i < seg; i++) {
      const i2 = (i + 1) % seg;
      idx.push(bi, i2, i, ti, (n - 1) * seg + i, (n - 1) * seg + i2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

// Cylinder/cone between two bind-pose points.
function limbMesh(p1, p2, r1, r2, mat, radial = 12) {
  const dir = p2.clone().sub(p1); const len = dir.length();
  const geo = new THREE.CylinderGeometry(r2, r1, len, radial, 1, false);
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(p1).add(p2).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function ellipseTorus(rx, rz, tube, mat, y, cz, seg = 22) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(rx, tube, 8, seg), mat);
  m.rotation.x = Math.PI / 2; m.scale.set(1, rz / rx, 1); m.position.set(0, y, cz);
  m.castShadow = true;
  return m;
}

// Dresses a Quaternius base character as a field explorer. Every garment is measured
// from the loaded model (skeleton bones + body mesh bounds), so nothing floats, nothing
// is shared between the male and female builds, and every option changes real geometry.
export function dressExplorer(visual, assets, lookIn = null, genderIn = null) {
  const look = normalizeCharacter(genderIn && !lookIn ? { gender: genderIn } : lookIn);
  const gender = genderIn || look.gender;

  const skin = new THREE.Color(SKIN_TONES[look.skin]?.color ?? 0xd9a377);
  const hair = new THREE.Color(HAIR_COLORS[look.hairColor]?.color ?? 0x3a2618);
  const eye = new THREE.Color(EYE_COLORS[look.eyeColor]?.color ?? 0x5a3a22);
  const jacketCol = CLOTH_COLORS[look.jacketColor % CLOTH_COLORS.length].color;
  const trouserCol = CLOTH_COLORS[look.trouserColor % CLOTH_COLORS.length].color;
  const bootCol = LEATHER_COLORS[look.bootColor % LEATHER_COLORS.length].color;
  const gloveCol = LEATHER_COLORS[look.gloveColor % LEATHER_COLORS.length].color;
  const beltCol = LEATHER_COLORS[look.beltColor % LEATHER_COLORS.length].color;
  const scarfCol = CLOTH_COLORS[look.scarfColor % CLOTH_COLORS.length].color;
  const hatCol = CLOTH_COLORS[look.hatColor % CLOTH_COLORS.length].color;
  const packCol = CLOTH_COLORS[look.packColor % CLOTH_COLORS.length].color;
  const coreDef = CORE_COLORS[look.coreColor % CORE_COLORS.length];
  const jacketDef = JACKETS[look.jacket % JACKETS.length];

  // Body material: cloned and tinted from the selected look.
  visual.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      const n = m.name || '';
      if (/hair/i.test(n)) { m.color.copy(hair); m.roughness = 0.88; m.metalness = 0; }
      else if (/eye/i.test(n)) { m.color.copy(eye); m.roughness = 0.28; m.metalness = 0; }
      else { m.color.copy(skin); m.roughness = 0.72; m.metalness = 0; m.envMapIntensity = 0.5; }
    }
  });

  const M = measureBody(visual);
  const byName = {}; visual.traverse((o) => { if (o.name) byName[o.name] = o; });
  if (!M) {
    // No measurable mesh: return an empty kit instead of throwing away the model.
    return { pack: new THREE.Group(), lampLight: null, core: null, hairMat: null, look, gender };
  }
  const k = M.k;

  // -------------------------------------------------------------------------
  // Base hair / eyebrows visibility: the selected hairstyle replaces the old one.
  // -------------------------------------------------------------------------
  const styleName = ['Short', 'Long', 'Buns', 'Ponytail', 'Shaved'][look.hairStyle] || 'Short';
  const browNode = byName.Eyebrows;
  const baseHairMesh = gender === 'male' ? byName.Eyebrows : null; // male base mesh holds hair + brows
  let useProceduralHair = true;
  if (gender === 'male' && styleName === 'Short') useProceduralHair = false;
  if (browNode) {
    if (gender === 'female') {
      browNode.visible = look.eyebrows !== 3;
      const b = look.eyebrows === 1 ? 1.35 : look.eyebrows === 2 ? 0.72 : 1;
      browNode.scale.set(1, b, 1);
    } else if (look.eyebrows === 3) {
      browNode.visible = false; useProceduralHair = true;
    } else {
      // Base mesh carries both hair and brows: show it only for the Short style.
      browNode.visible = styleName === 'Short';
      const b = look.eyebrows === 1 ? 1.12 : look.eyebrows === 2 ? 0.92 : 1;
      browNode.scale.set(1, b, 1);
    }
  }
  const headBone = visual.getObjectByName('Head');
  if (headBone) { const fs = FACES[look.face % FACES.length].scale; headBone.scale.set(fs[0], fs[1], fs[2]); }

  // -------------------------------------------------------------------------
  // Materials (double sided cloth so open hems never show holes from behind).
  // -------------------------------------------------------------------------
  const canvasMat = new THREE.MeshStandardMaterial({ color: jacketCol, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide });
  const trouserMat = new THREE.MeshStandardMaterial({ color: trouserCol, roughness: 0.95, metalness: 0.0, side: THREE.DoubleSide });
  const leather = new THREE.MeshStandardMaterial({ color: bootCol, roughness: 0.84, metalness: 0.04, side: THREE.DoubleSide });
  const gloveMat = new THREE.MeshStandardMaterial({ color: gloveCol, roughness: 0.86, metalness: 0.03 });
  const darkStrap = new THREE.MeshStandardMaterial({ color: beltCol, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide });
  const alloy = new THREE.MeshStandardMaterial({ color: 0x9a7c4f, roughness: 0.38, metalness: 0.8 });
  const accent = new THREE.MeshStandardMaterial({ color: scarfCol, roughness: 0.9, metalness: 0.0, side: THREE.DoubleSide });
  const hatMat = new THREE.MeshStandardMaterial({ color: hatCol, roughness: 0.93, metalness: 0.0, side: THREE.DoubleSide });
  const packMat = new THREE.MeshStandardMaterial({ color: packCol, roughness: 0.93, metalness: 0.0, side: THREE.DoubleSide });
  const hairMat = new THREE.MeshStandardMaterial({ color: hair.clone(), roughness: 0.86, metalness: 0.0, side: THREE.DoubleSide });
  const coreMat = new THREE.MeshStandardMaterial({ color: coreDef.color, emissive: coreDef.emissive, emissiveIntensity: 1.8, roughness: 0.2, metalness: 0.3 });

  const part = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true;
    return m;
  };
  // Bind a finished group to a bone: place it in bind-pose space, then attach to the bone.
  const bind = (obj, boneName) => {
    const b = visual.getObjectByName(boneName);
    if (!b) { visual.add(obj); return false; }
    visual.add(obj); if (visual.parent) visual.parent.updateWorldMatrix(true, false); visual.updateMatrixWorld(true); b.attach(obj);
    return true;
  };
  visual.updateMatrixWorld(true);

  // -------------------------------------------------------------------------
  // Torso: a fitted jacket shell lofted from the measured body profile.
  // -------------------------------------------------------------------------
  const hemY = jacketDef.shell === 'long' ? M.pelvis.y - 0.24 : jacketDef.shell === 'short' ? M.spine2.y - 0.04 : M.pelvis.y - 0.02;
  const shoulderTop = M.shoulder.y + 0.045;
  const neckRx = M.neckSlice.rx, neckRz = M.neckSlice.halfZ, neckCz = M.neckSlice.cz;
  const marg = 0.02;
  const rings = [];
  const ring = (y, rx, rz, cz) => rings.push({ y, rx, rz, cz });
  if (jacketDef.shell === 'long') {
    ring(hemY, M.hips.rx + marg + 0.07, M.hips.halfZ + marg + 0.06, M.hips.cz);
    ring(hemY + 0.11, M.hips.rx + marg + 0.035, M.hips.halfZ + marg + 0.03, M.hips.cz);
  }
  ring(hemY + (jacketDef.shell === 'short' ? 0 : 0.001), Math.max(M.hips.rx + marg, M.waist.rx + marg), Math.max(M.hips.halfZ + marg, M.waist.halfZ + marg), M.hips.cz);
  ring(M.spine1.y + 0.02, M.waist.rx + marg + 0.008, M.waist.halfZ + marg + 0.008, M.waist.cz);
  ring(M.spine2.y + 0.05, longMix(M.waist.rx, M.chest.rx, 0.55) + marg, longMix(M.waist.halfZ, M.chest.halfZ, 0.55) + marg, longMix(M.waist.cz, M.chest.cz, 0.55));
  ring(M.torsoTop, M.chest.rx + marg, M.chest.halfZ + marg, M.chest.cz);
  // Shoulder line: reaches the real shoulder joint width, then slopes in to the neck.
  ring(M.shoulder.y + 0.012, Math.max(M.chest.rx + marg, M.shX * 0.94), M.chest.halfZ * 0.94 + marg, M.chest.cz);
  ring(shoulderTop, neckRx + 0.035, neckRz + 0.035, neckCz - 0.005);
  const torsoGeo = loftGeometry(rings, 24);
  const torso = new THREE.Group(); torso.name = 'FieldJacket';
  const shellMesh = new THREE.Mesh(torsoGeo, canvasMat); shellMesh.castShadow = true; shellMesh.receiveShadow = true; torso.add(shellMesh);
  // Standing collar.
  const collar = new THREE.Mesh(new THREE.TorusGeometry(neckRx + 0.04, 0.024 * k + 0.006, 8, 20), canvasMat);
  collar.rotation.x = Math.PI / 2; collar.position.set(0, shoulderTop + 0.015, neckCz - 0.005); collar.scale.y = (neckRz + 0.04) / (neckRx + 0.04); collar.castShadow = true; torso.add(collar);
  // Front zip and chest pockets, placed on the measured chest surface.
  const frontZ = M.chest.cz + M.chest.halfZ + marg + 0.007;
  torso.add(part(new THREE.BoxGeometry(0.032, Math.max(0.2, shoulderTop - hemY - 0.06), 0.014), darkStrap, 0, (shoulderTop + hemY) / 2, frontZ));
  if (jacketDef.shell !== 'short') {
    const py = M.torsoTop - 0.13, pz = frontZ - (M.chest.halfZ - M.chest.halfZ * 0.9) + 0.01;
    for (const sx of [-1, 1]) {
      torso.add(part(new THREE.BoxGeometry(0.075, 0.07, 0.02), trouserMat, sx * M.chest.rx * 0.5, py, pz, 0, sx * 0.35, 0));
      torso.add(part(new THREE.BoxGeometry(0.08, 0.026, 0.024), leather, sx * M.chest.rx * 0.5, py + 0.035, pz + 0.002, 0, sx * 0.35, 0));
    }
  }
  // Waist belt, hip pouch and Chrono Core sit on the hip surface.
  const beltY = M.spine1.y + 0.015;
  const beltRx = M.waist.rx + marg + 0.02, beltRz = M.waist.halfZ + marg + 0.02;
  torso.add(ellipseTorus(beltRx, beltRz, 0.022, darkStrap, beltY, M.waist.cz, 26));
  torso.add(part(new RoundedBoxGeometry(0.1 * k, 0.115, 0.065, 2, 0.02), gloveMat, -beltRx * 0.82, beltY - 0.02, M.waist.cz + beltRz * 0.62, 0, -0.42, 0));
  torso.add(part(new RoundedBoxGeometry(0.105 * k, 0.032, 0.07, 2, 0.012), darkStrap, -beltRx * 0.82, beltY + 0.035, M.waist.cz + beltRz * 0.62, 0, -0.42, 0));
  const coreX = beltRx * 0.62;
  const coreZ = M.waist.cz + beltRz * 0.86;
  torso.add(part(new THREE.TorusGeometry(0.052, 0.012, 6, 16), alloy, coreX, beltY, coreZ, 0, 0.42, 0));
  const core = part(new THREE.OctahedronGeometry(0.042, 0), coreMat, coreX, beltY, coreZ, 0, 0.42, 0);
  torso.add(core);
  bind(torso, 'spine_02');

  // Scarf around the neck with a short chest tail.
  if (look.scarf) {
    const scarf = new THREE.Group(); scarf.name = 'Scarf';
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(neckRx + 0.035, 0.032, 8, 22), accent);
    wrap.rotation.x = Math.PI / 2; wrap.position.set(0, shoulderTop + 0.025, neckCz + 0.004); wrap.scale.y = (neckRz + 0.035) / (neckRx + 0.035); wrap.castShadow = true; scarf.add(wrap);
    scarf.add(part(new THREE.BoxGeometry(0.06, 0.16, 0.02), accent, neckRx * 0.55, shoulderTop - 0.07, M.chest.cz + M.chest.halfZ + marg + 0.035, 0.12, 0, 0.1));
    bind(scarf, 'spine_03');
  }

  // -------------------------------------------------------------------------
  // Arms: shoulder caps, upper sleeve, forearm sleeve and gloves on the real arm joints.
  // -------------------------------------------------------------------------
  const armR = M.armUpper.r, foreR = M.armFore.r;
  const armDirL = M.elbow.clone().sub(M.shoulder); const armLenUpper = armDirL.length(); armDirL.normalize();
  const foreDirL = M.wrist.clone().sub(M.elbow); const foreLen = foreDirL.length(); foreDirL.normalize();
  for (const [side, sx] of [['l', 1], ['r', -1]]) {
    const mirror = (p) => V(p.x * sx, p.y, p.z);
    const sh = mirror(M.shoulder), el = mirror(M.elbow), wr = mirror(M.wrist);
    if (jacketDef.sleeves) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(armR * 1.22, 14, 12), canvasMat);
      cap.position.copy(sh).addScaledVector(armDirL.clone().multiplyScalar(sx), 0.01); cap.scale.set(1.05, 1, 1.08); cap.castShadow = true; cap.receiveShadow = true;
      bind(cap, 'upperarm_' + side);
      const upper = limbMesh(
        sh.clone().addScaledVector(armDirL.clone().multiplyScalar(sx), 0.015),
        el.clone().addScaledVector(armDirL.clone().multiplyScalar(sx), -0.015),
        armR * 1.1, armR * 0.96, canvasMat
      );
      bind(upper, 'upperarm_' + side);
      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(armR * 1.02, 12, 10), canvasMat);
      elbowCap.position.copy(el); elbowCap.scale.set(1, 1.02, 1.02); elbowCap.castShadow = true; bind(elbowCap, 'lowerarm_' + side);
      const fore = limbMesh(
        el.clone().addScaledVector(foreDirL.clone().multiplyScalar(sx), 0.015),
        wr.clone().addScaledVector(foreDirL.clone().multiplyScalar(sx), -0.005),
        foreR * 1.0, foreR * 0.8, canvasMat
      );
      bind(fore, 'lowerarm_' + side);
    } else {
      // Vest / bare arms: fitted armhole trim only.
      const trim = new THREE.Mesh(new THREE.TorusGeometry(armR * 1.16, 0.016, 6, 16), canvasMat);
      trim.position.copy(sh); trim.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), armDirL.clone().multiplyScalar(sx)); trim.castShadow = true;
      bind(trim, 'upperarm_' + side);
    }
    // Cuff and glove (always present: the explorer wears field gloves).
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(foreR * 0.86, 0.016, 6, 16), gloveMat);
    cuff.position.copy(wr).addScaledVector(foreDirL.clone().multiplyScalar(sx), -0.025);
    cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), foreDirL.clone().multiplyScalar(sx)); cuff.castShadow = true;
    bind(cuff, 'lowerarm_' + side);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), gloveMat);
    const handLen = M.armHandLen;
    hand.position.copy(wr).addScaledVector(foreDirL.clone().multiplyScalar(sx), handLen * 0.42);
    hand.scale.set(handLen * 0.46, armR * 0.9, armR * 0.94);
    hand.rotation.z = 0; hand.castShadow = true; hand.receiveShadow = true;
    bind(hand, 'hand_' + side);
  }
  // Wrist-mounted Chrono emitter on the left forearm.
  {
    const wr = M.wrist, dir = foreDirL.clone();
    const pos = wr.clone().addScaledVector(dir, -0.075);
    const band = new THREE.Mesh(new THREE.TorusGeometry(foreR * 0.98, 0.013, 6, 16), alloy);
    band.position.copy(pos); band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir); band.castShadow = true;
    bind(band, 'lowerarm_l');
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), coreMat);
    gem.position.copy(pos).add(V(0, foreR * 1.05, 0).normalize().multiplyScalar(foreR + 0.028)); bind(gem, 'lowerarm_l');
  }

  // -------------------------------------------------------------------------
  // Legs: fitted trousers (thigh + calf pieces that bend at the knee) and boots.
  // -------------------------------------------------------------------------
  for (const [side, sx] of [['l', 1], ['r', -1]]) {
    const hipP = V(M.hip.x * sx, M.hip.y, M.hip.z), kneeP = V(M.knee.x * sx, M.knee.y, M.knee.z), ankleP = V(M.ankle.x * sx, M.ankle.y, M.ankle.z);
    const cx = M.thighL.cx * sx, kcx = M.kneeL.cx * sx, acx = M.calfL.cx * sx;
    const cz = M.thighL.cz, kcz = M.kneeL.cz, acz = M.calfL.cz;
    const thighRingY = [hipP.y + 0.07, hipP.y - 0.06, (hipP.y + kneeP.y) / 2, kneeP.y + 0.045];
    const thighRings = thighRingY.map((y, i) => {
      const t = i / (thighRingY.length - 1);
      const rx = longMix(M.thighL.rx + 0.02, M.kneeL.rx + 0.018, t);
      const rz = longMix(M.thighL.rz + 0.022, M.kneeL.rz + 0.02, t);
      return { y, rx, rz, cx: longMix(cx, kcx, t), cz: longMix(cz, kcz, t) };
    });
    // Offset rings horizontally around the leg centre.
    const thighGeo = loftGeometry(thighRings.map((r) => ({ y: r.y, rx: r.rx, rz: r.rz, cz: r.cz })), 16);
    thighGeo.translate((thighRings[0].cx + thighRings[thighRings.length - 1].cx) / 2, 0, 0);
    const thighMesh = new THREE.Mesh(thighGeo, trouserMat); thighMesh.castShadow = true; thighMesh.receiveShadow = true;
    bind(thighMesh, 'thigh_' + side);
    const calfRings = [kneeP.y + 0.06, (kneeP.y + ankleP.y) / 2 + 0.06, ankleP.y + 0.2, ankleP.y + 0.04].map((y, i, arr) => {
      const t = i / (arr.length - 1);
      return { y, rx: longMix(M.kneeL.rx + 0.022, M.calfL.rx + 0.022, Math.min(1, t * 1.3)), rz: longMix(M.kneeL.rz + 0.024, M.calfL.rz + 0.024, Math.min(1, t * 1.3)), cz: longMix(kcz, acz, t) };
    });
    const calfGeo = loftGeometry(calfRings, 16);
    calfGeo.translate((kcx + acx) / 2, 0, 0);
    const calfMesh = new THREE.Mesh(calfGeo, trouserMat); calfMesh.castShadow = true; calfMesh.receiveShadow = true;
    bind(calfMesh, 'calf_' + side);
    // Knee patch keeps the joint covered while the leg bends.
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), trouserMat);
    kneeCap.position.set(kcx, kneeP.y + 0.01, kcz); kneeCap.scale.set(M.kneeL.rx + 0.026, 0.075, M.kneeL.rz + 0.03); kneeCap.castShadow = true;
    bind(kneeCap, 'calf_' + side);
    // Boot shaft.
    const shaft = limbMesh(V(acx, ankleP.y + 0.16, acz), V(acx, ankleP.y - 0.01, acz), M.calfL.rx + 0.018, M.calfL.rx * 0.88 + 0.012, leather, 14);
    bind(shaft, 'calf_' + side);
    // Boot foot: measured from the real foot, resting on the ground.
    const bw = Math.max(0.1, (M.bootL.maxX - M.bootL.minX) * 0.5 + 0.04), bl = Math.max(0.24, M.bootL.maxZ - M.bootL.minZ + 0.03);
    const bcx = sx * (M.bootL.minX + M.bootL.maxX) / 2, bcz = (M.bootL.minZ + M.bootL.maxZ) / 2, bh = Math.min(0.13, ankleP.y + 0.015);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(bw, bh, bl, 2, 0.035), leather);
    foot.position.set(bcx, M.minY + bh / 2, bcz); foot.castShadow = true; foot.receiveShadow = true;
    bind(foot, 'foot_' + side);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(bw * 0.5, 10, 8), leather);
    toe.position.set(bcx, M.minY + bh * 0.55, bcz + bl * 0.44); toe.scale.set(1, bh / bw, 0.8); toe.castShadow = true;
    bind(toe, 'foot_' + side);
  }

  // -------------------------------------------------------------------------
  // Head: hat, procedural hairstyle and facial hair fitted to the measured head.
  // -------------------------------------------------------------------------
  const hRx = M.headRx, hRz = M.headRz, hH = M.headH, hTop = M.maxY, headY = M.head.y;
  const hCy = headY + hH * 0.54, hCz = M.headCz;
  if (look.hat) {
    const hat = new THREE.Group(); hat.name = 'FieldHat';
    const crownR = hRx * 1.02, crownH = hH * 0.62;
    hat.add(part(new THREE.CylinderGeometry(crownR * 0.86, crownR, crownH, 20), hatMat, 0, hTop + crownH * 0.34, hCz - 0.008));
    hat.add(part(new THREE.SphereGeometry(crownR * 0.86, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), hatMat, 0, hTop + crownH * 0.64, hCz - 0.008));
    hat.add(part(new THREE.CylinderGeometry(hRx * 2.05, hRx * 2.15, 0.022, 26), hatMat, 0, hTop + crownH * 0.08, hCz - 0.004, 0.06));
    const bandMesh = new THREE.Mesh(new THREE.TorusGeometry(crownR * 0.99, 0.014, 6, 22), accent);
    bandMesh.rotation.x = Math.PI / 2; bandMesh.position.set(0, hTop + crownH * 0.12, hCz - 0.008); bandMesh.scale.y = (hRz / hRx) * 1.02; bandMesh.castShadow = true; hat.add(bandMesh);
    bind(hat, 'Head');
  }

  // Procedural hair: replaces the base hairstyle, bound to the Head bone.
  if (useProceduralHair && styleName !== 'Shaved') {
    const g = new THREE.Group(); g.name = 'HairStyle';
    const capR = hRx * 1.075;
    const cap = part(new THREE.SphereGeometry(capR, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat, 0, hCy, hCz - hRz * 0.04);
    cap.scale.set(1, Math.max(1, (hH * 0.62) / capR), (hRz * 1.08) / capR); g.add(cap);
    if (styleName === 'Short') {
      const fringe = part(new THREE.SphereGeometry(1, 12, 8), hairMat, hRx * 0.35, headY + hH * 0.78, M.headFront - hRz * 0.2);
      fringe.scale.set(hRx * 0.55, hH * 0.16, hRz * 0.25); g.add(fringe);
      g.add(part(new THREE.BoxGeometry(hRx * 1.4, hH * 0.14, hRz * 0.26), hairMat, -hRx * 0.12, headY + hH * 0.84, M.headFront - hRz * 0.08, 0.2, 0, -0.08));
    } else if (styleName === 'Long') {
      const back = part(new THREE.CapsuleGeometry(hRx * 0.78, hH * 1.35, 6, 12), hairMat, 0, headY - hH * 0.02, M.headBack - hRz * 0.28, 0.08);
      back.scale.set(1.4, 1.0, 0.56); g.add(back);
      for (const s of [-1, 1]) g.add(part(new THREE.CylinderGeometry(hRx * 0.28, hRx * 0.34, hH * 1.5, 8), hairMat, s * hRx * 0.95, headY + hH * 0.1, hCz + hRz * 0.2, 0.04, 0, s * 0.05));
      g.add(part(new THREE.BoxGeometry(hRx * 1.55, hH * 0.17, hRz * 0.26), hairMat, 0, headY + hH * 0.85, M.headFront - hRz * 0.18, 0.18));
    } else if (styleName === 'Buns') {
      for (const s of [-1, 1]) g.add(part(new THREE.SphereGeometry(hRx * 0.52, 12, 10), hairMat, s * hRx * 0.75, headY + hH * 1.28, hCz - hRz * 0.35));
      g.add(part(new THREE.BoxGeometry(hRx * 1.45, hH * 0.16, hRz * 0.24), hairMat, 0, headY + hH * 0.84, M.headFront - hRz * 0.12, 0.18));
    } else if (styleName === 'Ponytail') {
      const tail = part(new THREE.CapsuleGeometry(hRx * 0.38, hH * 1.35, 6, 10), hairMat, 0, headY + hH * 0.25, M.headBack - hRz * 0.85, 0.32);
      tail.scale.set(1, 1, 0.9); g.add(tail);
      g.add(part(new THREE.SphereGeometry(hRx * 0.45, 10, 8), hairMat, 0, headY + hH * 1.05, M.headBack - hRz * 0.45));
      const tie = new THREE.Mesh(new THREE.TorusGeometry(hRx * 0.44, 0.011, 6, 14), accent); tie.position.set(0, headY + hH * 0.98, M.headBack - hRz * 0.55); tie.rotation.x = 0.6; g.add(tie);
    }
    bind(g, 'Head');
  }

  // Facial hair (male only), fitted to the jaw.
  const beardIdx = gender === 'male' ? look.beard : 0;
  if (beardIdx > 0) {
    const bMat = new THREE.MeshStandardMaterial({ color: hair.clone(), roughness: 0.92, metalness: 0.0 });
    const beard = new THREE.Group(); beard.name = 'FacialHair';
    const jawY = headY + hH * 0.42, jawZ = M.headFront - hRz * 0.5;
    const moustache = () => beard.add(part(new THREE.BoxGeometry(hRx * 0.62, hH * 0.08, 0.02), bMat, 0, headY + hH * 0.66, M.headFront + 0.004));
    if (beardIdx >= 1 && beardIdx <= 3) {
      const s = beardIdx === 1 ? 0.9 : beardIdx === 2 ? 0.96 : 1.04;
      if (beardIdx === 1) { bMat.transparent = true; bMat.opacity = 0.62; }
      const chin = part(new THREE.SphereGeometry(1, 12, 10), bMat, 0, jawY, jawZ);
      chin.scale.set(hRx * 0.78 * s, hH * 0.3 * s, hRz * 0.6 * s); beard.add(chin);
      for (const s2 of [-1, 1]) {
        const jaw = part(new THREE.SphereGeometry(1, 10, 8), bMat, s2 * hRx * 0.6, jawY + hH * 0.12, M.headFront - hRz * 0.72);
        jaw.scale.set(hRx * 0.3 * s, hH * 0.27 * s, hRz * 0.36 * s); beard.add(jaw);
      }
      if (beardIdx !== 1) moustache();
    } else if (beardIdx === 4) {
      const chin = part(new THREE.SphereGeometry(1, 10, 8), bMat, 0, jawY, M.headFront - hRz * 0.36);
      chin.scale.set(hRx * 0.3, hH * 0.25, hRz * 0.28); beard.add(chin); moustache();
    } else if (beardIdx === 5) moustache();
    bind(beard, 'Head');
  }

  // -------------------------------------------------------------------------
  // Backpack: fitted to the measured back, with three real silhouette styles.
  // -------------------------------------------------------------------------
  const pack = new THREE.Group(); pack.name = 'ExplorerPack';
  const packStyle = look.pack % PACKS.length;
  const backZ = M.chest.cz - M.chest.halfZ - marg;
  const packCy = longMix(M.spine2.y, M.spine3.y, 0.42);
  const packW = Math.max(0.25, M.chest.rx * 1.85);
  let lampPos = V(0, 0, 0), packDepth = 0.18;
  if (packStyle === 1) {
    const w = packW * 1.12, h = 0.5 * k, d = 0.22 * k; packDepth = d;
    pack.add(part(new RoundedBoxGeometry(w, h, d, 3, 0.045), packMat, 0, packCy, backZ - d / 2));
    pack.add(part(new RoundedBoxGeometry(w * 0.94, h * 0.32, d + 0.02, 2, 0.03), gloveMat, 0, packCy + h * 0.26, backZ - d / 2 - 0.005));
    for (const s of [-1, 1]) pack.add(part(new RoundedBoxGeometry(w * 0.28, h * 0.5, d * 0.72, 2, 0.03), gloveMat, s * (w / 2 + 0.02), packCy - h * 0.12, backZ - d / 2));
    const roll = part(new THREE.CylinderGeometry(0.075 * k, 0.075 * k, w * 1.12, 14), accent, 0, packCy + h / 2 + 0.06 * k, backZ - d / 2, 0, 0, Math.PI / 2); pack.add(roll);
    for (const s of [-1, 1]) { const ring2 = part(new THREE.TorusGeometry(0.08 * k, 0.012, 6, 14), darkStrap, s * w * 0.36, packCy + h / 2 + 0.06 * k, backZ - d / 2, 0, Math.PI / 2, 0); pack.add(ring2); }
    lampPos.set(w * 0.36, packCy + h * 0.14, backZ - d - 0.03);
  } else if (packStyle === 2) {
    const w = packW * 0.86, h = 0.24 * k, d = 0.13 * k; packDepth = d;
    const cy = packCy - 0.06;
    pack.add(part(new RoundedBoxGeometry(w, h, d, 2, 0.035), packMat, 0, cy, backZ - d / 2));
    pack.add(part(new RoundedBoxGeometry(w * 1.02, h * 0.34, d + 0.02, 2, 0.02), gloveMat, 0, cy + h * 0.28, backZ - d / 2));
    pack.add(part(new THREE.BoxGeometry(0.06, 0.045, 0.03), alloy, 0, cy + h * 0.1, backZ - d - 0.012));
    // Cross-body strap across the chest.
    const strap = part(new THREE.BoxGeometry(0.045, (M.torsoTop - M.spine1.y) * 1.5, 0.02), darkStrap, 0, (M.torsoTop + M.spine1.y) / 2, frontZ + 0.006, 0, 0, 0.72); pack.add(strap);
    lampPos.set(w * 0.42, cy + 0.03, backZ - d - 0.03);
  } else {
    const w = packW, h = 0.42 * k, d = 0.19 * k; packDepth = d;
    pack.add(part(new RoundedBoxGeometry(w, h, d, 3, 0.06), packMat, 0, packCy, backZ - d / 2));
    pack.add(part(new RoundedBoxGeometry(w * 0.94, h * 0.34, d + 0.025, 2, 0.04), gloveMat, 0, packCy + h * 0.26, backZ - d / 2 - 0.004));
    pack.add(part(new RoundedBoxGeometry(w * 0.56, h * 0.34, d * 0.5, 2, 0.03), gloveMat, 0, packCy - h * 0.3, backZ - d + 0.02));
    const roll = part(new THREE.CylinderGeometry(0.065 * k, 0.065 * k, w * 1.04, 14), accent, 0, packCy + h / 2 + 0.055 * k, backZ - d / 2, 0, 0, Math.PI / 2); pack.add(roll);
    for (const s of [-1, 1]) pack.add(part(new THREE.TorusGeometry(0.07 * k, 0.011, 6, 14), darkStrap, s * w * 0.32, packCy + h / 2 + 0.055 * k, backZ - d / 2, 0, Math.PI / 2, 0));
    lampPos.set(w * 0.34, packCy + h * 0.12, backZ - d - 0.03);
  }
  // Shoulder straps loop over the real shoulders.
  const strapRy = (M.shoulder.y - (M.spine1.y + 0.02)) / 2 + 0.035, strapRz = M.chest.halfZ + marg + 0.03, strapCy = (M.shoulder.y + M.spine1.y + 0.02) / 2;
  for (const s of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(1, 0.016, 6, 18, Math.PI * 0.92), darkStrap);
    strap.rotation.y = Math.PI / 2; strap.scale.set(strapRz, strapRy, 1);
    strap.position.set(s * Math.min(M.shX * 0.66, M.chest.rx * 0.62), strapCy + 0.01, M.chest.cz + 0.005);
    strap.castShadow = true; pack.add(strap);
  }
  // Pack lamp.
  pack.add(part(new THREE.CylinderGeometry(0.03 * k, 0.036 * k, 0.1 * k, 12), alloy, lampPos.x, lampPos.y, lampPos.z, Math.PI / 2));
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.032 * k, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1c2 }));
  lens.position.set(lampPos.x, lampPos.y, lampPos.z - 0.058 * k); pack.add(lens);
  const lampLight = new THREE.PointLight(0xffe2a8, 0.0, 9, 2); lampLight.position.set(lampPos.x, lampPos.y, lampPos.z - 0.12); pack.add(lampLight);
  pack.userData.lampLight = lampLight; pack.userData.core = core;
  bind(pack, 'spine_03');

  // -------------------------------------------------------------------------
  // Accessories: goggles, headlamp or bandolier on the measured body.
  // -------------------------------------------------------------------------
  if (look.accessory === 1) {
    const goggles = new THREE.Group(); goggles.name = 'Goggles';
    const gY = headY + hH * 0.64;
    const band2 = new THREE.Mesh(new THREE.TorusGeometry(hRx * 1.09, 0.013, 6, 22), darkStrap);
    band2.rotation.x = Math.PI / 2; band2.position.set(0, gY, hCz); band2.scale.y = (hRz * 1.09) / (hRx * 1.09); band2.castShadow = true; goggles.add(band2);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fe9ff, emissive: 0x3fa6c8, emissiveIntensity: 0.5, roughness: 0.12, metalness: 0.6 });
    for (const s of [-1, 1]) {
      goggles.add(part(new THREE.CylinderGeometry(0.03, 0.03, 0.024, 12), alloy, s * hRx * 0.42, gY, M.headFront - hRz * 0.02, Math.PI / 2));
      goggles.add(part(new THREE.CircleGeometry(0.025, 12), glassMat, s * hRx * 0.42, gY, M.headFront - hRz * 0.02 + 0.014));
    }
    bind(goggles, 'Head');
  } else if (look.accessory === 2) {
    const lamp = new THREE.Group(); lamp.name = 'Headlamp';
    const lY = headY + hH * 0.68;
    const band2 = new THREE.Mesh(new THREE.TorusGeometry(hRx * 1.08, 0.012, 6, 22), darkStrap);
    band2.rotation.x = Math.PI / 2; band2.position.set(0, lY, hCz); band2.scale.y = (hRz * 1.08) / (hRx * 1.08); band2.castShadow = true; lamp.add(band2);
    lamp.add(part(new THREE.BoxGeometry(0.065, 0.042, 0.042), alloy, 0, lY + hH * 0.16, M.headFront - hRz * 0.34));
    lamp.add(part(new THREE.CircleGeometry(0.023, 12), new THREE.MeshBasicMaterial({ color: 0xfff1c2 }), 0, lY + hH * 0.16, M.headFront - hRz * 0.34 + 0.023));
    bind(lamp, 'Head');
  } else if (look.accessory === 3) {
    const bandolier = new THREE.Group(); bandolier.name = 'Bandolier';
    const spanY = M.torsoTop - M.spine1.y;
    bandolier.add(part(new THREE.BoxGeometry(0.045, spanY * 1.8, 0.02), darkStrap, 0, M.spine1.y + spanY * 0.55, frontZ + 0.004, 0, 0, 0.72));
    for (let i = 0; i < 3; i++) bandolier.add(part(new RoundedBoxGeometry(0.058, 0.08, 0.045, 2, 0.015), gloveMat, -M.chest.rx * 0.5 + i * 0.09, M.spine1.y + spanY * 0.42 + i * spanY * 0.3, frontZ + 0.022, 0, 0, 0.72));
    bind(bandolier, 'spine_02');
  }

  // -------------------------------------------------------------------------
  // Diving gear: rebreather tank on the pack and a face mask.
  // -------------------------------------------------------------------------
  if (look.diving) {
    const gear = new THREE.Group(); gear.name = 'DivingGear';
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xb9c6cc, roughness: 0.3, metalness: 0.85, envMapIntensity: 1.2 });
    const tx = -(packW / 2 + 0.055 * k), ty = packCy + 0.03, tz = backZ - packDepth * 0.45;
    gear.add(part(new THREE.CapsuleGeometry(0.055 * k, 0.28 * k, 6, 12), tankMat, tx, ty, tz, 0, 0, 0.08));
    gear.add(part(new THREE.CylinderGeometry(0.026, 0.026, 0.07, 10), alloy, tx - 0.012, ty + 0.2 * k, tz, 0, 0, 0.08));
    gear.add(part(new THREE.BoxGeometry(0.05, 0.045, 0.03), coreMat, tx + 0.02, ty - 0.02, tz - 0.06));
    bind(gear, 'spine_03');
    const mask = new THREE.Group(); mask.name = 'DiveMask';
    const my = headY + hH * 0.64;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(hRx * 0.82, 0.016, 8, 20), darkStrap);
    rim.rotation.x = 0.12; rim.position.set(0, my, M.headFront - hRz * 0.28); rim.scale.y = 0.62; mask.add(rim);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(hRx * 0.8, 20), new THREE.MeshStandardMaterial({ color: 0x8fe6f2, transparent: true, opacity: 0.42, roughness: 0.08, metalness: 0.4 }));
    glass.position.set(0, my, M.headFront - hRz * 0.27 + 0.006); glass.scale.y = 0.62; mask.add(glass);
    bind(mask, 'Head');
  }

  return { pack, lampLight, core, hairMat, bodyMat: null, look, gender };
}

function longMix(a, b, t) { return a + (b - a) * Math.min(1, Math.max(0, t)); }
