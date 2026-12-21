import { midiToHz, SynthEvent, WaveForm } from "./Synth";


/** The notes of a scale as semitones above the root. Seven notes so chords can be built by stacking thirds. */
export const Modes = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
};

export type BassPattern = 'roots' | 'rootFifth' | 'walk' | 'offbeat' | 'long';
export type ArpPattern = 'up' | 'updown' | 'broken';
export type DrumPattern = 'rock' | 'four' | 'half' | 'sparse';

/**
 * Describes a song. Songs are generated from this, with a fixed random seed, so the same definition always sounds the same.
 * To change how a song feels try its tempo, mode, chords and which parts are on, `seed` picks a different melody.
 */
export type SongDef = {
  bpm: number,

  /** Number of bars, 4 beats each. 8 is a good loop (two repeats of a 4 bar chord progression). */
  bars: number,
  seed: number,

  /** MIDI note of the key, 60 = middle C */
  root: number,
  mode: readonly number[],

  /** Chord for each bar as a scale degree (0 = I, 3 = IV, 4 = V, 5 = vi). Repeats if shorter than `bars`. */
  chords: readonly number[],

  /** 0 to 0.35, delays every second eighth note for a shuffle feel */
  swing?: number,

  lead?: { wave: WaveForm, vol: number, octave: number, density: number, held?: boolean },
  arp?: { wave: WaveForm, vol: number, octave: number, pattern: ArpPattern, sixteenths?: boolean },
  bass?: { wave: WaveForm, vol: number, octave: number, pattern: BassPattern },
  pad?: { wave: WaveForm, vol: number, octave: number },
  drums?: { pattern: DrumPattern, vol: number },
};


export type ComposedSong = { events: SynthEvent[], length: number };


export function composeSong(def: SongDef): ComposedSong {
  const random = makeRandom(def.seed);
  const beat = 60 / def.bpm;
  const slot = beat / 2; // an eighth note
  const bar = beat * 4;
  const swing = def.swing ?? 0;
  const events: SynthEvent[] = [];

  const chordOf = (barIndex: number) => def.chords[barIndex % def.chords.length];

  /** Note of the mode as MIDI. `degree` may be negative or above 6 to move through octaves. */
  const degreeToMidi = (degree: number) => {
    const octave = Math.floor(degree / 7);
    const index = ((degree % 7) + 7) % 7;

    return def.root + (octave * 12) + def.mode[index];
  };

  const slotStart = (barIndex: number, slotIndex: number) => (barIndex * bar) + (slotIndex * slot) + ((slotIndex % 2 === 1) ? swing * slot : 0);

  // Melody -----------------------------------------------------------------------------------------------------------
  if (def.lead) {
    const lead = def.lead;
    const centerDegree = lead.octave * 7;
    const lowest = centerDegree - 3;
    const highest = centerDegree + 6;

    // A motif is two bars. It stores which slots have notes and how the melody moves, not the pitches themselves,
    // so that repeating it over a different chord sounds related but not identical.
    const makeMotif = () => {
      const onsets: { slot: number, step: number }[] = [];

      for (let s = 0; s < 16; s++) {
        const isStrong = s % 4 === 0;

        if (s === 0 || random() < (isStrong ? 0.85 : lead.density)) {
          const choices = [-2, -1, -1, 0, 1, 1, 2];

          onsets.push({ slot: s, step: choices[Math.floor(random() * choices.length)] });
        }
      }

      return onsets;
    };

    const motifA = makeMotif();
    const motifB = makeMotif();
    const sections = [motifA, motifA, motifB, motifA]; // each plays for two bars
    let previousDegree = centerDegree + 2;

    for (let barPair = 0; barPair * 2 < def.bars; barPair++) {
      const motif = sections[barPair % sections.length];
      const isLastPair = (barPair + 1) * 2 >= def.bars;

      motif.forEach((onset, i) => {
        const barIndex = (barPair * 2) + Math.floor(onset.slot / 8);
        const slotInBar = onset.slot % 8;

        if (barIndex >= def.bars) {
          return;
        }

        const chord = chordOf(barIndex);
        const chordDegrees = [chord, chord + 2, chord + 4];
        let degree = previousDegree + onset.step;

        // Notes that land on the strong beats are pulled to the nearest chord tone, so the melody always fits the harmony
        if (slotInBar % 4 === 0) {
          degree = nearestChordTone(degree, chordDegrees);
        }

        // The very last note of the loop comes home to the key
        if (isLastPair && i === motif.length - 1) {
          degree = nearestChordTone(degree, [0, 4, 7]);
        }

        degree = Math.min(highest, Math.max(lowest, degree));
        previousDegree = degree;

        const next = motif[i + 1];
        const nextSlot = next ? next.slot : 16;
        const gapSlots = Math.min(4, nextSlot - onset.slot);
        const heldSlots = lead.held ? gapSlots : Math.max(0.75, gapSlots * 0.8);

        events.push({
          start: slotStart(barIndex, slotInBar),
          dur: heldSlots * slot,
          freq: midiToHz(degreeToMidi(degree)),
          wave: lead.wave,
          vol: lead.vol * (slotInBar % 4 === 0 ? 1 : 0.85),
          decay: 0.35,
          sustain: 0.55,
          release: 0.06,
        });
      });
    }
  }

  // Bass -------------------------------------------------------------------------------------------------------------
  if (def.bass) {
    const bass = def.bass;
    const baseDegree = (bass.octave * 7) - 7;

    for (let b = 0; b < def.bars; b++) {
      const chord = chordOf(b) + baseDegree;
      const note = (degree: number, slotIndex: number, slots: number) => {
        events.push({
          start: slotStart(b, slotIndex),
          dur: slots * slot * 0.85,
          freq: midiToHz(degreeToMidi(degree)),
          wave: bass.wave,
          vol: bass.vol,
          decay: 0.18,
          sustain: 0.7,
          release: 0.04,
        });
      };

      if (bass.pattern === 'roots') {
        for (let s = 0; s < 8; s++) { note(chord, s, 1); }
      }
      else if (bass.pattern === 'rootFifth') {
        note(chord, 0, 2); note(chord, 2, 2); note(chord + 4, 4, 2); note(chord, 6, 2);
      }
      else if (bass.pattern === 'walk') {
        note(chord, 0, 2); note(chord + 2, 2, 2); note(chord + 4, 4, 2); note(chord + 2, 6, 2);
      }
      else if (bass.pattern === 'offbeat') {
        for (let s = 1; s < 8; s += 2) { note(chord, s, 1); }
      }
      else {
        note(chord, 0, 8);
      }
    }
  }

  // Arpeggio ---------------------------------------------------------------------------------------------------------
  if (def.arp) {
    const arp = def.arp;
    const step = arp.sixteenths ? slot / 2 : slot;
    const perBar = arp.sixteenths ? 16 : 8;

    for (let b = 0; b < def.bars; b++) {
      const chord = chordOf(b) + (arp.octave * 7);
      const tones = [chord, chord + 2, chord + 4, chord + 7];
      let order: number[];

      if (arp.pattern === 'up') {
        order = [0, 1, 2, 3];
      }
      else if (arp.pattern === 'updown') {
        order = [0, 1, 2, 3, 2, 1];
      }
      else {
        order = [0, 2, 1, 3, 2, 1, 3, 2];
      }

      for (let i = 0; i < perBar; i++) {
        events.push({
          start: (b * bar) + (i * step),
          dur: step * 0.7,
          freq: midiToHz(degreeToMidi(tones[order[i % order.length]])),
          wave: arp.wave,
          vol: arp.vol,
          decay: 0.1,
          sustain: 0.35,
          release: 0.03,
        });
      }
    }
  }

  // Pad ----------------------------------------------------------------------------------------------------------------
  if (def.pad) {
    const pad = def.pad;

    for (let b = 0; b < def.bars; b++) {
      const chord = chordOf(b) + (pad.octave * 7);

      [chord, chord + 2, chord + 4].forEach((degree) => {
        events.push({
          start: b * bar,
          dur: bar * 0.96,
          freq: midiToHz(degreeToMidi(degree)),
          wave: pad.wave,
          vol: pad.vol,
          attack: 0.12,
          decay: 1,
          sustain: 1,
          release: 0.2,
        });
      });
    }
  }

  // Drums ------------------------------------------------------------------------------------------------------------
  if (def.drums) {
    const { pattern, vol } = def.drums;

    const kick = (at: number) => events.push({ start: at, dur: 0.09, freq: 150, freqEnd: 42, wave: 'sine', vol: vol * 1.2, decay: 0.07, sustain: 0, release: 0.05 });
    const snare = (at: number) => {
      events.push({ start: at, dur: 0.1, freq: 6500, wave: 'noise', vol: vol * 0.7, decay: 0.06, sustain: 0, release: 0.06 });
      events.push({ start: at, dur: 0.06, freq: 220, freqEnd: 160, wave: 'triangle', vol: vol * 0.5, decay: 0.04, sustain: 0, release: 0.03 });
    };
    const hat = (at: number, soft: number) => events.push({ start: at, dur: 0.02, freq: 22_050, wave: 'noise', vol: vol * 0.28 * soft, decay: 0.015, sustain: 0, release: 0.02 });

    for (let b = 0; b < def.bars; b++) {
      const t = (s: number) => slotStart(b, s);

      if (pattern === 'rock') {
        kick(t(0)); kick(t(4)); if (b % 2 === 1) { kick(t(5)); }
        snare(t(2)); snare(t(6));
        for (let s = 0; s < 8; s++) { hat(t(s), s % 2 === 0 ? 1 : 0.6); }
      }
      else if (pattern === 'four') {
        for (let s = 0; s < 8; s += 2) { kick(t(s)); }
        snare(t(2)); snare(t(6));
        for (let s = 1; s < 8; s += 2) { hat(t(s), 1); }
      }
      else if (pattern === 'half') {
        kick(t(0)); snare(t(4));
        for (let s = 0; s < 8; s += 2) { hat(t(s), 0.7); }
      }
      else {
        kick(t(0)); if (b % 2 === 1) { kick(t(5)); }
        hat(t(2), 0.8); hat(t(6), 0.8);
      }
    }
  }

  return { events: events, length: def.bars * bar };
}


function nearestChordTone(degree: number, chordDegrees: readonly number[]): number {
  let best = degree;
  let bestDistance = Infinity;

  for (let octave = -2; octave <= 2; octave++) {
    chordDegrees.forEach((tone) => {
      const candidate = tone + (octave * 7);
      const distance = Math.abs(candidate - degree);

      if (distance < bestDistance) {
        best = candidate;
        bestDistance = distance;
      }
    });
  }

  return best;
}


/** Small fast seeded random number generator (mulberry32), returns numbers from 0 up to but not including 1 */
export function makeRandom(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6D2B79F5) >>> 0;

    let t = state;

    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
