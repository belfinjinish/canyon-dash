import { describe, expect, it } from 'vitest';
import { SONGS, BARS, STEPS_PER_BAR, composeSong, scaleNotes, midiToFreq } from '../src/audio/songs.js';
import { MAPS } from '../src/maps.js';

const PATTERN = /^[x.o]{16}$/;

describe('map songs', () => {
  it('every map has a song', () => {
    for (const map of MAPS) expect(SONGS[map.id]).toBeDefined();
  });

  it('patterns are 16 steps and chords cover the four-bar loop', () => {
    for (const song of Object.values(SONGS)) {
      for (const p of Object.values(song.drums)) expect(p).toMatch(PATTERN);
      expect(song.bass.pattern).toMatch(PATTERN);
      expect(song.chords).toHaveLength(4);
    }
  });

  it('composes the same 16-bar tune every time', () => {
    for (const id of Object.keys(SONGS)) {
      const a = composeSong(id);
      expect(a).toEqual(composeSong(id));
      expect(a.lead).toHaveLength(BARS * STEPS_PER_BAR);
      expect(a.bass).toHaveLength(BARS * STEPS_PER_BAR);
      expect(a.chords).toHaveLength(BARS);
    }
  });

  it('melodies stay in key and in a singable range', () => {
    for (const [id, song] of Object.entries(SONGS)) {
      const { lead } = composeSong(id);
      const notes = lead.filter((n) => n !== null);
      const inKey = new Set(scaleNotes(song, 0, 127));
      expect(notes.length).toBeGreaterThan(40); // not too sparse
      for (const n of notes) expect(inKey.has(n)).toBe(true);
      expect(Math.max(...notes) - Math.min(...notes)).toBeLessThanOrEqual(16);
    }
  });

  it('songs differ from each other', () => {
    const tunes = Object.keys(SONGS).map((id) => composeSong(id).lead.join());
    expect(new Set(tunes).size).toBe(tunes.length);
  });

  it('converts MIDI notes to pitch', () => {
    expect(midiToFreq(69)).toBe(440);
    expect(midiToFreq(81)).toBeCloseTo(880);
  });
});

describe('audio settings', () => {
  it('default to on and survive a round trip', async () => {
    const store = new Map();
    globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
    const { loadAudioSettings, saveAudioSettings } = await import('../src/core/storage.js');
    expect(loadAudioSettings()).toEqual({ music: true, sound: true });
    saveAudioSettings({ music: false, sound: true });
    expect(loadAudioSettings()).toEqual({ music: false, sound: true });
    store.set('canyonDashAudio', '{bad json');
    expect(loadAudioSettings()).toEqual({ music: true, sound: true });
    delete globalThis.localStorage;
  });
});
