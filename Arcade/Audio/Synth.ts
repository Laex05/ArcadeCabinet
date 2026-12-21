/**
 * A tiny chiptune synthesizer. Sounds are described as lists of note events, rendered into a loop or one shot buffer
 * and handed to the engine as 16 bit samples.
 *
 * Rendering is done in small time slices (`SynthJob.step`) so that building a few seconds of music never freezes the game.
 * Everything is synthesized at `synthRate` and then doubled to `outputRate` with linear interpolation, that halves the work.
 */

/** The sample rate the engine plays byte arrays at (the default of WaveAudioGenerator) */
export const outputRate = 44_100;

const upsampleFactor = 2;
export const synthRate = outputRate / upsampleFactor;


export type WaveForm = 'pulse12' | 'pulse25' | 'pulse50' | 'triangle' | 'saw' | 'sine' | 'noise';

export type SynthEvent = {
  /** Seconds from the start of the buffer */
  start: number,

  /** Seconds the note is held before it is released */
  dur: number,

  /** Hz. For noise this is how often the random value changes (higher is brighter). */
  freq: number,

  /** If set the pitch glides from freq to this over the note, in Hz */
  freqEnd?: number,

  wave: WaveForm,

  /** 0 to 1 */
  vol: number,

  /** Seconds. Defaults: attack 0.004, decay 0.2, sustain 0.6, release 0.04 */
  attack?: number,
  decay?: number,
  sustain?: number,
  release?: number,
};


export type SynthJobOptions = {
  /** Length of the buffer in seconds */
  length: number,

  events: readonly SynthEvent[],

  /** When true, events that run past the end wrap around to the start so the buffer loops without a click */
  loop: boolean,

  /** The loudest sample is scaled to this (0 to 1) */
  peak: number,
};


/**
 * Renders events into an Int16Array a little at a time.
 * Call `step(budgetMs)` repeatedly (for example once per timer tick) until it returns true, then read `result`.
 */
export class SynthJob {
  private readonly length: number;
  private readonly mix: Float32Array;
  private eventIndex = 0;
  private phase: 'mix' | 'normalize' | 'output' | 'done' = 'mix';
  private cursor = 0;
  private peak = 0;
  private gain = 1;
  private out: Int16Array | undefined;

  constructor(private readonly options: SynthJobOptions) {
    this.length = Math.max(1, Math.floor(options.length * synthRate));
    this.mix = new Float32Array(this.length);
  }

  get isDone(): boolean {
    return this.phase === 'done';
  }

  get result(): Int16Array {
    if (!this.out) {
      throw new Error('SynthJob is not finished');
    }

    return this.out;
  }

  /**
   * Does work for roughly `budgetMs` milliseconds
   * @returns true once the buffer is complete
   */
  step(budgetMs: number): boolean {
    const endTime = Date.now() + budgetMs;

    while (this.phase !== 'done') {
      if (this.phase === 'mix') {
        if (this.eventIndex < this.options.events.length) {
          this.renderEvent(this.options.events[this.eventIndex++]);
        }
        else {
          this.phase = 'normalize';
          this.cursor = 0;
        }
      }
      else if (this.phase === 'normalize') {
        const stop = Math.min(this.length, this.cursor + 4096);

        for (let i = this.cursor; i < stop; i++) {
          const value = Math.abs(this.mix[i]);

          if (value > this.peak) {
            this.peak = value;
          }
        }

        this.cursor = stop;

        if (this.cursor >= this.length) {
          this.gain = this.peak > 0 ? this.options.peak / this.peak : 1;
          this.out = new Int16Array(this.length * upsampleFactor);
          this.phase = 'output';
          this.cursor = 0;
        }
      }
      else {
        const out = this.out!;
        const stop = Math.min(this.length, this.cursor + 4096);

        for (let i = this.cursor; i < stop; i++) {
          const a = this.mix[i] * this.gain;
          const nextIndex = i + 1 < this.length ? i + 1 : (this.options.loop ? 0 : i);
          const b = this.mix[nextIndex] * this.gain;

          out[i * 2] = toInt16(a);
          out[(i * 2) + 1] = toInt16((a + b) / 2);
        }

        this.cursor = stop;

        if (this.cursor >= this.length) {
          this.phase = 'done';
        }
      }

      if (Date.now() >= endTime) {
        break;
      }
    }

    return this.phase === 'done';
  }

  /** Renders everything at once (fine for short sounds) */
  runToEnd(): Int16Array {
    while (!this.step(1_000)) { /* keep going */ }

    return this.result;
  }

  private renderEvent(event: SynthEvent) {
    const attack = Math.max(0.0005, event.attack ?? 0.004);
    const decay = Math.max(0.001, event.decay ?? 0.2);
    const sustain = Math.min(1, Math.max(0, event.sustain ?? 0.6));
    const release = Math.max(0.001, event.release ?? 0.04);

    const startSample = Math.round(event.start * synthRate);
    const heldSamples = Math.max(1, Math.round(event.dur * synthRate));
    const releaseSamples = Math.max(1, Math.round(release * synthRate));
    const attackSamples = Math.max(1, Math.round(attack * synthRate));
    const total = heldSamples + releaseSamples;

    const decayFactor = Math.exp(-1 / (decay * synthRate));
    const glide = event.freqEnd && event.freqEnd > 0 && event.freq > 0 ? Math.pow(event.freqEnd / event.freq, 1 / total) : 1;

    let freq = event.freq;
    let phase = 0;
    let decaying = 1; // goes from 1 to 0, the envelope settles on `sustain`
    let noiseValue = 0;
    let noiseCounter = 0;
    let releaseLevel = 0;

    const wave = event.wave;
    const duty = wave === 'pulse12' ? 0.125 : (wave === 'pulse25' ? 0.25 : 0.5);
    const isPulse = wave === 'pulse12' || wave === 'pulse25' || wave === 'pulse50';
    const mix = this.mix;
    const length = this.length;

    for (let n = 0; n < total; n++) {
      let index = startSample + n;

      if (index >= length) {
        if (!this.options.loop) {
          break;
        }

        index %= length;
      }

      // Envelope
      let envelope: number;

      if (n < heldSamples) {
        const sustained = sustain + ((1 - sustain) * decaying);

        envelope = n < attackSamples ? (n / attackSamples) * sustained : sustained;
        decaying *= decayFactor;
        releaseLevel = envelope;
      }
      else {
        envelope = releaseLevel * (1 - ((n - heldSamples) / releaseSamples));
      }

      // Oscillator
      let sample: number;

      if (isPulse) {
        sample = phase < duty ? 1 : -1;
      }
      else if (wave === 'triangle') {
        sample = (4 * Math.abs(phase - 0.5)) - 1;
      }
      else if (wave === 'saw') {
        sample = (2 * phase) - 1;
      }
      else if (wave === 'sine') {
        sample = Math.sin(phase * 2 * Math.PI);
      }
      else {
        if (noiseCounter <= 0) {
          noiseValue = (Math.random() * 2) - 1;
          noiseCounter += synthRate / Math.max(1, freq);
        }

        noiseCounter -= 1;
        sample = noiseValue;
      }

      mix[index] += sample * envelope * event.vol;

      phase += freq / synthRate;

      if (phase >= 1) {
        phase -= 1;
      }

      freq *= glide;
    }
  }
}


function toInt16(value: number): number {
  // A gentle curve instead of a hard clip, so the rare peaks that go over do not crackle
  const limited = value < -1 ? -1 : (value > 1 ? 1 : (1.5 * value) - (0.5 * value * value * value));

  return Math.round(limited * 32_767 * 0.95);
}


/** Converts a MIDI note number to Hz (69 = A4 = 440 Hz) */
export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
