import * as THREE from 'three';
import { clamp, lerp, mulberry32 } from '../core/rng.js';
import { makeGlowTexture } from '../core/textures.js';

// Dynamic living world: day/night cycle, weather, storm lightning, rain and a night-only star dial.
const WEATHERS = {
  verdant: [['clear', 4], ['light_rain', 3], ['heavy_rain', 2], ['storm', 1.4], ['mist', 2]],
  city: [['clear', 4], ['mist', 2], ['wind', 2], ['light_rain', 1]],
  desert: [['clear', 4], ['sandstorm', 2.4], ['wind', 1]],
  hollow: [['clear', 3], ['mist', 2]],
  frost: [['clear', 2.6], ['snow', 2.4], ['blizzard', 1.4]],
  temple: [['clear', 3], ['mist', 1.4]],
  coral: [['clear', 3], ['current', 2]],
  lab: [['clear', 3], ['current', 2]],
  drowned: [['clear', 3], ['current', 2]],
  base: [['clear', 4], ['light_rain', 1.4], ['mist', 1]],
};
export const WEATHER_LABEL = { clear: 'CLEAR', light_rain: 'LIGHT RAIN', heavy_rain: 'HEAVY RAIN', storm: 'THUNDERSTORM', mist: 'FOG', mist2: 'MIST', sandstorm: 'SANDSTORM', wind: 'STRONG WIND', snow: 'SNOWFALL', blizzard: 'SNOWSTORM', current: 'STRONG CURRENT' };
const WEATHER_VISUAL = {
  clear: { fog: 0, cloud: 0, sun: 1 }, light_rain: { fog: 0.5, cloud: 0.45, sun: 0.72 },
  heavy_rain: { fog: 0.9, cloud: 0.72, sun: 0.5 }, storm: { fog: 1.1, cloud: 0.88, sun: 0.36 },
  mist: { fog: 2.2, cloud: 0.55, sun: 0.6 }, sandstorm: { fog: 2.6, cloud: 0.75, sun: 0.55 },
  wind: { fog: 0.35, cloud: 0.4, sun: 0.85 }, snow: { fog: 0.7, cloud: 0.62, sun: 0.66 },
  blizzard: { fog: 2.4, cloud: 0.85, sun: 0.42 }, current: { fog: 0.15, cloud: 0, sun: 0.95 },
};

function makeRain(scene) {
  const n = 900; const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 46; pos[i * 3 + 1] = Math.random() * 26; pos[i * 3 + 2] = (Math.random() - 0.5) * 46; }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xbfe4f2, size: 0.075, transparent: true, opacity: 0, depthWrite: false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.visible = false; scene.add(pts);
  return { pts, geo, mat, n };
}

export class WorldClock {
  constructor(game) {
    this.game = game; this.tod = 0.34; this.dayLength = 480; // 8 minutes per full day
    this.weather = 'clear'; this.wIntensity = 0; this.weatherT = 20; this.flash = 0; this.flashT = 3; this.rain = null;
    this.world = null; this.rnd = mulberry32(97); this.current = 1;
    this.applyWorld(null);
  }

  get isNight() { return this.tod < 0.25 || this.tod > 0.78; }
  get phaseName() { const t = this.tod; if (t < 0.22) return 'night'; if (t < 0.30) return 'sunrise'; if (t < 0.70) return 'day'; if (t < 0.80) return 'sunset'; return 'night'; }
  get timeLabel() { const total = Math.floor(this.tod * 24 * 60); const h = Math.floor(total / 60), m = total % 60; return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); }
  get weatherLabel() { return WEATHER_LABEL[this.weather] || 'CLEAR'; }

  applyWorld(world) {
    this.world = world; this.rain = null; this.flash = 0;
    if (!world) return;
    if (!world._envBase) {
      const sky = this._findSky(world);
      const f = world.scene.fog;
      world._envBase = {
        fog: f ? f.color.clone() : new THREE.Color(0x8fa9a0), fogDensity: f ? f.density : 0.01,
        bg: world.scene.background?.isColor ? world.scene.background.clone() : new THREE.Color(0x0a1412),
        sunI: world.sun?.intensity ?? 0, sunColor: world.sun?.color.clone() ?? new THREE.Color(0xffffff), sunPos: world.sun?.position.clone() ?? new THREE.Vector3(30, 50, 20),
        hemiI: world.hemi?.intensity ?? 0.5, hemiSky: world.hemi?.color.clone() ?? new THREE.Color(0xd6e9ff), hemiGround: world.hemi?.groundColor.clone() ?? new THREE.Color(0x3f4d33),
        exposure: world.exposure || 1, sky: sky ? { top: sky.material.uniforms.uTop.value.clone(), horizon: sky.material.uniforms.uHorizon.value.clone(), bottom: sky.material.uniforms.uBottom.value.clone(), clouds: sky.material.uniforms.uClouds.value } : null,
      };
      world._sky = sky;
    }
    // Restore saved time and re-roll weather for the biome.
    const saved = this.game.state?.clock; if (saved && saved.worldId === world.id) { this.tod = typeof saved.tod === 'number' ? saved.tod : this.tod; if (saved.weather) this.weather = saved.weather; }
    this.weatherT = 24 + this.rnd() * 30; this.wIntensity = WEATHER_VISUAL[this.weather] ? 1 : 0;
    if (!WEATHERS[world.id]?.some((w) => w[0] === this.weather)) this.weather = WEATHERS[world.id]?.[0]?.[0] || 'clear';
    if (!this.rain && !world.underwater) { this.rain = makeRain(world.scene); }
  }
  _findSky(world) { let found = null; world.group.traverse((o) => { if (!found && o.isMesh && o.material?.uniforms?.uTop) found = o; }); return found; }

  _pickWeather(world) {
    const table = WEATHERS[world.id] || WEATHERS.base; let total = 0; for (const [, w] of table) total += w; let r = this.rnd() * total;
    for (const [type, w] of table) { r -= w; if (r <= 0) { this.weather = type; break; } }
    this.weatherT = 45 + this.rnd() * 55;
  }

  save() { const st = this.game.state; if (st) st.clock = { tod: this.tod, weather: this.weather, worldId: this.world?.id || null }; }

  update(world, dt, active) {
    if (!world) return; if (this.world !== world) this.applyWorld(world);
    const g = this.game; const base = world._envBase; if (!base) return;
    if (active) {
      this.tod = (this.tod + dt / this.dayLength) % 1;
      this.weatherT -= dt; if (this.weatherT <= 0) this._pickWeather(world);
    }
    const target = WEATHER_VISUAL[this.weather] || WEATHER_VISUAL.clear;
    this.wIntensity += (1 - this.wIntensity) * Math.min(1, dt * 0.35);
    const wi = this.wIntensity;
    // Sun elevation: sunrise at tod 0.25, noon at 0.5, sunset at 0.75.
    const ang = (this.tod - 0.25) * Math.PI * 2; const elev = Math.sin(ang);
    const day = clamp(elev * 2.2 + 0.25, 0, 1), night = 1 - day;
    const golden = clamp(1 - Math.abs(elev) * 3.2, 0, 1);
    const sunCol = base.sunColor.clone().lerp(new THREE.Color(0xff9a52), golden * 0.85).lerp(new THREE.Color(0x8fa8ff), night * 0.9);
    const sunFactor = (world.underwater ? 0.85 : 1) * lerp(0.10, 1, day) * lerp(1, target.sun, wi);
    let flashBoost = 0;
    if (active && (this.weather === 'storm') && wi > 0.5) {
      this.flashT -= dt;
      if (this.flash > 0) { this.flash -= dt; flashBoost = Math.max(0, this.flash / 0.28); if (this.flash <= 0) this.flashT = 4 + this.rnd() * 6; }
      else if (this.flashT <= 0) { this.flash = 0.28; g.audio?.play('thunder'); g.audio?.noise?.({ dur: 1.6, freq: 900, q: 0.4, gain: 0.05, sweep: 90 }); }
    }
    if (world.sun) {
      world.sun.intensity = base.sunI * sunFactor * (1 + flashBoost * 1.2);
      world.sun.color.copy(sunCol);
      const az = ang + 0.6; const fixed = Math.min(110, base.sunPos.length());
      // Follow the explorer on the horizontal plane so shadows keep working in the large outer regions.
      const sp = g.player?.root?.position; const px = sp ? sp.x : 0, pz = sp ? sp.z : 0;
      world.sun.position.set(px + Math.cos(az) * fixed * 0.75, Math.max(6, (world.underwater ? 0.45 : 0.25) + Math.abs(elev) * 0.82) * fixed, pz + Math.sin(az) * fixed * 0.5 + 12);
      if (world.sun.target) { world.sun.target.position.set(px, 0, pz); world.sun.target.updateMatrixWorld(); }
    }
    if (world.hemi) {
      world.hemi.intensity = base.hemiI * lerp(0.34, 1.0, day) * lerp(1, 0.8, wi) + flashBoost * 1.4;
      world.hemi.color.copy(base.hemiSky).lerp(new THREE.Color(0x3b4d7a), night * 0.75).lerp(new THREE.Color(0xd8c0a0), golden * 0.4);
      world.hemi.groundColor.copy(base.hemiGround).lerp(new THREE.Color(0x0c1018), night * 0.55);
    }
    if (world._sky) {
      const u = world._sky.material.uniforms;
      const nightTop = new THREE.Color(0x050816), nightHor = new THREE.Color(0x121c34);
      const top = base.sky.top.clone().lerp(new THREE.Color(0x7a4a5a), golden * 0.35).lerp(nightTop, night);
      const hor = base.sky.horizon.clone().lerp(new THREE.Color(0xf09a5a), golden * 0.6).lerp(nightHor, night);
      const grey = new THREE.Color(0x6d7780).lerp(new THREE.Color(0x08202a), night * 0.7);
      u.uTop.value.copy(top).lerp(grey, wi * target.cloud);
      u.uHorizon.value.copy(hor).lerp(grey.clone().offsetHSL(0, 0, 0.08), wi * target.cloud);
      u.uBottom.value.copy(base.sky.bottom).lerp(nightTop, night * 0.8);
      u.uSunColor.value.copy(sunCol); u.uSunPower.value = world.underwater ? 0.25 : lerp(0.15, 1, day) * lerp(1, 0.3, wi * target.cloud);
      u.uClouds.value = clamp(base.sky.clouds + (target.cloud - base.sky.clouds) * wi + day * 0.05, 0, 1);
    }
    const f = world.scene.fog;
    if (f) {
      f.color.copy(base.fog).lerp(new THREE.Color(0xa8845a), wi * (this.weather === 'sandstorm' ? 0.5 : 0)).lerp(new THREE.Color(0x0e1626), night * 0.6).lerp(new THREE.Color(0xa4b0bc), wi * target.fog * 0.08);
      const weatherMul = 1 + (target.fog || 0) * wi; const nightMul = 1 + night * 0.35;
      f.density = base.fogDensity * weatherMul * nightMul;
    }
    if (world.scene.background?.isColor) world.scene.background.copy(base.bg).lerp(new THREE.Color(0x070c16), night * 0.65).lerp(new THREE.Color(0x6c7278), wi * target.fog * 0.12);
    g.renderer.toneMappingExposure = base.exposure * lerp(0.86, 1.0, day) * (1 - wi * target.cloud * 0.1) + flashBoost * 0.3;
    // Rain particles around the camera.
    const raining = !world.underwater && (this.weather === 'light_rain' || this.weather === 'heavy_rain' || this.weather === 'storm');
    if (this.rain) {
      const r = this.rain; const show = raining && wi > 0.05; r.pts.visible = show;
      if (show) {
        const cam = g.camera.position; const arr = r.geo.attributes.position.array; const n = Math.floor(r.n * (this.weather === 'light_rain' ? 0.45 : this.weather === 'heavy_rain' ? 0.8 : 1));
        r.pts.geometry.setDrawRange(0, n); r.mat.opacity = (this.weather === 'light_rain' ? 0.28 : 0.42) * wi;
        const windX = this.weather === 'storm' ? 8 : 2.2, sp = this.weather === 'storm' ? 34 : 24;
        for (let i = 0; i < n; i++) { // keep drops in a box that follows the camera; reuse positions relative to box
          const ix = i * 3; let y = arr[ix + 1] - sp * dt; if (y < cam.y - 9) { y = cam.y + 17 + Math.random() * 3; arr[ix] = cam.x + (Math.random() - 0.5) * 46; arr[ix + 2] = cam.z + (Math.random() - 0.5) * 46; } arr[ix + 1] = y; arr[ix] += windX * dt;
          if (Math.abs(arr[ix] - cam.x) > 25) arr[ix] = cam.x + (Math.random() - 0.5) * 44; if (Math.abs(arr[ix + 2] - cam.z) > 25) arr[ix + 2] = cam.z + (Math.random() - 0.5) * 44;
        }
        r.geo.attributes.position.needsUpdate = true;
      }
    }
    // Weather is visual and audio only. It never moves the explorer: idle drift caused by
    // wind/current pushes was a bug, so the player only moves from player input.
  }

  // A mechanism that only answers at night: a small circle of stone with a moon crystal.
  attachNightShrine(world) {
    const g = world.game; const mats = g.materials; const stone = mats.get(world.biome === 'snow' ? 'iceRock' : world.underwater ? 'coralStone' : world.biome === 'cave' ? 'caveRock' : 'mossStone');
    const gold = mats.get('goldMetal'); const sx = world.spawnPoint.x + 5.5, sz = world.spawnPoint.z - 3.5; const sy = world.heightAt(sx, sz);
    const grp = new THREE.Group(); grp.position.set(sx, sy, sz); world.group.add(grp);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 0.5, 12), stone); base.position.y = 0.25; base.castShadow = true; grp.add(base);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.5, 10), stone); post.position.y = 1.2; post.castShadow = true; grp.add(post);
    const moonMat = new THREE.MeshStandardMaterial({ color: 0xbfd6ff, emissive: 0x86b4ff, emissiveIntensity: 0.3, roughness: 0.2, metalness: 0.3 });
    const moon = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.16, 10, 28, Math.PI * 1.5), moonMat); moon.position.y = 2.5; moon.rotation.z = -0.6; grp.add(moon);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(), color: 0x9fc4ff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(2.4); glow.position.y = 2.5; grp.add(glow);
    world.addCircleCollider({ x: sx, z: sz, r: 1.1, minY: sy, maxY: sy + 3, blocksSight: false });
    addInter(`star_dial`, () => {
      const night = this.isNight;
      if (!night) { g.audio.play('puzzleFail'); g.toast('THE STAR DIAL IS DARK', 'Its crystal only wakes at night. Return when the sky is dark.', 'info'); return; }
      if (g.state.flags.starDialDone) { g.toast('STAR DIAL', 'You already read this dial. It still points to the same hidden star.', 'info'); return; }
      g.state.flags.starDialDone = true; g.addItem('Ancient Alloy', 2, true); g.grantSkillPoints(1); g.audio.play('pickup'); g.chronoFX.burst(new THREE.Vector3(sx, sy + 2.5, sz), 0x9fc4ff, 30, 3.2, 0.12);
      g.toast('STAR DIAL ALIGNED', 'Moonlight fills the crystal. Reward: +2 Ancient Alloy and +1 skill point.', 'good'); g.autosave();
    });
    function addInter(id, handler) { world.interactables.push({ id, position: new THREE.Vector3(sx, sy + 1.2, sz), radius: 3.0, enabled: true, cloneAllowed: false, prompt: 'Examine the star dial', handler: (src) => { if (src !== 'clone') handler(); } }); }
    world.addUpdater((dt, t) => { const n = this.isNight ? 1 : 0; moonMat.emissiveIntensity += (0.25 + n * 2.2 + Math.sin(t * 2) * 0.1 - moonMat.emissiveIntensity) * Math.min(1, dt * 3); glow.material.opacity = 0.12 + n * 0.35; moon.rotation.y += dt * 0.07 * (1 + n); });
    world.starDial = { x: sx, z: sz };
  }
}
