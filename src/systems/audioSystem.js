// Fully procedural Web Audio soundscape. Every sound here is synthesised in the browser.
const BIOMES = {
  jungle: { noiseFreq: 900, noiseQ: 0.6, vol: 0.11, chord: [55, 82.4, 110, 164.8, 220], type: 'lowpass', pad: 0.035 },
  city: { noiseFreq: 240, noiseQ: 1.1, vol: 0.07, chord: [49, 73.4, 98, 146.8, 196], type: 'bandpass', pad: 0.04 },
  desert: { noiseFreq: 370, noiseQ: 0.7, vol: 0.13, chord: [46.2, 69.3, 92.5, 138.6, 207.7], type: 'bandpass', pad: 0.032 },
  cave: { noiseFreq: 120, noiseQ: 3.0, vol: 0.1, chord: [41.2, 61.7, 82.4, 123.5, 185], type: 'lowpass', pad: 0.045 },
  snow: { noiseFreq: 560, noiseQ: 0.5, vol: 0.14, chord: [48.9, 73.4, 98, 146.8, 220], type: 'bandpass', pad: 0.032 },
  temple: { noiseFreq: 90, noiseQ: 2.2, vol: 0.08, chord: [36.7, 55, 73.4, 110, 146.8], type: 'lowpass', pad: 0.055 },
  coral: { noiseFreq: 310, noiseQ: 0.5, vol: 0.12, chord: [65.4, 98, 130.8, 196, 261.6], type: 'lowpass', pad: 0.03 },
  lab: { noiseFreq: 170, noiseQ: 2.6, vol: 0.085, chord: [43.6, 65.4, 87.3, 130.8, 174.6], type: 'lowpass', pad: 0.04 },
  drowned: { noiseFreq: 110, noiseQ: 1.3, vol: 0.12, chord: [32.7, 49, 65.4, 98, 130.8], type: 'lowpass', pad: 0.06 },
};

export class AudioSystem {
  constructor() {
    this.ctx = null; this.ready = false; this.enabled = true;
    this.biome = 'jungle'; this.underwater = false; this.volumes = { master: 0.8, music: 0.65, sfx: 0.85, ambient: 0.8 };
    this._ambientNodes = []; this._musicNodes = [];
    this._birdTimer = 2.5; this._stepPhase = 0; this._alertLevel = 0; this.paused = false;
  }

  // Duck music and ambience while the game is paused or a panel is open.
  setPaused(flag) {
    this.paused = !!flag;
    if (!this.ready) return;
    const t = this.ctx.currentTime; const f = this.paused ? 0 : 1;
    this.ambientGain.gain.setTargetAtTime(this.volumes.ambient * f, t, 0.08);
    this.musicGain.gain.setTargetAtTime(this.volumes.music * f, t, 0.08);
  }

  init() {
    if (this.ready) { this.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = this.volumes.master;
      this.compressor = c.createDynamicsCompressor(); this.compressor.threshold.value = -16; this.compressor.ratio.value = 4;
      this.master.connect(this.compressor); this.compressor.connect(c.destination);
      this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 18000; this.filter.Q.value = 0.4;
      this.bus = c.createGain(); this.bus.gain.value = 1; this.bus.connect(this.filter); this.filter.connect(this.master);
      this.ambientGain = c.createGain(); this.ambientGain.gain.value = this.volumes.ambient; this.ambientGain.connect(this.bus);
      this.musicGain = c.createGain(); this.musicGain.gain.value = this.volumes.music; this.musicGain.connect(this.bus);
      this.sfxGain = c.createGain(); this.sfxGain.gain.value = this.volumes.sfx; this.sfxGain.connect(this.bus);
      // White noise buffer shared by ambience and effects.
      const len = Math.floor(c.sampleRate * 2.5);
      this.noiseBuffer = c.createBuffer(1, len, c.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.ready = true;
      this.setLocation(this.biome, this.underwater, true);
    } catch (e) {
      console.warn('Audio unavailable:', e.message);
    }
  }

  resume() { if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {}); }

  setVolumes(v) {
    Object.assign(this.volumes, v);
    if (!this.ready) return;
    this.master.gain.setTargetAtTime(this.volumes.master, this.ctx.currentTime, 0.08);
    const duck = this.paused ? 0 : 1;
    this.musicGain.gain.setTargetAtTime(this.volumes.music * duck, this.ctx.currentTime, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, this.ctx.currentTime, 0.08);
    this.ambientGain.gain.setTargetAtTime(this.volumes.ambient * duck, this.ctx.currentTime, 0.08);
  }

  _stopList(list) {
    for (const n of list) { try { if (n.stop) n.stop(this.ctx.currentTime + 0.3); else if (n.disconnect) n.disconnect(); } catch (e) {} }
    list.length = 0;
  }

  setLocation(biome, underwater, force = false) {
    if (!force && biome === this.biome && underwater === this.underwater) return;
    this.biome = biome; this.underwater = underwater;
    if (!this.ready) return;
    const c = this.ctx;
    this._stopList(this._ambientNodes); this._stopList(this._musicNodes);
    const cfg = BIOMES[biome] || BIOMES.jungle;

    // Ambient noise layer
    const src = c.createBufferSource(); src.buffer = this.noiseBuffer; src.loop = true;
    const nf = c.createBiquadFilter(); nf.type = cfg.type; nf.frequency.value = underwater ? cfg.noiseFreq * 0.55 : cfg.noiseFreq; nf.Q.value = cfg.noiseQ;
    const ng = c.createGain(); ng.gain.value = cfg.vol * (underwater ? 1.25 : 1);
    const lfo = c.createOscillator(); lfo.frequency.value = underwater ? 0.11 : 0.07 + Math.random() * 0.06; const lg = c.createGain(); lg.gain.value = cfg.vol * 0.4;
    lfo.connect(lg); lg.connect(ng.gain); lfo.start();
    const lfo2 = c.createOscillator(); lfo2.frequency.value = 0.19; const lg2 = c.createGain(); lg2.gain.value = cfg.noiseFreq * 0.25;
    lfo2.connect(lg2); lg2.connect(nf.frequency); lfo2.start();
    src.connect(nf); nf.connect(ng); ng.connect(this.ambientGain); src.start();
    this._ambientNodes.push(src, lfo, lfo2);

    // Low droning resonance for underwater / caves / temple
    if (underwater || biome === 'temple' || biome === 'cave' || biome === 'drowned') {
      const dg = c.createGain(); dg.gain.value = 0.055; const df = c.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = underwater ? 150 : 180;
      const o1 = c.createOscillator(); o1.type = 'sine'; o1.frequency.value = cfg.chord[0] * (underwater ? 0.5 : 0.75);
      const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = cfg.chord[1] * 0.5 + 0.7;
      o1.connect(df); o2.connect(df); df.connect(dg); dg.connect(this.ambientGain); o1.start(); o2.start();
      this._ambientNodes.push(o1, o2);
    }

    // Music pad: slow chord built from detuned oscillators.
    const mg = c.createGain(); mg.gain.value = 0; mg.gain.setTargetAtTime(cfg.pad, c.currentTime, 3.0);
    const mf = c.createBiquadFilter(); mf.type = 'lowpass'; mf.frequency.value = underwater ? 330 : biome === 'snow' ? 680 : 560; mf.Q.value = 0.5;
    mg.connect(mf); mf.connect(this.musicGain);
    cfg.chord.forEach((freq, i) => {
      for (let k = 0; k < 2; k++) {
        const o = c.createOscillator(); o.type = i < 2 ? 'sine' : i === 4 ? 'triangle' : 'sine';
        o.frequency.value = freq * (k === 0 ? 1 : 1.0035); o.detune.value = k === 0 ? -4 : 5;
        const g = c.createGain(); g.gain.value = (i < 2 ? 0.32 : 0.16) / (i + 1) * (k === 0 ? 0.75 : 0.4);
        const trem = c.createOscillator(); trem.frequency.value = 0.045 + i * 0.012 + k * 0.007; const tg = c.createGain(); tg.gain.value = g.gain.value * 0.45;
        trem.connect(tg); tg.connect(g.gain); trem.start();
        o.connect(g); g.connect(mg); o.start(); mg.gain.setTargetAtTime(cfg.pad, c.currentTime + 0.2, 2.5);
        this._musicNodes.push(o, trem);
      }
    });
    this._musicNodes.push(mg, mf);
    this._setFilter();
  }

  _setFilter() {
    if (!this.ready) return;
    const target = this.underwater ? 620 : 18000;
    this.filter.frequency.setTargetAtTime(target, this.ctx.currentTime, 0.35);
    this.filter.Q.setTargetAtTime(this.underwater ? 1.2 : 0.4, this.ctx.currentTime, 0.35);
  }

  setUnderwater(flag) {
    if (flag === this.underwater) return;
    this.underwater = flag;
    if (!this.ready) return;
    this._setFilter();
    this.setLocation(this.biome, flag, true);
    if (flag) this.play('splash');
  }

  setBiome(biome, underwater) { this.setLocation(biome, underwater); }

  update(dt) {
    if (!this.ready) return;
    this._birdTimer -= dt;
    if (this._birdTimer <= 0) {
      this._birdTimer = 2.5 + Math.random() * 5.5;
      if (!this.underwater) {
        if (this.biome === 'jungle') this._birdCall();
        else if (this.biome === 'city' || this.biome === 'temple') this._metalGroan();
        else if (this.biome === 'desert' || this.biome === 'snow') this.noise({ dur: 1.2, freq: 500, q: 0.5, gain: 0.035, type: 'bandpass' });
      } else if (Math.random() < 0.45) this._bubbleBlip();
    }
  }

  tone({ freq = 440, endFreq = freq, dur = 0.2, type = 'sine', gain = 0.1, delay = 0, filterFreq = 0, bus = null }) {
    if (!this.ready || !this.enabled) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + Math.min(0.02, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let last = o;
    if (filterFreq) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq; o.connect(f); last = f; }
    last.connect(g); g.connect(bus || this.sfxGain); o.start(t); o.stop(t + dur + 0.05);
  }

  noise({ dur = 0.2, freq = 800, q = 0.8, gain = 0.1, type = 'bandpass', delay = 0, sweep = 0, bus = null }) {
    if (!this.ready || !this.enabled) return;
    const c = this.ctx, t = c.currentTime + delay;
    const src = c.createBufferSource(); src.buffer = this.noiseBuffer; src.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, sweep), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(bus || this.sfxGain); src.start(t, Math.random() * 2); src.stop(t + dur + 0.05);
  }

  _birdCall() {
    const base = 1500 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 3), g = 0.035 + Math.random() * 0.03;
    for (let i = 0; i < n; i++) this.tone({ freq: base * (1 + (i % 2) * 0.22), endFreq: base * (1.16 + (i % 2) * 0.2), dur: 0.11 + Math.random() * 0.1, type: 'sine', gain: g, delay: i * (0.14 + Math.random() * 0.06), bus: this.ambientGain });
  }
  _metalGroan() {
    this.tone({ freq: 62 + Math.random() * 34, endFreq: 48 + Math.random() * 18, dur: 2.4, type: 'sawtooth', gain: 0.025, filterFreq: 220, bus: this.ambientGain });
    this.tone({ freq: 380 + Math.random() * 140, endFreq: 350, dur: 1.5, type: 'sine', gain: 0.012, delay: 0.7, bus: this.ambientGain });
  }
  _bubbleBlip() {
    for (let i = 0; i < 4; i++) this.tone({ freq: 350 + Math.random() * 500, endFreq: 700 + Math.random() * 700, dur: 0.08, type: 'sine', gain: 0.028, delay: i * (0.07 + Math.random() * 0.06), bus: this.ambientGain });
  }

  play(name, opts = {}) {
    if (!this.ready || !this.enabled) return;
    switch (name) {
      case 'footstep': {
        const wet = opts.wet, sfc = opts.surface || 'grass';
        this.noise({ dur: 0.09, freq: sfc === 'stone' ? 800 : sfc === 'sand' ? 1200 : 420, q: 1.6, gain: wet ? 0.13 : 0.085, sweep: sfc === 'sand' ? 300 : 180 });
        if (sfc === 'snow' || wet) this.noise({ dur: 0.14, freq: 2400, q: 0.7, gain: 0.035, delay: 0.015 });
        this._stepPhase ^= 1; this.tone({ freq: this._stepPhase ? 70 : 62, endFreq: 42, dur: 0.09, type: 'sine', gain: 0.045 });
        break;
      }
      case 'jump': this.tone({ freq: 180, endFreq: 280, dur: 0.16, type: 'sine', gain: 0.07 }); this.noise({ dur: 0.14, freq: 900, q: 0.8, gain: 0.05 }); break;
      case 'land': this.tone({ freq: 95, endFreq: 42, dur: 0.22, type: 'sine', gain: 0.15 }); this.noise({ dur: 0.16, freq: 300, q: 0.8, gain: 0.08 }); break;
      case 'splash': this.noise({ dur: 0.6, freq: 1300, q: 0.4, gain: 0.16, sweep: 240, type: 'lowpass' }); this.noise({ dur: 0.35, freq: 2800, q: 0.6, gain: 0.06, delay: 0.06 }); break;
      case 'interact': this.tone({ freq: 520, endFreq: 660, dur: 0.1, type: 'triangle', gain: 0.08 }); this.tone({ freq: 780, dur: 0.14, type: 'sine', gain: 0.05, delay: 0.07 }); break;
      case 'lever': this.tone({ freq: 140, endFreq: 70, dur: 0.3, type: 'square', gain: 0.06, filterFreq: 500 }); this.noise({ dur: 0.2, freq: 600, q: 2.2, gain: 0.09 }); break;
      case 'door': this.tone({ freq: 58, endFreq: 35, dur: 1.4, type: 'sawtooth', gain: 0.1, filterFreq: 190 }); this.noise({ dur: 1.2, freq: 180, q: 1.4, gain: 0.13, sweep: 90 }); this.tone({ freq: 420, endFreq: 480, dur: 0.6, type: 'sine', gain: 0.03, delay: 0.9 }); break;
      case 'pickup': [523, 659, 784, 1046].forEach((f, i) => this.tone({ freq: f, dur: 0.35, type: 'sine', gain: 0.075, delay: i * 0.075 })); break;
      case 'fragment': [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone({ freq: f, dur: 0.7, type: 'sine', gain: 0.09, delay: i * 0.085 })); this.noise({ dur: 1.2, freq: 4000, q: 0.5, gain: 0.035, delay: 0.2 }); break;
      case 'puzzleSuccess': [440, 554, 659, 880].forEach((f, i) => { this.tone({ freq: f, dur: 0.55, type: 'triangle', gain: 0.085, delay: i * 0.11 }); this.tone({ freq: f * 2, dur: 0.4, type: 'sine', gain: 0.035, delay: i * 0.11 }); }); break;
      case 'puzzleFail': this.tone({ freq: 210, endFreq: 130, dur: 0.3, type: 'sawtooth', gain: 0.07, filterFreq: 500 }); break;
      case 'puzzleClick': this.tone({ freq: 440, endFreq: 520, dur: 0.12, type: 'triangle', gain: 0.085 }); this.noise({ dur: 0.07, freq: 2000, q: 1.2, gain: 0.045 }); break;
      case 'chronoStart': this.tone({ freq: 140, endFreq: 560, dur: 0.5, type: 'sine', gain: 0.1 }); this.noise({ dur: 0.6, freq: 300, q: 2.5, gain: 0.06, sweep: 3200 }); break;
      case 'chronoStop': this.tone({ freq: 560, endFreq: 180, dur: 0.35, type: 'sine', gain: 0.08 }); break;
      case 'clone': this.tone({ freq: 880, endFreq: 440, dur: 0.7, type: 'sine', gain: 0.075 }); this.tone({ freq: 1320, endFreq: 660, dur: 0.6, type: 'triangle', gain: 0.03, delay: 0.06 }); break;
      case 'rewind': this.tone({ freq: 660, endFreq: 120, dur: 1.6, type: 'sawtooth', gain: 0.045, filterFreq: 800 }); this.noise({ dur: 1.6, freq: 3200, q: 2, gain: 0.055, sweep: 180, delay: 0.05 }); break;
      case 'pulse': this.tone({ freq: 260, endFreq: 80, dur: 0.9, type: 'sine', gain: 0.15 }); this.tone({ freq: 780, endFreq: 390, dur: 0.7, type: 'sine', gain: 0.04, delay: 0.04 }); break;
      case 'phase': this.noise({ dur: 0.9, freq: 2200, q: 3.5, gain: 0.09, sweep: 160 }); this.tone({ freq: 110, endFreq: 220, dur: 0.9, type: 'triangle', gain: 0.08 }); this.tone({ freq: 660, endFreq: 330, dur: 0.7, type: 'sine', gain: 0.035, delay: 0.15 }); break;
      case 'shot': this.tone({ freq: 920, endFreq: 220, dur: 0.16, type: 'triangle', gain: 0.1 }); this.noise({ dur: 0.08, freq: 2800, q: 1.2, gain: 0.055 }); break;
      case 'charged': this.tone({ freq: 180, endFreq: 760, dur: 0.5, type: 'sawtooth', gain: 0.07, filterFreq: 1400 }); this.noise({ dur: 0.25, freq: 4200, q: 1.4, gain: 0.07, delay: 0.48, sweep: 500 }); break;
      case 'hit': this.noise({ dur: 0.14, freq: 380, q: 1.2, gain: 0.13 }); this.tone({ freq: 150, endFreq: 60, dur: 0.15, type: 'square', gain: 0.06, filterFreq: 700 }); break;
      case 'enemyHit': this.tone({ freq: 240, endFreq: 110, dur: 0.18, type: 'square', gain: 0.055, filterFreq: 900 }); break;
      case 'enemyDown': this.tone({ freq: 150, endFreq: 36, dur: 0.75, type: 'sawtooth', gain: 0.09, filterFreq: 600 }); this.noise({ dur: 0.5, freq: 500, q: 0.7, gain: 0.1, sweep: 160 }); break;
      case 'playerHurt': this.tone({ freq: 150, endFreq: 72, dur: 0.3, type: 'sawtooth', gain: 0.09, filterFreq: 480 }); this.noise({ dur: 0.12, freq: 700, q: 1.1, gain: 0.09 }); break;
      case 'death': [330, 262, 196, 131].forEach((f, i) => this.tone({ freq: f, endFreq: f * 0.7, dur: 1.1, type: 'sine', gain: 0.09, delay: i * 0.25 })); break;
      case 'alert': this.tone({ freq: 660, endFreq: 880, dur: 0.16, type: 'square', gain: 0.045, filterFreq: 1400 }); this.tone({ freq: 880, endFreq: 660, dur: 0.2, type: 'square', gain: 0.04, delay: 0.18, filterFreq: 1400 }); break;
      case 'suspicious': this.tone({ freq: 330, endFreq: 392, dur: 0.25, type: 'triangle', gain: 0.055 }); break;
      case 'dodge': this.noise({ dur: 0.22, freq: 900, q: 0.8, gain: 0.075, sweep: 300 }); this.tone({ freq: 180, endFreq: 90, dur: 0.18, type: 'sine', gain: 0.05 }); break;
      case 'switchPhase': this.tone({ freq: 392, endFreq: 523, dur: 0.3, type: 'triangle', gain: 0.06 }); break;
      case 'ui': this.tone({ freq: 720, endFreq: 780, dur: 0.06, type: 'sine', gain: 0.035 }); break;
      case 'gateway': [110, 165, 220, 330, 440, 660].forEach((f, i) => this.tone({ freq: f, dur: 2.6, type: 'sine', gain: 0.085, delay: i * 0.13 })); this.noise({ dur: 3.0, freq: 300, q: 1.1, gain: 0.09, sweep: 1800, delay: 0.2 }); break;
      case 'boss': this.tone({ freq: 46, endFreq: 32, dur: 2.8, type: 'sawtooth', gain: 0.16, filterFreq: 190 }); [98, 116.5, 146.8].forEach((f, i) => this.tone({ freq: f, dur: 2.4, type: 'triangle', gain: 0.05, delay: 0.3 + i * 0.35 })); break;
      case 'thunder': this.noise({ dur: 2.8, freq: 130, q: 0.5, gain: 0.12, sweep: 50, type: 'lowpass' }); break;
    }
  }
}
