// audio.js — all sound is synthesized with WebAudio, no audio files.
// A tiny helper: short oscillator blips with a volume envelope. Nothing
// plays until the player first interacts, so the AudioContext is created
// lazily and resumed on demand (browsers block audio before a gesture).

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // One blip: a sine/triangle tone sliding from freqA to freqB.
  blip(freqA, freqB, seconds, type = 'sine', volume = 0.12) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  pickup() {
    this.blip(880, 1320, 0.12, 'sine', 0.12);
  }

  step() {
    this.blip(220, 180, 0.05, 'triangle', 0.03);
  }

  bump() {
    this.blip(140, 90, 0.08, 'triangle', 0.05);
  }

  wispHit() {
    this.blip(320, 70, 0.35, 'sawtooth', 0.08);
  }

  gateOpen() {
    this.blip(523, 784, 0.25, 'sine', 0.12);
    setTimeout(() => this.blip(784, 1046, 0.3, 'sine', 0.1), 120);
  }

  levelClear() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.blip(f, f, 0.18, 'sine', 0.12), i * 110);
    });
  }

  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      setTimeout(() => this.blip(f, f * 1.01, 0.28, 'sine', 0.12), i * 140);
    });
  }

  fail() {
    [392, 330, 262, 196].forEach((f, i) => {
      setTimeout(() => this.blip(f, f * 0.98, 0.25, 'triangle', 0.1), i * 150);
    });
  }
}
