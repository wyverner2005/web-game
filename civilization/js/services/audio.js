// Original Web Audio API Epic Ancient Civilization Symphony BGM & Thematic SFX Synthesizer
// 100% original procedural audio — zero copyright issues, works completely offline!

class CivAudioEngine {
  constructor() {
    this.ctx = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.bgmVolume = 0.35;
    this.sfxVolume = 0.65;
    this.bgmMuted = false;
    this.sfxMuted = false;
    this.bgmPlaying = false;
    this.bgmTimer = null;
    this.step = 0;
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.bgmGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setPrefs({ bgmVolume, sfxVolume, bgmMuted, sfxMuted }) {
    if (bgmVolume !== undefined) this.bgmVolume = bgmVolume;
    if (sfxVolume !== undefined) this.sfxVolume = sfxVolume;
    if (bgmMuted !== undefined) this.bgmMuted = bgmMuted;
    if (sfxMuted !== undefined) this.sfxMuted = sfxMuted;
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.bgmGain.gain.setTargetAtTime(this.bgmMuted ? 0 : this.bgmVolume * 0.4, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.sfxMuted ? 0 : this.sfxVolume * 0.65, now, 0.04);
  }

  // Ancient Dorian / Mixolydian epic orchestral motif (warm strings + brass horn + harp arpeggio)
  startBGM() {
    const ctx = this.ensureContext();
    if (!ctx || this.bgmPlaying) return;
    this.bgmPlaying = true;

    // Chord progression in D Dorian: Dm9 -> Cmaj7 -> Bbmaj7 -> A7sus4 -> Dm -> Fmaj7 -> Gm7 -> Asus4
    const chords = [
      [146.83, 220.00, 261.63, 329.63, 440.00], // Dm9
      [130.81, 196.00, 246.94, 329.63, 392.00], // Cmaj7
      [116.54, 174.61, 220.00, 293.66, 349.23], // Bbmaj7
      [110.00, 164.81, 220.00, 293.66, 329.63], // A7sus4
      [146.83, 220.00, 293.66, 349.23, 440.00], // Dm
      [174.61, 220.00, 261.63, 329.63, 523.25], // Fmaj7
      [196.00, 233.08, 293.66, 349.23, 466.16], // Gm7
      [110.00, 164.81, 220.00, 277.18, 440.00], // A
    ];
    const melody = [587.33, 659.25, 523.25, 440.00, 523.25, 587.33, 440.00, 392.00];

    const playBar = () => {
      if (!this.bgmPlaying || !this.ctx) return;
      const now = this.ctx.currentTime;
      const chord = chords[this.step % chords.length];
      const lead = melody[this.step % melody.length];

      // Warm orchestral string pad
      chord.slice(0, 4).forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(idx === 0 ? 420 : 900, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.08, now + 0.8);
        g.gain.exponentialRampToValueAtTime(0.001, now + 3.4);
        osc.connect(filt).connect(g).connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 3.5);
      });

      // Distant epic French horn melody note
      const horn = this.ctx.createOscillator();
      const hFilt = this.ctx.createBiquadFilter();
      const hGain = this.ctx.createGain();
      horn.type = 'triangle';
      horn.frequency.setValueAtTime(lead * 0.5, now + 0.35);
      hFilt.type = 'lowpass';
      hFilt.frequency.setValueAtTime(1100, now + 0.35);
      hGain.gain.setValueAtTime(0.0001, now + 0.35);
      hGain.gain.linearRampToValueAtTime(0.11, now + 0.9);
      hGain.gain.exponentialRampToValueAtTime(0.001, now + 2.8);
      horn.connect(hFilt).connect(hGain).connect(this.bgmGain);
      horn.start(now + 0.35);
      horn.stop(now + 2.9);

      // Gentle ancient lyre/harp arpeggio
      [0, 1, 2, 4].forEach((ci, k) => {
        const t = now + k * 0.72;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(chord[ci] * 2, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.05, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.9);
        osc.connect(g).connect(this.bgmGain);
        osc.start(t);
        osc.stop(t + 0.95);
      });

      this.step++;
      this.bgmTimer = setTimeout(playBar, 3200);
    };

    playBar();
  }

  stopBGM() {
    this.bgmPlaying = false;
    if (this.bgmTimer) { clearTimeout(this.bgmTimer); this.bgmTimer = null; }
  }

  // Thematic Sound Effects
  playSFX(kind) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxMuted) return;
    const now = ctx.currentTime;

    const tone = (freq, start, dur, type = 'triangle', peak = 0.22, endFreq = null) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + start + dur);
      g.gain.setValueAtTime(0.0001, now + start);
      g.gain.linearRampToValueAtTime(peak, now + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, now + start + dur);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    };

    switch (kind) {
      case 'click':
        tone(540, 0, 0.08, 'sine', 0.14, 720);
        break;
      case 'error':
        tone(210, 0, 0.14, 'sawtooth', 0.16, 150);
        tone(160, 0.1, 0.16, 'sawtooth', 0.14, 120);
        break;
      case 'explore': // Shimmering mist-clearing chord
        [330, 440, 554.37, 659.25, 880].forEach((f, i) => tone(f, i * 0.07, 0.55, 'sine', 0.14));
        break;
      case 'build_city': // Hammer + rising bronze fifth
        tone(140, 0, 0.18, 'triangle', 0.28, 95);
        tone(293.66, 0.09, 0.35, 'triangle', 0.2);
        tone(440, 0.18, 0.45, 'triangle', 0.22);
        tone(587.33, 0.28, 0.55, 'sine', 0.18);
        break;
      case 'expand': // Soft territorial chime
        tone(392, 0, 0.18, 'sine', 0.16);
        tone(493.88, 0.08, 0.24, 'sine', 0.16);
        break;
      case 'tech': // Crystalline ascending discovery arpeggio
        [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => tone(f, i * 0.06, 0.42, 'triangle', 0.16));
        break;
      case 'combat': // War drum + metallic clash
        tone(110, 0, 0.25, 'sawtooth', 0.32, 55);
        tone(165, 0.06, 0.2, 'square', 0.18, 90);
        tone(680, 0.1, 0.14, 'sawtooth', 0.15, 240);
        break;
      case 'district': // Stone masonry + harmonic chime
        tone(196, 0, 0.16, 'triangle', 0.22);
        tone(329.63, 0.1, 0.28, 'triangle', 0.18);
        tone(523.25, 0.2, 0.38, 'sine', 0.16);
        break;
      case 'trade': // Bright golden caravan coin chord
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.055, 0.28, 'sine', 0.16));
        break;
      case 'reinforce': // Solid bronze shield lock resonance
        tone(220, 0, 0.14, 'triangle', 0.24, 293.66);
        tone(440, 0.08, 0.28, 'sine', 0.18);
        break;
      case 'barbarian': // Low barbarian war horn alert
        tone(130.81, 0, 0.34, 'sawtooth', 0.2, 116.54);
        tone(174.61, 0.12, 0.38, 'triangle', 0.16, 146.83);
        break;
      case 'wonder': // Grand brass & choir-like fanfare
        [293.66, 369.99, 440, 587.33, 739.99, 880].forEach((f, i) => tone(f, i * 0.09, 0.9, 'triangle', 0.2));
        break;
      case 'victory': // Imperial victory symphony fanfare
        [293.66, 440, 587.33, 739.99, 880, 1174.66].forEach((f, i) => tone(f, i * 0.11, 1.4, 'triangle', 0.24));
        break;
      default:
        tone(440, 0, 0.1, 'sine', 0.12);
    }
  }
}

export const audioEngine = new CivAudioEngine();
