/**
 * All game audio: synthesized sound effects plus the background music
 * (see src/audio/MusicPlayer.js). Music and sound effects have separate
 * on/off switches. No audio files are used.
 *
 * Browsers only allow audio after a user gesture, so the AudioContext is
 * created by unlock(), which the game calls on the first tap or key press.
 */
import { MusicPlayer } from '../audio/MusicPlayer.js';

export class AudioManager {
  /** @param {{music?: boolean, sound?: boolean}} settings */
  constructor({ music = true, sound = true } = {}) {
    this.context = null;
    this.musicOn = music;
    this.soundOn = sound;
    this.music = null;
    this.songId = null;
    this.mode = 'menu';
  }

  /** Creates (or resumes) the audio context. Safe to call repeatedly. */
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended' && !document.hidden) this.context.resume().catch(() => {});
      return;
    }
    try {
      this.context = new (window.AudioContext || window.webkitAudioContext)();
      this.sfx = this.context.createGain();
      this.sfx.gain.value = 1.6; // effects sit on top of the music
      this.sfx.connect(this.context.destination);
      this.music = new MusicPlayer(this.context, this.context.destination);
      this.music.setEnabled(this.musicOn);
      this.music.setMode(this.mode);
      if (this.songId) this.music.play(this.songId);
    } catch {
      // Audio unavailable (blocked or unsupported): the game works silently.
      this.context = null;
    }
  }

  get settings() {
    return { music: this.musicOn, sound: this.soundOn };
  }

  setMusic(on) {
    this.musicOn = on;
    this.music?.setEnabled(on);
  }

  setSound(on) {
    this.soundOn = on;
  }

  /** The map's song; starts once audio is unlocked. */
  playSong(id) {
    this.songId = id;
    this.music?.play(id);
  }

  /** 'menu', 'run' or 'paused' */
  setMusicMode(mode) {
    this.mode = mode;
    this.music?.setMode(mode);
  }

  setTempo(scale) {
    this.music?.setTempoScale(scale);
  }

  /** Silence everything while the tab is hidden. */
  setHidden(hidden) {
    if (!this.context) return;
    if (hidden) this.context.suspend().catch(() => {});
    else this.context.resume().catch(() => {});
  }

  tone(freq, duration, type = 'square', volume = 0.05, slideTo) {
    if (!this.soundOn) return;
    this.unlock();
    if (!this.context) return;
    try {
      const ac = this.context;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const now = ac.currentTime;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain).connect(this.sfx);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Ignore: a missed sound effect is harmless.
    }
  }

  start() { this.tone(440, 0.12, 'triangle', 0.05, 880); }
  lane() { this.tone(520, 0.06, 'triangle', 0.04); }
  jump() { this.tone(300, 0.18, 'square', 0.04, 700); }
  slide() { this.tone(200, 0.15, 'triangle', 0.05, 90); }
  gem(count) { this.tone(880 + (count % 5) * 110, 0.09, 'triangle', 0.04); }
  crash() { this.tone(180, 0.5, 'sawtooth', 0.07, 40); }
  closeCall() { this.tone(900, 0.22, 'sine', 0.05, 300); }

  /** Bright four-note rise when a power-up is collected. */
  powerUp() {
    [0, 5, 9, 12].forEach((step, i) => {
      setTimeout(() => this.tone(660 * 2 ** (step / 12), 0.1, 'sine', 0.05), i * 55);
    });
  }

  /** Major chord, then a high note: a mission is done. */
  mission() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.tone(f, i === 3 ? 0.35 : 0.14, 'triangle', 0.06), i * 90);
    });
  }

  /** Two-tone horn from an oncoming truck. */
  horn() {
    this.tone(233, 0.45, 'square', 0.035);
    this.tone(294, 0.45, 'square', 0.03);
  }

  /** Glassy skid on ice. */
  skid() {
    this.tone(1800, 0.3, 'sine', 0.03, 900);
  }

  /** Rising sweep and a bright chord: back in the run. */
  revive() {
    this.tone(220, 0.5, 'triangle', 0.05, 880);
    [659, 880, 1319].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.25, 'sine', 0.045), 300 + i * 70);
    });
  }

  shieldBreak() { this.tone(700, 0.35, 'sawtooth', 0.05, 120); }
  powerEnd() { this.tone(500, 0.18, 'triangle', 0.035, 250); }

  /** Rising arpeggio; higher for bigger multipliers. */
  comboUp(level) {
    const base = 440 + level * 60;
    [0, 4, 7].forEach((step, i) => {
      setTimeout(() => this.tone(base * 2 ** (step / 12), 0.12, 'triangle', 0.05), i * 70);
    });
  }
}
