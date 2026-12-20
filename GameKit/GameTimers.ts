import { Async } from "../../Yuu API/Async";


/**
 * Timers owned by one game session.
 * Everything scheduled here is cancelled by `dispose()`, and callbacks that were already queued
 * are ignored afterwards, so an exited game can never touch layers that no longer exist.
 */
export class GameTimers {
  private alive = true;
  private readonly timeoutIDs = new Set<number>();
  private readonly intervalIDs = new Set<number>();

  get isAlive(): boolean {
    return this.alive;
  }

  /**
   * Call a function once after a delay
   * @returns id that can be passed to `cancel`
   */
  after(ms: number, func: () => void): number {
    const id: number = Async.setTimeout(() => {
      this.timeoutIDs.delete(id);

      if (this.alive) {
        func();
      }
    }, ms);

    this.timeoutIDs.add(id);

    return id;
  }

  /**
   * Call a function repeatedly
   * @returns id that can be passed to `cancel`
   */
  every(ms: number, func: () => void): number {
    const id: number = Async.setInterval(() => {
      if (this.alive) {
        func();
      }
    }, ms);

    this.intervalIDs.add(id);

    return id;
  }

  cancel(id: number) {
    Async.clearTimer(id);

    this.timeoutIDs.delete(id);
    this.intervalIDs.delete(id);
  }

  /**
   * Cancels everything. Safe to call more than once.
   */
  dispose() {
    this.alive = false;

    this.timeoutIDs.forEach((id) => { Async.clearTimer(id); });
    this.intervalIDs.forEach((id) => { Async.clearTimer(id); });

    this.timeoutIDs.clear();
    this.intervalIDs.clear();
  }
}
