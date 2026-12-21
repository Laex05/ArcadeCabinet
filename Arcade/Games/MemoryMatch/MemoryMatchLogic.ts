export type CardState = 'hidden' | 'up' | 'matched';

export type FlipResult =
  | { kind: 'ignored' }
  | { kind: 'first' }
  | { kind: 'match', cells: [number, number] }
  | { kind: 'mismatch', cells: [number, number] };


/**
 * The rules of Memory Match, no drawing.
 * Cards are numbers (which symbol they show), two of each. A wrong pair stays face up until `resolveMismatch()` is called.
 */
export class MemoryBoard {
  readonly symbols: number[];
  readonly states: CardState[];
  moves = 0;

  private firstUp = -1;
  private pending: [number, number] | undefined;

  /**
   * @param pairs how many different symbols there are
   * @param shuffle shuffles an array in place and returns it
   */
  constructor(readonly pairs: number, shuffle: <T>(items: T[]) => T[]) {
    const cards: number[] = [];

    for (let i = 0; i < pairs; i++) {
      cards.push(i, i);
    }

    this.symbols = shuffle(cards);
    this.states = this.symbols.map(() => 'hidden' as CardState);
  }

  get isComplete(): boolean {
    return this.states.every((state) => state === 'matched');
  }

  /** The wrong pair waiting to be turned back, if any */
  get mismatch(): readonly [number, number] | undefined {
    return this.pending;
  }

  flip(index: number): FlipResult {
    if (index < 0 || index >= this.states.length || this.states[index] !== 'hidden' || this.pending) {
      return { kind: 'ignored' };
    }

    this.states[index] = 'up';

    if (this.firstUp < 0) {
      this.firstUp = index;

      return { kind: 'first' };
    }

    const a = this.firstUp;

    this.firstUp = -1;
    this.moves++;

    if (this.symbols[a] === this.symbols[index]) {
      this.states[a] = 'matched';
      this.states[index] = 'matched';

      return { kind: 'match', cells: [a, index] };
    }

    this.pending = [a, index];

    return { kind: 'mismatch', cells: [a, index] };
  }

  /**
   * Turns a wrong pair face down again
   * @returns the two cards that were turned back, or undefined if there was no wrong pair
   */
  resolveMismatch(): [number, number] | undefined {
    const pair = this.pending;

    if (pair) {
      this.states[pair[0]] = 'hidden';
      this.states[pair[1]] = 'hidden';
      this.pending = undefined;
    }

    return pair;
  }
}
