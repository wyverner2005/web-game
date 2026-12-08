"use strict";

/**
 * GWENT v2.0 — Medieval Fantasy Procedural Audio Engine (Web Audio API)
 * Original royalty-free tavern/battle music and sound effects.
 * Handles iOS Safari gesture unlock, seamless lookahead looping, and tab background pause.
 */
window.GwentAudio = (function () {
  const STORAGE_KEY = "gwent_audio_prefs_v2";

  const DEFAULT_PREFS = {
    bgmEnabled: true,
    bgmVolume: 0.42,
    sfxEnabled: true,
    sfxVolume: 0.72
  };

  let prefs = loadPrefs();
  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let bgmGain = null;
  let sfxGain = null;
  let noiseBuffer = null;

  let unlocked = false;
  let currentMood = "tavern"; // 'tavern' | 'battle' | 'decider' | 'none'
  let schedulerTimer = null;
  let nextStepTime = 0;
  let stepIndex = 0;
  let isPlayingBgm = false;
  let wasHiddenPaused = false;

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, DEFAULT_PREFS);
      const parsed = JSON.parse(raw);
      return {
        bgmEnabled: typeof parsed.bgmEnabled === "boolean" ? parsed.bgmEnabled : DEFAULT_PREFS.bgmEnabled,
        bgmVolume: clamp(Number(parsed.bgmVolume), 0, 1, DEFAULT_PREFS.bgmVolume),
        sfxEnabled: typeof parsed.sfxEnabled === "boolean" ? parsed.sfxEnabled : DEFAULT_PREFS.sfxEnabled,
        sfxVolume: clamp(Number(parsed.sfxVolume), 0, 1, DEFAULT_PREFS.sfxVolume)
      };
    } catch (e) {
      return Object.assign({}, DEFAULT_PREFS);
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (e) {}
  }

  function clamp(val, min, max, fallback) {
    if (!Number.isFinite(val)) return fallback;
    return Math.max(min, Math.min(max, val));
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    ctx = new AudioCtx();
    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.16;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.92;

    bgmGain = ctx.createGain();
    bgmGain.gain.value = prefs.bgmEnabled ? prefs.bgmVolume : 0;

    sfxGain = ctx.createGain();
    sfxGain.gain.value = prefs.sfxEnabled ? prefs.sfxVolume : 0;

    bgmGain.connect(compressor);
    sfxGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Pre-generate 2s white noise buffer for percussion, fire, rain, frost, smoke
    const len = ctx.sampleRate * 2;
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    return ctx;
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return false;
    if (c.state === "suspended") {
      c.resume().catch(() => {});
    }
    if (!unlocked) {
      unlocked = true;
      // Silent 1-sample buffer unlock for iOS Safari
      try {
        const b = c.createBuffer(1, 1, 22050);
        const src = c.createBufferSource();
        src.buffer = b;
        src.connect(c.destination);
        src.start(0);
      } catch (e) {}

      if (prefs.bgmEnabled && currentMood !== "none" && !isPlayingBgm) {
        startBgmLoop();
      }
    }
    return true;
  }

  function applyGains() {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (bgmGain) {
      bgmGain.gain.cancelScheduledValues(now);
      bgmGain.gain.setTargetAtTime(prefs.bgmEnabled ? prefs.bgmVolume : 0, now, 0.06);
    }
    if (sfxGain) {
      sfxGain.gain.cancelScheduledValues(now);
      sfxGain.gain.setTargetAtTime(prefs.sfxEnabled ? prefs.sfxVolume : 0, now, 0.03);
    }
  }

  // ---- Instrument Synthesizers (Medieval Lute, Bowed Strings, Bodhrán Drum) ----
  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function playLuteNote(time, midi, dur, vel = 0.25, dest = bgmGain) {
    if (!ctx || !dest) return;
    const freq = midiToFreq(midi);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc1.type = "triangle";
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = "sawtooth";
    osc2.frequency.setValueAtTime(freq * 2, time);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(3600, freq * 6.5), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(280, freq * 1.6), time + dur);
    filter.Q.value = 1.4;

    const mix2 = ctx.createGain();
    mix2.gain.value = 0.22;

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel, time + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    osc1.connect(filter);
    osc2.connect(mix2);
    mix2.connect(filter);
    filter.connect(env);
    env.connect(dest);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.04);
    osc2.stop(time + dur + 0.04);
  }

  function playStringPad(time, midi, dur, vel = 0.12, dest = bgmGain) {
    if (!ctx || !dest) return;
    const freq = midiToFreq(midi);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc1.type = "sawtooth";
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = "sawtooth";
    osc2.frequency.setValueAtTime(freq * 1.004, time); // slight warm chorus detune

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(freq * 3.2, time);
    filter.Q.value = 0.8;

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel, time + Math.min(0.28, dur * 0.35));
    env.gain.setValueAtTime(vel * 0.85, time + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0006, time + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(env);
    env.connect(dest);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.05);
    osc2.stop(time + dur + 0.05);
  }

  function playDrumHit(time, pitch = 78, vel = 0.35, accent = false, dest = bgmGain) {
    if (!ctx || !dest) return;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(pitch * (accent ? 1.35 : 1.15), time);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.52, time + 0.14);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0008, time + 0.22);

    osc.connect(env);
    env.connect(dest);
    osc.start(time);
    osc.stop(time + 0.25);

    if (noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = accent ? 1100 : 620;
      bp.Q.value = 1.2;
      const nEnv = ctx.createGain();
      nEnv.gain.setValueAtTime(vel * 0.25, time);
      nEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
      n.connect(bp);
      bp.connect(nEnv);
      nEnv.connect(dest);
      n.start(time);
      n.stop(time + 0.08);
    }
  }

  function playWarHorn(time, freq = 146.8, dur = 0.9, vel = 0.32, dest = sfxGain) {
    if (!ctx || !dest) return;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc1.type = "sawtooth";
    osc1.frequency.setValueAtTime(freq * 0.96, time);
    osc1.frequency.linearRampToValueAtTime(freq, time + 0.08);

    osc2.type = "sawtooth";
    osc2.frequency.setValueAtTime(freq * 1.5, time); // medieval fifth

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(520, time);
    filter.frequency.linearRampToValueAtTime(1450, time + 0.16);
    filter.frequency.exponentialRampToValueAtTime(680, time + dur);
    filter.Q.value = 2.2;

    const fifthGain = ctx.createGain();
    fifthGain.gain.value = 0.42;

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel, time + 0.09);
    env.gain.setValueAtTime(vel * 0.9, time + dur * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    osc1.connect(filter);
    osc2.connect(fifthGain);
    fifthGain.connect(filter);
    filter.connect(env);
    env.connect(dest);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.05);
    osc2.stop(time + dur + 0.05);
  }

  // ---- Original Medieval Compositions (D Dorian / D Aeolian) ----
  // Tavern: relaxed 16-step 6/8 feel (D Dorian: D E F G A B C)
  const TAVERN_MELODY = [
    62, 65, 69, 67, 65, 64, 62, null,
    60, 64, 67, 65, 64, 62, 60, null,
    62, 69, 72, 71, 69, 67, 65, 64,
    62, 64, 65, 64, 62, null, 57, null
  ];
  const TAVERN_BASS = [
    50, null, null, 57, null, null, 50, null,
    48, null, null, 55, null, null, 48, null,
    50, null, null, 57, null, null, 53, null,
    50, null, null, 45, null, null, 50, null
  ];

  // Battle: strategic 16-step Dorian/Aeolian pulse
  const BATTLE_MELODY = [
    62, null, 65, 67, 69, null, 67, 65,
    64, null, 62, 60, 62, null, 57, null,
    62, 65, 69, null, 70, 69, 67, 65,
    64, 67, 65, 64, 62, null, 62, null
  ];
  const BATTLE_BASS = [
    50, null, 50, null, 45, null, 50, null,
    48, null, 48, null, 50, null, 45, null,
    50, null, 53, null, 46, null, 48, null,
    45, null, 48, null, 50, null, 45, null
  ];

  // Decider: intense Round 3 war dance
  const DECIDER_MELODY = [
    62, 65, 69, 62, 70, 69, 67, 65,
    64, 67, 69, 67, 65, 64, 62, 57,
    62, 69, 74, 72, 70, 69, 67, 65,
    69, 67, 65, 64, 62, 65, 64, 62
  ];
  const DECIDER_BASS = [
    50, 50, 57, 50, 46, 46, 53, 46,
    48, 48, 55, 48, 50, 45, 50, 45,
    50, 50, 57, 50, 46, 46, 53, 46,
    45, 45, 52, 48, 50, 50, 45, 50
  ];

  function scheduleBgmStep(time, step) {
    if (!prefs.bgmEnabled || currentMood === "none") return;

    if (currentMood === "tavern") {
      const i = step % TAVERN_MELODY.length;
      const m = TAVERN_MELODY[i];
      const b = TAVERN_BASS[i];
      if (m) playLuteNote(time, m, 0.58, 0.22);
      if (b) playLuteNote(time, b, 0.85, 0.16);
      if (i % 8 === 0) {
        const root = (i === 8) ? 48 : 50;
        playStringPad(time, root, 2.2, 0.085);
        playStringPad(time, root + 7, 2.2, 0.055);
      }
      if (i % 4 === 0) {
        playDrumHit(time, 72, 0.16, i % 8 === 0);
      }
    } else if (currentMood === "battle") {
      const i = step % BATTLE_MELODY.length;
      const m = BATTLE_MELODY[i];
      const b = BATTLE_BASS[i];
      if (m) playLuteNote(time, m, 0.44, 0.24);
      if (b) playLuteNote(time, b, 0.52, 0.19);
      if (i % 8 === 0) {
        const root = (i === 8) ? 48 : (i === 16 ? 46 : 50);
        playStringPad(time, root, 1.85, 0.10);
        playStringPad(time, root + 7, 1.85, 0.065);
      }
      if (i % 2 === 0) {
        playDrumHit(time, 68, i % 4 === 0 ? 0.28 : 0.16, i % 8 === 0);
      }
    } else if (currentMood === "decider") {
      const i = step % DECIDER_MELODY.length;
      const m = DECIDER_MELODY[i];
      const b = DECIDER_BASS[i];
      if (m) playLuteNote(time, m, 0.34, 0.25);
      if (b) playLuteNote(time, b, 0.36, 0.20);
      if (i % 8 === 0) {
        const root = (i === 8) ? 48 : (i === 16 ? 46 : 50);
        playStringPad(time, root, 1.45, 0.115);
        playStringPad(time, root + 7, 1.45, 0.08);
      }
      playDrumHit(time, 64, i % 4 === 0 ? 0.34 : (i % 2 === 0 ? 0.20 : 0.11), i % 4 === 0);
    }
  }

  function getStepDuration() {
    if (currentMood === "tavern") return 0.31;
    if (currentMood === "battle") return 0.25;
    if (currentMood === "decider") return 0.195;
    return 0.3;
  }

  function startBgmLoop() {
    if (!ctx || isPlayingBgm || !prefs.bgmEnabled || currentMood === "none") return;
    isPlayingBgm = true;
    nextStepTime = ctx.currentTime + 0.06;
    schedulerTimer = setInterval(() => {
      if (!ctx || !isPlayingBgm || document.hidden) return;
      const lookahead = 0.20;
      while (nextStepTime < ctx.currentTime + lookahead) {
        scheduleBgmStep(nextStepTime, stepIndex);
        nextStepTime += getStepDuration();
        stepIndex = (stepIndex + 1) % 64;
      }
    }, 55);
  }

  function stopBgmLoop() {
    isPlayingBgm = false;
    if (schedulerTimer) {
      clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
  }

  function setMood(mood) {
    if (currentMood === mood) return;
    currentMood = mood || "none";
    stepIndex = 0;
    if (currentMood === "none" || !prefs.bgmEnabled) {
      stopBgmLoop();
      return;
    }
    if (unlocked && ctx) {
      if (!isPlayingBgm) startBgmLoop();
    }
  }

  // ---- Sound Effects Suite ----
  function playNoiseBurst(time, dur, filterType, freqStart, freqEnd, vel, q = 1) {
    if (!ctx || !noiseBuffer || !sfxGain) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, time);
    if (freqEnd && freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), time + dur);
    }
    filter.Q.value = q;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel, time + Math.min(0.03, dur * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    src.connect(filter);
    filter.connect(env);
    env.connect(sfxGain);
    src.start(time);
    src.stop(time + dur + 0.04);
  }

  function playSfx(name) {
    if (!prefs.sfxEnabled || prefs.sfxVolume <= 0) return;
    if (!unlocked) unlock();
    if (!ctx || !sfxGain) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const t = ctx.currentTime + 0.005;

    switch (name) {
      case "select":
        playLuteNote(t, 74, 0.11, 0.22, sfxGain);
        playNoiseBurst(t, 0.04, "bandpass", 1800, 1200, 0.12, 2);
        break;

      case "play":
        playDrumHit(t, 96, 0.42, true, sfxGain);
        playNoiseBurst(t, 0.09, "lowpass", 1400, 320, 0.22, 0.8);
        break;

      case "draw":
        playNoiseBurst(t, 0.14, "bandpass", 2400, 900, 0.18, 1.4);
        playLuteNote(t + 0.03, 69, 0.14, 0.14, sfxGain);
        break;

      case "shuffle":
        for (let i = 0; i < 6; i++) {
          playNoiseBurst(t + i * 0.042, 0.045, "bandpass", 2200 + i * 120, 1200, 0.16, 1.8);
        }
        break;

      case "scorch":
        playNoiseBurst(t, 0.65, "lowpass", 2600, 180, 0.52, 1.1);
        playNoiseBurst(t + 0.05, 0.5, "bandpass", 1200, 380, 0.35, 2.2);
        playDrumHit(t, 58, 0.5, true, sfxGain);
        break;

      case "frost":
        playNoiseBurst(t, 0.55, "highpass", 2600, 4200, 0.22, 1.5);
        [86, 91, 93, 98].forEach((m, idx) => {
          playLuteNote(t + idx * 0.055, m, 0.45, 0.18, sfxGain);
        });
        break;

      case "fog":
        playNoiseBurst(t, 0.72, "bandpass", 520, 260, 0.28, 2.0);
        playStringPad(t, 50, 0.75, 0.16, sfxGain);
        break;

      case "rain":
        playNoiseBurst(t, 0.75, "bandpass", 3200, 1400, 0.24, 0.8);
        // Distant thunder rumble
        playNoiseBurst(t + 0.16, 0.9, "lowpass", 190, 55, 0.48, 0.9);
        break;

      case "clear":
        [62, 66, 69, 74, 78, 81].forEach((m, idx) => {
          playLuteNote(t + idx * 0.05, m, 0.55, 0.2, sfxGain);
        });
        break;

      case "horn":
        playWarHorn(t, 146.8, 0.85, 0.36, sfxGain);
        playWarHorn(t + 0.18, 220.0, 0.72, 0.24, sfxGain);
        break;

      case "medic":
        [62, 65, 69, 74, 77].forEach((m, idx) => {
          playLuteNote(t + idx * 0.06, m, 0.5, 0.22, sfxGain);
        });
        playStringPad(t + 0.04, 62, 0.65, 0.14, sfxGain);
        break;

      case "spy":
        playNoiseBurst(t, 0.24, "bandpass", 900, 260, 0.28, 1.8);
        playLuteNote(t + 0.04, 57, 0.32, 0.24, sfxGain);
        playLuteNote(t + 0.14, 60, 0.35, 0.2, sfxGain);
        break;

      case "muster":
        playDrumHit(t, 76, 0.38, true, sfxGain);
        playDrumHit(t + 0.11, 76, 0.32, false, sfxGain);
        playDrumHit(t + 0.22, 82, 0.42, true, sfxGain);
        playWarHorn(t + 0.12, 164.8, 0.48, 0.24, sfxGain);
        break;

      case "decoy":
        playNoiseBurst(t, 0.18, "bandpass", 1600, 700, 0.24, 1.3);
        playLuteNote(t + 0.02, 67, 0.16, 0.22, sfxGain);
        playLuteNote(t + 0.1, 72, 0.18, 0.2, sfxGain);
        break;

      case "leader":
        playDrumHit(t, 56, 0.52, true, sfxGain);
        playWarHorn(t + 0.05, 130.8, 1.0, 0.38, sfxGain);
        playWarHorn(t + 0.22, 196.0, 0.85, 0.26, sfxGain);
        break;

      case "gemShatter":
        playNoiseBurst(t, 0.32, "highpass", 3400, 1200, 0.34, 1.4);
        [95, 91, 88, 83, 79].forEach((m, idx) => {
          playLuteNote(t + idx * 0.032, m, 0.22, 0.2, sfxGain);
        });
        break;

      case "roundWin":
        [62, 69, 74, 78].forEach((m, idx) => {
          playLuteNote(t + idx * 0.09, m, 0.6, 0.26, sfxGain);
        });
        playWarHorn(t + 0.08, 146.8, 0.78, 0.26, sfxGain);
        break;

      case "roundLose":
        [62, 60, 57, 53].forEach((m, idx) => {
          playLuteNote(t + idx * 0.12, m, 0.55, 0.22, sfxGain);
        });
        playStringPad(t, 50, 0.9, 0.18, sfxGain);
        break;

      case "matchWin":
        [62, 66, 69, 74, 78, 81, 86].forEach((m, idx) => {
          playLuteNote(t + idx * 0.085, m, 0.85, 0.26, sfxGain);
        });
        playWarHorn(t + 0.1, 146.8, 1.2, 0.32, sfxGain);
        playWarHorn(t + 0.35, 220.0, 1.0, 0.28, sfxGain);
        playDrumHit(t, 64, 0.45, true, sfxGain);
        playDrumHit(t + 0.32, 64, 0.48, true, sfxGain);
        break;

      case "matchLose":
        playDrumHit(t, 54, 0.45, true, sfxGain);
        playStringPad(t, 45, 1.35, 0.22, sfxGain);
        playStringPad(t + 0.15, 50, 1.2, 0.16, sfxGain);
        [62, 60, 58, 57, 50].forEach((m, idx) => {
          playLuteNote(t + idx * 0.18, m, 0.7, 0.2, sfxGain);
        });
        break;

      case "pass":
        playDrumHit(t, 110, 0.32, false, sfxGain);
        playDrumHit(t + 0.11, 88, 0.36, true, sfxGain);
        break;

      case "scoreUp":
        playLuteNote(t, 74, 0.16, 0.16, sfxGain);
        playLuteNote(t + 0.05, 81, 0.22, 0.14, sfxGain);
        break;

      case "scoreDown":
        playLuteNote(t, 62, 0.16, 0.16, sfxGain);
        playLuteNote(t + 0.06, 57, 0.22, 0.15, sfxGain);
        break;

      default:
        playLuteNote(t, 69, 0.14, 0.18, sfxGain);
        break;
    }
  }

  function updateSettings(partial) {
    if (!partial || typeof partial !== "object") return getSettings();
    if (typeof partial.bgmEnabled === "boolean") prefs.bgmEnabled = partial.bgmEnabled;
    if (partial.bgmVolume !== undefined) prefs.bgmVolume = clamp(Number(partial.bgmVolume), 0, 1, prefs.bgmVolume);
    if (typeof partial.sfxEnabled === "boolean") prefs.sfxEnabled = partial.sfxEnabled;
    if (partial.sfxVolume !== undefined) prefs.sfxVolume = clamp(Number(partial.sfxVolume), 0, 1, prefs.sfxVolume);
    savePrefs();
    applyGains();
    if (prefs.bgmEnabled && currentMood !== "none" && unlocked && !isPlayingBgm) {
      startBgmLoop();
    } else if (!prefs.bgmEnabled) {
      stopBgmLoop();
    }
    return getSettings();
  }

  function getSettings() {
    return Object.assign({}, prefs);
  }

  // Auto-unlock on first user gesture (iOS Safari requirement)
  function bindGestureUnlock() {
    const handler = () => {
      unlock();
      window.removeEventListener("pointerdown", handler, true);
      window.removeEventListener("touchstart", handler, true);
      window.removeEventListener("keydown", handler, true);
    };
    window.addEventListener("pointerdown", handler, true);
    window.addEventListener("touchstart", handler, true);
    window.addEventListener("keydown", handler, true);

    document.addEventListener("visibilitychange", () => {
      if (!ctx) return;
      if (document.hidden) {
        if (ctx.state === "running") {
          wasHiddenPaused = true;
          ctx.suspend().catch(() => {});
        }
      } else if (wasHiddenPaused) {
        wasHiddenPaused = false;
        ctx.resume().catch(() => {});
        if (isPlayingBgm) {
          nextStepTime = ctx.currentTime + 0.08;
        }
      }
    });
  }

  bindGestureUnlock();

  return {
    unlock,
    setMood,
    playSfx,
    getSettings,
    updateSettings,
    stopBgm: stopBgmLoop
  };
})();
