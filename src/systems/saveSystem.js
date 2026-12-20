const PREFIX = 'chrono_abyss_save_v2_';
export const SAVE_SLOTS = ['auto', 1, 2, 3];
export const SAVE_VERSION = 2;

export class SaveSystem {
  constructor() { this.available = (() => { try { const k = '__ca_test__'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } })(); }

  _key(slot) { return PREFIX + slot; }

  save(slot, state) {
    if (!this.available) return { ok: false, error: 'Browser storage is unavailable.' };
    try {
      const data = { version: SAVE_VERSION, savedAt: Date.now(), meta: this.makeMeta(state), state: JSON.parse(JSON.stringify(state)) };
      localStorage.setItem(this._key(slot), JSON.stringify(data));
      return { ok: true, data };
    } catch (e) { return { ok: false, error: e.message }; }
  }

  makeMeta(state) {
    const locId = state.currentLocation; const name = state.locations?.[locId]?.name || locId;
    return { locationId: locId, locationName: name, playtime: state.playtime || 0, fragments: state.fragments?.length || 0, skillPoints: state.skillPoints || 0, unlocked: state.unlocked?.length || 0, progress: state.progress || 0, deaths: state.deaths || 0 };
  }

  _read(slot) {
    const raw = localStorage.getItem(this._key(slot)); if (!raw) return null;
    try {
      const data = JSON.parse(raw);
      if (!data || data.version !== SAVE_VERSION || !data.state || typeof data.state !== 'object') return { corrupt: true };
      if (!Array.isArray(data.state.unlocked) || !data.state.missions) return { corrupt: true };
      return data;
    } catch (e) { return { corrupt: true }; }
  }

  load(slot) {
    if (!this.available) return { ok: false, error: 'Browser storage is unavailable.' };
    const data = this._read(slot);
    if (!data) return { ok: false, error: 'Empty archive slot.' };
    if (data.corrupt) return { ok: false, error: 'This save is damaged or from an unsupported version.' };
    return { ok: true, data };
  }

  list() {
    return SAVE_SLOTS.map((slot) => {
      if (!this.available) return { slot, exists: false, error: 'Storage unavailable' };
      const data = this._read(slot);
      if (!data) return { slot, exists: false };
      if (data.corrupt) return { slot, exists: false, corrupt: true };
      return { slot, exists: true, savedAt: data.savedAt, meta: data.meta || this.makeMeta(data.state), state: data.state };
    });
  }

  latest() {
    const all = this.list().filter((s) => s.exists).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    return all[0] || null;
  }

  delete(slot) { try { localStorage.removeItem(this._key(slot)); return true; } catch (e) { return false; } }
}
