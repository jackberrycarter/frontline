// Frontline — Pure Web Audio 16-bit Retro Synth & Arcade SFX Engine
// Zero external audio files; unlocks cleanly on first user gesture.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.currentTrack = null;
    this.step = 0;
    this.noiseBuf = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.28;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.62;
    this.sfxGain.connect(this.masterGain);

    // Pre-generate 1.5s white noise buffer for explosions, gunshots, snare
    const sr = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, Math.floor(sr * 1.5), sr);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  setMuted(m) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.72, this.ctx.currentTime, 0.02);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  tone(freq, dur, type = 'square', vol = 0.25, dest = null, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freq), t0);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(dest || this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.3, filterFreq = 1200, filterType = 'lowpass', delay = 0) {
    if (!this.ctx || !this.noiseBuf || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(filterFreq, t0);
    flt.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreq * 0.22), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  // ---- Arcade Sound Effects ----
  sfxShoot(weapon) {
    if (!this.ctx || this.muted) return;
    switch (weapon) {
      case 'S': // Iconic punchy Spread Gun blast
        this.tone(420, 0.09, 'sawtooth', 0.24, null, 95);
        this.noise(0.075, 0.22, 2400, 'bandpass');
        break;
      case 'L': // Electric Piercing Laser
        this.tone(1320, 0.14, 'sawtooth', 0.22, null, 240);
        this.tone(880, 0.12, 'square', 0.14, null, 180);
        break;
      case 'F': // Flame plasma whoosh
        this.tone(240, 0.11, 'triangle', 0.25, null, 520);
        this.noise(0.11, 0.20, 1400, 'bandpass');
        break;
      case 'H': // Homing missile launch
        this.tone(520, 0.10, 'square', 0.16, null, 980);
        this.noise(0.10, 0.18, 3200, 'highpass');
        break;
      case 'M': // Rapid Machine Gun
        this.tone(360, 0.055, 'square', 0.18, null, 110);
        this.noise(0.04, 0.14, 2800, 'bandpass');
        break;
      default: // Standard Rifle
        this.tone(520, 0.065, 'square', 0.18, null, 140);
        this.noise(0.045, 0.13, 2200, 'bandpass');
    }
  }

  sfxJump() {
    this.tone(190, 0.11, 'square', 0.15, null, 460);
  }

  sfxHit() {
    this.tone(220, 0.05, 'square', 0.18, null, 90);
    this.noise(0.04, 0.12, 1800, 'bandpass');
  }

  sfxArmorClang() {
    this.tone(920, 0.06, 'triangle', 0.18, null, 680);
  }

  sfxExplode(big = false) {
    if (big) {
      this.noise(0.55, 0.55, 650, 'lowpass');
      this.tone(135, 0.42, 'sawtooth', 0.34, null, 28);
      this.noise(0.30, 0.35, 1600, 'bandpass', 0.08);
    } else {
      this.noise(0.24, 0.36, 950, 'lowpass');
      this.tone(160, 0.18, 'sawtooth', 0.22, null, 38);
    }
  }

  sfxBridgeBoom() {
    this.noise(0.42, 0.45, 780, 'lowpass');
    this.tone(110, 0.32, 'sawtooth', 0.28, null, 32);
  }

  sfxPowerup() {
    const notes = [64, 68, 71, 76];
    notes.forEach((n, i) => this.tone(this.midiToFreq(n), 0.10, 'square', 0.22, null, null, i * 0.055));
  }

  sfxSwap() {
    this.tone(440, 0.05, 'square', 0.14, null, 660);
  }

  sfxPlayerHit() {
    this.tone(260, 0.22, 'sawtooth', 0.30, null, 65);
    this.noise(0.18, 0.32, 900, 'lowpass');
  }

  sfxPlayerDie() {
    [55, 52, 48, 43, 38].forEach((n, i) =>
      this.tone(this.midiToFreq(n), 0.14, 'sawtooth', 0.26, null, null, i * 0.09)
    );
    this.noise(0.35, 0.35, 750, 'lowpass');
  }

  sfxKonami() {
    const notes = [64, 68, 71, 76, 79, 83, 88];
    notes.forEach((n, i) => this.tone(this.midiToFreq(n), 0.14, 'square', 0.26, null, null, i * 0.065));
  }

  sfxStageClear() {
    this.stopMusic();
    const mel = [[60,0],[64,0.12],[67,0.24],[72,0.36],[71,0.52],[72,0.68],[76,0.88]];
    mel.forEach(([n, d]) => this.tone(this.midiToFreq(n), 0.22, 'square', 0.25, null, null, d));
  }

  sfxVictory() {
    this.stopMusic();
    const mel = [60,64,67,72,71,72,74,76,79,76,72,76,84];
    mel.forEach((n, i) => this.tone(this.midiToFreq(n), 0.20, 'square', 0.24, null, null, i * 0.14));
  }

  // ---- 16-bit Driving Arcade Music Sequencer ----
  playMusic(trackName) {
    if (this.currentTrack === trackName && this.musicTimer) return;
    this.stopMusic();
    this.currentTrack = trackName;
    this.step = 0;

    const TRACKS = {
      title: {
        bpm: 138,
        lead: [64,0,67,69, 71,0,69,67, 64,0,62,64, 67,0,0,0, 69,0,71,72, 74,0,72,71, 69,67,64,62, 64,0,0,0],
        bass: [40,40,47,40, 43,43,50,43, 45,45,52,45, 47,47,54,47, 45,45,52,45, 43,43,50,43, 40,40,47,40, 40,0,47,40],
        leadType: 'square',
      },
      stage1: {
        bpm: 152,
        // Classic energetic jungle run-and-gun anthem
        lead: [64,64,67,69, 71,0,69,67, 69,71,72,71, 69,67,64,0, 67,67,71,74, 76,0,74,71, 72,71,69,67, 69,0,64,0],
        bass: [40,40,52,40, 40,40,52,43, 45,45,57,45, 43,43,55,47, 43,43,55,43, 47,47,59,47, 48,48,60,48, 45,47,40,40],
        leadType: 'sawtooth',
      },
      stage2: {
        bpm: 146,
        // Heavy industrial metal foundry groove
        lead: [57,0,60,57, 63,62,60,57, 57,0,60,62, 64,0,62,60, 65,0,64,62, 60,0,57,55, 57,60,62,64, 67,0,64,0],
        bass: [33,33,45,33, 33,33,46,33, 33,33,45,33, 36,36,48,38, 41,41,53,41, 38,38,50,38, 33,33,45,33, 40,40,38,36],
        leadType: 'sawtooth',
      },
      stage3: {
        bpm: 158,
        // Tense biomechanical alien hive synth
        lead: [62,65,68,65, 62,65,70,68, 65,68,71,68, 65,64,62,0, 74,0,73,70, 68,0,67,65, 64,65,68,70, 73,0,74,0],
        bass: [38,38,44,38, 38,38,45,38, 41,41,47,41, 39,39,45,39, 38,38,50,38, 37,37,49,37, 36,36,48,36, 37,37,38,41],
        leadType: 'square',
      },
      boss: {
        bpm: 172,
        // High-adrenaline boss shredder
        lead: [64,65,67,64, 70,69,67,65, 64,65,67,70, 72,70,69,67, 76,0,75,72, 70,0,69,67, 65,67,69,70, 72,74,76,0],
        bass: [40,40,40,46, 40,40,47,46, 40,40,40,46, 43,43,46,45, 40,40,52,40, 39,39,51,39, 38,38,50,38, 40,41,43,46],
        leadType: 'sawtooth',
      },
    };

    const tr = TRACKS[trackName];
    if (!tr) return;
    const stepMs = (60 / tr.bpm / 2) * 1000; // 8th-note steps

    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
      const i = this.step % tr.lead.length;
      const ln = tr.lead[i];
      const bn = tr.bass[i];
      const dur = stepMs / 1000 * 0.88;
      if (ln) this.tone(this.midiToFreq(ln), dur, tr.leadType, 0.20, this.musicGain);
      if (bn) this.tone(this.midiToFreq(bn), dur * 0.95, 'triangle', 0.34, this.musicGain);
      // Punchy percussion on beats
      if (i % 4 === 0) {
        this.tone(110, 0.07, 'sine', 0.28, this.musicGain, 38);
      } else if (i % 4 === 2) {
        this.noise(0.055, 0.11, 2600, 'highpass');
      } else if (i % 2 === 1) {
        this.noise(0.025, 0.045, 6000, 'highpass');
      }
      this.step++;
    }, stepMs);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.currentTrack = null;
  }
}

window.SFX = new SoundEngine();
