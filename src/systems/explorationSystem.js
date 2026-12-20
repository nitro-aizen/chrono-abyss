import { EXPLORATION, TASK_REWARD_LABEL } from '../data/exploration.js';
import { LOCATION_BY_ID } from '../data/locations.js';

// Tracks sub-region discovery, optional exploration tasks, rewards and the discovery log.
export class ExplorationSystem {
  constructor(game) { this.game = game; }

  def(locId) { return EXPLORATION[locId] || { regions: [], tasks: [] }; }

  st(locId) {
    const st = this.game.state; if (!st.exploration || typeof st.exploration !== 'object') st.exploration = {};
    let e = st.exploration[locId]; if (!e || typeof e !== 'object') e = st.exploration[locId] = { regions: [], tasks: [] };
    if (!Array.isArray(e.regions)) e.regions = []; if (!Array.isArray(e.tasks)) e.tasks = [];
    return e;
  }

  _log(locId, kind, title, text) {
    const st = this.game.state; if (!Array.isArray(st.discoveryLog)) st.discoveryLog = [];
    st.discoveryLog.push({ loc: locId, kind, title, text, at: Date.now() });
    if (st.discoveryLog.length > 160) st.discoveryLog.shift();
  }

  discoverRegion(locId, region) {
    if (!region || !region.id) return false;
    const st = this.st(locId); if (st.regions.includes(region.id)) return false;
    st.regions.push(region.id);
    this._log(locId, 'region', region.name, region.desc);
    this.game.audio?.play('pickup');
    this.game.toast('AREA DISCOVERED', region.name + ' — ' + region.desc, 'good');
    this.emitEvent('region:' + region.id);
    this.game.autosave?.();
    return true;
  }

  applyReward(reward, title = '') {
    if (!reward) return;
    const g = this.game;
    if (reward.skill) { g.grantSkillPoints(reward.skill); g.toast('EXPLORATION REWARD', `+${reward.skill} skill point${reward.skill > 1 ? 's' : ''}`, 'good'); }
    if (reward.alloy) { g.addItem('Ancient Alloy', reward.alloy, true); g.toast('EXPLORATION REWARD', `+${reward.alloy} Ancient Alloy`, 'good'); }
    if (reward.upgrade) {
      const st = g.state; if (!st.upgrades || typeof st.upgrades !== 'object') st.upgrades = {};
      const key = reward.upgrade; st.upgrades[key] = (st.upgrades[key] || 0) + reward.amount;
      g.applyStats();
      if (st.player) { const maxK = 'max' + key[0].toUpperCase() + key.slice(1); st.player[key] = Math.min(g.stats[maxK], st.player[key] + reward.amount); }
      g.toast('EQUIPMENT UPGRADED', `+${reward.amount} ${key === 'oxygen' ? 'oxygen' : 'Chrono'} capacity`, 'good');
    }
  }

  emitEvent(event) {
    if (!event) return;
    const st = this.game.state; const cur = st.currentLocation;
    for (const locId of Object.keys(EXPLORATION)) {
      const def = EXPLORATION[locId], e = this.st(locId);
      for (const task of def.tasks) {
        if (task.event !== event || e.tasks.includes(task.id)) continue;
        e.tasks.push(task.id);
        const locName = LOCATION_BY_ID[locId]?.short || locId;
        this._log(locId, task.kind, task.title, task.desc + (task.reward ? ' Reward: ' + TASK_REWARD_LABEL(task.reward) + '.' : ''));
        this.game.audio?.play('pickup');
        this.game.toast('OPTIONAL ACTIVITY COMPLETE', `${task.title} (${locName})`, 'good');
        this.applyReward(task.reward, task.title);
        if (locId === cur) this.game.autosave?.();
      }
    }
  }

  summary(locId) {
    const def = this.def(locId), e = this.st(locId);
    const regionsFound = def.regions.filter((r) => e.regions.includes(r.id)).length, tasksDone = def.tasks.filter((t) => e.tasks.includes(t.id)).length;
    const m = this.game.missionSystem?.def(locId, 'main'); const ms = this.game.missionSystem?.st(locId, 'main');
    const reqTotal = m?.objectives.length || 0, reqDone = ms ? (ms.complete ? reqTotal : Math.min(ms.index, reqTotal)) : 0;
    const rf = def.regions.length ? regionsFound / def.regions.length : 1, tf = def.tasks.length ? tasksDone / def.tasks.length : 1, qf = reqTotal ? reqDone / reqTotal : 0;
    const pct = Math.round((0.5 * qf + 0.25 * rf + 0.25 * tf) * 100);
    return { regionsFound, regionsTotal: def.regions.length, tasksDone, tasksTotal: def.tasks.length, reqDone, reqTotal, pct, complete: pct >= 100, regions: e.regions, tasks: e.tasks };
  }
}
