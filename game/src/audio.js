// audio.js — every sound in Lanternroads is synthesized with WebAudio:
// lantern chimes, footsteps, engine hum, wind and a slow ambient pad.
// No audio files, no network requests.

export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.padTimer = 0;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startWind();
    this.startEngine();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noiseBurst(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
  }

  startWind() {
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.98 + white * 0.02;
      data[i] = last * 3.2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.045;
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    this.windGain = gain;
  }

  startEngine() {
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 52;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }

  setEngine(speedRatio, driving) {
    if (!this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(driving ? 0.035 + speedRatio * 0.05 : 0, t, 0.12);
    this.engineOsc.frequency.setTargetAtTime(52 + speedRatio * 118, t, 0.1);
    if (this.windGain) this.windGain.gain.setTargetAtTime(0.04 + speedRatio * 0.05, t, 0.3);
  }

  footstep() { this.noiseBurst(0.07, 0.05, 700); }
  shard() { this.tone(1180, 0.22, 'sine', 0.12); this.tone(1760, 0.3, 'sine', 0.08, null, 0.06); }
  beaconLit() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.7, 'triangle', 0.14, null, i * 0.11));
    this.noiseBurst(0.5, 0.05, 2400);
  }
  taskDone() {
    [659, 784, 988].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.15, null, i * 0.1));
  }
  taskTaken() { this.tone(440, 0.18, 'triangle', 0.12); this.tone(660, 0.24, 'triangle', 0.12, null, 0.09); }
  door() { this.noiseBurst(0.12, 0.14, 900); this.tone(180, 0.12, 'square', 0.05, 120); }
  horn() { this.tone(392, 0.32, 'square', 0.07); this.tone(494, 0.32, 'square', 0.06); }
  splash() { this.noiseBurst(0.2, 0.08, 1400); }
  bump() { this.noiseBurst(0.14, 0.16, 500); this.tone(90, 0.18, 'sine', 0.14, 55); }

  // A slow two-note pad that drifts with the time of day.
  ambientTick(dt, daylight) {
    if (!this.ctx || this.muted) return;
    this.padTimer -= dt;
    if (this.padTimer > 0) return;
    this.padTimer = 7;
    const base = daylight > 0.5 ? 261.6 : 220;
    this.tone(base, 6.5, 'sine', 0.028);
    this.tone(base * 1.5, 6.5, 'sine', 0.02, null, 0.4);
    this.tone(base * 2, 5.5, 'triangle', 0.012, null, 1.1);
  }
}
