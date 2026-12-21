import { Modes, SongDef } from "./Composer";


/**
 * One soundtrack for the home screen and one for each game, keyed by game id.
 * Edit a song here to change how it sounds, see `SongDef` for what each setting does.
 */
export const Songs: Record<string, SongDef> = {
  // Bright and bouncy, the "attract mode" tune
  home: {
    bpm: 126, bars: 8, seed: 11, root: 60, mode: Modes.major, chords: [0, 4, 5, 3],
    lead: { wave: 'pulse25', vol: 0.26, octave: 1, density: 0.6 },
    arp: { wave: 'pulse12', vol: 0.09, octave: 0, pattern: 'broken' },
    bass: { wave: 'triangle', vol: 0.4, octave: 0, pattern: 'rootFifth' },
    drums: { pattern: 'rock', vol: 0.3 },
  },

  'tic-tac-toe': {
    bpm: 112, bars: 8, seed: 21, root: 62, mode: Modes.major, chords: [0, 3, 4, 0],
    lead: { wave: 'pulse50', vol: 0.2, octave: 1, density: 0.5 },
    bass: { wave: 'triangle', vol: 0.4, octave: 0, pattern: 'offbeat' },
    drums: { pattern: 'half', vol: 0.25 },
  },

  'four-in-a-row': {
    bpm: 118, bars: 8, seed: 31, root: 55, mode: Modes.mixolydian, chords: [0, 0, 3, 4],
    swing: 0.18,
    lead: { wave: 'pulse25', vol: 0.24, octave: 1, density: 0.55 },
    bass: { wave: 'saw', vol: 0.2, octave: 0, pattern: 'walk' },
    drums: { pattern: 'rock', vol: 0.28 },
  },

  // Music box feel
  'memory-match': {
    bpm: 96, bars: 8, seed: 41, root: 65, mode: Modes.major, chords: [0, 5, 3, 4],
    lead: { wave: 'sine', vol: 0.34, octave: 1, density: 0.55 },
    arp: { wave: 'triangle', vol: 0.14, octave: 1, pattern: 'updown' },
    bass: { wave: 'triangle', vol: 0.3, octave: 0, pattern: 'long' },
  },

  // Spacey synth arpeggios
  'grid-glow': {
    bpm: 104, bars: 8, seed: 51, root: 57, mode: Modes.minor, chords: [0, 5, 2, 6],
    lead: { wave: 'triangle', vol: 0.3, octave: 1, density: 0.4, held: true },
    arp: { wave: 'pulse12', vol: 0.1, octave: 0, pattern: 'up', sixteenths: true },
    bass: { wave: 'saw', vol: 0.16, octave: 0, pattern: 'roots' },
    drums: { pattern: 'four', vol: 0.22 },
  },

  // Sneaky
  codebreaker: {
    bpm: 108, bars: 8, seed: 61, root: 50, mode: Modes.dorian, chords: [0, 0, 3, 4],
    lead: { wave: 'pulse12', vol: 0.18, octave: 1, density: 0.45 },
    bass: { wave: 'pulse50', vol: 0.2, octave: 0, pattern: 'offbeat' },
    drums: { pattern: 'sparse', vol: 0.3 },
  },

  // Slow and spooky
  hangman: {
    bpm: 80, bars: 8, seed: 71, root: 52, mode: Modes.minor, chords: [0, 5, 3, 4],
    lead: { wave: 'triangle', vol: 0.3, octave: 1, density: 0.35, held: true },
    pad: { wave: 'sine', vol: 0.07, octave: 0 },
    bass: { wave: 'triangle', vol: 0.36, octave: 0, pattern: 'long' },
    drums: { pattern: 'sparse', vol: 0.18 },
  },

  // Tense
  'hidden-hazards': {
    bpm: 92, bars: 8, seed: 81, root: 49, mode: Modes.phrygian, chords: [0, 0, 1, 0],
    lead: { wave: 'pulse12', vol: 0.15, octave: 1, density: 0.3 },
    pad: { wave: 'triangle', vol: 0.06, octave: 0 },
    bass: { wave: 'saw', vol: 0.16, octave: 0, pattern: 'roots' },
    drums: { pattern: 'half', vol: 0.24 },
  },

  // Calm
  sudoku: {
    bpm: 76, bars: 8, seed: 91, root: 58, mode: Modes.major, chords: [0, 2, 3, 4],
    lead: { wave: 'sine', vol: 0.32, octave: 1, density: 0.4, held: true },
    pad: { wave: 'triangle', vol: 0.07, octave: 0 },
    bass: { wave: 'triangle', vol: 0.3, octave: 0, pattern: 'long' },
  },

  // Casino swing
  blackjack: {
    bpm: 104, bars: 8, seed: 101, root: 53, mode: Modes.mixolydian, chords: [0, 3, 0, 4],
    swing: 0.3,
    lead: { wave: 'pulse25', vol: 0.22, octave: 1, density: 0.55 },
    bass: { wave: 'triangle', vol: 0.4, octave: 0, pattern: 'walk' },
    drums: { pattern: 'half', vol: 0.25 },
  },

  '4096': {
    bpm: 116, bars: 8, seed: 111, root: 64, mode: Modes.lydian, chords: [0, 4, 5, 3],
    lead: { wave: 'pulse50', vol: 0.2, octave: 1, density: 0.5 },
    arp: { wave: 'triangle', vol: 0.16, octave: 0, pattern: 'updown' },
    bass: { wave: 'triangle', vol: 0.36, octave: 0, pattern: 'rootFifth' },
    drums: { pattern: 'four', vol: 0.24 },
  },

  // Fast
  snake: {
    bpm: 144, bars: 8, seed: 121, root: 57, mode: Modes.minor, chords: [0, 0, 5, 4],
    lead: { wave: 'pulse25', vol: 0.22, octave: 1, density: 0.65 },
    arp: { wave: 'pulse12', vol: 0.08, octave: 0, pattern: 'broken', sixteenths: true },
    bass: { wave: 'saw', vol: 0.18, octave: 0, pattern: 'roots' },
    drums: { pattern: 'four', vol: 0.3 },
  },

  'whack-a-ghoul': {
    bpm: 138, bars: 8, seed: 131, root: 54, mode: Modes.phrygian, chords: [0, 1, 0, 4],
    lead: { wave: 'pulse50', vol: 0.2, octave: 1, density: 0.6 },
    bass: { wave: 'pulse25', vol: 0.18, octave: 0, pattern: 'offbeat' },
    drums: { pattern: 'rock', vol: 0.28 },
  },
};
