/* =========================================================================
   HERO CLASH — js/audio.js
   Web Audio API procedural SFX & 123 BPM synthwave combat music engine.
   No external audio files required — works 100% offline.
   ========================================================================= */
"use strict";

/* =========================================================================
   4. WEB AUDIO API SOUND & PROCEDURAL MUSIC ENGINE
   ========================================================================= */
const Sound = {
  ctx: null,
  enabled: true,
  adMuted: false,
  musicTimer: null,
  musicStep: 0,
  masterGain: null,
  musicGain: null,
  inCombatMusic: false,

  init() {
    this.enabled = Storage.data.soundEnabled;
  },

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isAudible() ? 0.72 : 0;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.20;
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicTimer) this.startMusicLoop();
  },

  isAudible() {
    return this.enabled && !this.adMuted;
  },

  updateGain() {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.isAudible() ? 0.72 : 0, this.ctx.currentTime, 0.03);
    }
  },

  setEnabled(val) {
    this.enabled = Boolean(val);
    Storage.data.soundEnabled = this.enabled;
    Storage.save();
    this.updateGain();
    UI.syncSoundLabels();
  },

  setAdMute(muted) {
    this.adMuted = muted;
    this.updateGain();
  },

  setCombatMusic(active) {
    this.inCombatMusic = active;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(active ? 0.24 : 0.11, this.ctx.currentTime, 0.25);
    }
  },

  noiseBuffer: null,
  getNoise() {
    if (!this.ctx) return null;
    if (!this.noiseBuffer) {
      const len = this.ctx.sampleRate * 0.4;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    return this.noiseBuffer;
  },

  playTone(freq, endFreq, dur, type = 'sine', vol = 0.25, delay = 0) {
    if (!this.ctx || !this.isAudible()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t + dur);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },

  playNoise(dur, filterFreq, vol = 0.25, filterType = 'bandpass', delay = 0) {
    if (!this.ctx || !this.isAudible()) return;
    const buf = this.getNoise();
    if (!buf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + dur + 0.02);
  },

  punch() {
    this.playTone(170, 52, 0.11, 'triangle', 0.34);
    this.playNoise(0.08, 1200, 0.26, 'bandpass');
  },
  kick() {
    this.playTone(140, 38, 0.16, 'sawtooth', 0.28);
    this.playTone(210, 62, 0.14, 'triangle', 0.24);
    this.playNoise(0.11, 880, 0.30, 'lowpass');
  },
  crit() {
    this.playTone(580, 110, 0.22, 'sawtooth', 0.22);
    this.playTone(880, 1320, 0.15, 'triangle', 0.20, 0.02);
    this.playNoise(0.16, 2200, 0.30, 'bandpass');
  },
  block() {
    this.playTone(520, 310, 0.09, 'square', 0.16);
    this.playNoise(0.07, 2600, 0.18, 'highpass');
  },
  jump() {
    this.playTone(180, 420, 0.14, 'sine', 0.18);
    this.playNoise(0.09, 1400, 0.08, 'highpass');
  },
  special(heroId) {
    if (heroId === 'volt') {
      this.playTone(220, 960, 0.28, 'sawtooth', 0.24);
      this.playNoise(0.32, 3200, 0.28, 'bandpass', 0.06);
      this.playTone(110, 45, 0.35, 'triangle', 0.30, 0.10);
    } else {
      this.playTone(160, 58, 0.36, 'sawtooth', 0.28);
      this.playTone(320, 72, 0.28, 'square', 0.14, 0.05);
      this.playNoise(0.34, 650, 0.28, 'lowpass', 0.04);
    }
  },
  ko() {
    this.playTone(130, 36, 0.55, 'sawtooth', 0.34);
    this.playTone(260, 60, 0.45, 'triangle', 0.26, 0.04);
    this.playNoise(0.40, 1100, 0.30, 'lowpass');
  },
  victory() {
    const notes = [392, 494, 587, 784];
    notes.forEach((n, i) => this.playTone(n, n, 0.28, 'triangle', 0.22, i * 0.11));
    this.playTone(784, 784, 0.55, 'sawtooth', 0.10, 0.44);
  },
  defeat() {
    const notes = [311, 277, 233, 185];
    notes.forEach((n, i) => this.playTone(n, n * 0.96, 0.34, 'sawtooth', 0.16, i * 0.15));
  },
  click() {
    this.playTone(540, 660, 0.05, 'triangle', 0.12);
  },

  startMusicLoop() {
    const bassNotes = [55, 55, 65.4, 55, 73.4, 65.4, 49, 49];
    const leadNotes = [220, 0, 261.6, 293.7, 329.6, 0, 293.7, 246.9, 220, 0, 261.6, 329.6, 392, 349.2, 329.6, 261.6];
    this.musicTimer = setInterval(() => {
      if (!this.ctx || !this.isAudible() || Game.paused) return;
      const t = this.ctx.currentTime;
      const step = this.musicStep++;
      const bFreq = bassNotes[Math.floor(step / 2) % bassNotes.length];

      // Subtle driving bass on 8th notes
      if (step % 2 === 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(this.inCombatMusic ? 480 : 280, t);
        osc.frequency.setValueAtTime(bFreq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
        osc.connect(f);
        f.connect(g);
        g.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + 0.22);
      }

      // Kick pulse on quarter beats in combat
      if (this.inCombatMusic && step % 4 === 0) {
        const k = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        k.type = 'sine';
        k.frequency.setValueAtTime(115, t);
        k.frequency.exponentialRampToValueAtTime(42, t + 0.09);
        kg.gain.setValueAtTime(0.32, t);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        k.connect(kg);
        kg.connect(this.musicGain);
        k.start(t);
        k.stop(t + 0.12);
      }

      // Lead arpeggio shimmer
      const lFreq = leadNotes[step % leadNotes.length];
      if (lFreq > 0 && (this.inCombatMusic || step % 4 === 0)) {
        const l = this.ctx.createOscillator();
        const lg = this.ctx.createGain();
        l.type = 'triangle';
        l.frequency.setValueAtTime(lFreq, t);
        lg.gain.setValueAtTime(0.001, t);
        lg.gain.linearRampToValueAtTime(this.inCombatMusic ? 0.12 : 0.07, t + 0.01);
        lg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        l.connect(lg);
        lg.connect(this.musicGain);
        l.start(t);
        l.stop(t + 0.17);
      }
    }, 122); // ~123 BPM crisp arcade pulse
  }
};
