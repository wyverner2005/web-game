/* ==========================================================================
   GWENT TACTICS — Procedural Web Audio Engine (v1.0.0)
   ========================================================================== */
(function (global) {
  "use strict";

  const AUDIO_KEY = "gt2r_audio_prefs";

  class AudioManager {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.volume = 0.6;
      try {
        const raw = localStorage.getItem(AUDIO_KEY);
        if (raw) {
          const p = JSON.parse(raw);
          this.muted = !!p.muted;
          if (typeof p.volume === "number") this.volume = p.volume;
        }
      } catch (e) {}
    }

    _ensureCtx() {
      if (this.muted) return null;
      if (!this.ctx && typeof AudioContext !== "undefined") {
        this.ctx = new AudioContext();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    save() {
      try {
        localStorage.setItem(AUDIO_KEY, JSON.stringify({ muted: this.muted, volume: this.volume }));
      } catch (e) {}
    }

    toggleMute() {
      this.muted = !this.muted;
      this.save();
      return this.muted;
    }

    updateSettings(s) {
      if (typeof s.muted === "boolean") this.muted = s.muted;
      if (typeof s.volume === "number") this.volume = s.volume;
      this.save();
    }

    playTone(freq, dur = 0.12, type = "triangle", gainVal = 0.15) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(gainVal * this.volume, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    }

    playCard() { this.playTone(220, 0.09, "triangle", 0.2); setTimeout(() => this.playTone(330, 0.08, "sine", 0.12), 35); }
    playBoost() { this.playTone(440, 0.11, "sine", 0.16); setTimeout(() => this.playTone(587, 0.14, "sine", 0.14), 55); }
    playDamage() { this.playTone(130, 0.14, "sawtooth", 0.18); }
    playPass() { this.playTone(196, 0.22, "triangle", 0.22); }
    playWin() {
      [392, 493.88, 587.33, 783.99].forEach((f, i) => setTimeout(() => this.playTone(f, 0.22, "triangle", 0.18), i * 85));
    }
  }

  global.GwentAudio = new AudioManager();
})(typeof window !== "undefined" ? window : globalThis);
