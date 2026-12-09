/**
 * Mistborn: The Deckbuilding Game — Original Dark Fantasy Web Audio BGM & SFX Synthesizer
 * 100% original procedural synthesis (no copyrighted audio files):
 *  - Dark orchestral D-minor cello/drone chords + gothic Luthadel cathedral bell + misty breeze
 *  - Metal-specific resonant SFX, coin clinks, shield shatter, dominance toll, victory/defeat chords
 */

export class MistbornAudio {
  constructor() {
    this.ctx = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.bgmTimer = null;
    this.bgmPlaying = false;
    this.chordIndex = 0;
    this.settings = {
      bgmEnabled: true,
      bgmVolume: 0.35,
      sfxEnabled: true,
      sfxVolume: 0.65,
    };
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.bgmGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.syncGains();
      return true;
    } catch (_) {
      return false;
    }
  }

  applySettings(settings) {
    this.settings = { ...this.settings, ...settings };
    this.syncGains();
    if (this.settings.bgmEnabled && this.ctx && !this.bgmPlaying) {
      this.startBgm();
    } else if (!this.settings.bgmEnabled && this.bgmPlaying) {
      this.stopBgm();
    }
  }

  syncGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.bgmGain.gain.setTargetAtTime(this.settings.bgmEnabled ? this.settings.bgmVolume * 0.32 : 0, now, 0.15);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxEnabled ? this.settings.sfxVolume * 0.5 : 0, now, 0.05);
  }

  unlockAndStartBgm() {
    if (!this.ensureContext()) return;
    if (this.settings.bgmEnabled && !this.bgmPlaying) {
      this.startBgm();
    }
  }

  startBgm() {
    if (!this.ensureContext() || this.bgmPlaying || !this.settings.bgmEnabled) return;
    this.bgmPlaying = true;
    // Gothic dark-fantasy progression in D minor (Dm - Bb - Gm - A7sus4)
    const chords = [
      [73.42, 110.0, 146.83, 174.61],   // Dm
      [58.27, 116.54, 146.83, 174.61],  // Bbmaj7
      [65.41, 98.0, 146.83, 196.0],     // Gm/C
      [55.0, 110.0, 138.59, 164.81],    // A
    ];
    const bellNotes = [587.33, 523.25, 440.0, 659.25, 349.23];

    const playBar = () => {
      if (!this.bgmPlaying || !this.ctx || !this.settings.bgmEnabled) return;
      const now = this.ctx.currentTime;
      const chord = chords[this.chordIndex % chords.length];

      // Deep dark string ensemble pad
      chord.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = i === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(i === 0 ? 220 : 520, now);

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(i === 0 ? 0.22 : 0.11, now + 1.4);
        g.gain.linearRampToValueAtTime(0.0001, now + 5.6);

        osc.connect(filter);
        filter.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 5.8);
      });

      // Distant Luthadel gothic bell chime every second bar
      if (this.chordIndex % 2 === 1) {
        const bf = bellNotes[(this.chordIndex >> 1) % bellNotes.length];
        const bell = this.ctx.createOscillator();
        const bellG = this.ctx.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(bf, now + 0.6);
        bellG.gain.setValueAtTime(0.0001, now + 0.6);
        bellG.gain.linearRampToValueAtTime(0.09, now + 0.66);
        bellG.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
        bell.connect(bellG);
        bellG.connect(this.bgmGain);
        bell.start(now + 0.6);
        bell.stop(now + 4.6);
      }

      this.chordIndex += 1;
    };

    playBar();
    this.bgmTimer = setInterval(playBar, 5200);
  }

  stopBgm() {
    this.bgmPlaying = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  playTone(freq, { type = 'sine', dur = 0.22, gain = 0.25, endFreq = null, delay = 0 } = {}) {
    if (!this.settings.sfxEnabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  playEvents(events = []) {
    if (!this.settings.sfxEnabled || !Array.isArray(events)) return;
    const played = new Set();
    for (const ev of events) {
      if (played.has(ev.type)) continue;
      played.add(ev.type);
      this.playSfx(ev.type);
    }
  }

  playTestSfx() {
    if (!this.ensureContext()) return;
    const prevEnabled = this.settings.sfxEnabled;
    this.settings.sfxEnabled = true;
    this.syncGains();
    this.playTone(440, { type: 'triangle', dur: 0.25, gain: 0.28, endFreq: 659.25 });
    this.playTone(880, { type: 'sine', dur: 0.32, gain: 0.2, delay: 0.08 });
    this.settings.sfxEnabled = prevEnabled;
    if (!prevEnabled) setTimeout(() => this.syncGains(), 450);
  }

  playSfx(type) {
    if (!this.settings.sfxEnabled) return;
    switch (type) {
      case 'burn':
      case 'burn_card':
      case 'ally_activate':
        // Metallic chime resonance
        this.playTone(520, { type: 'triangle', dur: 0.28, gain: 0.28, endFreq: 780 });
        this.playTone(1040, { type: 'sine', dur: 0.24, gain: 0.14, delay: 0.04 });
        break;
      case 'flare':
        // Explosive incandescent flare
        this.playTone(220, { type: 'sawtooth', dur: 0.42, gain: 0.3, endFreq: 880 });
        this.playTone(660, { type: 'triangle', dur: 0.36, gain: 0.22, delay: 0.06, endFreq: 1320 });
        break;
      case 'refresh':
      case 'refresh_all':
      case 'mists_rise':
      case 'cloud_block':
      case 'defender_block':
        this.playTone(440, { type: 'sine', dur: 0.25, gain: 0.2 });
        this.playTone(659.25, { type: 'sine', dur: 0.3, gain: 0.22, delay: 0.08 });
        break;
      case 'target_pass':
        this.playTone(587.33, { type: 'triangle', dur: 0.18, gain: 0.24 });
        this.playTone(880, { type: 'triangle', dur: 0.22, gain: 0.2, delay: 0.07 });
        break;
      case 'buy_card':
      case 'buy_boxing':
      case 'gain_coins':
        this.playTone(1318, { type: 'sine', dur: 0.14, gain: 0.22 });
        this.playTone(1760, { type: 'sine', dur: 0.18, gain: 0.18, delay: 0.06 });
        break;
      case 'attack_lord_ruler':
      case 'shield_shatter':
      case 'shield_shatter_all':
        this.playTone(165, { type: 'sawtooth', dur: 0.26, gain: 0.34, endFreq: 55 });
        this.playTone(880, { type: 'square', dur: 0.12, gain: 0.16, endFreq: 240, delay: 0.03 });
        break;
      case 'train':
      case 'train_atium':
        this.playTone(392, { type: 'triangle', dur: 0.25, gain: 0.22 });
        this.playTone(587.33, { type: 'triangle', dur: 0.32, gain: 0.22, delay: 0.1 });
        break;
      case 'mission_complete':
        [440, 554.37, 659.25, 880].forEach((f, idx) =>
          this.playTone(f, { type: 'triangle', dur: 0.42, gain: 0.24, delay: idx * 0.09 })
        );
        break;
      case 'dominance_up':
      case 'lr_edict':
      case 'player_damage':
      case 'player_eliminated':
        // Ominous dark empire bell toll
        this.playTone(110, { type: 'sawtooth', dur: 0.65, gain: 0.32, endFreq: 82 });
        this.playTone(233.08, { type: 'sine', dur: 0.75, gain: 0.22, delay: 0.05 });
        break;
      case 'victory':
        [293.66, 369.99, 440, 587.33, 739.99].forEach((f, i) =>
          this.playTone(f, { type: 'triangle', dur: 0.65, gain: 0.28, delay: i * 0.11 })
        );
        break;
      case 'defeat':
        [293.66, 261.63, 220, 146.83].forEach((f, i) =>
          this.playTone(f, { type: 'sawtooth', dur: 0.6, gain: 0.25, delay: i * 0.18 })
        );
        break;
      default:
        this.playTone(480, { type: 'sine', dur: 0.08, gain: 0.12 });
        break;
    }
  }
}
