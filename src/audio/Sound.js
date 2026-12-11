import { Settings } from '../core/Settings.js';

// All sound is synthesised with WebAudio, so there are no audio files to ship or license.
export class Sound {
  constructor() { this.ctx = null; this.master = null; this.noiseBuf = null; this.listener = { x: 0, z: 0 }; }
  unlock() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = Settings.data.volume ?? 0.7; this.master.connect(this.ctx.destination);
    const n = this.ctx.sampleRate * 2, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }   // brown-ish noise
    this.noiseBuf = b; this.startAmbient();
  }
  setVolume(v) { Settings.data.volume = v; Settings.save(); if (this.master) this.master.gain.value = v; }
  _gainFor(x, z) { if (x === undefined) return 1; const d = Math.hypot(x - this.listener.x, z - this.listener.z); return Math.max(0, 1 - d / 28) ** 1.5; }
  _env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  noise(t, dur, { type = 'lowpass', f0 = 800, f1 = 800, q = 0.7, peak = 0.5, attack = 0.005 }, vol = 1) {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true; src.playbackRate.value = 0.6 + Math.random() * 0.8;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); this._env(g, t, attack, peak * vol, dur); src.connect(f).connect(g).connect(this.master); src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }
  tone(t, dur, f0, f1, { type = 'sine', peak = 0.4, attack = 0.005, vib = 0, lp = 0 }, vol = 1) {
    const c = this.ctx, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); this._env(g, t, attack, peak * vol, dur); let node = o;
    if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 6 + Math.random() * 3; lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
    if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node = o.connect(f); }
    node.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  play(name, x, z, vol = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return; const v = this._gainFor(x, z) * vol; if (v < 0.02) return; const t = this.ctx.currentTime;
    switch (name) {
      case 'swing': this.noise(t, 0.2, { type: 'bandpass', f0: 500, f1: 1800, q: 1.2, peak: 0.25, attack: 0.06 }, v); break;
      case 'hit': this.noise(t, 0.16, { f0: 1400, f1: 200, peak: 0.9 }, v); this.tone(t, 0.14, 120, 45, { peak: 0.7 }, v); this.noise(t + 0.01, 0.1, { type: 'highpass', f0: 2500, f1: 1500, peak: 0.12 }, v); break;
      case 'crit': this.noise(t, 0.25, { f0: 1800, f1: 120, peak: 1 }, v); this.tone(t, 0.25, 90, 35, { peak: 0.9 }, v); this.tone(t + 0.03, 0.12, 700, 200, { type: 'square', peak: 0.08 }, v); break;
      case 'groan': { const f = 70 + Math.random() * 50; this.tone(t, 1.1, f * 1.3, f * 0.8, { type: 'sawtooth', peak: 0.16, attack: 0.25, vib: 6, lp: 420 }, v); this.noise(t, 1.0, { type: 'bandpass', f0: 300, f1: 200, q: 2, peak: 0.1, attack: 0.3 }, v); break; }
      case 'alert': { const f = 110 + Math.random() * 40; this.tone(t, 0.7, f * 2.2, f * 1.1, { type: 'sawtooth', peak: 0.3, attack: 0.05, vib: 12, lp: 900 }, v); this.noise(t, 0.6, { type: 'bandpass', f0: 900, f1: 400, q: 1.5, peak: 0.2, attack: 0.05 }, v); break; }
      case 'zdeath': this.tone(t, 0.9, 140, 40, { type: 'sawtooth', peak: 0.3, attack: 0.02, vib: 8, lp: 500 }, v); this.noise(t + 0.15, 0.3, { f0: 900, f1: 80, peak: 0.5 }, v); break;
      case 'thud': this.tone(t, 0.25, 70, 30, { peak: 0.8 }, v); this.noise(t, 0.2, { f0: 400, f1: 80, peak: 0.5 }, v); break;
      case 'hurt': this.tone(t, 0.25, 240, 110, { type: 'triangle', peak: 0.5 }, v); this.noise(t, 0.18, { f0: 1800, f1: 400, peak: 0.45 }, v); break;
      case 'zattack': this.tone(t, 0.35, 180, 90, { type: 'sawtooth', peak: 0.25, attack: 0.02, lp: 700 }, v); break;
      case 'break': this.noise(t, 0.2, { type: 'bandpass', f0: 3000, f1: 800, q: 2, peak: 0.6 }, v); this.tone(t, 0.12, 320, 90, { type: 'square', peak: 0.2 }, v); break;
      case 'shot': this.noise(t, 0.35, { f0: 6000, f1: 200, peak: 1 }, v); this.tone(t, 0.25, 160, 40, { type: 'sawtooth', peak: 0.7 }, v); break;
      case 'click': this.tone(t, 0.05, 1800, 900, { type: 'square', peak: 0.12 }, v); break;
      case 'boom': this.noise(t, 1.1, { f0: 1600, f1: 60, peak: 1 }, v); this.tone(t, 0.9, 90, 22, { peak: 1 }, v); this.noise(t + 0.2, 0.8, { f0: 400, f1: 40, peak: 0.7 }, v); break;
      case 'throw': this.noise(t, 0.15, { type: 'bandpass', f0: 400, f1: 1200, q: 1, peak: 0.2, attack: 0.05 }, v); break;
      case 'rock': this.tone(t, 0.12, 220, 70, { peak: 0.6 }, v); this.noise(t, 0.1, { f0: 2000, f1: 300, peak: 0.5 }, v); break;
      case 'pickup': this.tone(t, 0.1, 500, 800, { type: 'triangle', peak: 0.25 }, v); this.tone(t + 0.08, 0.12, 800, 1100, { type: 'triangle', peak: 0.2 }, v); break;
      case 'search': this.noise(t, 0.22, { type: 'bandpass', f0: 1200, f1: 600, q: 1.5, peak: 0.25 }, v); break;
      case 'heal': this.tone(t, 0.4, 300, 600, { type: 'sine', peak: 0.3, attack: 0.1 }, v); break;
      case 'die': this.tone(t, 1.6, 180, 35, { type: 'sine', peak: 0.7 }, v); break;
    }
  }
  startAmbient() {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; const g = c.createGain(); g.gain.value = 0.07;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.11; lg.gain.value = 0.035; lfo.connect(lg).connect(g.gain); lfo.start();   // slow wind swell
    src.connect(f).connect(g).connect(this.master); src.start();
  }
}
