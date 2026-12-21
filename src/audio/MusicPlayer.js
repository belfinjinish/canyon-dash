/**
 * Plays the map songs from src/audio/songs.js with Web Audio synths.
 *
 * A look-ahead scheduler (the usual Web Audio pattern) queues notes a
 * little ahead of time on the audio clock, so timing stays tight even when
 * a frame is slow. Every sound is an oscillator or a burst of noise; no
 * audio files are loaded.
 *
 * Mix modes:
 *   menu   – no drums, softer: music for the title screen
 *   run    – the full band
 *   paused – the run mix, ducked
 */
import { SONGS, STEPS_PER_BAR, BARS, composeSong, midiToFreq } from './songs.js';

const LOOKAHEAD = 0.12; // seconds of notes queued ahead
const TICK_MS = 25;
const VOLUME = 0.3; // music bus level: sits under the sound effects
const MODE_LEVEL = { menu: 1.2, run: 1, paused: 0.35 }; // menu has no drums, so it needs a lift

export class MusicPlayer {
  /**
   * @param {AudioContext} ac
   * @param {AudioNode} destination
   */
  constructor(ac, destination) {
    this.ac = ac;
    this.bus = ac.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(destination);

    // Echo send for leads and bells
    this.echo = ac.createDelay(1);
    this.echoFeedback = ac.createGain();
    this.echoFeedback.gain.value = 0.32;
    this.echoOut = ac.createGain();
    this.echoOut.gain.value = 0.5;
    this.echo.connect(this.echoFeedback).connect(this.echo);
    this.echo.connect(this.echoOut).connect(this.bus);

    this.noise = this.makeNoise();
    this.songId = null;
    this.mode = 'menu';
    this.tempoScale = 1;
    this.timer = null;
    this.enabled = true;
  }

  makeNoise() {
    const length = this.ac.sampleRate;
    const buffer = this.ac.createBuffer(1, length, this.ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  /** Switches to a map's song (a short fade between songs). */
  play(id) {
    if (!SONGS[id] || id === this.songId) return;
    const start = () => {
      this.songId = id;
      this.song = SONGS[id];
      this.score = composeSong(id);
      this.step = 0;
      this.nextTime = this.ac.currentTime + 0.06;
      this.echo.delayTime.value = (60 / this.song.bpm) * 0.75; // dotted eighth
      this.fadeTo(this.level(), 0.4);
      this.timer ??= setInterval(() => this.schedule(), TICK_MS);
    };
    if (this.songId) {
      this.fadeTo(0, 0.25);
      clearTimeout(this.switching);
      this.switching = setTimeout(start, 260);
      this.songId = id; // so repeated calls during the fade are ignored
    } else {
      start();
    }
  }

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.fadeTo(this.level(), mode === 'paused' ? 0.15 : 0.6);
  }

  setEnabled(on) {
    this.enabled = on;
    this.fadeTo(this.level(), 0.3);
  }

  /** Slightly faster music as the run speeds up (1 = written tempo). */
  setTempoScale(scale) {
    this.tempoScale = scale;
  }

  level() {
    return this.enabled ? VOLUME * MODE_LEVEL[this.mode] : 0;
  }

  fadeTo(value, seconds) {
    const g = this.bus.gain;
    const now = this.ac.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(value, now + seconds);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }

  // ---------- Scheduler ----------

  schedule() {
    if (!this.song || !this.enabled) {
      if (this.song) this.nextTime = this.ac.currentTime + 0.05; // stay in sync while silent
      return;
    }
    // After a long stall (hidden tab), skip ahead instead of playing a burst of notes
    if (this.nextTime < this.ac.currentTime - 0.2) this.nextTime = this.ac.currentTime + 0.05;
    while (this.nextTime < this.ac.currentTime + LOOKAHEAD) {
      this.playStep(this.step, this.nextTime);
      const stepLength = 60 / (this.song.bpm * this.tempoScale) / 4;
      // Swing pushes every second sixteenth a little late
      const swing = this.song.swing * stepLength;
      this.nextTime += this.step % 2 === 0 ? stepLength + swing : stepLength - swing;
      this.step = (this.step + 1) % (BARS * STEPS_PER_BAR);
    }
  }

  playStep(step, t) {
    const { song, score } = this;
    const inBar = step % STEPS_PER_BAR;
    const bar = Math.floor(step / STEPS_PER_BAR);
    const chord = score.chords[bar];
    const beat = 60 / (song.bpm * this.tempoScale);
    const full = this.mode !== 'menu';

    // Drums only in a run
    if (full) {
      if (song.drums.kick[inBar] === 'x') this.kick(t);
      if (song.drums.snare[inBar] === 'x') this.snare(t);
      if (song.drums.hat[inBar] === 'x') this.hat(t, inBar % 4 === 0 ? 0.05 : 0.03);
    }

    // Pad: one long chord per bar
    if (song.pad && inBar === 0) {
      for (const n of chord) this.pad(midiToFreq(n), t, beat * 4, song.pad);
    }

    if (score.bass[step] !== null) this.bass(midiToFreq(score.bass[step]), t, beat * 0.45, song.bass, full ? 1 : 0.7);

    if (song.arp && full) {
      const n = chord[inBar % chord.length] + 12 * song.arp.octave;
      this.pluck(midiToFreq(n), t, beat * 0.22, song.arp.wave, song.arp.volume, 0);
    }

    if (song.skank && song.skank.pattern[inBar] === 'x') {
      for (const n of chord) this.pluck(midiToFreq(n + 12), t, beat * 0.18, 'triangle', song.skank.volume, 0);
    }

    const note = score.lead[step];
    if (note !== null) this.lead(midiToFreq(note), t, song.lead, full ? 1 : 0.8);
  }

  // ---------- Instruments ----------

  /** A gain envelope: quick attack, exponential decay. */
  envelope(t, peak, attack, length) {
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + length);
    return g;
  }

  osc(type, freq, t, length) {
    const o = this.ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.start(t);
    o.stop(t + length + 0.05);
    return o;
  }

  kick(t) {
    const o = this.osc('sine', 120, t, 0.3);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    o.connect(this.envelope(t, 0.34, 0.004, 0.28)).connect(this.bus);
  }

  noiseHit(t, filterType, freq, peak, length) {
    const src = this.ac.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ac.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    src.connect(filter).connect(this.envelope(t, peak, 0.002, length)).connect(this.bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + length + 0.05);
  }

  snare(t) {
    this.noiseHit(t, 'bandpass', 1800, 0.18, 0.16);
    this.osc('triangle', 190, t, 0.08).connect(this.envelope(t, 0.08, 0.002, 0.08)).connect(this.bus);
  }

  hat(t, peak) {
    this.noiseHit(t, 'highpass', 7000, peak, 0.04);
  }

  bass(freq, t, length, def, gain) {
    const filter = this.ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = def.cutoff;
    this.osc(def.wave, freq, t, length).connect(filter).connect(this.envelope(t, 0.16 * gain, 0.01, length)).connect(this.bus);
  }

  pad(freq, t, length, def) {
    const filter = this.ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = def.cutoff;
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(def.volume, t + length * 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + length);
    filter.connect(g).connect(this.bus);
    for (const detune of [-7, 7]) {
      const o = this.osc(def.wave, freq, t, length);
      o.detune.value = detune;
      o.connect(filter);
    }
  }

  pluck(freq, t, length, wave, volume, echo) {
    const env = this.envelope(t, volume, 0.004, length);
    this.osc(wave, freq, t, length).connect(env).connect(this.bus);
    if (echo) env.connect(this.sendTo(echo));
  }

  sendTo(amount) {
    const send = this.ac.createGain();
    send.gain.value = amount;
    send.connect(this.echo);
    return send;
  }

  lead(freq, t, def, gain) {
    const volume = 0.07 * gain;
    if (def.wave === 'bell') {
      // Sine plus an inharmonic partial: a soft glass bell
      const env = this.envelope(t, volume, 0.003, def.decay);
      this.osc('sine', freq, t, def.decay).connect(env);
      const shimmer = this.envelope(t, volume * 0.35, 0.002, def.decay * 0.4);
      this.osc('sine', freq * 2.76, t, def.decay).connect(shimmer).connect(this.bus);
      env.connect(this.bus);
      env.connect(this.sendTo(def.echo));
      return;
    }
    if (def.wave === 'marimba') {
      // Short sine with a quick octave "knock" on the attack
      const env = this.envelope(t, volume * 1.2, 0.002, def.decay);
      this.osc('sine', freq, t, def.decay).connect(env).connect(this.bus);
      const knock = this.envelope(t, volume * 0.5, 0.001, 0.04);
      this.osc('sine', freq * 4, t, 0.05).connect(knock).connect(this.bus);
      env.connect(this.sendTo(def.echo));
      return;
    }
    const filter = this.ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2600;
    const env = this.envelope(t, volume * (def.wave === 'square' ? 0.55 : 1), 0.01, def.decay);
    const o = this.osc(def.wave, freq, t, def.decay);
    if (def.vibrato) {
      const lfo = this.osc('sine', def.vibrato, t, def.decay);
      const depth = this.ac.createGain();
      depth.gain.value = freq * 0.008;
      lfo.connect(depth).connect(o.frequency);
    }
    o.connect(filter).connect(env).connect(this.bus);
    env.connect(this.sendTo(def.echo));
  }
}
