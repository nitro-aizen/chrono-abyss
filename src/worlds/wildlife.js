import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry32, dampAngle, clamp } from '../core/rng.js';

// Procedural wildlife with simple natural behaviours: wandering, flying, swimming, resting and
// fleeing from the explorer. No physics bodies; each animal is a small hierarchy of meshes.
const COLORS = {
  deer: 0x8a6a4a, monkey: 0x6b4a32, goat: 0xd6d0c2, fox: 0xd08846, lizard: 0x6f7d4a, frog: 0x5a9a4a,
  scarab: 0x2a3644, rabbit: 0xb8a892, bird: 0x3f7a5a, parrot: 0xd85a3a, bat: 0x2a2028, butterfly: 0xf0a84a,
  turtle: 0x5f8a5a, ray: 0x5a7a9a, jelly: 0xd88ac8, owl: 0xd8d2c4, crab: 0xc8633a, fish: 0xf0b24a,
};

function mat(color, opts = {}) { return new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.86, metalness: opts.metal ?? 0.02, emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.emissiveIntensity ?? 0, transparent: opts.opacity !== undefined, opacity: opts.opacity ?? 1, side: opts.side ?? THREE.FrontSide }); }

function buildGround(kind, rnd) {
  const cfg = {
    deer: { body: [0.36, 0.42, 0.62], legH: 0.74, neck: 0.5, antlers: true, tail: 'short', scale: 1.0 },
    monkey: { body: [0.26, 0.3, 0.34], legH: 0.36, neck: 0.16, tail: 'long', scale: 1.0, arms: true },
    goat: { body: [0.3, 0.36, 0.52], legH: 0.52, neck: 0.3, horns: true, tail: 'short', scale: 1.0 },
    fox: { body: [0.22, 0.26, 0.44], legH: 0.34, neck: 0.2, tail: 'bushy', scale: 1.0 },
    rabbit: { body: [0.18, 0.22, 0.28], legH: 0.18, neck: 0.08, ears: 'long', tail: 'puff', scale: 1.0 },
    lizard: { body: [0.13, 0.10, 0.42], legH: 0.12, neck: 0.08, tail: 'long', scale: 1.0, legsOut: true },
    frog: { body: [0.15, 0.12, 0.18], legH: 0.09, neck: 0.0, tail: 'none', scale: 1.0, legsOut: true, hop: true },
    crab: { body: [0.2, 0.1, 0.24], legH: 0.1, neck: 0.0, tail: 'none', scale: 1.0, legsOut: true, claws: true },
  }[kind] || { body: [0.3, 0.35, 0.5], legH: 0.45, neck: 0.25, tail: 'short', scale: 1.0 };
  const col = new THREE.Color(COLORS[kind] ?? 0x8a6a4a); col.offsetHSL((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.08);
  const m = mat(col.getHex()), dark = mat(col.clone().multiplyScalar(0.62).getHex()), light = mat(col.clone().lerp(new THREE.Color(0xf0ead8), 0.55).getHex());
  const g = new THREE.Group();
  const [bw, bh, bl] = cfg.body;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(bw, bl * 0.7, 4, 10), m); body.rotation.x = Math.PI / 2; body.position.y = cfg.legH + bh * 0.35; body.castShadow = true; g.add(body);
  const bodyY = cfg.legH + bh * 0.35;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(bw * 0.32, bw * 0.42, Math.max(0.04, cfg.neck), 8), m); neck.position.set(0, bodyY + bh * 0.35 + cfg.neck * 0.4, bl * 0.42); neck.rotation.x = -0.5; g.add(neck);
  const head = new THREE.Group(); head.position.set(0, bodyY + bh * 0.35 + cfg.neck * 0.85, bl * 0.48 + cfg.neck * 0.55); g.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(bw * 0.52, 10, 8), m); skull.scale.set(0.9, 0.86, 1.15); skull.castShadow = true; head.add(skull);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(bw * 0.24, bw * 0.34, bw * 0.5, 8), light); snout.rotation.x = Math.PI / 2; snout.position.set(0, -bw * 0.1, bw * 0.62); head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(bw * 0.1, 6, 5), dark); nose.position.set(0, -bw * 0.08, bw * 0.9); head.add(nose);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(bw * 0.075, 6, 5), new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 0.2 })); eye.position.set(s * bw * 0.3, bw * 0.14, bw * 0.42); head.add(eye);
    if (cfg.ears === 'long') { const ear = new THREE.Mesh(new THREE.CapsuleGeometry(bw * 0.1, bw * 0.55, 4, 6), m); ear.position.set(s * bw * 0.24, bw * 0.55, 0); ear.rotation.z = s * -0.16; head.add(ear); }
    else if (!cfg.horns && !cfg.antlers && kind !== 'frog' && kind !== 'lizard' && kind !== 'crab') { const ear = new THREE.Mesh(new THREE.ConeGeometry(bw * 0.16, bw * 0.34, 6), dark); ear.position.set(s * bw * 0.36, bw * 0.44, -bw * 0.06); ear.rotation.z = s * -0.3; head.add(ear); }
  }
  if (cfg.horns) for (const s of [-1, 1]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(bw * 0.11, bh * 0.9, 6), dark); horn.position.set(s * bw * 0.22, bw * 0.55, -bw * 0.1); horn.rotation.z = s * -0.5; horn.rotation.x = -0.4; head.add(horn); }
  if (cfg.antlers) for (const s of [-1, 1]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, bh * 0.85, 5), mat(0x5a4632)); stem.position.set(s * bw * 0.22, bw * 0.5 + bh * 0.35, -bw * 0.08); stem.rotation.z = s * -0.4; g.attach ? head.add(stem) : null; stem.castShadow = false;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, bh * 0.4, 5), mat(0x5a4632)); tip.position.set(s * bw * 0.12, bh * 0.28, -bw * 0.12); stem.add(tip);
  }
  if (cfg.claws) for (const s of [-1, 1]) { const claw = new THREE.Mesh(new THREE.SphereGeometry(bw * 0.22, 6, 5), dark); claw.position.set(s * bw * 0.9, -bw * 0.05, bw * 0.55); claw.scale.set(1, 0.5, 1.4); head.add(claw); }
  // Tail
  let tail = null;
  if (cfg.tail === 'long') { tail = new THREE.Mesh(new THREE.CapsuleGeometry(bw * 0.14, bl * 0.9, 4, 6), m); tail.position.set(0, bodyY + bh * 0.1, -bl * 0.6); tail.rotation.x = 0.9; g.add(tail); }
  else if (cfg.tail === 'bushy') { tail = new THREE.Mesh(new THREE.CapsuleGeometry(bw * 0.32, bl * 0.6, 4, 8), m); tail.position.set(0, bodyY + bh * 0.08, -bl * 0.72); tail.rotation.x = 1.05; g.add(tail); }
  else if (cfg.tail === 'puff') { tail = new THREE.Mesh(new THREE.SphereGeometry(bw * 0.24, 6, 5), light); tail.position.set(0, bodyY + bh * 0.1, -bl * 0.58); g.add(tail); }
  else if (cfg.tail === 'short') { tail = new THREE.Mesh(new THREE.ConeGeometry(bw * 0.12, bl * 0.3, 6), m); tail.position.set(0, bodyY + bh * 0.28, -bl * 0.6); tail.rotation.x = 1.1; g.add(tail); }
  // Legs
  const legs = [];
  const legLen = cfg.legH * 0.92, legR = bw * 0.16;
  const lx = cfg.legsOut ? bw * 0.95 : bw * 0.62, lz = bl * 0.42, ly = cfg.legH * 0.48;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * lx, ly + legLen * 0.35, sz * lz); g.add(pivot);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(legR * 0.8, legR, legLen, 6), kind === 'monkey' || cfg.legsOut && sz > 0 ? dark : m); leg.position.y = -legLen * 0.35; leg.castShadow = true; if (cfg.legsOut) { pivot.rotation.z = sx * 0.9; leg.scale.y = sz > 0 ? 0.8 : 1; } pivot.add(leg);
    legs.push({ pivot, sx, sz, base: pivot.rotation.x });
  }
  g.scale.setScalar(cfg.scale ?? 1);
  return { group: g, legs, head, tail, body, kind, height: (cfg.legH + bh + cfg.neck) };
}

function buildBird(kind, rnd, underwater = false) {
  const g = new THREE.Group();
  const isBat = kind === 'bat', isOwl = kind === 'owl';
  const base = new THREE.Color(isBat ? COLORS.bat : isOwl ? COLORS.owl : (rnd() < 0.5 ? COLORS.bird : COLORS.parrot)); base.offsetHSL((rnd() - 0.5) * 0.06, 0, (rnd() - 0.5) * 0.08);
  const m = mat(base.getHex(), { rough: 0.8 }), m2 = mat(base.clone().multiplyScalar(0.7).getHex());
  const size = isBat ? 0.55 : isOwl ? 0.95 : 0.7;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.09 * size, 0.26 * size, 4, 8), m); body.rotation.x = Math.PI / 2; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.085 * size, 8, 6), m); head.position.set(0, 0.05 * size, 0.2 * size); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035 * size, 0.13 * size, 5), mat(0xe0a84a)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.04 * size, 0.3 * size); g.add(beak);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07 * size, 0.24 * size, 4), m2); tail.rotation.x = -Math.PI / 2; tail.position.set(0, 0, -0.26 * size); g.add(tail);
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.05 * size, 0.04 * size, 0.02 * size); g.add(pivot);
    const wingMat = isBat ? m2 : mat(base.clone().offsetHSL(0, 0, 0.08).getHex());
    for (let k = 0; k < 3; k++) {
      const feather = new THREE.Mesh(new THREE.BoxGeometry(0.24 * size * (1 - k * 0.18), 0.025 * size, 0.12 * size), wingMat); feather.position.set(s * (0.13 + k * 0.12) * size, 0, -k * 0.045 * size); feather.rotation.y = s * -0.28 * k; feather.castShadow = false; pivot.add(feather);
    }
    wings.push({ pivot, s });
  }
  return { group: g, wings, kind, size };
}

function buildSwimmer(kind, rnd) {
  const g = new THREE.Group();
  if (kind === 'ray') {
    const col = new THREE.Color(COLORS.ray); col.offsetHSL((rnd() - 0.5) * 0.06, 0, (rnd() - 0.5) * 0.1);
    const m = mat(col.getHex(), { rough: 0.6 }), belly = mat(0xdfe6ee, { rough: 0.6 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 8), m); body.scale.set(1, 0.14, 0.85); g.add(body);
    const under = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 6), belly); under.scale.set(0.95, 0.1, 0.8); under.position.y = -0.04; g.add(under);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.01, 1.6, 5), m); tail.rotation.x = Math.PI / 2; tail.position.set(0, 0, -1.25); g.add(tail);
    const wings = [];
    for (const s of [-1, 1]) { const pivot = new THREE.Group(); pivot.position.set(s * 0.4, 0, 0); g.add(pivot); const fin = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 6), m); fin.scale.set(0.9, 0.1, 0.7); fin.position.set(s * 0.32, 0, -0.1); pivot.add(fin); wings.push({ pivot, s }); }
    return { group: g, wings, kind };
  }
  if (kind === 'jelly') {
    const col = new THREE.Color(COLORS.jelly).offsetHSL((rnd() - 0.5) * 0.25, 0, 0);
    const m = mat(col.getHex(), { rough: 0.3, emissive: col.getHex(), emissiveIntensity: 0.35, opacity: 0.72 });
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), m); bell.scale.y = 0.85; bell.position.y = 0.2; g.add(bell);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), mat(0xffe0f4, { emissive: 0xff9ad8, emissiveIntensity: 0.6, opacity: 0.6 })); inner.position.y = 0.18; g.add(inner);
    const tentacles = [];
    for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.008, 0.9 + rnd() * 0.5, 4), m); const a = (i / 5) * Math.PI * 2; t.position.set(Math.cos(a) * 0.16, -0.4, Math.sin(a) * 0.16); g.add(t); tentacles.push(t); }
    return { group: g, bell, tentacles, kind };
  }
  // Turtle
  const col = new THREE.Color(COLORS.turtle).offsetHSL((rnd() - 0.5) * 0.08, 0, (rnd() - 0.5) * 0.08);
  const m = mat(col.getHex(), { rough: 0.7 }), shell = mat(0x4a6a48, { rough: 0.6 }), skin = mat(0x7a9a6a, { rough: 0.7 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), shell); body.scale.set(1.05, 0.5, 1.3); g.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 6, 20), skin); rim.rotation.x = Math.PI / 2; rim.scale.set(1.05, 1.3, 1); rim.position.y = -0.1; g.add(rim);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), skin); head.position.set(0, 0.04, 0.78); head.scale.set(0.9, 0.86, 1.25); g.add(head);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 6), skin); tail.rotation.x = -Math.PI / 2; tail.position.set(0, 0, -0.72); g.add(tail);
  const wings = [];
  for (const s of [-1, 1]) {
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.22), skin); front.position.set(s * 0.56, -0.06, 0.4); front.rotation.y = s * 0.35; g.add(front);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.18), skin); back.position.set(s * 0.44, -0.06, -0.46); back.rotation.y = s * -0.35; g.add(back);
    wings.push({ fin: front, s });
  }
  return { group: g, wings, head, kind, skin: m };
}

function buildFlutter(kind, rnd) {
  const g = new THREE.Group();
  const hue = kind === 'butterfly' ? 0.05 + rnd() * 0.85 : 0.1;
  const col = kind === 'butterfly' ? new THREE.Color().setHSL(hue, 0.85, 0.6) : new THREE.Color(0xf0d060);
  const m = mat(col.getHex(), { side: THREE.DoubleSide, rough: 0.6, emissive: col.getHex(), emissiveIntensity: 0.25 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 5), mat(0x201a16)); body.rotation.x = Math.PI / 2; g.add(body);
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.01, 0.01, 0); g.add(pivot);
    const shape = new THREE.Mesh(new THREE.CircleGeometry(0.09, 8), m); shape.scale.set(1.5, 1.0, 1); shape.position.set(s * 0.12, 0, 0.01); shape.rotation.x = -Math.PI / 2; pivot.add(shape);
    const lower = new THREE.Mesh(new THREE.CircleGeometry(0.055, 7), m); lower.scale.set(1.3, 0.8, 1); lower.position.set(s * 0.08, 0, -0.09); lower.rotation.x = -Math.PI / 2; pivot.add(lower);
    wings.push({ pivot, s });
  }
  return { group: g, wings, kind };
}

function buildScarab(kind, rnd) {
  const g = new THREE.Group(); const col = new THREE.Color(COLORS.scarab).offsetHSL(0.08 * rnd(), 0.1, 0.05 * rnd());
  const m = mat(col.getHex(), { rough: 0.3, metal: 0.5, emissive: col.getHex(), emissiveIntensity: 0.15 });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), m); shell.scale.set(1, 0.6, 1.4); shell.position.y = 0.09; g.add(shell);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(0x1a1e24, { rough: 0.4 })); head.position.set(0, 0.08, 0.18); g.add(head);
  for (const s of [-1, 1]) for (const z of [-0.1, 0.02, 0.13]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.16, 4), mat(0x1a1e24)); leg.position.set(s * 0.14, 0.06, z); leg.rotation.z = s * 0.9; g.add(leg); }
  return { group: g, kind };
}

function moveTowards(a, tx, tz, speed, dt) {
  const dx = tx - a.x, dz = tz - a.z; const d = Math.hypot(dx, dz);
  if (d < 0.12) return true;
  const step = Math.min(d, speed * dt);
  a.x += (dx / d) * step; a.z += (dz / d) * step; a.yaw = Math.atan2(dx, dz);
  return false;
}

// specs: [{ kind, count, center:[x,z], radius, y? }]
export function createWildlife(world, specs, seed = 7) {
  const rnd = mulberry32(seed); const list = []; const u = world.underwater; const bounds = world.bounds - 4;
  const okGround = (x, z) => {
    if (Math.abs(x) > bounds || Math.abs(z) > bounds) return false;
    if (world.waterLevel !== null && world.waterLevel !== undefined && !u && world.heightAt(x, z) < world.waterLevel + 0.35) return false;
    return true;
  };
  for (const spec of specs) {
    const kind = spec.kind; const count = spec.count ?? 4; const c = spec.center || [0, 0]; const R = spec.radius ?? 14;
    const flying = kind === 'bird' || kind === 'parrot' || kind === 'owl' || kind === 'bat';
    for (let i = 0; i < count; i++) {
      let x = c[0], z = c[1];
      for (let tries = 0; tries < 12; tries++) { x = c[0] + (rnd() - 0.5) * R * 2; z = c[1] + (rnd() - 0.5) * R * 2; if (flying || u || okGround(x, z)) break; }
      const y0 = u ? (spec.y ?? world.heightAt(x, z) + 2 + rnd() * 5) : world.heightAt(x, z);
      if (kind === 'scarab') {
        const o = buildScarab(kind, rnd); world.group.add(o.group);
        list.push({ kind, mode: 'crawl', obj: o, pos: new THREE.Vector3(x, y0, z), yaw: rnd() * 6.28, home: new THREE.Vector3(x, y0, z), radius: R, target: new THREE.Vector3(x, y0, z), timer: rnd() * 3, speed: 0.55, phase: rnd() * 6.28, fleeDist: 3.2 });
      } else if (kind === 'butterfly' || kind === 'firefly') {
        const o = buildFlutter(kind, rnd); world.group.add(o.group);
        list.push({ kind, mode: 'flutter', obj: o, anchor: new THREE.Vector3(x, world.heightAt(x, z) + 0.9 + rnd() * 1.4, z), pos: new THREE.Vector3(x, y0, z), home: new THREE.Vector3(x, y0, z), radius: Math.min(5, R), yaw: rnd() * 6.28, phase: rnd() * 6.28, speed: 0.9 + rnd() * 0.6, fleeDist: 1.6 });
      } else if (kind === 'bird' || kind === 'parrot' || kind === 'owl' || kind === 'bat') {
        const o = buildBird(kind, rnd); world.group.add(o.group);
        list.push({ kind, mode: 'fly', obj: o, home: new THREE.Vector3(x, (spec.y ?? y0 + (kind === 'bat' ? 3 : 9)) + rnd() * 3, z), pos: new THREE.Vector3(x, y0, z), radius: Math.min(22, R), orbit: R * (0.5 + rnd() * 0.5), speed: (kind === 'bat' ? 1.4 : 0.35 + rnd() * 0.3), phase: rnd() * 6.28, bob: rnd() * 6.28, yOff: rnd() * 2.2, yaw: 0 });
      } else if (kind === 'turtle' || kind === 'ray' || kind === 'jelly') {
        if (!u) continue;
        const o = buildSwimmer(kind, rnd); if (kind === 'jelly') o.group.scale.setScalar(1.4); world.group.add(o.group);
        list.push({ kind, mode: 'swim', obj: o, pos: new THREE.Vector3(x, y0, z), home: new THREE.Vector3(x, y0, z), radius: R, target: new THREE.Vector3(x, y0, z), timer: rnd() * 3, speed: kind === 'ray' ? 1.3 : kind === 'turtle' ? 0.7 : 0.35, phase: rnd() * 6.28, yaw: rnd() * 6.28, fleeDist: kind === 'jelly' ? 0 : 4 });
      } else {
        const o = buildGround(kind, rnd); world.group.add(o.group);
        list.push({ kind, mode: spec.hop || ['frog', 'rabbit', 'crab', 'lizard'].includes(kind) ? 'hop' : 'walk', obj: o, pos: new THREE.Vector3(x, y0, z), home: new THREE.Vector3(x, y0, z), radius: R, target: new THREE.Vector3(x, y0, z), timer: rnd() * 4, speed: spec.speed ?? ({ deer: 1.4, monkey: 1.1, goat: 1.0, fox: 1.6, rabbit: 1.8, lizard: 1.2, frog: 0.8, crab: 0.9 }[kind] ?? 1.2), phase: rnd() * 6.28, fleeDist: spec.fleeDist ?? ({ deer: 8, monkey: 6, goat: 6, fox: 7, rabbit: 4.5, lizard: 3, frog: 3.5, crab: 3.5 }[kind] ?? 6), yaw: rnd() * 6.28, state: 'idle' });
      }
    }
  }
  const tmp = new THREE.Vector3();
  world.wildlife = list;
  world.addUpdater((dt, t) => {
    const p = world.game.player?.root?.position; const px = p ? p.x : 9999, pz = p ? p.z : 9999;
    for (const a of list) {
      const o = a.obj, g = o.group;
      if (a.mode === 'fly') {
        // Lazily circle a home point; bats dart with a tighter loop.
        const ang = a.phase + t * a.speed * (a.kind === 'bat' ? 2.2 : 0.85);
        const rad = a.orbit * (a.kind === 'bat' ? 0.55 : 1);
        const nx = a.home.x + Math.cos(ang) * rad, nz = a.home.z + Math.sin(ang) * rad;
        const ny = a.home.y + Math.sin(t * (a.kind === 'bat' ? 3.4 : 0.9) + a.bob) * (a.kind === 'bat' ? 1.1 : 0.7) + (a.kind === 'owl' ? -a.home.y * 0.35 : 0);
        g.position.set(nx, ny, nz);
        const dx = -Math.sin(ang), dz = Math.cos(ang) * (a.kind === 'bat' ? -1 : 1);
        g.rotation.y = Math.atan2(dx, dz); g.rotation.z = Math.sin(ang * 2) * 0.2 * (a.kind === 'bat' ? 1.6 : 0.5);
        const flap = Math.sin(t * (a.kind === 'bat' ? 22 : 11) + a.bob);
        for (const w of o.wings) w.pivot.rotation.z = w.s * (0.25 + flap * (a.kind === 'bat' ? 0.8 : 0.65));
        continue;
      }
      if (a.mode === 'flutter') {
        const ang = a.phase + t * 0.7;
        const nx = a.anchor.x + Math.sin(ang) * a.radius * 0.8 + Math.sin(t * 2.3 + a.phase) * 0.5;
        const nz = a.anchor.z + Math.cos(ang * 0.8) * a.radius * 0.7 + Math.cos(t * 2.9 + a.phase) * 0.4;
        const ny = a.anchor.y + Math.sin(t * 2.1 + a.phase) * 0.45;
        // Butterflies drift away when the explorer gets very close.
        const nearD = Math.hypot(px - nx, pz - nz);
        const push = nearD < a.fleeDist ? (a.fleeDist - nearD) * 0.6 : 0;
        g.position.set(nx + (nx - px) * 0.0 + (nearD > 0.01 ? (nx - px) / nearD * push : 0), ny + push * 0.4, nz + (nearD > 0.01 ? (nz - pz) / nearD * push : 0));
        g.rotation.y = ang + Math.PI / 2;
        const flap = Math.sin(t * 16 + a.phase);
        for (const w of o.wings) w.pivot.rotation.z = w.s * (0.15 + flap * 0.85);
        continue;
      }
      if (a.mode === 'crawl' || a.mode === 'hop' || a.mode === 'walk') {
        const dPlayer = Math.hypot(px - a.pos.x, pz - a.pos.z);
        let speed = a.speed;
        if (dPlayer < a.fleeDist && p) {
          // Flee: run directly away from the explorer.
          const ax = a.pos.x - px, az = a.pos.z - pz; const al = Math.hypot(ax, az) || 1;
          tmp.set(a.pos.x + (ax / al) * a.radius, 0, a.pos.z + (az / al) * a.radius);
          if (okGround(tmp.x, tmp.z)) a.target.copy(tmp);
          speed = a.speed * 3.6; a.state = 'flee';
        } else {
          a.timer -= dt;
          if (a.timer <= 0 || Math.hypot(a.target.x - a.pos.x, a.target.z - a.pos.z) < 0.4) {
            a.timer = 2.5 + rnd() * 5; a.state = rnd() < 0.55 ? 'walk' : 'idle';
            const tx = a.home.x + (rnd() - 0.5) * a.radius * 2, tz = a.home.z + (rnd() - 0.5) * a.radius * 2;
            if (okGround(tx, tz)) a.target.set(tx, 0, tz);
          }
          if (a.state === 'idle') speed = 0;
        }
        const before = tmp.set(a.pos.x, 0, a.pos.z);
        if (speed > 0) {
          const res = moveTowards({ get x() { return a.pos.x; }, set x(v) { a.pos.x = v; }, get z() { return a.pos.z; }, set z(v) { a.pos.z = v; }, get yaw() { return a.yaw; }, set yaw(v) { a.yaw = v; } }, a.target.x, a.target.z, speed, dt);
          if (!okGround(a.pos.x, a.pos.z)) { a.pos.x = before.x; a.pos.z = before.z; a.target.set(a.home.x, 0, a.home.z); }
          a.phase += dt * (a.mode === 'hop' ? 6.5 : 7.5) * (speed / a.speed);
        }
        const gh = world.heightAt(a.pos.x, a.pos.z);
        const hop = a.mode === 'hop' && speed > 0 ? Math.max(0, Math.sin(a.phase)) * (a.kind === 'frog' ? 0.38 : a.kind === 'rabbit' ? 0.3 : 0.06) : 0;
        a.pos.y += ((gh + hop) - a.pos.y) * Math.min(1, dt * 14);
        g.position.copy(a.pos); g.rotation.y = a.yaw;
        const swing = speed > 0 ? Math.sin(a.phase * 2) : 0;
        if (o.legs) for (const leg of o.legs) leg.pivot.rotation.x = leg.base + swing * 0.55 * (leg.sz > 0 ? 1 : -1) * (speed > 0 ? 1 : 0);
        if (a.kind === 'scarab') g.rotation.x = Math.sin(a.phase * 2) * 0.04;
        if (o.head) { o.head.rotation.x = speed > 0 ? Math.sin(a.phase) * 0.05 : Math.sin(t * 0.8 + a.phase) * 0.08; }
        if (o.tail) o.tail.rotation.z = Math.sin(t * 2.2 + a.phase) * (a.state === 'idle' ? 0.25 : 0.1);
        continue;
      }
      if (a.mode === 'swim') {
        const dPlayer = Math.hypot(px - a.pos.x, pz - a.pos.z);
        let speed = a.speed;
        if (a.fleeDist && dPlayer < a.fleeDist && p) {
          const ax = a.pos.x - px, az = a.pos.z - pz; const al = Math.hypot(ax, az) || 1;
          a.target.set(a.home.x + (ax / al) * a.radius, 0, a.home.z + (az / al) * a.radius); speed = a.speed * 2.4; a.state = 'flee';
        } else {
          a.timer -= dt;
          if (a.timer <= 0 || Math.hypot(a.target.x - a.pos.x, a.target.z - a.pos.z) < 0.5) {
            a.timer = 4 + rnd() * 5; a.state = 'idle';
            const tx = a.home.x + (rnd() - 0.5) * a.radius * 1.6, tz = a.home.z + (rnd() - 0.5) * a.radius * 1.6;
            const ty = Math.max(world.heightAt(tx, tz) + 1.2, a.home.y + (rnd() - 0.5) * 4);
            a.target.set(tx, 0, tz); a.targetY = Math.min(u ? -0.6 : 900, Math.max(world.heightAt(tx, tz) + 0.9, ty));
          }
          if (a.state === 'idle' && a.kind !== 'jelly') speed = 0;
        }
        if (speed > 0) {
          const s = { get x() { return a.pos.x; }, set x(v) { a.pos.x = v; }, get z() { return a.pos.z; }, set z(v) { a.pos.z = v; }, get yaw() { return a.yaw; }, set yaw(v) { a.yaw = v; } };
          moveTowards(s, a.target.x, a.target.z, speed, dt);
          if (a.kind === 'jelly') { a.phase += dt; a.pos.y += Math.sin(t * 0.6 + a.phase) * dt * 0.5; }
          else if (a.targetY !== undefined) a.pos.y += ((a.targetY) - a.pos.y) * Math.min(1, dt * 0.7);
        }
        if (a.kind === 'jelly') { a.pos.x += Math.sin(t * 0.3 + a.phase) * dt * 0.15; }
        g.position.copy(a.pos);
        if (a.kind === 'jelly') {
          const pulse = 0.5 + Math.sin(t * 2.4 + a.phase) * 0.5;
          if (o.bell) o.bell.scale.set(1 - pulse * 0.12, 0.85 + pulse * 0.22, 1 - pulse * 0.12);
          if (o.tentacles) o.tentacles.forEach((tt, k) => { tt.rotation.x = Math.sin(t * 1.8 + k + a.phase) * 0.22; });
        } else {
          g.rotation.y = a.yaw;
          if (o.wings) for (const w of o.wings) {
            if (a.kind === 'ray') w.pivot.rotation.z = w.s * Math.sin(t * 1.9 + a.phase) * 0.38;
            else if (w.fin) w.fin.rotation.z = Math.sin(t * 2.6 + a.phase + (w.s > 0 ? 0 : Math.PI)) * 0.45;
          }
          g.rotation.z = Math.sin(t * 0.8 + a.phase) * 0.06;
        }
        continue;
      }
    }
  });
  return list;
}
