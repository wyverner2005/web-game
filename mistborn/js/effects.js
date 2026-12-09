/**
 * Mistborn: The Deckbuilding Game — Luthadel Atmospheric & Allomancy Canvas FX Engine
 * Renders falling volcanic ash, swirling mists, and metal-specific Allomantic visual bursts.
 */

import { METALS } from './icons.js';

export class MistbornEffects {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.ash = [];
    this.bursts = [];
    this.rings = [];
    this.beams = [];
    this.vignetteFlash = { alpha: 0, color: '#8C3945' };
    this.settings = { fxIntensity: 'medium', reducedMotion: false, mobilePerfMode: true };
    this.running = false;
    this.rafId = null;

    if (this.canvas) {
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }
  }

  isLowEndDevice() {
    if (typeof navigator === 'undefined') return false;
    const cores = navigator.hardwareConcurrency || 8;
    const mem = navigator.deviceMemory || 8;
    const isNarrow = (typeof window !== 'undefined' && window.innerWidth <= 900);
    return cores <= 4 || mem <= 4 || isNarrow;
  }

  isFxDisabled() {
    return this.settings.reducedMotion || this.settings.fxIntensity === 'off';
  }

  applySettings(settings) {
    this.settings = { ...this.settings, ...settings };
    if (this.isFxDisabled()) {
      this.ash = [];
      this.bursts = [];
      this.rings = [];
      this.beams = [];
      this.vignetteFlash.alpha = 0;
      if (this.ctx && this.w && this.h) this.ctx.clearRect(0, 0, this.w, this.h);
    } else {
      this.initAsh();
    }
  }

  resize() {
    if (!this.canvas) return;
    const mobileCap = this.settings.mobilePerfMode && this.isLowEndDevice();
    const dpr = mobileCap ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    if (this.ctx) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.initAsh();
  }

  initAsh() {
    if (!this.canvas) return;
    if (this.isFxDisabled()) {
      this.ash = [];
      return;
    }
    const baseMult = this.settings.fxIntensity === 'high' ? 1 : this.settings.fxIntensity === 'medium' ? 0.58 : 0.25;
    const perfMult = (this.settings.mobilePerfMode && this.isLowEndDevice()) ? 0.45 : 1;
    const count = Math.max(6, Math.floor(54 * baseMult * perfMult));
    this.ash = Array.from({ length: count }, () => ({
      x: Math.random() * (this.w || 1280),
      y: Math.random() * (this.h || 720),
      r: 0.9 + Math.random() * 2.2,
      vx: -0.3 + Math.random() * 0.65,
      vy: 0.28 + Math.random() * 0.72,
      a: 0.14 + Math.random() * 0.34,
      rot: Math.random() * Math.PI * 2,
    }));
  }

  start() {
    if (this.running || !this.ctx) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.tick();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  triggerEvents(events = []) {
    if (!Array.isArray(events) || this.isFxDisabled()) return;
    for (const ev of events) {
      this.trigger(ev);
    }
  }

  trigger(ev) {
    if (!this.ctx || this.isFxDisabled()) return;
    const cx = (this.w || 1000) * 0.5;
    const cy = (this.h || 700) * 0.5;
    const perfMult = (this.settings.mobilePerfMode && this.isLowEndDevice()) ? 0.55 : 1;
    const scale = (this.settings.fxIntensity === 'low' ? 0.45 : (this.settings.fxIntensity === 'medium' ? 0.75 : 1)) * perfMult;

    switch (ev.type) {
      case 'burn':
      case 'burn_card':
      case 'ally_activate': {
        const m = METALS[ev.metal] || METALS.steel;
        if (ev.metal === 'steel') {
          this.spawnAllomanticBeams(cx, cy * 1.15, '#58A6E8', 'push', Math.max(3, Math.round(7 * scale)));
        } else if (ev.metal === 'iron') {
          this.spawnAllomanticBeams(cx, cy * 1.15, '#508AC2', 'pull', Math.max(3, Math.round(7 * scale)));
        } else if (ev.metal === 'tin' || ev.metal === 'bronze' || ev.metal === 'zinc' || ev.metal === 'brass') {
          this.spawnRings(cx, cy, m.accentBright, 3, 210);
        } else if (ev.metal === 'copper') {
          this.spawnRings(cx, cy, '#D87A45', 2, 260);
        } else {
          this.spawnParticles(cx, cy, m.accentBright, Math.max(8, Math.round(22 * scale)), 5.5);
          this.spawnRings(cx, cy, m.accentBright, 2, 160);
        }
        break;
      }
      case 'flare': {
        const m = METALS[ev.metal] || METALS.steel;
        this.spawnRings(cx, cy, m.accentBright, 3, 300);
        this.spawnParticles(cx, cy, '#FFFFFF', Math.max(6, Math.round(16 * scale)), 7);
        this.spawnParticles(cx, cy, m.accentBright, Math.max(10, Math.round(28 * scale)), 6.5);
        this.vignetteFlash = { alpha: 0.22, color: m.accent };
        break;
      }
      case 'cloud_block':
      case 'defender_block':
        this.spawnRings(cx, cy * 0.85, '#D87A45', 2, 220);
        break;
      case 'target_pass':
        this.spawnRings(cx, cy * 0.22, '#E5C46C', 3, 240);
        break;
      case 'buy_card':
      case 'buy_boxing':
      case 'gain_coins':
        this.spawnParticles(cx, cy * 0.72, '#E5C46C', Math.max(6, Math.round(18 * scale)), 4.5);
        break;
      case 'train':
      case 'train_atium':
        this.spawnRings(cx * 0.45, cy * 0.8, '#C4A36A', 2, 170);
        this.spawnParticles(cx * 0.45, cy * 0.8, '#D5DFE7', Math.max(6, Math.round(16 * scale)), 4);
        break;
      case 'mission_complete':
        this.spawnRings(cx * 0.3, cy * 0.45, '#F0CE75', 4, 320);
        this.spawnParticles(cx * 0.3, cy * 0.45, '#F5DF9B', Math.max(12, Math.round(36 * scale)), 6.5);
        this.vignetteFlash = { alpha: 0.24, color: '#C4A36A' };
        break;
      case 'attack_lord_ruler':
      case 'shield_shatter':
      case 'shield_shatter_all':
        this.spawnAllomanticBeams(cx, cy * 0.18, '#58A6E8', 'push', Math.max(3, Math.round(8 * scale)));
        this.spawnParticles(cx, cy * 0.18, '#E64A58', Math.max(10, Math.round(30 * scale)), 7.5);
        this.spawnRings(cx, cy * 0.18, '#E64A58', 2, 220);
        break;
      case 'dominance_up':
      case 'player_damage':
      case 'player_eliminated':
      case 'lr_edict':
        this.vignetteFlash = { alpha: 0.36, color: '#8C1D2A' };
        this.spawnParticles(cx, cy * 0.25, '#C83444', Math.max(8, Math.round(22 * scale)), 5);
        break;
      case 'mists_rise':
        this.vignetteFlash = { alpha: 0.28, color: '#508AC2' };
        this.spawnRings(cx, cy, '#D5DFE7', 4, 420);
        break;
      case 'victory':
        this.vignetteFlash = { alpha: 0.35, color: '#C4A36A' };
        this.spawnRings(cx, cy, '#F5DF9B', 5, 520);
        this.spawnParticles(cx, cy, '#F5DF9B', Math.max(18, Math.round(60 * scale)), 8);
        break;
      case 'defeat':
        this.vignetteFlash = { alpha: 0.5, color: '#6E121D' };
        break;
    }
  }

  spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.85) * speed;
      this.bursts.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 1.8 + Math.random() * 3.4,
        color,
        life: 1,
        decay: 0.018 + Math.random() * 0.02,
      });
    }
  }

  spawnRings(x, y, color, count, maxR) {
    for (let i = 0; i < count; i++) {
      this.rings.push({
        x, y,
        r: 14 + i * 16,
        maxR,
        color,
        life: 1,
        speed: 4.5 + i * 1.4,
      });
    }
  }

  spawnAllomanticBeams(x, y, color, dir, count) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
      const len = 180 + Math.random() * 240;
      this.beams.push({
        x, y,
        tx: x + Math.cos(a) * len,
        ty: y + Math.sin(a) * len,
        dir,
        color,
        life: 1,
        progress: 0,
      });
    }
  }

  tick() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    // 1. Drifting Luthadel Ash
    for (const f of this.ash) {
      f.x += f.vx + Math.sin(f.y * 0.012) * 0.22;
      f.y += f.vy;
      f.rot += 0.015;
      if (f.y > this.h + 8) { f.y = -8; f.x = Math.random() * this.w; }
      if (f.x < -8) f.x = this.w + 8;
      if (f.x > this.w + 8) f.x = -8;

      ctx.fillStyle = `rgba(213, 223, 231, ${f.a})`;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, f.r * 1.4, f.r * 0.72, f.rot, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Allomantic Blue Steelpush / Ironpull Beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.progress = Math.min(1, b.progress + 0.08);
      b.life -= 0.032;
      if (b.life <= 0) { this.beams.splice(i, 1); continue; }
      const p = b.dir === 'push' ? b.progress : (1 - b.progress);
      const ex = b.x + (b.tx - b.x) * p;
      const ey = b.y + (b.ty - b.y) * p;
      ctx.save();
      ctx.globalAlpha = Math.max(0, b.life);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.4;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      // Gleaming coin tip
      ctx.fillStyle = '#F5DF9B';
      ctx.beginPath();
      ctx.arc(ex, ey, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Expanding Rings (Tin / Bronze / Copper / Flare / Mission)
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.r += r.speed;
      r.life = Math.max(0, 1 - r.r / r.maxR);
      if (r.life <= 0) { this.rings.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = r.life * 0.75;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Particles
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const pt = this.bursts[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life -= pt.decay;
      if (pt.life <= 0) { this.bursts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Screen Vignette Flash (Dominance crimson / Mists Rise blue / Victory gold)
    if (this.vignetteFlash.alpha > 0.005) {
      const g = ctx.createRadialGradient(this.w / 2, this.h / 2, this.w * 0.22, this.w / 2, this.h / 2, this.w * 0.75);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, this.vignetteFlash.color);
      ctx.save();
      ctx.globalAlpha = this.vignetteFlash.alpha;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.restore();
      this.vignetteFlash.alpha *= 0.92;
    }
  }
}
