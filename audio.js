/**
 * Procedural audio for Gingerbread Village.
 * Everything is synthesised in the browser: no samples, no downloads, no autoplay.
 *
 * Mix calibration (measured at master with AnalyserNode RMS, master gain 0.8):
 *   ambient bed  avg 0.014 | house select peak 0.19 | star pickup peak 0.26
 *   lamp note    peak 0.29 | Jingle Bells celebration peak 0.29 (sustained)
 * Keep new sounds in that band: ambient under 0.03 peak, SFX 0.18-0.30 peak.
 */

const CHORDS = [
  [146.83, 220.0, 293.66, 349.23],
  [123.47, 185.0, 246.94, 293.66],
  [98.0, 146.83, 196.0, 246.94],
  [110.0, 164.81, 220.0, 277.18]
];

const BELLS = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];

/**
 * "Jingle Bells" (James Lord Pierpont, 1857) is public domain.
 * Semitone offset from C4 + length in beats.
 */
const CAROL = [
  [4, 1], [4, 1], [4, 2],
  [4, 1], [4, 1], [4, 2],
  [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 4],
  [5, 1], [5, 1], [5, 1.5], [5, 0.5],
  [5, 1], [4, 1], [4, 1], [4, 0.5], [4, 0.5],
  [4, 1], [2, 1], [2, 1], [4, 1],
  [2, 2], [7, 2]
];
const CAROL_BEAT = 0.36;

export class VillageAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.chordIndex = 0;
    this.nextBell = 0;
    this.nextChord = 0;
    this.nextCarol = 0;
    this.timer = null;
    this.voices = [];
    this.noiseBuffer = null;
  }

  ensure() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();

    this.master = this.ctx.createGain();
    this.master.gain.value = 0;

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -6;
    comp.ratio.value = 3;

    this.master.connect(comp).connect(this.ctx.destination);

    this.noiseBuffer = this.makeNoise(2.5);
    this.startBeds();
    this.nextBell = this.ctx.currentTime + 3.0;
    this.nextCarol = this.ctx.currentTime + 4.0;
    this.nextChord = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 200);
  }

  makeNoise(seconds) {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.floor(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    return buffer;
  }

  startBeds() {
    const ctx = this.ctx;

    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "lowpass";
    windFilter.frequency.value = 320;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.05;
    wind.connect(windFilter).connect(windGain).connect(this.master);
    wind.start();

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(windGain.gain);
    lfo.start();

    const water = ctx.createBufferSource();
    water.buffer = this.noiseBuffer;
    water.loop = true;
    water.playbackRate.value = 1.4;
    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = "bandpass";
    waterFilter.frequency.value = 820;
    waterFilter.Q.value = 0.7;
    const waterGain = ctx.createGain();
    waterGain.gain.value = 0.02;
    water.connect(waterFilter).connect(waterGain).connect(this.master);
    water.start();
  }

  chordAt(index, when, duration) {
    const ctx = this.ctx;
    const notes = CHORDS[index % CHORDS.length];
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(0.015, when + duration * 0.35);
    gain.gain.linearRampToValueAtTime(0, when + duration);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(700, when);
    filter.frequency.linearRampToValueAtTime(1300, when + duration * 0.5);

    gain.connect(filter).connect(this.master);

    const oscs = [];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? "sine" : "triangle";
      osc.frequency.value = freq;
      osc.detune.value = (i - 1.5) * 4;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.5 : 0.28;
      osc.connect(g).connect(gain);
      osc.start(when);
      osc.stop(when + duration + 0.2);
      oscs.push(osc);
    });
    this.voices.push({ gain, oscs });
  }

  bell(when, freq, velocity = 0.5) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(0.55 * velocity, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 1.6);

    const delay = ctx.createDelay(0.6);
    delay.delayTime.value = 0.24;
    const fb = ctx.createGain();
    fb.gain.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;

    osc.connect(gain);
    gain.connect(this.master);
    gain.connect(delay);
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(this.master);

    osc.start(when);
    osc.stop(when + 1.8);
  }

  /* Full, clear note voice for the carol lamps: louder than a background bell. */
  note(freq, velocity = 1) {
    const ctx = this.ctx;
    const when = ctx.currentTime + 0.01;
    const voices = [
      [1, 0.62, "triangle"],
      [2, 0.24, "sine"],
      [0.5, 0.18, "sine"],
    ];
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.18;
    const fb = ctx.createGain();
    fb.gain.value = 0.2;
    const wet = ctx.createGain();
    wet.gain.value = 0.28;
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(this.master);

    for (const [mult, level, type] of voices) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq * mult;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(level * velocity, when + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 1.05);
      osc.connect(gain);
      gain.connect(this.master);
      gain.connect(delay);
      osc.start(when);
      osc.stop(when + 1.15);
    }
  }

  /* Short bright noise shimmer layered over bells. */
  sparkle(when, duration = 0.12, volume = 0.4) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 1.6;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(3500, when);
    filter.frequency.exponentialRampToValueAtTime(7000, when + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(0.45 * volume, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(when);
    src.stop(when + duration + 0.05);
  }

  schedule() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    if (now >= this.nextChord) {
      this.chordAt(this.chordIndex, this.nextChord, 13);
      this.chordIndex++;
      this.nextChord += 12;
      this.voices = this.voices.filter((v) => v.gain.gain.value > 0.0001 || v.oscs[0].context.currentTime < this.nextChord);
    }

    if (now >= this.nextCarol) {
      const total = this.playCarol(this.nextCarol, 0.15);
      this.nextCarol += total + 7 + Math.random() * 4;
    }

    if (now >= this.nextBell) {
      const freq = BELLS[Math.floor(Math.random() * BELLS.length)];
      this.bell(this.nextBell, freq, 0.08 + Math.random() * 0.08);
      this.nextBell += 3.2 + Math.random() * 4.5;
    }
  }

  /** Soft music-box bells playing a public-domain carol. Returns its length in seconds. */
  playCarol(when, gainScale = 1) {
    const ctx = this.ctx;
    let t = when;

    for (const [semi, beats] of CAROL) {
      const dur = beats * CAROL_BEAT;
      if (semi !== null) {
        const freq = 261.63 * Math.pow(2, semi / 12);

        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = freq;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.075 * gainScale, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.45, dur * 1.6));

        const delay = ctx.createDelay(0.5);
        delay.delayTime.value = 0.26;
        const fb = ctx.createGain();
        fb.gain.value = 0.3;
        const wet = ctx.createGain();
        wet.gain.value = 0.3;

        osc.connect(gain);
        gain.connect(this.master);
        gain.connect(delay);
        delay.connect(fb).connect(delay);
        delay.connect(wet).connect(this.master);

        osc.start(t);
        osc.stop(t + Math.max(0.5, dur * 1.8));
      }
      t += dur;
    }

    return t - when;
  }

  async enable() {
    this.ensure();
    if (!this.ctx) return false;
    if (this.ctx.state === "suspended") await this.ctx.resume();
    this.enabled = true;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setValueAtTime(this.master.gain.value, this.ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(0.8, this.ctx.currentTime + 1.4);
    return true;
  }

  disable() {
    this.enabled = false;
    if (!this.ctx) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setValueAtTime(this.master.gain.value, this.ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.5);
  }

  async unlock() {
    if (this.enabled) return this.enable();
    return false;
  }

  async toggle() {
    if (this.enabled) {
      this.disable();
      return false;
    }
    return this.enable();
  }

  sfx(name) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime + 0.01;

    if (name === "select") {
      this.bell(now, 880, 0.9);
      this.bell(now + 0.09, 1174.66, 0.7);
      return;
    }

    if (name === "star") {
      this.bell(now, 880, 0.9);
      this.bell(now + 0.07, 1108.73, 0.9);
      this.bell(now + 0.14, 1318.51, 0.95);
      this.bell(now + 0.21, 1760, 0.85);
      this.sparkle(now, 0.16, 0.7);
      return;
    }

    if (name === "sparkle") {
      this.sparkle(now, 0.07, 0.32);
      return;
    }

    if (name === "miss") {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.14);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(gain).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.2);
      return;
    }

    if (name === "ui") {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.09);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(gain).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.16);
      return;
    }

    if (name === "snow") {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1800, now);
      filter.frequency.exponentialRampToValueAtTime(300, now + 0.5);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      src.connect(filter).connect(gain).connect(this.master);
      src.start(now);
      src.stop(now + 0.6);
    }
  }
}
