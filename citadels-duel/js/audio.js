// Procedural Web Audio sound engine for Citadels Duel (zero external audio files)
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  setEnabled(flag) {
    this.enabled = !!flag;
  }

  _ensureCtx() {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  _tone(freq, dur, type = 'triangle', gainVal = 0.08, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playClick() { this._tone(520, 0.055, 'triangle', 0.05); }
  playCoin() {
    this._tone(1046, 0.09, 'sine', 0.07, 0);
    this._tone(1318, 0.14, 'sine', 0.06, 0.055);
  }
  playBuild() {
    this._tone(196, 0.11, 'triangle', 0.1, 0);
    this._tone(294, 0.14, 'triangle', 0.08, 0.06);
  }
  playReveal() {
    this._tone(392, 0.1, 'sine', 0.06, 0);
    this._tone(523, 0.16, 'triangle', 0.07, 0.07);
  }
  playCapture() {
    this._tone(220, 0.12, 'sawtooth', 0.06, 0);
    this._tone(330, 0.12, 'sawtooth', 0.06, 0.08);
    this._tone(440, 0.2, 'triangle', 0.08, 0.16);
  }
  playGuard() {
    this._tone(262, 0.09, 'square', 0.04, 0);
    this._tone(392, 0.16, 'triangle', 0.07, 0.07);
  }
  playVictory() {
    [523, 659, 784, 1046].forEach((f, i) => this._tone(f, 0.24, 'triangle', 0.08, i * 0.09));
  }
}

export const sound = new SoundEngine();
