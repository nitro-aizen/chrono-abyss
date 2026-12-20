import { MISSIONS } from '../data/missions.js';
import { LOCATIONS, NEXT_LOCATION, LOCATION_BY_ID } from '../data/locations.js';

export class MissionSystem {
  constructor(game) { this.game = game; }

  def(locId, type = 'main') { return MISSIONS[locId]?.[type] || null; }

  st(locId, type = 'main') {
    const col = this.game.state.missions[type];
    if (!col[locId]) col[locId] = { index: 0, complete: false, completed: [] };
    return col[locId];
  }

  isMainComplete(locId) { return this.st(locId, 'main').complete; }

  isSideComplete(locId) { return this.st(locId, 'side').complete; }

  // True when every objective except the final gateway use is done.
  isGatewayReady(locId) {
    const s = this.st(locId, 'main'), m = this.def(locId, 'main'); if (!m) return false;
    if (s.complete) return true;
    const obj = m.objectives[s.index]; return !!obj && obj.event === 'gateway';
  }

  activeObjective(locId, type = 'main') {
    const s = this.st(locId, type), m = this.def(locId, type); if (!m || s.complete) return null;
    return m.objectives[s.index] || null;
  }

  emitEvent(event) {
    const locId = this.game.state.currentLocation;
    for (const type of ['main', 'side']) {
      const m = this.def(locId, type), s = this.st(locId, type);
      if (!m || s.complete) continue;
      const obj = m.objectives[s.index];
      if (obj && obj.event === event) this.completeObjective(locId, type);
    }
  }

  completeObjective(locId, type = 'main') {
    const m = this.def(locId, type), s = this.st(locId, type); if (!m || s.complete) return;
    const obj = m.objectives[s.index]; if (!obj) return;
    s.completed.push(obj.id); s.index++;
    this.game.grantSkillPoints(1);
    this.game.toast('OBJECTIVE COMPLETE', obj.text, 'good');
    this.game.audio.play(type === 'main' ? 'puzzleSuccess' : 'pickup');
    if (s.index >= m.objectives.length) {
      s.complete = true; s.index = m.objectives.length;
      this.game.grantSkillPoints(1);
      if (type === 'main') {
        const nextId = NEXT_LOCATION[locId];
        if (nextId && !this.game.state.unlocked.includes(nextId)) {
          this.game.state.unlocked.push(nextId);
          const nl = LOCATION_BY_ID[nextId];
          this.game.toast('NEW REGION CHARTED', nl.numeral + ' — ' + nl.name + ' is now reachable from the gateway.', 'good');
        }
        this.game.toast('MISSION COMPLETE', m.title, 'good');
        this.game.ui?.refreshMenuProgress?.();
      } else {
        this.game.toast('SIDE MISSION COMPLETE', m.title, 'good');
      }
    }
    this.game.autosave();
  }

  // Mark the main mission complete without granting objective rewards (used by loading old saves).
  summary(locId) {
    const m = this.def(locId, 'main'), s = this.st(locId, 'main'), sd = this.def(locId, 'side'), ss = this.st(locId, 'side');
    return { mainTitle: m?.title, mainDone: s.complete, mainProgress: `${Math.min(s.index, m?.objectives.length || 0)} / ${m?.objectives.length || 0}`, sideTitle: sd?.title, sideDone: ss.complete };
  }

  overallProgress() {
    let done = 0; const total = LOCATIONS.length * 2;
    for (const l of LOCATIONS) { if (this.isMainComplete(l.id)) done++; if (this.isSideComplete(l.id)) done++; }
    return done / total;
  }
}
