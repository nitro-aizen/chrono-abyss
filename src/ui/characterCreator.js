import * as THREE from 'three';
import {
  normalizeCharacter, GENDERS, SKIN_TONES, FACES, HAIR_STYLES, HAIR_COLORS, BEARDS, EYE_COLORS, EYEBROWS,
  JACKETS, CLOTH_COLORS, LEATHER_COLORS, PACKS, ACCESSORIES, CORE_COLORS,
} from '../data/character.js';
import { dressExplorer, AnimationController } from '../player/animationController.js';

const $ = (id) => document.getElementById(id);
const list = (items) => items.map((name, i) => ({ name, value: i }));
const swatch = (items) => items.map((c, i) => ({ name: c.name, value: i, color: c.color }));

const CATEGORIES = [
  { id: 'appearance', label: 'APPEARANCE', rows: [
    { key: 'skin', label: 'Skin tone', type: 'color', items: swatch(SKIN_TONES) },
    { key: 'face', label: 'Face preset', type: 'list', items: list(FACES.map((f) => f.name)) },
    { key: 'hairStyle', label: 'Hairstyle', type: 'list', items: list(HAIR_STYLES) },
    { key: 'hairColor', label: 'Hair colour', type: 'color', items: swatch(HAIR_COLORS) },
    { key: 'beard', label: 'Facial hair', type: 'list', items: list(BEARDS), maleOnly: true },
    { key: 'eyeColor', label: 'Eye colour', type: 'color', items: swatch(EYE_COLORS) },
    { key: 'eyebrows', label: 'Eyebrows', type: 'list', items: list(EYEBROWS) },
  ] },
  { id: 'clothing', label: 'CLOTHING', rows: [
    { key: 'jacket', label: 'Explorer top', type: 'list', items: list(JACKETS.map((j) => j.name)) },
    { key: 'scarf', label: 'Scarf', type: 'bool', items: [{ name: 'Off', value: false }, { name: 'On', value: true }] },
    { key: 'hat', label: 'Field hat', type: 'bool', items: [{ name: 'Off', value: false }, { name: 'On', value: true }] },
    { key: 'pack', label: 'Backpack style', type: 'list', items: list(PACKS) },
    { key: 'accessory', label: 'Explorer accessory', type: 'list', items: list(ACCESSORIES) },
    { key: 'diving', label: 'Diving equipment', type: 'bool', items: [{ name: 'Off', value: false }, { name: 'On', value: true }] },
  ] },
  { id: 'colours', label: 'COLOURS', rows: [
    { key: 'jacketColor', label: 'Jacket', type: 'color', items: swatch(CLOTH_COLORS) },
    { key: 'trouserColor', label: 'Trousers', type: 'color', items: swatch(CLOTH_COLORS) },
    { key: 'bootColor', label: 'Boots & leather', type: 'color', items: swatch(LEATHER_COLORS) },
    { key: 'gloveColor', label: 'Gloves & pouch', type: 'color', items: swatch(LEATHER_COLORS) },
    { key: 'beltColor', label: 'Belts & straps', type: 'color', items: swatch(LEATHER_COLORS) },
    { key: 'scarfColor', label: 'Scarf & hat band', type: 'color', items: swatch(CLOTH_COLORS) },
    { key: 'hatColor', label: 'Hat', type: 'color', items: swatch(CLOTH_COLORS) },
    { key: 'packColor', label: 'Backpack', type: 'color', items: swatch(CLOTH_COLORS) },
  ] },
  { id: 'equipment', label: 'EQUIPMENT', rows: [
    { key: 'coreColor', label: 'Chrono device', type: 'color', items: CORE_COLORS.map((c, i) => ({ name: c.name, value: i, color: c.color })) },
    { key: 'accessory', label: 'Explorer accessory', type: 'list', items: list(ACCESSORIES) },
    { key: 'diving', label: 'Diving gear', type: 'bool', items: [{ name: 'Off', value: false }, { name: 'On', value: true }] },
  ] },
];

export class CharacterCreator {
  constructor(game) {
    this.game = game; this.open_ = false; this.mode = 'new'; this.look = normalizeCharacter(); this.cat = 'appearance';
    this.yaw = 0; this.dist = 3.5; this.targetY = 1.0; this.dragging = false; this.lastX = 0; this.raf = 0; this.lastT = 0;
    this.onConfirm = null; this.preview = null; this.dress = null; this.anim = null;
    this._bind();
  }

  _bind() {
    $('char-screen').addEventListener('click', (e) => {
      const t = e.target.closest('[data-cc-gender],[data-cc-tab],[data-cc-view],[data-cc-rot],[data-cc-zoom],[data-cc-confirm],[data-cc-back]'); if (!t) return;
      const g = this.game; g.audio.play('ui');
      if (t.dataset.ccGender) { if (this.look.gender === t.dataset.ccGender) return; this.look.gender = t.dataset.ccGender; if (this.look.gender === 'female') this.look.beard = 0; this._rebuildPreview(); this._refresh(); }
      else if (t.dataset.ccTab) { this.cat = t.dataset.ccTab; this._renderOptions(); }
      else if (t.dataset.ccView) { this.yaw = { front: 0, left: -Math.PI / 2, right: Math.PI / 2, side: Math.PI / 2, back: Math.PI }[t.dataset.ccView] ?? 0; }
      else if (t.dataset.ccRot) { this.yaw += Number(t.dataset.ccRot) * 0.45; }
      else if (t.dataset.ccZoom) { this.dist = Math.max(2.2, Math.min(5.0, this.dist - Number(t.dataset.ccZoom) * 0.35)); }
      else if (t.dataset.ccBack) { this.close(); this.onCancel?.(); }
      else if (t.dataset.ccConfirm) { const look = normalizeCharacter(this.look); this.close(); this.onConfirm?.(look); }
    });
    const optHandler = (e) => {
      const t = e.target.closest('[data-cc-key]'); if (!t) return;
      const key = t.dataset.ccKey, raw = t.dataset.ccVal;
      const row = this._rowDef(key); if (!row) return;
      const found = row.items.find((it) => String(it.value) === raw);
      if (!found) return;
      this.look[key] = found.value; this.game.audio.play('ui'); this._rebuildPreview(); this._refresh();
    };
    $('cc-options').addEventListener('click', optHandler);
    const cv = $('char-canvas');
    cv.addEventListener('pointerdown', (e) => { this.dragging = true; this.lastX = e.clientX; cv.setPointerCapture?.(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { if (!this.dragging) return; this.yaw -= (e.clientX - this.lastX) * 0.01; this.lastX = e.clientX; });
    cv.addEventListener('pointerup', () => { this.dragging = false; });
    cv.addEventListener('pointercancel', () => { this.dragging = false; });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.dist = Math.max(2.2, Math.min(5.0, this.dist + Math.sign(e.deltaY) * 0.25)); }, { passive: false });
  }

  _rowDef(key) { for (const c of CATEGORIES) for (const r of c.rows) if (r.key === key) return r; return null; }

  open(opts = {}) {
    this.mode = opts.mode || 'new'; this.look = normalizeCharacter(opts.look || this.game.state.character);
    this.onConfirm = opts.onConfirm || null; this.onCancel = opts.onCancel || null;
    this.yaw = 0; this.dist = 3.5; this.targetY = 1.0; this.cat = 'appearance';
    $('cc-title').textContent = this.mode === 'new' ? 'CHOOSE YOUR EXPLORER' : 'EXPLORER APPEARANCE';
    $('cc-kicker').textContent = this.mode === 'new' ? 'NEW EXPEDITION · CHARACTER' : 'PAUSED · CHARACTER';
    $('cc-confirm').textContent = this.mode === 'new' ? 'BEGIN EXPEDITION →' : 'APPLY CHANGES →';
    $('char-screen').classList.remove('hidden'); this.open_ = true;
    if (!this.preview) this._initPreview();
    this._resize(); this._rebuildPreview(); this._refresh();
    document.exitPointerLock?.();
    this.lastT = performance.now(); cancelAnimationFrame(this.raf);
    const loop = (now) => {
      if (!this.open_) return; this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastT) / 1000)); this.lastT = now;
      try { this._tick(dt); } catch (e) { /* keep the preview alive */ }
    };
    this.raf = requestAnimationFrame(loop);
  }

  close() {
    this.open_ = false; cancelAnimationFrame(this.raf); $('char-screen').classList.add('hidden');
  }

  _initPreview() {
    const canvas = $('char-canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07110f);
    scene.fog = new THREE.Fog(0x07110f, 6, 14);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    scene.add(new THREE.HemisphereLight(0xcfeaff, 0x24302a, 1.15));
    const key = new THREE.DirectionalLight(0xfff2da, 2.5); key.position.set(2.4, 3.4, 3.6); scene.add(key);
    const fill = new THREE.DirectionalLight(0x86d6e2, 0.95); fill.position.set(-3.2, 2.0, 2.2); scene.add(fill);
    const rim = new THREE.DirectionalLight(0xf3c878, 1.9); rim.position.set(-1.8, 3.0, -3.2); scene.add(rim);
    const under = new THREE.PointLight(0x6fe6d8, 3.2, 6, 2); under.position.set(0, 0.35, 1.2); scene.add(under);
    const mat = new THREE.MeshStandardMaterial({ color: 0x1a2622, roughness: 0.55, metalness: 0.35 });
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.02, 0.12, 40), mat); ped.position.y = 0.06; ped.receiveShadow = true; scene.add(ped);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.02, 8, 64), new THREE.MeshStandardMaterial({ color: 0xd3b372, emissive: 0x6a5122, emissiveIntensity: 0.7, metalness: 0.9, roughness: 0.3 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.125; scene.add(ring);
    const glow = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.015, 6, 72), new THREE.MeshBasicMaterial({ color: 0x2f6a64, transparent: true, opacity: 0.7 })); glow.rotation.x = Math.PI / 2; glow.position.y = 0.03; scene.add(glow);
    const slot = new THREE.Group(); slot.position.y = 0.12; scene.add(slot);
    // Backdrop pickets for depth.
    const backMat = new THREE.MeshStandardMaterial({ color: 0x0d1c19, roughness: 0.9 });
    for (let i = -3; i <= 3; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.2, 12), backMat); p.position.set(i * 1.05, 2.1, -2.8 - Math.abs(i) * 0.25); scene.add(p); }
    this.preview = { renderer, scene, camera, slot, key, rim };
  }

  _resize() {
    if (!this.preview) return; const cv = $('char-canvas'); const w = cv.clientWidth || 640, h = cv.clientHeight || 620;
    this.preview.renderer.setSize(w, h, false); this.preview.camera.aspect = w / h; this.preview.camera.updateProjectionMatrix();
  }

  _rebuildPreview() {
    if (!this.preview) return; const p = this.preview;
    while (p.slot.children.length) { const c = p.slot.children.pop(); c.traverse((o) => { if (o.isMesh) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => m?.dispose?.()); } }); }
    const look = normalizeCharacter(this.look); const gender = look.gender;
    const visual = this.game.assets.cloneCharacter(gender);
    if (!visual) return;
    visual.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    try { this.dress = dressExplorer(visual, this.game.assets, look, gender); } catch (e) { console.warn('Preview kit:', e); }
    p.slot.add(visual);
    this.anim = new AnimationController(visual, this.game.assets.animationsFor(gender));
    this.anim.play('Idle_Loop', 0, 1);
    // Show the character on the pedestal in a natural stance.
    p.slot.rotation.y = 0;
  }

  _refresh() {
    const g = $('cc-gender');
    g.innerHTML = GENDERS.map((x) => `<button class="cc-gender-btn ${this.look.gender === x.id ? 'active' : ''}" data-cc-gender="${x.id}"><b>${x.name}</b><small>${x.note}</small></button>`).join('');
    $('cc-tabs').innerHTML = CATEGORIES.map((c) => `<button class="cc-tab ${c.id === this.cat ? 'active' : ''}" data-cc-tab="${c.id}">${c.label}</button>`).join('');
    this._renderOptions();
  }

  _renderOptions() {
    const cat = CATEGORIES.find((c) => c.id === this.cat) || CATEGORIES[0];
    const rows = cat.rows.filter((r) => !(r.maleOnly && this.look.gender !== 'male'));
    const rowHtml = (r) => {
      const cur = String(this.look[r.key]);
      let items;
      if (r.type === 'color') {
        items = r.items.map((it) => `<button class="cc-swatch ${cur === String(it.value) ? 'active' : ''}" data-cc-key="${r.key}" data-cc-val="${it.value}" title="${it.name}"><i style="background:#${Number(it.color).toString(16).padStart(6, '0')}"></i><span>${it.name}</span></button>`).join('');
      } else {
        items = r.items.map((it) => `<button class="cc-opt ${cur === String(it.value) ? 'active' : ''}" data-cc-key="${r.key}" data-cc-val="${it.value}">${it.name}</button>`).join('');
      }
      return `<div class="cc-row"><div class="cc-row-label">${r.label}</div><div class="cc-row-items ${r.type === 'color' ? 'swatches' : ''}">${items}</div></div>`;
    };
    $('cc-options').innerHTML = rows.map(rowHtml).join('');
  }

  _tick(dt) {
    const p = this.preview; if (!p) return;
    this.anim?.update(dt);
    p.slot.rotation.y = this.yaw;
    // Frame the whole explorer from head to feet, including the pedestal height.
    const cy = this.targetY + 0.06;
    p.camera.position.set(0, cy + 0.08, this.dist);
    p.camera.lookAt(0, cy, 0);
    p.rim.position.set(-Math.cos(this.yaw) * 3.4, 3.0, Math.sin(this.yaw) * 3.4 - 1.2);
    p.rim.intensity = 1.5 + Math.sin(performance.now() * 0.0014) * 0.25;
    p.renderer.render(p.scene, p.camera);
  }
}
