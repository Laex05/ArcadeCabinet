import { GameTimers } from "./GameTimers";


export const Easing = {
  linear: (t: number) => t,
  easeOutCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  easeInOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - (Math.pow(-2 * t + 2, 2) / 2)),

  /** Overshoots slightly then settles, good for things popping into place */
  easeOutBack: (t: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;

    return 1 + (c3 * Math.pow(t - 1, 3)) + (c1 * Math.pow(t - 1, 2));
  },
};


export function lerp(start: number, end: number, t: number): number {
  return start + ((end - start) * t);
}


/**
 * Time based animations that run on a game's timers.
 * Timers in the VM are not exact (a 16ms interval was measured between 4 and 50ms), so progress is always calculated
 * from the clock instead of counting ticks, animations take the same time no matter how irregular the ticks are.
 * Animate with layer transform / tint / visibility only, never by redrawing.
 */
export class Tweens {
  constructor(private readonly timers: GameTimers) { }

  /**
   * @param durationMs how long the animation takes
   * @param onUpdate called with progress from 0 to 1, always called with exactly 0 first and exactly 1 last
   * @param onDone called after the final update
   * @returns a function that cancels the animation without calling onDone
   */
  run(durationMs: number, onUpdate: (t: number) => void, onDone?: () => void): () => void {
    const start = Date.now();

    onUpdate(0);

    const id = this.timers.every(16, () => {
      const t = Math.min(1, Math.max(0, (Date.now() - start) / Math.max(1, durationMs)));

      onUpdate(t);

      if (t >= 1) {
        this.timers.cancel(id);

        if (onDone) {
          onDone();
        }
      }
    });

    return () => { this.timers.cancel(id); };
  }
}
