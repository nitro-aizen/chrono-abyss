import * as THREE from 'three';
import { LOCATION_BY_ID } from '../data/locations.js';
import { EXPLORATION } from '../data/exploration.js';

// Archaeology camera + research journal + achievements + photo gallery.
const ANIMALS = {
  bird: ['Forest Songbird', 'A small green-and-gold bird. It flies off when you come too close.'],
  parrot: ['Jungle Parrot', 'A loud red macaw that lives in the high canopy.'],
  owl: ['Temple Owl', 'Nocturnal hunter with wide amber eyes. It hunts after dusk.'],
  bat: ['Cave Bat', 'Blind cave hunter that reads the dark with sound.'],
  butterfly: ['Blue Butterfly', 'Drinks from jungle blossoms and never strays far from shade.'],
  firefly: ['Firefly', 'Glows brightest at night. The Aetherians used them as living lamps.'],
  deer: ['Spotted Deer', 'Skittish grazer of the open forest edge.'],
  monkey: ['Jungle Monkey', 'Curious and fast. It throws fruit and climbs when alarmed.'],
  goat: ['Mountain Goat', 'Sure-footed climber of the high rock ledges.'],
  fox: ['Red Fox', 'Solitary hunter of the temple gardens.'],
  rabbit: ['Dune Hare', 'Fast desert herbivore that hides in the shade at noon.'],
  lizard: ['Sand Lizard', 'Cold-blooded reptile that basks on hot stone.'],
  frog: ['Marsh Frog', 'Amphibian that sings after rain.'],
  crab: ['Coral Crab', 'Armoured scavenger of the reef shelf.'],
  scarab: ['Gilded Scarab', 'Sacred beetle of the Aetherian temples.'],
  turtle: ['Sea Turtle', 'Long-lived traveller of the drowned reefs.'],
  ray: ['Manta Ray', 'Glides through sunbeams beneath the waves.'],
  jelly: ['Abyss Jellyfish', 'Bioluminescent drifters that pulse in slow rhythms.'],
  shark: ['Reef Hunter', 'A territorial predator of the deep reef.'],
  eel: ['Cave Eel', 'Warm-blooded predator of flooded tunnels.'],
};
const CATS = { Wildlife: 'Wildlife', Flora: 'Flora', 'Ancient architecture': 'Ancient architecture', Artefacts: 'Artefacts', 'Geological formations': 'Geological formations', 'Ancient technology': 'Ancient technology', 'Expedition evidence': 'Expedition evidence' };
const ACHIEVEMENTS = [
  ['first_jump', 'FIRST FOOTSTEPS', 'Travel beyond the Verdant Expanse.', (g) => g.state.unlocked.length >= 2],
  ['base_camp', 'HOME BASE', 'Visit the Expedition Base.', (g) => !!g.state.flags.baseVisited],
  ['first_photo', 'FIELD PHOTOGRAPHER', 'Take your first photograph.', (g) => (g.state.photos || []).length >= 1],
  ['naturalist', 'NATURALIST', 'Record 5 research discoveries.', (g) => Object.keys(g.state.research || {}).length >= 5],
  ['archaeologist', 'ARCHAEOLOGIST', 'Record 15 research discoveries.', (g) => Object.keys(g.state.research || {}).length >= 15],
  ['visionary', 'TIME VISIONARY', 'Use Time Vision, Time Bridge and Time Trap.', (g) => g.state.flags.usedVision && g.state.flags.usedBridge && g.state.flags.usedTrap],
  ['star_gazer', 'STAR GAZER', 'Align a star dial at night.', (g) => !!g.state.flags.starDialDone],
  ['driver', 'EXPEDITION DRIVER', 'Drive the expedition jeep.', (g) => !!g.state.flags.droveJeep],
  ['diplomat', 'THE VOICE IN THE STATIC', 'Hear Maya Chen out at the base.', (g) => (g.state.flags.mayaTrust || 0) >= 1],
  ['truth_bearer', 'BEARER OF THE TRUTH', 'Promise Maya to share the Chrono Core with the world.', (g) => !!g.state.flags.vowShare],
  ['solver', 'REGION LIBERATOR', 'Complete the main mission of any lost world.', (g) => Object.values(g.state.missions.main || {}).some((m) => m.complete)],
  ['scientist', 'COMPLETE FIELD REPORT', 'Complete a research category.', (g) => g.photoResearch?.completedCategories().length >= 1],
];

export class PhotoResearch {
  constructor(game) {
    this.game = game; this.active = false; this.zoom = 1; this.baseFov = 60; this.achT = 2; this.flashT = 0; this.subject = null; this.candidates = []; this.scanT = 0;
    this.hud = null;
  }
  resetForWorld() { if (this.active) this.exitPhoto(); this.candidates = []; this.subject = null; }
  has(id) { return !!(this.game.state.research || {})[id]; }
  completedCategories() { const all = this._allCandidates(); const total = {}; const got = {}; for (const c of all) { total[c.cat] = (total[c.cat] || 0) + 1; if (this.has(c.id)) got[c.cat] = (got[c.cat] || 0) + 1; } return Object.keys(CATS).filter((k) => total[k] && (got[k] || 0) >= total[k]); }

  _interactName(id) {
    if (/vault/.test(id)) return ['Relic Vault', 'Artefacts', 'A hidden Aetherian vault sealed behind a false wall. Its contents were left for the worthy.'];
    if (/cache/.test(id)) return ['Hidden Cache', 'Artefacts', 'A small stone cache left by earlier travellers or temple keepers.'];
    if (/mono/.test(id)) return ['Glyph Monolith', 'Ancient architecture', 'A tall stone carved with three Aetherian number glyphs. Its base turns under your hand.'];
    if (/gear/.test(id)) return ['Brass Gear Mechanism', 'Ancient technology', 'An Aetherian clockwork engine, still oiled and turning after an age.'];
    if (/song/.test(id)) return ['Choir Stones', 'Ancient technology', 'Standing stones that sing at precise pitches. Repeat the song to wake them.'];
    if (/plates/.test(id)) return ['Burden Stones', 'Ancient technology', 'Pressure plates tuned to a specific weight. Some need a second body to hold them.'];
    if (/conduit/.test(id)) return ['Aether Conduit', 'Ancient technology', 'A lattice of lenses that carries Aether light across the room.'];
    if (/mirror/.test(id)) return ['Mirror Array', 'Ancient technology', 'Polished bronze mirrors that steer a beam of light.'];
    if (/ward/.test(id)) return ['Echo Seal', 'Ancient technology', 'An Aetherian ward that only opens for a remembered action.'];
    if (/star_dial/.test(id)) return ['Star Dial', 'Ancient architecture', 'A ring of stone with a crystal that only wakes under the night sky.'];
    if (/secret|wall/.test(id)) return ['False Wall', 'Ancient architecture', 'Masonry that hides a passage behind it.'];
    if (/log|note|terminal|recorder|scribe/.test(id)) return ['Expedition Record', 'Expedition evidence', 'A field note or recording left behind by the Helix-7 expedition.'];
    if (/gateway/.test(id)) return ['Gateway Ring', 'Ancient technology', 'The gateway to the next lost world, humming with Chrono energy.'];
    if (/shrine|morning|sun/.test(id)) return ['Sun Shrine', 'Ancient architecture', 'An altar that answers the sun.'];
    if (/lever|seal|mechanism/.test(id)) return ['Ancient Mechanism', 'Ancient technology', 'A mechanism built by the Aetherians to guard their secrets.'];
    return null;
  }
  _allCandidates() {
    const g = this.game, out = [];
    for (const loc of Object.values(LOCATION_BY_ID)) {
      if (loc.id === 'base') continue;
      for (const r of (EXPLORATION[loc.id]?.regions || [])) out.push({ id: `region_${loc.id}_${r.id}`, name: r.name, cat: 'Geological formations', loc: loc.id, desc: r.desc || 'A landmark of the region.', x: r.x, z: r.z, y: 1.6, range: 120 });
    }
    for (const a of Object.values(ANIMALS)) out.push({ id: 'wild_' + a[0], name: a[0], cat: 'Wildlife', desc: a[1], dynamic: true });
    return out;
  }
  _wildKind(kind) {
    const map = { bird: 'bird', parrot: 'parrot', owl: 'owl', bat: 'bat', butterfly: 'butterfly', firefly: 'firefly', deer: 'deer', monkey: 'monkey', goat: 'goat', fox: 'fox', rabbit: 'rabbit', lizard: 'lizard', frog: 'frog', crab: 'crab', scarab: 'scarab', turtle: 'turtle', ray: 'ray', jelly: 'jelly', shark: 'shark', eel: 'eel' };
    return map[kind] || null;
  }
  refreshCandidates() {
    const g = this.game, w = g.world, out = [];
    if (!w || w.id === 'base') { this.candidates = out; return; }
    const loc = w.id;
    for (const r of (EXPLORATION[loc]?.regions || [])) out.push({ id: `region_${loc}_${r.id}`, name: r.name, cat: 'Geological formations', desc: r.desc || 'A landmark of the region.', pos: new THREE.Vector3(r.x, w.heightAt(r.x, r.z) + 2.2, r.z), range: 110 });
    for (const it of w.interactables) {
      if (!it.position) continue; const named = this._interactName(it.id); if (!named) continue;
      const key = it.id.replace(/_\d+$/, '').replace(/(verdant|city|desert|hollow|frost|temple|coral|lab|drowned)$/, '');
      if (/cache|wall/.test(it.id) && !w.puzzleRegistry.vault_ ? false : true) { /* keep all */ }
      if (out.some((c) => c.name === named[0] && c.pos.distanceToSquared(it.position) < 4)) continue;
      out.push({ id: `tech_${loc}_${named[0].replace(/\s+/g, '_')}`, name: named[0], cat: named[1], desc: named[2], pos: it.position.clone().add(new THREE.Vector3(0, 1.0, 0)), range: 70 });
    }
    for (const a of (w.wildlife || [])) {
      const kind = this._wildKind(a.kind); if (!kind) continue; const info = ANIMALS[kind]; if (!info) continue;
      const pos = a.obj?.group?.position || a.pos; if (!pos) continue;
      out.push({ id: 'wild_' + info[0], name: info[0], cat: 'Wildlife', desc: info[1], pos: pos.clone(), range: 55, dynamic: true, ref: a });
    }
    this.candidates = out;
  }
  enterPhoto() {
    const g = this.game; if (g.mode !== 'playing' || this.active) return;
    this.active = true; this.zoom = 1; this.baseFov = g.camera.fov;
    this.refreshCandidates(); document.body.classList.add('photo-active'); document.getElementById('photo-ui')?.classList.remove('hidden');
    g.audio.play('ui'); this.hud = document.getElementById('photo-ui');
  }
  exitPhoto() {
    if (!this.active) return; const g = this.game; this.active = false; document.body.classList.remove('photo-active'); document.getElementById('photo-ui')?.classList.add('hidden');
    g.camera.fov = g.settings.fov || 60; g.camera.updateProjectionMatrix(); this.subject = null; this.zoom = 1;
  }
  zoomBy(d) { if (!this.active) return; this.zoom = Math.min(3.2, Math.max(1, this.zoom + d)); }
  capture() {
    const g = this.game; if (!this.active) return null;
    const w = g.world; this.refreshCandidates();
    const cam = g.camera; const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); const camPos = cam.position;
    let best = null, bestScore = 1e9; const v = new THREE.Vector3();
    for (const c of this.candidates) {
      let p = c.pos; if (c.dynamic && c.ref) { p = c.ref.obj?.group?.position || c.ref.pos; if (!p) continue; }
      v.copy(p).sub(camPos); const dist = v.length(); if (dist > (c.range || 70) || dist < 1.2) continue; v.normalize(); const ang = Math.acos(Math.min(1, Math.max(-1, v.dot(fwd)))); if (ang > 0.34) continue;
      const score = ang * 10 + dist * 0.012; if (score < bestScore) { bestScore = score; best = { ...c, dist, angle: ang }; }
    }
    const st = g.state; st.photos = st.photos || []; st.research = st.research || {};
    const isNew = best ? !st.research[best.id] : false; let subject = null, desc = 'A view of ' + (LOCATION_BY_ID[w.id]?.name || 'the lost world') + ' under ' + g.clock.weatherLabel.toLowerCase() + ' skies at ' + g.clock.timeLabel + '.';
    if (best) { subject = { id: best.id, name: best.name, cat: best.cat }; desc = best.desc; if (isNew) { st.research[best.id] = { name: best.name, cat: best.cat, loc: w.id, desc: best.desc, time: g.clock.timeLabel, weather: g.clock.weatherLabel }; g.addItem('Ancient Alloy', 1, true); g.grantSkillPoints(0); const total = Object.keys(st.research).length; if (total === 5 || total === 15 || total === 30) g.grantSkillPoints(1); g.toast('NEW RESEARCH ENTRY', `${best.cat}: ${best.name}. Recorded in the Research Journal. +1 Ancient Alloy.`, 'good'); } }
    const thumb = this._thumb();
    st.photos.push({ id: 'p' + Date.now().toString(36) + st.photos.length, subject: subject?.name || 'Landscape', cat: best?.cat || 'Landscape', desc, loc: w.id, time: g.clock.timeLabel, weather: g.clock.weatherLabel, thumb, newDiscovery: isNew });
    if (st.photos.length > 24) { const idx = st.photos.findIndex((p) => !p.keep); st.photos.splice(idx >= 0 ? idx : 0, 1); }
    if (st.photos.length > 16) for (const p of st.photos) if (p.thumb && p.thumb.length > 30000) p.thumb = null; // keep saves small
    g.audio.play('puzzleClick'); g.chronoFX.burst(camPos.clone().add(fwd.clone().multiplyScalar(2)), 0xffffff, 8, 1.2, 0.08); this.flashT = 0.18;
    g.toast(isNew ? 'PHOTOGRAPHED — NEW DISCOVERY' : 'PHOTOGRAPHED', `${subject ? subject.cat + ': ' + subject.name : 'Landscape'} · ${w.loc?.name || w.id} · ${g.clock.timeLabel}`, 'good'); g.autosave();
    return st.photos[st.photos.length - 1];
  }
  _thumb() {
    const g = this.game; try {
      const src = g.renderer.domElement; const c = document.createElement('canvas'); c.width = 240; c.height = 135; const ctx = c.getContext('2d');
      const sw = src.width, sh = src.height, tw = 240, th = 135, ar = sw / sh, tar = tw / th; let cw = sw, ch = sh; if (ar > tar) cw = sh * tar; else ch = sw / tar;
      ctx.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, tw, th); return c.toDataURL('image/jpeg', 0.55);
    } catch (e) { return null; }
  }
  update(dt) {
    const g = this.game; if (!g.world) return;
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) document.getElementById('photo-flash')?.classList.add('hidden'); }
    if (this.active) {
      const base = g.settings.fov || 60; g.camera.fov = base / this.zoom; g.camera.updateProjectionMatrix();
      this.scanT -= dt; if (this.scanT <= 0) { this.scanT = 0.25; this.refreshCandidates(); const z = document.getElementById('photo-zoom'); if (z) z.textContent = this.zoom.toFixed(1) + '×'; }
      // Live subject label in the viewfinder.
      const cam = g.camera, fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); const v = new THREE.Vector3(); let near = null, best = 0.34;
      for (const c of this.candidates) { let p = c.pos; if (c.dynamic && c.ref) { p = c.ref.obj?.group?.position || c.ref.pos; if (!p) continue; } v.copy(p).sub(cam.position); const d = v.length(); if (d > (c.range || 70)) continue; v.normalize(); const a = Math.acos(Math.min(1, Math.max(-1, v.dot(fwd)))); if (a < best) { best = a; near = c; } }
      this.subject = near; const lab = document.getElementById('photo-subject'); if (lab) lab.textContent = near ? `${CATS[near.cat] || near.cat} · ${near.name}${this.has(near.id) ? ' ✓' : ' (new)'}` : 'Aim at wildlife, ruins or mechanisms…';
      const hint = document.getElementById('photo-status'); if (hint) hint.textContent = `${g.clock.timeLabel} · ${g.clock.weatherLabel} · ${LOCATION_BY_ID[g.world.id]?.name || g.world.id}`;
    }
    this.achT -= dt; if (this.achT <= 0) { this.achT = 2.5; this.checkAchievements(); }
  }
  checkAchievements() {
    const g = this.game; if (!g.state) return; const list = g.state.achievements || (g.state.achievements = {});
    for (const [id, name, desc, test] of ACHIEVEMENTS) { if (list[id]) continue; let ok = false; try { ok = !!test(g); } catch (e) {} if (ok) { list[id] = true; g.toast('ACHIEVEMENT UNLOCKED — ' + name, desc, 'good'); g.audio.play('pickup'); } }
  }
  panelHtml(kind) {
    const g = this.game, st = g.state; const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    if (kind === 'gallery') {
      const ph = (st.photos || []).slice().reverse(); if (!ph.length) return '<p class="panel-intro">No photographs yet. Press <b>P</b> in the field to open the camera, aim at a subject and press <b>Enter</b> or click to capture.</p>';
      return '<p class="panel-intro">Your field photograph archive. New subjects add an entry to the Research Journal and reward Ancient Alloy.</p><div class="photo-grid">' + ph.map((p) => `<div class="photo-card">${p.thumb ? `<img src="${p.thumb}" alt="">` : '<div class="photo-none">NO PREVIEW</div>'}<div class="photo-cap"><b>${esc(p.subject)}</b><small>${esc(p.cat)} · ${esc(LOCATION_BY_ID[p.loc]?.name || p.loc)} · ${esc(p.time)} · ${esc(p.weather)}</small><p>${esc(p.desc)}</p></div></div>`).join('') + '</div>';
    }
    if (kind === 'research') {
      const all = this._allCandidates(); const got = st.research || {}; const cats = Object.keys(CATS); const done = this.completedCategories();
      let html = `<p class="panel-intro">Research discoveries: <b>${Object.keys(got).length}</b>. Photograph wildlife and mechanisms in the field. Complete a category for a bonus. Completed categories: <b>${done.length ? done.map(esc).join(', ') : 'none yet'}</b>.</p>`;
      for (const cat of cats) {
        const items = all.filter((c) => c.cat === cat); if (!items.length) continue; const seen = items.filter((c) => got[c.id]);
        html += `<div class="mission-block"><div class="mission-head"><div><h3>${esc(cat)}</h3><small>${seen.length} / ${items.length} recorded${done.includes(cat) ? ' · COMPLETE' : ''}</small></div></div><div class="research-list">` + items.map((c) => { const e = got[c.id]; return e ? `<div class="research-row found"><b>${esc(e.name)}</b><span>${esc(e.desc)}</span></div>` : `<div class="research-row"><b>???</b><span>${cat === 'Wildlife' ? 'Not yet photographed.' : 'Not yet located.'}</span></div>`; }).join('') + '</div></div>';
      }
      return html;
    }
    if (kind === 'achievements') {
      const list = st.achievements || {}; const esc2 = esc;
      return `<p class="panel-intro">Expedition achievements: <b>${ACHIEVEMENTS.filter((a) => list[a[0]]).length} / ${ACHIEVEMENTS.length}</b> unlocked.</p>` + ACHIEVEMENTS.map(([id, name, desc]) => `<div class="mission-block ${list[id] ? 'main' : ''}"><div class="mission-head"><div><h3>${list[id] ? '★ ' : '☆ '}${esc2(name)}</h3><small>${esc2(desc)}</small></div><div class="big-number" style="font-size:20px">${list[id] ? 'DONE' : 'LOCKED'}</div></div></div>`).join('');
    }
    return '';
  }
}
export { ANIMALS as RESEARCH_ANIMALS, ACHIEVEMENTS };
