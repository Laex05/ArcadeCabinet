import { DefaultAudio } from "../../Yuu API/Audio/DefaultAudio";
import { midiToHz, SynthEvent } from "./Synth";


export type SfxName =
  | 'tap' | 'click' | 'explode'
  | 'place' | 'placeOther' | 'drop' | 'flip' | 'match' | 'mismatch' | 'reveal' | 'flag' | 'error' | 'hint' | 'newGame' | 'correct' | 'wrong'
  | 'slide' | 'merge' | 'eat' | 'pop' | 'whack' | 'bonus' | 'deal' | 'chip'
  | 'win' | 'lose' | 'draw';


/**
 * Sounds that come from files in the project. Everything else in `synthesized` is generated.
 * `volumeDb` is relative to the normal level of the sound effects.
 */
export const fileSfx: Partial<Record<SfxName, { path: string, volumeDb: number }>> = {
  tap: { path: DefaultAudio.filePaths.hgSFX.buttonTap, volumeDb: 0 },
  click: { path: DefaultAudio.filePaths.hgSFX.click, volumeDb: -3 },
  explode: { path: DefaultAudio.filePaths.hgSFX.boom, volumeDb: 0 },
};


const hz = (note: number) => midiToHz(note);

function blip(start: number, note: number, dur: number, vol: number = 0.5, wave: SynthEvent['wave'] = 'pulse25', noteEnd?: number): SynthEvent {
  return { start, dur, freq: hz(note), freqEnd: noteEnd !== undefined ? hz(noteEnd) : undefined, wave, vol, attack: 0.002, decay: dur * 0.8, sustain: 0.4, release: 0.03 };
}


/** Each sound as note events plus how long the buffer needs to be (seconds) */
export const synthesized: Partial<Record<SfxName, { length: number, events: SynthEvent[] }>> = {
  // A piece goes down: a short soft thump
  place: {
    length: 0.2,
    events: [
      { start: 0, dur: 0.06, freq: 360, freqEnd: 190, wave: 'triangle', vol: 0.8, decay: 0.05, sustain: 0, release: 0.05 },
      { start: 0, dur: 0.02, freq: 4000, wave: 'noise', vol: 0.15, decay: 0.01, sustain: 0, release: 0.02 },
    ],
  },

  // The opponent's piece, a little higher so it sounds different
  placeOther: {
    length: 0.2,
    events: [
      { start: 0, dur: 0.06, freq: 520, freqEnd: 290, wave: 'triangle', vol: 0.7, decay: 0.05, sustain: 0, release: 0.05 },
      { start: 0, dur: 0.02, freq: 5000, wave: 'noise', vol: 0.12, decay: 0.01, sustain: 0, release: 0.02 },
    ],
  },

  // A disc dropping down a column and landing
  drop: {
    length: 0.45,
    events: [
      { start: 0, dur: 0.2, freq: 900, freqEnd: 260, wave: 'sine', vol: 0.35, decay: 0.15, sustain: 0.1, release: 0.03 },
      { start: 0.2, dur: 0.07, freq: 200, freqEnd: 90, wave: 'triangle', vol: 0.9, decay: 0.06, sustain: 0, release: 0.08 },
      { start: 0.2, dur: 0.03, freq: 3000, wave: 'noise', vol: 0.25, decay: 0.02, sustain: 0, release: 0.03 },
    ],
  },

  flip: {
    length: 0.15,
    events: [
      { start: 0, dur: 0.03, freq: 9000, wave: 'noise', vol: 0.35, decay: 0.02, sustain: 0, release: 0.03 },
      blip(0.02, 84, 0.05, 0.25, 'triangle', 79),
    ],
  },

  match: {
    length: 0.4,
    events: [blip(0, 79, 0.09, 0.5), blip(0.09, 86, 0.2, 0.5)],
  },

  mismatch: {
    length: 0.4,
    events: [
      { start: 0, dur: 0.15, freq: 220, freqEnd: 150, wave: 'saw', vol: 0.35, decay: 0.2, sustain: 0.5, release: 0.05 },
      { start: 0.12, dur: 0.15, freq: 170, freqEnd: 110, wave: 'saw', vol: 0.35, decay: 0.2, sustain: 0.5, release: 0.08 },
    ],
  },

  // Something uncovered
  reveal: {
    length: 0.15,
    events: [blip(0, 88, 0.06, 0.3, 'triangle', 91)],
  },

  flag: {
    length: 0.2,
    events: [blip(0, 76, 0.05, 0.4, 'pulse50'), blip(0.05, 83, 0.08, 0.4, 'pulse50')],
  },

  error: {
    length: 0.25,
    events: [{ start: 0, dur: 0.12, freq: 120, freqEnd: 90, wave: 'saw', vol: 0.5, decay: 0.1, sustain: 0.4, release: 0.05 }],
  },

  hint: {
    length: 0.5,
    events: [blip(0, 88, 0.07, 0.3, 'triangle'), blip(0.07, 92, 0.07, 0.3, 'triangle'), blip(0.14, 95, 0.07, 0.3, 'triangle'), blip(0.21, 100, 0.2, 0.3, 'triangle')],
  },

  newGame: {
    length: 0.35,
    events: [{ start: 0, dur: 0.25, freq: 200, freqEnd: 900, wave: 'pulse12', vol: 0.25, decay: 0.3, sustain: 0.6, release: 0.06 }],
  },

  // A correct move (for example a number that is right in Sudoku)
  correct: {
    length: 0.3,
    events: [blip(0, 84, 0.07, 0.4), blip(0.07, 91, 0.12, 0.4)],
  },

  wrong: {
    length: 0.3,
    events: [blip(0, 60, 0.12, 0.45, 'pulse50', 55), blip(0.12, 55, 0.12, 0.4, 'pulse50', 50)],
  },

  // A board of tiles sliding
  slide: {
    length: 0.2,
    events: [
      { start: 0, dur: 0.09, freq: 2500, wave: 'noise', vol: 0.18, attack: 0.01, decay: 0.07, sustain: 0.2, release: 0.05 },
      { start: 0, dur: 0.08, freq: 330, freqEnd: 480, wave: 'triangle', vol: 0.18, decay: 0.07, sustain: 0.2, release: 0.04 },
    ],
  },

  // Two tiles joining, pass a pitch option for bigger tiles
  merge: {
    length: 0.35,
    events: [blip(0, 72, 0.05, 0.45, 'pulse25'), blip(0.05, 79, 0.14, 0.45, 'pulse25'), blip(0.05, 91, 0.1, 0.12, 'triangle')],
  },

  // The snake eats
  eat: {
    length: 0.2,
    events: [blip(0, 83, 0.04, 0.4, 'pulse50', 90), blip(0.05, 90, 0.07, 0.35, 'pulse50')],
  },

  // Something pops up out of a hole
  pop: {
    length: 0.2,
    events: [{ start: 0, dur: 0.09, freq: 280, freqEnd: 760, wave: 'sine', vol: 0.4, decay: 0.08, sustain: 0.2, release: 0.04 }],
  },

  // A mallet bonk
  whack: {
    length: 0.3,
    events: [
      { start: 0, dur: 0.1, freq: 260, freqEnd: 70, wave: 'triangle', vol: 0.95, decay: 0.09, sustain: 0, release: 0.08 },
      { start: 0, dur: 0.03, freq: 3500, wave: 'noise', vol: 0.3, decay: 0.02, sustain: 0, release: 0.03 },
      blip(0.03, 64, 0.08, 0.2, 'pulse50', 48),
    ],
  },

  // A bonus, higher and brighter than match
  bonus: {
    length: 0.6,
    events: [blip(0, 84, 0.07, 0.4), blip(0.07, 88, 0.07, 0.4), blip(0.14, 91, 0.07, 0.4), blip(0.21, 96, 0.25, 0.4), blip(0.21, 100, 0.25, 0.15, 'triangle')],
  },

  // A card being dealt
  deal: {
    length: 0.2,
    events: [
      { start: 0, dur: 0.05, freq: 7000, wave: 'noise', vol: 0.3, attack: 0.004, decay: 0.04, sustain: 0.1, release: 0.04 },
      { start: 0.01, dur: 0.05, freq: 190, freqEnd: 120, wave: 'triangle', vol: 0.3, decay: 0.04, sustain: 0, release: 0.04 },
    ],
  },

  // Poker chips clacking
  chip: {
    length: 0.25,
    events: [
      { start: 0, dur: 0.025, freq: 4800, wave: 'noise', vol: 0.35, decay: 0.015, sustain: 0, release: 0.02 },
      blip(0, 96, 0.03, 0.22, 'pulse12'),
      { start: 0.05, dur: 0.025, freq: 5400, wave: 'noise', vol: 0.3, decay: 0.015, sustain: 0, release: 0.02 },
      blip(0.05, 100, 0.04, 0.2, 'pulse12'),
    ],
  },

  win: {
    length: 1.8,
    events: [
      blip(0, 72, 0.1, 0.5), blip(0.1, 76, 0.1, 0.5), blip(0.2, 79, 0.1, 0.5), blip(0.3, 84, 0.1, 0.5),
      blip(0.45, 79, 0.1, 0.5), blip(0.55, 84, 0.1, 0.5),
      { start: 0.7, dur: 0.8, freq: hz(88), wave: 'pulse25', vol: 0.45, decay: 0.6, sustain: 0.5, release: 0.25 },
      { start: 0.7, dur: 0.8, freq: hz(84), wave: 'pulse50', vol: 0.3, decay: 0.6, sustain: 0.5, release: 0.25 },
      { start: 0.7, dur: 0.8, freq: hz(76), wave: 'triangle', vol: 0.4, decay: 0.8, sustain: 0.7, release: 0.25 },
      { start: 0.7, dur: 0.8, freq: hz(60), wave: 'triangle', vol: 0.5, decay: 0.8, sustain: 0.7, release: 0.25 },
    ],
  },

  lose: {
    length: 1.9,
    events: [
      blip(0, 67, 0.22, 0.45, 'pulse50'), blip(0.25, 64, 0.22, 0.45, 'pulse50'), blip(0.5, 60, 0.22, 0.45, 'pulse50'),
      { start: 0.78, dur: 0.6, freq: hz(55), freqEnd: hz(48), wave: 'triangle', vol: 0.6, decay: 0.5, sustain: 0.5, release: 0.3 },
      { start: 0.78, dur: 0.6, freq: hz(58), freqEnd: hz(51), wave: 'pulse25', vol: 0.25, decay: 0.5, sustain: 0.4, release: 0.3 },
    ],
  },

  draw: {
    length: 0.9,
    events: [blip(0, 67, 0.2, 0.45, 'pulse50'), blip(0.22, 64, 0.4, 0.45, 'pulse50')],
  },
};


/** Every sound that has to be generated before it can play */
export const synthesizedNames = Object.keys(synthesized) as SfxName[];
