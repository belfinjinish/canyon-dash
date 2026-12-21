/**
 * One background song per map, written as data and composed in code.
 *
 * A song is 16 bars of 16 steps (sixteenth notes). The chord progression,
 * drum patterns and bass rhythm are written out here; the melody is
 * composed from a seed, so each map always plays the same tune.
 *
 * Pitches are MIDI note numbers (60 = middle C). Chords are semitone
 * offsets from the song's root.
 */

export const STEPS_PER_BAR = 16;
export const BARS = 16;

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  phrygianDominant: [0, 1, 4, 5, 7, 8, 10], // the "desert western" sound
};

/**
 * Drum and bass patterns are 16-character strings, one per step:
 *   'x' plays, '.' rests; for bass, 'o' plays the chord's fifth.
 */
export const SONGS = Object.freeze({
  canyon: {
    title: 'Dust Trail',
    bpm: 104,
    swing: 0.12,
    root: 57, // A
    scale: SCALES.phrygianDominant,
    chords: [[0, 4, 7], [1, 5, 8], [0, 4, 7], [-2, 2, 5]], // A  Bb  A  G
    drums: {
      kick: 'x.......x.......',
      snare: '....x.......x...',
      hat: 'x.xxx.xxx.xxx.xx', // galloping shaker
    },
    bass: { wave: 'triangle', pattern: 'x.....o.x.....o.', cutoff: 900 },
    pad: { wave: 'triangle', cutoff: 1100, volume: 0.045 }, // warm reed-organ drone
    lead: { wave: 'triangle', octave: 1, density: 0.42, decay: 0.32, echo: 0.35, vibrato: 5 },
    arp: null,
  },
  night: {
    title: 'Neon Mile',
    bpm: 96,
    swing: 0,
    root: 50, // D
    scale: SCALES.minor,
    chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], // Dm  Bb  F  C
    drums: {
      kick: 'x...x...x...x...',
      snare: '....x.......x...',
      hat: '..x...x...x...x.',
    },
    bass: { wave: 'sawtooth', pattern: 'x.x.x.x.x.x.x.x.', cutoff: 520 },
    pad: { wave: 'sawtooth', cutoff: 900, volume: 0.05 },
    lead: { wave: 'square', octave: 1, density: 0.3, decay: 0.5, echo: 0.4, vibrato: 0 },
    arp: { wave: 'square', octave: 2, volume: 0.018 },
  },
  frost: {
    title: 'Glacier',
    bpm: 84,
    swing: 0,
    root: 52, // E
    scale: SCALES.major,
    chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], // E  B  C#m  A
    drums: {
      kick: 'x.........x.....',
      snare: '................',
      hat: '....x.......x...',
    },
    bass: { wave: 'sine', pattern: 'x.......x.......', cutoff: 600 },
    pad: { wave: 'triangle', cutoff: 1400, volume: 0.05 },
    lead: { wave: 'bell', octave: 2, density: 0.28, decay: 1.1, echo: 0.5, vibrato: 0 },
    arp: null,
  },
  coast: {
    title: 'Palm Breeze',
    bpm: 112,
    swing: 0.08,
    root: 60, // C
    scale: SCALES.major,
    chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], // C  Am  F  G
    drums: {
      kick: 'x...x...x...x...',
      snare: '....x.......x...',
      hat: '.x.x.x.x.x.x.x.x',
    },
    bass: { wave: 'triangle', pattern: 'x..x..x.x..x..o.', cutoff: 800 },
    pad: { wave: 'sine', cutoff: 2000, volume: 0.045 }, // soft breeze
    lead: { wave: 'marimba', octave: 1, density: 0.5, decay: 0.28, echo: 0.2, vibrato: 0 },
    arp: null,
    skank: { pattern: '..x...x...x...x.', volume: 0.03 }, // off-beat chord stabs
  },
});

/** Seeded random numbers (mulberry32), so a song composes the same way every time. */
function seeded(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every pitch of the song's scale across a range of MIDI notes. */
export function scaleNotes(song, low, high) {
  const notes = [];
  for (let n = low; n <= high; n++) {
    const degree = (((n - song.root) % 12) + 12) % 12;
    if (song.scale.includes(degree)) notes.push(n);
  }
  return notes;
}

/** One four-bar phrase of melody: an array of MIDI notes or null (rest/hold). */
function composePhrase(song, random) {
  const low = song.root + 12 * song.lead.octave;
  const notes = scaleNotes(song, low, low + 16);
  const steps = [];
  let index = Math.floor(notes.length / 3);

  for (let bar = 0; bar < 4; bar++) {
    const chord = song.chords[bar].map((c) => (((c % 12) + 12) % 12));
    for (let step = 0; step < STEPS_PER_BAR; step++) {
      const strong = step % 4 === 0;
      const chance = song.lead.density * (strong ? 1.7 : step % 2 === 0 ? 1 : 0.45);
      // Leave the end of each phrase a breath of space
      if (bar === 3 && step > 10) {
        steps.push(null);
        continue;
      }
      if (random() >= chance) {
        steps.push(null);
        continue;
      }
      if (strong) {
        // On the beat: the nearest chord tone
        let best = index;
        let bestDistance = Infinity;
        notes.forEach((n, i) => {
          const isChordTone = chord.includes((((n - song.root) % 12) + 12) % 12);
          const d = Math.abs(i - index);
          if (isChordTone && d < bestDistance) {
            best = i;
            bestDistance = d;
          }
        });
        index = best;
      } else {
        // Between beats: a small step up or down the scale
        const move = [-2, -1, -1, 1, 1, 2][Math.floor(random() * 6)];
        index = Math.max(0, Math.min(notes.length - 1, index + move));
      }
      steps.push(notes[index]);
    }
  }
  return steps;
}

/**
 * Composes a song: A A' B A form, 16 bars.
 * @returns {{lead: (number|null)[], bass: (number|null)[], chords: number[][]}}
 *   lead and bass have one entry per step; chords has one per bar (MIDI notes).
 */
export function composeSong(id) {
  const song = SONGS[id];
  const random = seeded(id);
  const a = composePhrase(song, random);
  const b = composePhrase(song, random);
  // A': same opening, new ending
  const a2 = [...a.slice(0, STEPS_PER_BAR * 2), ...composePhrase(song, random).slice(STEPS_PER_BAR * 2)];
  const lead = [...a, ...a2, ...b, ...a];

  const chords = [];
  const bass = [];
  for (let bar = 0; bar < BARS; bar++) {
    const chord = song.chords[bar % song.chords.length];
    chords.push(chord.map((c) => song.root + c));
    for (const ch of song.bass.pattern) {
      if (ch === 'x') bass.push(song.root - 12 + chord[0]);
      else if (ch === 'o') bass.push(song.root - 12 + chord[2]);
      else bass.push(null);
    }
  }
  return { lead, bass, chords };
}

export function midiToFreq(note) {
  return 440 * 2 ** ((note - 69) / 12);
}
