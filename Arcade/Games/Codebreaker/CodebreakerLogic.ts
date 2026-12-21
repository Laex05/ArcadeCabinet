export const codeLength = 4;
export const colorCount = 6;
export const maxGuesses = 10;

/** -1 means an empty slot */
export const empty = -1;

export type Feedback = { exact: number, partial: number };


/**
 * Marks a guess against the secret.
 * `exact` is the number of pegs with the right color in the right place.
 * `partial` is the number of other pegs that have a color that is in the secret and is not already accounted for
 * (each peg in the secret can only be matched once, so duplicates are counted correctly).
 */
export function scoreGuess(secret: readonly number[], guess: readonly number[]): Feedback {
  let exact = 0;
  let common = 0;

  for (let color = 0; color < colorCount; color++) {
    const inSecret = secret.filter((c) => c === color).length;
    const inGuess = guess.filter((c) => c === color).length;

    common += Math.min(inSecret, inGuess);
  }

  for (let i = 0; i < secret.length; i++) {
    if (secret[i] === guess[i]) {
      exact++;
    }
  }

  return { exact: exact, partial: common - exact };
}


/**
 * @param random returns a number from 0 to 1 (exclusive)
 */
export function randomSecret(random: () => number): number[] {
  const secret: number[] = [];

  for (let i = 0; i < codeLength; i++) {
    secret.push(Math.min(colorCount - 1, Math.floor(random() * colorCount)));
  }

  return secret;
}


/**
 * One game of Codebreaker, no drawing
 */
export class CodebreakerRound {
  /** Finished guesses with their feedback */
  readonly history: { guess: number[], feedback: Feedback }[] = [];

  /** The row being filled in */
  readonly current: number[] = new Array(codeLength).fill(empty);

  constructor(readonly secret: readonly number[]) { }

  get status(): 'playing' | 'won' | 'lost' {
    const last = this.history[this.history.length - 1];

    if (last && last.feedback.exact === codeLength) {
      return 'won';
    }

    return this.history.length >= maxGuesses ? 'lost' : 'playing';
  }

  get canSubmit(): boolean {
    return this.status === 'playing' && this.current.every((color) => color !== empty);
  }

  /** Puts a color in the first empty slot. Returns false if the row is full or the game is over. */
  place(color: number): boolean {
    const slot = this.current.indexOf(empty);

    if (this.status !== 'playing' || slot < 0 || color < 0 || color >= colorCount) {
      return false;
    }

    this.current[slot] = color;

    return true;
  }

  /** Empties a slot. Returns false if it was already empty or the game is over. */
  clearSlot(slot: number): boolean {
    if (this.status !== 'playing' || slot < 0 || slot >= codeLength || this.current[slot] === empty) {
      return false;
    }

    this.current[slot] = empty;

    return true;
  }

  /** Empties the right-most filled slot */
  removeLast(): boolean {
    for (let i = codeLength - 1; i >= 0; i--) {
      if (this.current[i] !== empty) {
        return this.clearSlot(i);
      }
    }

    return false;
  }

  /** Locks in the current row, returns its feedback (undefined if the row is not full) */
  submit(): Feedback | undefined {
    if (!this.canSubmit) {
      return undefined;
    }

    const guess = this.current.slice();
    const feedback = scoreGuess(this.secret, guess);

    this.history.push({ guess: guess, feedback: feedback });
    this.current.fill(empty);

    return feedback;
  }
}
