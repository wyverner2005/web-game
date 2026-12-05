/** Local orchestral background music and Web Audio game effects. */
let ctx = null;
let sfxEnabled = true;
let music = null;
let musicRequest = 0;
let musicListener = () => {};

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

// Keep music on the HTML media pipeline: iPhone playback does not depend on
// a resumed Web Audio context. No automatic playback before a user gesture.
function ensureMusic() {
  if (music) return music;
  music = document.getElementById('galaxy-bgm');
  if (!music) throw new Error('找不到背景音樂播放器，請重新整理頁面');
  music.volume = 0.65;
  for (const event of ['playing', 'pause', 'ended', 'error']) {
    music.addEventListener(event, () => musicListener(isBgmPlaying()));
  }
  return music;
}

export function onMusicStateChange(listener) {
  musicListener = listener;
}

export function isBgmPlaying() {
  return Boolean(music && !music.paused && !music.ended && !music.error);
}

export async function toggleBgm(forceState) {
  const player = ensureMusic();
  const next = typeof forceState === 'boolean' ? forceState : !isBgmPlaying();
  const request = ++musicRequest;
  if (!next) {
    player.pause();
    return false;
  }
  try {
    // Call play synchronously within the click gesture, then confirm success.
    await player.play();
    return request === musicRequest && isBgmPlaying();
  } catch (error) {
    if (request !== musicRequest) return isBgmPlaying();
    player.pause();
    if (error.name === 'NotAllowedError') {
      throw new Error('瀏覽器尚未允許播放，請再點一次音樂按鈕');
    }
    throw new Error('音樂載入失敗，請確認網路後再點一次音樂按鈕');
  }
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
