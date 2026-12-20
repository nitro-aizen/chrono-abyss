import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const glowMats = {};
function glow(color, intensity = 2) {
  const k = color + ':' + intensity;
  if (!glowMats[k]) glowMats[k] = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.25, metalness: 0.2 });
  return glowMats[k];
}

function armor(color = 0x3b4447, rough = 0.42, metal = 0.82) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 1.0 });
}

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rot = null) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true; m.receiveShadow = true; m.frustumCulled = true; parent.add(m); return m;
}

// Detailed mechanical enemy models composed of armour plates, joints, emitters and glowing cores.
export function createEnemyMesh(type) {
  const g = new THREE.Group();
  const parts = {};
  const dark = armor(0x222b2e, 0.48, 0.85), mid = armor(0x4c5a5d, 0.38, 0.86), gold = armor(0x9a7a44, 0.32, 0.9);
  const stone = armor(0x777972, 0.82, 0.12), stoneDark = armor(0x4f5553, 0.86, 0.15);
  const red = glow(0xff5b41, 2.8), teal = glow(0x59eadb, 2.4), goldGlow = glow(0xffcb6a, 2.6), blue = glow(0x7cd8ff, 2.6);

  if (type === 'sentinel') {
    // Bipedal ancient sentinel, ~2.25m tall.
    const torso = addMesh(g, new RoundedBoxGeometry(0.72, 0.82, 0.46, 3, 0.12), mid, 0, 1.42, 0);
    addMesh(g, new RoundedBoxGeometry(0.58, 0.26, 0.5, 2, 0.08), dark, 0, 1.82, 0);
    addMesh(g, new RoundedBoxGeometry(0.38, 0.36, 0.36, 3, 0.1), dark, 0, 1.99, 0.03);
    parts.eye = addMesh(g, new THREE.BoxGeometry(0.26, 0.065, 0.04), red, 0, 2.02, 0.215);
    addMesh(g, new THREE.TorusGeometry(0.15, 0.028, 8, 24), gold, 0, 1.48, 0.245);
    parts.core = addMesh(g, new THREE.CircleGeometry(0.09, 16), teal, 0, 1.48, 0.258);
    addMesh(g, new RoundedBoxGeometry(0.46, 0.2, 0.42, 2, 0.06), gold, 0, 0.94, 0, [0, 0, 0]);
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group(); shoulder.position.set(side * 0.47, 1.72, 0); g.add(shoulder);
      addMesh(shoulder, new THREE.SphereGeometry(0.24, 16, 12), gold);
      addMesh(shoulder, new RoundedBoxGeometry(0.28, 0.22, 0.4, 2, 0.06), mid, side * 0.08, 0.02, 0);
      const arm = new THREE.Group(); arm.position.set(side * 0.52, 1.58, 0); g.add(arm);
      addMesh(arm, new THREE.CylinderGeometry(0.1, 0.085, 0.48, 10), dark, 0, -0.3, 0);
      addMesh(arm, new THREE.SphereGeometry(0.11, 12, 8), mid, 0, -0.58, 0.01);
      addMesh(arm, new THREE.CylinderGeometry(0.095, 0.075, 0.48, 10), mid, 0, -0.85, 0.03, [0.12, 0, 0]);
      addMesh(arm, new RoundedBoxGeometry(0.18, 0.2, 0.2, 2, 0.05), dark, 0, -1.13, 0.08);
      addMesh(arm, new THREE.CylinderGeometry(0.035, 0.055, 0.26, 8), gold, 0, -1.3, 0.12, [0.12, 0, 0]);
      parts[side < 0 ? 'leftArm' : 'rightArm'] = arm;
      const leg = new THREE.Group(); leg.position.set(side * 0.21, 0.88, 0); g.add(leg);
      addMesh(leg, new THREE.CylinderGeometry(0.14, 0.11, 0.48, 10), mid, 0, -0.25, 0);
      addMesh(leg, new THREE.SphereGeometry(0.12, 12, 8), dark, 0, -0.5, 0.02);
      addMesh(leg, new THREE.CylinderGeometry(0.105, 0.085, 0.42, 10), dark, 0, -0.72, 0);
      addMesh(leg, new RoundedBoxGeometry(0.27, 0.14, 0.42, 2, 0.05), mid, 0, -0.94, 0.06);
      parts[side < 0 ? 'leftLeg' : 'rightLeg'] = leg;
    }
    parts.torso = torso;
  } else if (type === 'drone') {
    const body = addMesh(g, new THREE.SphereGeometry(0.42, 20, 14), mid); body.scale.set(1, 0.62, 1.12);
    addMesh(g, new THREE.TorusGeometry(0.48, 0.055, 8, 28), dark, 0, 0, 0, [Math.PI / 2, 0, 0]);
    addMesh(g, new THREE.CylinderGeometry(0.14, 0.18, 0.16, 14), gold, 0, -0.22, 0.05);
    parts.eye = addMesh(g, new THREE.SphereGeometry(0.13, 14, 10), red, 0, -0.03, 0.4);
    addMesh(g, new THREE.TorusGeometry(0.145, 0.028, 8, 20), dark, 0, -0.03, 0.4);
    parts.rotors = [];
    for (const side of [-1, 1]) {
      const arm = addMesh(g, new THREE.BoxGeometry(0.55, 0.055, 0.09), dark, side * 0.52, 0.1, 0);
      const rotor = addMesh(g, new THREE.CylinderGeometry(0.25, 0.25, 0.025, 16), new THREE.MeshStandardMaterial({ color: 0x9bb0b2, roughness: 0.35, metalness: 0.7, transparent: true, opacity: 0.42 }), side * 0.78, 0.17, 0);
      parts.rotors.push(rotor);
      addMesh(g, new THREE.CylinderGeometry(0.05, 0.07, 0.14, 10), gold, side * 0.78, 0.1, 0);
    }
    addMesh(g, new THREE.BoxGeometry(0.05, 0.32, 0.36), dark, 0, 0.12, -0.48, [0.35, 0, 0]);
    addMesh(g, new THREE.BoxGeometry(0.05, 0.32, 0.36), dark, 0, 0.12, 0.48, [-0.35, 0, 0]);
  } else if (type === 'guardian') {
    // Heavy temple guardian: broad shoulders, horned mask and exposed core cage.
    addMesh(g, new RoundedBoxGeometry(1.25, 1.3, 0.82, 3, 0.18), stoneDark, 0, 2.05, 0);
    addMesh(g, new RoundedBoxGeometry(0.9, 0.42, 0.88, 2, 0.1), gold, 0, 2.74, 0);
    addMesh(g, new RoundedBoxGeometry(0.5, 0.56, 0.48, 3, 0.12), stone, 0, 2.95, 0.08);
    parts.eye = addMesh(g, new THREE.BoxGeometry(0.34, 0.08, 0.05), goldGlow, 0, 3.02, 0.33);
    for (const s of [-1, 1]) {
      addMesh(g, new THREE.ConeGeometry(0.09, 0.55, 8), gold, s * 0.31, 3.33, 0.02, [0, 0, s * -0.35]);
      addMesh(g, new THREE.SphereGeometry(0.44, 16, 12), stone, s * 0.86, 2.56, 0);
      addMesh(g, new RoundedBoxGeometry(0.58, 0.36, 0.64, 2, 0.08), gold, s * 0.95, 2.58, 0);
      const arm = new THREE.Group(); arm.position.set(s * 1.12, 2.36, 0.05); g.add(arm);
      addMesh(arm, new THREE.CylinderGeometry(0.2, 0.18, 0.74, 12), stoneDark, 0, -0.42, 0);
      addMesh(arm, new THREE.SphereGeometry(0.2, 14, 10), gold, 0, -0.86, 0.04);
      addMesh(arm, new THREE.CylinderGeometry(0.21, 0.17, 0.78, 12), stone, 0, -1.32, 0.1, [0.1, 0, 0]);
      addMesh(arm, new RoundedBoxGeometry(0.46, 0.42, 0.52, 2, 0.08), gold, 0, -1.82, 0.15);
      parts[s < 0 ? 'leftArm' : 'rightArm'] = arm;
      const leg = new THREE.Group(); leg.position.set(s * 0.4, 1.25, 0); g.add(leg);
      addMesh(leg, new THREE.CylinderGeometry(0.27, 0.22, 0.62, 12), stoneDark, 0, -0.28, 0);
      addMesh(leg, new THREE.SphereGeometry(0.22, 12, 10), gold, 0, -0.62, 0.04);
      addMesh(leg, new THREE.CylinderGeometry(0.22, 0.19, 0.46, 12), stone, 0, -0.9, 0);
      addMesh(leg, new RoundedBoxGeometry(0.54, 0.24, 0.76, 2, 0.08), stoneDark, 0, -1.16, 0.13);
      parts[s < 0 ? 'leftLeg' : 'rightLeg'] = leg;
    }
    parts.core = addMesh(g, new THREE.SphereGeometry(0.3, 18, 14), goldGlow, 0, 2.12, 0.45);
    addMesh(g, new THREE.TorusGeometry(0.42, 0.055, 8, 28), gold, 0, 2.12, 0.45);
    parts.torso = g.children[0];
  } else if (type === 'usv') {
    // Underwater security unit: sleek manta-like patrol drone with a red scanner.
    const body = addMesh(g, new THREE.SphereGeometry(0.5, 22, 14), mid); body.scale.set(1.5, 0.36, 0.9);
    const belly = addMesh(g, new THREE.SphereGeometry(0.42, 18, 12), dark, 0, -0.1, 0); belly.scale.set(1.2, 0.3, 0.8);
    for (const s of [-1, 1]) {
      const wing = addMesh(g, new RoundedBoxGeometry(1.3, 0.1, 0.72, 2, 0.05), dark, s * 0.98, -0.02, -0.06, [0, s * 0.22, s * -0.1]);
      addMesh(g, new THREE.BoxGeometry(0.9, 0.035, 0.08), gold, s * 0.86, 0.04, 0.15, [0, s * 0.22, 0]);
    }
    addMesh(g, new THREE.BoxGeometry(0.08, 0.62, 0.56), mid, 0, 0.18, -0.5, [0.3, 0, 0]);
    parts.eye = addMesh(g, new THREE.SphereGeometry(0.13, 14, 10), red, 0, 0.03, 0.46);
    addMesh(g, new THREE.TorusGeometry(0.16, 0.03, 8, 20), gold, 0, 0.03, 0.48);
    parts.ring = addMesh(g, new THREE.TorusGeometry(0.65, 0.03, 6, 32), teal, 0, -0.03, -0.12, [Math.PI / 2, 0, 0]);
  } else if (type === 'prime') {
    // Prime Guardian boss: a floating colossal mask surrounded by turning armillary rings.
    addMesh(g, new THREE.ConeGeometry(1.05, 1.8, 8), stoneDark, 0, 0.1, 0, [Math.PI, 0, 0]);
    addMesh(g, new RoundedBoxGeometry(1.9, 2.1, 1.25, 3, 0.22), stoneDark, 0, 1.7, 0);
    addMesh(g, new RoundedBoxGeometry(1.5, 0.42, 1.35, 2, 0.12), gold, 0, 2.74, 0);
    const mask = addMesh(g, new RoundedBoxGeometry(0.95, 1.08, 0.6, 3, 0.2), gold, 0, 2.42, 0.56);
    parts.eye = addMesh(g, new THREE.SphereGeometry(0.18, 16, 12), goldGlow, 0, 2.57, 0.92);
    addMesh(g, new THREE.BoxGeometry(0.06, 0.52, 0.06), stoneDark, 0, 2.2, 0.93);
    for (const s of [-1, 1]) {
      addMesh(g, new THREE.ConeGeometry(0.17, 1.15, 8), gold, s * 0.62, 3.38, 0.15, [0, 0, s * -0.45]);
      addMesh(g, new THREE.ConeGeometry(0.11, 0.75, 8), gold, s * 0.34, 3.32, 0.2, [0, 0, s * -0.2]);
      addMesh(g, new THREE.SphereGeometry(0.7, 18, 12), stone, s * 1.4, 2.55, 0);
      addMesh(g, new THREE.RingGeometry(0.66, 0.9, 24, 1, 0, Math.PI), gold, s * 1.52, 2.55, 0, [0, s * Math.PI / 2, 0]);
      parts[s < 0 ? 'leftArm' : 'rightArm'] = addMesh(g, new THREE.CapsuleGeometry(0.34, 1.6, 6, 12), stone, s * 1.72, 1.45, 0.1, [0, 0, s * -0.12]);
    }
    parts.core = addMesh(g, new THREE.SphereGeometry(0.55, 22, 16), teal, 0, 1.72, 0.92);
    addMesh(g, new THREE.TorusGeometry(0.78, 0.09, 10, 32), gold, 0, 1.72, 0.8);
    parts.rings = [];
    const ringSpecs = [[3.0, 0.07, 0x9a7a44, 0.4], [3.7, 0.055, 0x59eadb, 1.1], [4.5, 0.045, 0x9a7a44, -0.5]];
    for (const [r, t, c, tilt] of ringSpecs) {
      const m = addMesh(g, new THREE.TorusGeometry(r, t, 8, 64), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: c === 0x59eadb ? 1.4 : 0.35, roughness: 0.35, metalness: 0.8 }), 0, 1.8, 0, [Math.PI / 2 + tilt * 0.3, 0, tilt]);
      parts.rings.push(m);
    }
  }
  g.userData.parts = parts;
  g.userData.type = type;
  return g;
}
