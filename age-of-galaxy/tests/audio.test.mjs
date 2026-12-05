import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
class Player extends EventTarget {
  paused = true;
  ended = false;
  error = null;
  volume = 1;
  failure = null;
  async play() {
    if (this.failure) throw this.failure;
    this.paused = false;
    this.dispatchEvent(new Event('playing'));
  }
  pause() {
    this.paused = true;
    this.dispatchEvent(new Event('pause'));
  }
}
const player = new Player();
globalThis.document = { getElementById: id => id === 'galaxy-bgm' ? player : null };
const source = await readFile(new URL('../js/audio.js', import.meta.url), 'utf8');
const audio = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const states = [];
audio.onMusicStateChange(value => states.push(value));
assert.equal(audio.isMusicEnabled(), false, 'no autoplay');
assert.equal(await audio.toggleMusic(), true);
assert.equal(player.volume, 0.65);
audio.setSoundEnabled(false);
assert.equal(audio.isMusicEnabled(), true, 'SFX mute leaves music playing');
assert.equal(await audio.toggleMusic(), false);
player.failure = Object.assign(new Error('blocked'), { name: 'NotAllowedError' });
await assert.rejects(audio.toggleMusic(), /再點一次/);
assert.equal(audio.isMusicEnabled(), false, 'failed playback never reports enabled');
player.failure = new Error('network');
await assert.rejects(audio.toggleMusic(), /載入失敗/);
player.failure = null;
assert.equal(await audio.toggleMusic(), true, 'can retry after failure');
player.pause();
assert.equal(audio.isMusicEnabled(), false, 'system pause updates actual state');
assert.equal(states.at(-1), false);
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
assert.match(html, /<audio[^>]*loop[^>]*preload="none"[^>]*src="audio\/legionnaire.mp3"/);
assert.match(html, /creativecommons.org\/licenses\/by\/4.0/);
console.log('PASS: music start/stop, actual playback state, blocked/network retry, SFX isolation, system pause, loop and credits');
