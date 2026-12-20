// Supporting character dialogue with branching choices. Decisions set flags that affect endings and achievements.
const NODES = {
  maya_intro: {
    text: 'You made it back. I am Maya Chen, field botanist of Helix-7. When the temple opened, half the team went down and the other half ran. I stayed to keep the radio alive. Tell me — what do you think the Chrono Core is for?',
    choices: [
      { text: 'What happened to Helix-7?', next: 'maya_story' },
      { text: 'Why do you distrust the Chrono Core?', next: 'maya_core' },
      { text: 'I will come back. (Leave)', next: null },
    ],
  },
  maya_story: {
    text: 'Dr. Aris took six people into the Hollow and sealed the gate behind them. I hear their echoes some nights. If you find their camps and recordings, you will know what they learned — and what it cost them.',
    choices: [
      { text: 'I will find the rest of your team.', next: 'maya_core', effect: { trust: 1, flag: 'vowRescue' } },
      { text: 'Back to work. (Leave)', next: null },
    ],
  },
  maya_core: {
    text: 'The Core is not a battery. It is a key that can open every door at once — or lock them forever. Aris wanted to share it. The people who sent us wanted to own it. What do you want?',
    choices: [
      { text: 'The Core belongs to everyone.', next: 'maya_vow', effect: { trust: 1, flag: 'vowShare' } },
      { text: 'Some knowledge must stay buried.', next: 'maya_vow', effect: { flag: 'vowSeal' } },
      { text: 'I will decide at the end. (Leave)', next: null },
    ],
  },
  maya_vow: {
    text: 'Then remember that when you stand before the gate. I will be on the radio. If your promise to share it holds, there may be a fourth path — one Aris never dared to try.',
    choices: [{ text: 'Understood. (Leave)', next: null }],
  },
  maya_again: {
    text: 'The camp is still standing. Rest if you need it — the cot is by the tent.',
    choices: [
      { text: 'Tell me about the Core again.', next: 'maya_core' },
      { text: 'Leave.', next: null },
    ],
  },
};

export class DialogueSystem {
  constructor(game) { this.game = game; this.openId = null; this.node = null; }
  open(charId = 'maya') {
    const g = this.game; if (g.mode !== 'playing') return;
    this.openId = charId; g.state.flags.mayaTalked = true; g.state.flags.mayaTrust = g.state.flags.mayaTrust || 0;
    this.node = (g.state.flags.mayaTrust > 0 || g.state.flags.vowShare || g.state.flags.vowSeal) ? 'maya_again' : 'maya_intro';
    g.ui.showHud(false); document.getElementById('dialogue')?.classList.remove('hidden'); g.exitLock(); g.mode = 'dialogue'; this.render();
  }
  render() {
    const g = this.game, node = NODES[this.node]; if (!node) return this.close();
    const nameEl = document.getElementById('dlg-speaker'), txt = document.getElementById('dlg-text'), box = document.getElementById('dlg-choices');
    if (nameEl) nameEl.textContent = `MAYA CHEN · FIELD BOTANIST, HELIX-7 · TRUST ${g.state.flags.mayaTrust || 0}`;
    if (txt) txt.textContent = node.text;
    if (box) box.innerHTML = node.choices.map((c, i) => `<button class="dlg-choice" data-choice="${i}"><b>${i + 1}.</b> ${c.text}${c.effect?.flag ? ' <em>(Decision)</em>' : ''}</button>`).join('');
    box?.querySelectorAll('.dlg-choice').forEach((b) => b.addEventListener('click', () => { g.audio.play('ui'); this.choose(Number(b.dataset.choice)); }));
  }
  choose(i) {
    const g = this.game, node = NODES[this.node]; if (!node) return; const c = node.choices[i]; if (!c) return;
    if (c.effect) {
      if (c.effect.trust) { g.state.flags.mayaTrust = (g.state.flags.mayaTrust || 0) + c.effect.trust; g.toast('MAYA TRUSTS YOU MORE', `Trust ${g.state.flags.mayaTrust}. Your promise will shape the final choice.`, 'good'); }
      if (c.effect.flag) { g.state.flags[c.effect.flag] = true; const msgs = { vowShare: 'You promised to share the Chrono Core with the world.', vowSeal: 'You believe some knowledge must stay buried.', vowRescue: 'You promised to find the missing Helix-7 team.' }; g.toast('DECISION RECORDED', msgs[c.effect.flag] || 'Your choice is remembered.', 'info'); }
      g.autosave();
    }
    if (c.next) { this.node = c.next; g.audio.play('interact'); this.render(); } else this.close();
  }
  close() {
    const g = this.game, wasOpen = g.mode === 'dialogue'; document.getElementById('dialogue')?.classList.add('hidden');
    if (wasOpen) { g.mode = 'playing'; g.ui.showHud(true); g.requestLock(); g.autosave(); }
    this.openId = null;
  }
  canWitnessEnding() { const f = this.game.state.flags || {}; return !!f.vowShare && (f.mayaTrust || 0) >= 2; }
}
