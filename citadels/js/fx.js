// Toggleable Visual Effects & Web Audio Synthesized Medieval SFX
// Lightweight, zero external audio files, respects user settings & reduced-motion.

class FxManager {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.fxEnabled = true;
  }

  configure({ sfxEnabled, fxEnabled }) {
    if (typeof sfxEnabled === 'boolean') this.sfxEnabled = sfxEnabled;
    if (typeof fxEnabled === 'boolean') this.fxEnabled = fxEnabled;
  }

  _ensureAudio() {
    if (!this.sfxEnabled || typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  _tone(freq, dur, type = 'triangle', gainVal = 0.08, delay = 0) {
    const ctx = this._ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  play(kind) {
    if (!this.sfxEnabled) return;
    switch (kind) {
      case 'flip':
        this._tone(420, 0.09, 'sine', 0.06);
        this._tone(580, 0.1, 'triangle', 0.05, 0.05);
        break;
      case 'reveal':
        this._tone(330, 0.14, 'triangle', 0.07);
        this._tone(440, 0.16, 'triangle', 0.07, 0.09);
        this._tone(554, 0.22, 'triangle', 0.08, 0.18);
        break;
      case 'gold':
        this._tone(988, 0.08, 'sine', 0.06);
        this._tone(1318, 0.14, 'sine', 0.06, 0.06);
        break;
      case 'build':
        this._tone(220, 0.12, 'square', 0.05);
        this._tone(330, 0.14, 'triangle', 0.07, 0.07);
        this._tone(440, 0.18, 'triangle', 0.07, 0.14);
        break;
      case 'assassinate':
        this._tone(180, 0.2, 'sawtooth', 0.07);
        this._tone(125, 0.28, 'sawtooth', 0.07, 0.11);
        break;
      case 'steal':
        this._tone(620, 0.07, 'sine', 0.06);
        this._tone(490, 0.08, 'sine', 0.06, 0.06);
        this._tone(740, 0.12, 'sine', 0.06, 0.12);
        break;
      case 'witch':
        this._tone(510, 0.16, 'sine', 0.07);
        this._tone(392, 0.22, 'triangle', 0.07, 0.1);
        this._tone(622, 0.24, 'sine', 0.06, 0.2);
        break;
      case 'destroy':
        this._tone(140, 0.24, 'sawtooth', 0.08);
        this._tone(92, 0.3, 'square', 0.06, 0.09);
        break;
      case 'complete':
      case 'gameover':
        this._tone(392, 0.16, 'triangle', 0.08, 0);
        this._tone(494, 0.16, 'triangle', 0.08, 0.12);
        this._tone(587, 0.2, 'triangle', 0.09, 0.24);
        this._tone(784, 0.36, 'triangle', 0.09, 0.38);
        break;
      default:
        this._tone(520, 0.07, 'sine', 0.05);
    }
  }

  banner(text, kind = 'info') {
    if (!this.fxEnabled || typeof document === 'undefined') return;
    const host = document.getElementById('fx-banner-host');
    if (!host) return;
    const el = document.createElement('div');
    el.className = `fx-banner fx-${kind}`;
    el.textContent = text;
    host.innerHTML = '';
    host.appendChild(el);
    setTimeout(() => {
      el.classList.add('fx-out');
      setTimeout(() => el.remove(), 260);
    }, 1500);
  }
}

export const fx = new FxManager();
