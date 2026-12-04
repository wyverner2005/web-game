/**
 * Synthesized Web Audio sound effects & Epic Space Warfare BGM for Age of Galaxy.
 * Pure procedural synthesis (0 external audio files), muted gracefully if AudioContext is locked.
 * NOTE: UI navigation buttons are intentionally silent; only game actions & BGM produce sound.
 */

let ctx = null;
let sfxEnabled = true;
let bgmEnabled = false;
let bgmTimer = null;
let bgmMaster = null;
let bgmStep = 0;

function ensureCtx() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function setSoundEnabled(enabled) {
  sfxEnabled = Boolean(enabled);
}

export function isBgmPlaying() {
  return bgmEnabled;
}

export function toggleBgm(forceState) {
  const next = typeof forceState === 'boolean' ? forceState : !bgmEnabled;
  if (next === bgmEnabled) return bgmEnabled;
  bgmEnabled = next;
  if (bgmEnabled) {
    startBgm();
  } else {
    stopBgm();
  }
  return bgmEnabled;
}

function stopBgm() {
  if (bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
  if (bgmMaster && ctx) {
    try {
      bgmMaster.gain.cancelScheduledValues(ctx.currentTime);
      bgmMaster.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    } catch (_) {}
  }
}

/**
 * Epic Space Warfare / Galactic Conquest procedural march (D minor, 112 BPM eighth-note grid).
 * Combines deep war timpani/drums, brass-like sawtooth war-horn fifths, and heroic pulsing bass.
 */
function startBgm() {
  const c = ensureCtx();
  if (!c) return;
  stopBgm();
  bgmStep = 0;

  bgmMaster = c.createGain();
  bgmMaster.gain.setValueAtTime(0.001, c.currentTime);
  bgmMaster.gain.linearRampToValueAtTime(0.11, c.currentTime + 0.8);
  bgmMaster.connect(c.destination);

  // D minor epic progression: Dm -> Bb -> Gm -> A (each 16 eighth-notes = 2 bars)
  const bassProg = [
    73.42, // D2
    58.27, // Bb1
    49.00, // G1
    55.00, // A1
  ];
  const hornChords = [
    [146.83, 220.00, 293.66], // Dm (D3-A3-D4)
    [116.54, 174.61, 233.08], // Bb (Bb2-F3-Bb3)
    [98.00,  146.83, 196.00], // Gm (G2-D3-G3)
    [110.00, 164.81, 220.00], // A  (A2-E3-A3)
  ];
  const leadNotes = [
    293.66, 0, 349.23, 329.63, 293.66, 0, 220.00, 261.63,
    293.66, 0, 349.23, 440.00, 392.00, 0, 349.23, 329.63,
    233.08, 0, 293.66, 349.23, 329.63, 0, 293.66, 261.63,
    220.00, 0, 261.63, 329.63, 293.66, 0, 220.00, 0,
  ];

  const stepMs = 265; // ~113 BPM 8th-note march

  const tick = () => {
    if (!bgmEnabled || !ctx || !bgmMaster) return;
    const now = ctx.currentTime;
    const step = bgmStep % 64;
    const barIdx = Math.floor(step / 16) % 4;
    const inBar = step % 16;
    const bassFreq = bassProg[barIdx];

    // 1. Driving War Drum / Timpani (ostinato: 0, 3, 6, 8, 10, 12, 14)
    if (inBar === 0 || inBar === 8 || inBar === 12 || inBar === 14 || inBar === 6) {
      const accent = (inBar === 0 || inBar === 8) ? 1.0 : 0.6;
      const drumOsc = ctx.createOscillator();
      const drumGain = ctx.createGain();
      drumOsc.type = 'sine';
      drumOsc.frequency.setValueAtTime(inBar === 0 ? 115 : 92, now);
      drumOsc.frequency.exponentialRampToValueAtTime(36, now + 0.16);
      drumGain.gain.setValueAtTime(0.001, now);
      drumGain.gain.linearRampToValueAtTime(0.45 * accent, now + 0.012);
      drumGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
      drumOsc.connect(drumGain);
      drumGain.connect(bgmMaster);
      drumOsc.start(now);
      drumOsc.stop(now + 0.24);
    }

    // 2. Pulsing Star-Cruiser Sub-Bass (every 2 steps)
    if (inBar % 2 === 0) {
      const bOsc = ctx.createOscillator();
      const bFilter = ctx.createBiquadFilter();
      const bGain = ctx.createGain();
      bOsc.type = 'sawtooth';
      bOsc.frequency.setValueAtTime(bassFreq, now);
      bFilter.type = 'lowpass';
      bFilter.frequency.setValueAtTime(240, now);
      bFilter.frequency.exponentialRampToValueAtTime(110, now + 0.22);
      bGain.gain.setValueAtTime(0.001, now);
      bGain.gain.linearRampToValueAtTime(0.22, now + 0.02);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      bOsc.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(bgmMaster);
      bOsc.start(now);
      bOsc.stop(now + 0.26);
    }

    // 3. Imperial Brass War-Horn Chord on bar downbeat
    if (inBar === 0) {
      const chord = hornChords[barIdx];
      chord.forEach((freq, i) => {
        const hOsc = ctx.createOscillator();
        const hFilter = ctx.createBiquadFilter();
        const hGain = ctx.createGain();
        hOsc.type = 'sawtooth';
        hOsc.frequency.setValueAtTime(freq, now);
        hFilter.type = 'lowpass';
        hFilter.frequency.setValueAtTime(320, now);
        hFilter.frequency.linearRampToValueAtTime(920, now + 0.6);
        hFilter.frequency.exponentialRampToValueAtTime(380, now + 2.8);
        hGain.gain.setValueAtTime(0.001, now);
        hGain.gain.linearRampToValueAtTime(i === 0 ? 0.14 : 0.09, now + 0.35);
        hGain.gain.exponentialRampToValueAtTime(0.001, now + 3.6);
        hOsc.connect(hFilter);
        hFilter.connect(hGain);
        hGain.connect(bgmMaster);
        hOsc.start(now);
        hOsc.stop(now + 3.7);
      });
    }

    // 4. Heroic Galactic Warfare Lead Motif (every 2 steps)
    if (step % 2 === 0) {
      const note = leadNotes[(step / 2) % leadNotes.length];
      if (note > 0) {
        const lOsc = ctx.createOscillator();
        const lFilter = ctx.createBiquadFilter();
        const lGain = ctx.createGain();
        lOsc.type = 'triangle';
        lOsc.frequency.setValueAtTime(note, now);
        lFilter.type = 'lowpass';
        lFilter.frequency.setValueAtTime(1400, now);
        lGain.gain.setValueAtTime(0.001, now);
        lGain.gain.linearRampToValueAtTime(0.16, now + 0.04);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        lOsc.connect(lFilter);
        lFilter.connect(lGain);
        lGain.connect(bgmMaster);
        lOsc.start(now);
        lOsc.stop(now + 0.48);
      }
    }

    bgmStep++;
  };

  tick();
  bgmTimer = setInterval(tick, stepMs);
}

function playNotes(notes) {
  if (!sfxEnabled) return;
  const c = ensureCtx();
  if (!c) return;
  const now = c.currentTime;
  for (const n of notes) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = n.type || 'triangle';
    osc.frequency.setValueAtTime(n.f, now + (n.t || 0));
    if (n.fEnd) {
      osc.frequency.exponentialRampToValueAtTime(n.fEnd, now + (n.t || 0) + (n.d || 0.14));
    }
    g.gain.setValueAtTime(0.001, now + (n.t || 0));
    g.gain.linearRampToValueAtTime(n.vol || 0.12, now + (n.t || 0) + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, now + (n.t || 0) + (n.d || 0.14));
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now + (n.t || 0));
    osc.stop(now + (n.t || 0) + (n.d || 0.14) + 0.02);
  }
}

export function playTone(kind = 'action') {
  if (!sfxEnabled) return;
  if (kind === 'click' || kind === 'ui' || kind === 'cancel') return; // UI buttons stay silent

  switch (kind) {
    case 'colonize':
      playNotes([
        { f: 330, d: 0.12, t: 0, type: 'triangle', vol: 0.14 },
        { f: 440, d: 0.14, t: 0.07, type: 'triangle', vol: 0.15 },
        { f: 659.25, d: 0.24, t: 0.15, type: 'sine', vol: 0.16 },
      ]);
      break;
    case 'upgrade':
      playNotes([
        { f: 392, d: 0.1, t: 0, type: 'sawtooth', vol: 0.09 },
        { f: 523.25, d: 0.12, t: 0.08, type: 'triangle', vol: 0.14 },
        { f: 659.25, d: 0.14, t: 0.16, type: 'triangle', vol: 0.15 },
        { f: 783.99, d: 0.3, t: 0.24, type: 'sine', vol: 0.16 },
      ]);
      break;
    case 'research':
      playNotes([
        { f: 587.33, fEnd: 880, d: 0.18, t: 0, type: 'sine', vol: 0.13 },
        { f: 880, fEnd: 1174.66, d: 0.25, t: 0.12, type: 'triangle', vol: 0.14 },
      ]);
      break;
    case 'explore':
      playNotes([
        { f: 261.63, fEnd: 523.25, d: 0.22, t: 0, type: 'sine', vol: 0.13 },
        { f: 659.25, d: 0.22, t: 0.16, type: 'triangle', vol: 0.13 },
      ]);
      break;
    case 'trade':
    case 'nominate':
      playNotes([
        { f: 523.25, d: 0.1, t: 0, type: 'triangle', vol: 0.14 },
        { f: 659.25, d: 0.12, t: 0.08, type: 'triangle', vol: 0.14 },
        { f: 1046.5, d: 0.22, t: 0.16, type: 'sine', vol: 0.14 },
      ]);
      break;
    case 'manufacture':
      playNotes([
        { f: 150, fEnd: 240, d: 0.14, t: 0, type: 'sawtooth', vol: 0.11 },
        { f: 220, fEnd: 330, d: 0.18, t: 0.1, type: 'sawtooth', vol: 0.11 },
      ]);
      break;
    case 'war_conquer':
      playNotes([
        { f: 146.83, fEnd: 73.42, d: 0.28, t: 0, type: 'sawtooth', vol: 0.16 },
        { f: 220, fEnd: 110, d: 0.28, t: 0.14, type: 'sawtooth', vol: 0.15 },
        { f: 440, d: 0.32, t: 0.26, type: 'triangle', vol: 0.14 },
      ]);
      break;
    case 'golden_age':
      playNotes([
        { f: 523.25, d: 0.14, t: 0, type: 'triangle', vol: 0.15 },
        { f: 659.25, d: 0.14, t: 0.1, type: 'triangle', vol: 0.15 },
        { f: 783.99, d: 0.16, t: 0.2, type: 'triangle', vol: 0.16 },
        { f: 1046.5, d: 0.4, t: 0.32, type: 'sine', vol: 0.18 },
      ]);
      break;
    case 'recruit':
      playNotes([
        { f: 392, d: 0.12, t: 0, type: 'triangle', vol: 0.13 },
        { f: 587.33, d: 0.22, t: 0.09, type: 'sine', vol: 0.15 },
      ]);
      break;
    case 'victory':
      playNotes([
        { f: 523.25, d: 0.16, t: 0, type: 'triangle', vol: 0.16 },
        { f: 659.25, d: 0.16, t: 0.12, type: 'triangle', vol: 0.16 },
        { f: 783.99, d: 0.18, t: 0.24, type: 'triangle', vol: 0.16 },
        { f: 1046.5, d: 0.5, t: 0.38, type: 'sine', vol: 0.18 },
      ]);
      break;
    case 'error':
      playNotes([
        { f: 180, fEnd: 120, d: 0.16, t: 0, type: 'sawtooth', vol: 0.1 },
      ]);
      break;
    default:
      playNotes([
        { f: 440, d: 0.1, t: 0, type: 'sine', vol: 0.11 },
        { f: 554.37, d: 0.14, t: 0.07, type: 'sine', vol: 0.11 },
      ]);
      break;
  }
}

export function toggleMusic(forceState) { return toggleBgm(forceState); }
export function isMusicEnabled() { return isBgmPlaying(); }
