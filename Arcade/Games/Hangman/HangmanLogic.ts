export type Level = 'Easy' | 'Normal' | 'Hard';

export const maxMistakes = 6;

/** Which words each level draws from: how common the word is (position in the frequency list) and how long it is */
export const levelRules: Record<Level, { topWords: number, minLength: number, maxLength: number }> = {
  Easy: { topWords: 2000, minLength: 4, maxLength: 7 },
  Normal: { topWords: 5000, minLength: 5, maxLength: 9 },
  Hard: { topWords: 10000, minLength: 7, maxLength: 12 },
};


/**
 * Builds the word list for each level.
 * @param words sorted from most to least common
 */
export function buildWordPools(words: readonly string[], blocked: ReadonlySet<string>): Record<Level, string[]> {
  const pools: Record<Level, string[]> = { Easy: [], Normal: [], Hard: [] };

  (Object.keys(levelRules) as Level[]).forEach((level) => {
    const rules = levelRules[level];
    const seen = new Set<string>();

    words.slice(0, rules.topWords).forEach((word) => {
      if (
        word.length >= rules.minLength &&
        word.length <= rules.maxLength &&
        /^[a-z]+$/.test(word) &&
        !blocked.has(word) &&
        !seen.has(word)
      ) {
        seen.add(word);
        pools[level].push(word);
      }
    });
  });

  return pools;
}


/**
 * Picks a random word that has not been used yet. When every word has been used, the history is cleared and it starts over.
 * @param used words already played, updated by this function
 * @param random returns a number from 0 to 1 (exclusive)
 */
export function pickWord(pool: readonly string[], used: Set<string>, random: () => number): string {
  let fresh = pool.filter((word) => !used.has(word));

  if (fresh.length === 0) {
    pool.forEach((word) => { used.delete(word); });
    fresh = pool.slice();
  }

  const word = fresh[Math.min(fresh.length - 1, Math.floor(random() * fresh.length))];

  used.add(word);

  return word;
}


export type GuessResult = 'correct' | 'wrong' | 'repeat' | 'ignored';

/**
 * One round of Hangman, no drawing
 */
export class HangmanRound {
  readonly guessed = new Set<string>();
  mistakes = 0;

  constructor(readonly word: string) { }

  get status(): 'playing' | 'won' | 'lost' {
    if (this.mistakes >= maxMistakes) {
      return 'lost';
    }

    return this.word.split('').every((letter) => this.guessed.has(letter)) ? 'won' : 'playing';
  }

  /** One entry per letter of the word: the letter if it has been guessed, otherwise an empty string */
  get revealed(): string[] {
    return this.word.split('').map((letter) => (this.guessed.has(letter) ? letter : ''));
  }

  get livesLeft(): number {
    return maxMistakes - this.mistakes;
  }

  isCorrect(letter: string): boolean {
    return this.word.includes(letter);
  }

  guess(letter: string): GuessResult {
    if (this.status !== 'playing' || !/^[a-z]$/.test(letter)) {
      return 'ignored';
    }

    if (this.guessed.has(letter)) {
      return 'repeat';
    }

    this.guessed.add(letter);

    if (this.word.includes(letter)) {
      return 'correct';
    }

    this.mistakes++;

    return 'wrong';
  }
}
