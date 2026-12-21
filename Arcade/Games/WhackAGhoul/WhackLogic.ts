export type GhoulKind = 'ghoul' | 'golden' | 'pumpkin';

export const holeCount = 9;

/** How long a ghoul takes to rise out of its hole and to sink back in (milliseconds) */
export const riseMs = 140;
export const fallMs = 150;

/** How long a whacked ghoul takes to disappear */
export const hitMs = 260;

/** A ghoul cannot be whacked in the first moments of rising, it has to be seen first */
export const whackableAfterMs = 50;

export type Difficulty = {
  name: string,
  roundMs: number,

  /** How long a ghoul stays up (not counting rising and sinking), at the start of the round and at the end */
  stayStartMs: number,
  stayEndMs: number,

  /** Average time between new ghouls, at the start and at the end */
  gapStartMs: number,
  gapEndMs: number,

  /** The most ghouls up at the same time */
  maxActive: number,

  goldenChance: number,
  pumpkinChance: number,
};

export const difficulties: Difficulty[] = [
  { name: 'Easy', roundMs: 30_000, stayStartMs: 1300, stayEndMs: 900, gapStartMs: 900, gapEndMs: 620, maxActive: 2, goldenChance: 0.1, pumpkinChance: 0.12 },
  { name: 'Normal', roundMs: 30_000, stayStartMs: 1000, stayEndMs: 620, gapStartMs: 720, gapEndMs: 430, maxActive: 3, goldenChance: 0.1, pumpkinChance: 0.15 },
  { name: 'Hard', roundMs: 30_000, stayStartMs: 800, stayEndMs: 450, gapStartMs: 600, gapEndMs: 320, maxActive: 4, goldenChance: 0.1, pumpkinChance: 0.18 },
];

export const points = { ghoul: 10, golden: 30, pumpkin: -20 };

/** A ghoul or pumpkin that is out of its hole */
export type Pop = {
  kind: GhoulKind,
  spawnedAt: number,
  stayMs: number,

  /** Set when it was whacked */
  hitAt?: number,

  /** Set once it has been counted as escaped */
  escaped?: boolean,
};

export type WhackOutcome = {
  result: 'ghoul' | 'golden' | 'pumpkin' | 'miss',

  /** Points added (or removed) by this whack, including the combo bonus */
  points: number,
  combo: number,
};

export type UpdateResult = {
  spawned: { hole: number, kind: GhoulKind }[],
  escaped: number[],

  /** Holes that just became empty again */
  cleared: number[],
  isOver: boolean,
};


/**
 * One timed round. All times are given as clock values in milliseconds (Date.now()), so the game and the tests share the same rules.
 */
export class WhackRound {
  readonly holes: (Pop | undefined)[] = new Array<Pop | undefined>(holeCount).fill(undefined);

  score = 0;
  hits = 0;
  escapedCount = 0;
  pumpkinsHit = 0;
  streak = 0;
  bestStreak = 0;

  private nextSpawnAt: number;
  private over = false;

  constructor(
    readonly difficulty: Difficulty,
    readonly startedAt: number,
    private readonly random: () => number = Math.random,
  ) {
    this.nextSpawnAt = startedAt + 600;
  }

  get isOver(): boolean {
    return this.over;
  }

  /** Whole seconds left, never below 0 */
  secondsLeft(now: number): number {
    return Math.max(0, Math.ceil((this.startedAt + this.difficulty.roundMs - now) / 1000));
  }

  /** How much of the round is done, 0 to 1 */
  progress(now: number): number {
    return Math.min(1, Math.max(0, (now - this.startedAt) / this.difficulty.roundMs));
  }

  /** Every 5 hits in a row raises the points per hit, up to triple */
  get multiplier(): number {
    return Math.min(3, 1 + Math.floor(this.streak / 5));
  }

  /** How long the pop that spawns at this moment stays up */
  stayAt(now: number): number {
    const p = this.progress(now);

    return this.difficulty.stayStartMs + ((this.difficulty.stayEndMs - this.difficulty.stayStartMs) * p);
  }

  private gapAt(now: number): number {
    const p = this.progress(now);

    return this.difficulty.gapStartMs + ((this.difficulty.gapEndMs - this.difficulty.gapStartMs) * p);
  }

  /** The time a pop is completely gone again */
  static goneAt(pop: Pop): number {
    if (pop.hitAt !== undefined) {
      return pop.hitAt + hitMs;
    }

    return pop.spawnedAt + riseMs + pop.stayMs + fallMs;
  }

  /** True while a pop can be whacked */
  static isWhackable(pop: Pop, now: number): boolean {
    return pop.hitAt === undefined && now >= pop.spawnedAt + whackableAfterMs && now < pop.spawnedAt + riseMs + pop.stayMs;
  }

  /** Moves the round forward to `now`: spawns new ghouls and clears the ones that have gone */
  update(now: number): UpdateResult {
    const result: UpdateResult = { spawned: [], escaped: [], cleared: [], isOver: false };

    if (this.over) {
      result.isOver = true;

      return result;
    }

    // Escaped ghouls, then empty holes
    this.holes.forEach((pop, hole) => {
      if (!pop) {
        return;
      }

      if (pop.hitAt === undefined && !pop.escaped && now >= pop.spawnedAt + riseMs + pop.stayMs) {
        pop.escaped = true;

        // A pumpkin walking away is the right thing to happen
        if (pop.kind !== 'pumpkin') {
          this.escapedCount++;
          this.streak = 0;
          result.escaped.push(hole);
        }
      }

      if (now >= WhackRound.goneAt(pop)) {
        this.holes[hole] = undefined;
        result.cleared.push(hole);
      }
    });

    if (now >= this.startedAt + this.difficulty.roundMs) {
      this.over = true;
      result.isOver = true;

      this.holes.forEach((pop, hole) => {
        if (pop) {
          this.holes[hole] = undefined;
          result.cleared.push(hole);
        }
      });

      return result;
    }

    // New ghouls. If the round was held up for a long time it spawns one, not a pile.
    if (now >= this.nextSpawnAt) {
      const active = this.holes.filter((pop) => pop !== undefined).length;
      const free: number[] = [];

      this.holes.forEach((pop, hole) => { if (!pop) { free.push(hole); } });

      if (active < this.difficulty.maxActive && free.length > 0) {
        const hole = free[Math.floor(this.random() * free.length)];
        const roll = this.random();
        const kind: GhoulKind = roll < this.difficulty.pumpkinChance ? 'pumpkin' : roll < this.difficulty.pumpkinChance + this.difficulty.goldenChance ? 'golden' : 'ghoul';
        const stay = this.stayAt(now) * (kind === 'golden' ? 0.65 : 1);

        this.holes[hole] = { kind: kind, spawnedAt: now, stayMs: stay };
        result.spawned.push({ hole: hole, kind: kind });
        this.nextSpawnAt = now + (this.gapAt(now) * (0.7 + (this.random() * 0.6)));
      }
      else {
        this.nextSpawnAt = now + 80;
      }
    }

    return result;
  }

  /** The player whacks a hole */
  whack(hole: number, now: number): WhackOutcome {
    const pop = this.holes[hole];

    if (this.over || !pop || !WhackRound.isWhackable(pop, now)) {
      return { result: 'miss', points: 0, combo: this.multiplier };
    }

    pop.hitAt = now;

    if (pop.kind === 'pumpkin') {
      const before = this.score;

      this.score = Math.max(0, this.score + points.pumpkin);
      this.pumpkinsHit++;
      this.streak = 0;

      return { result: 'pumpkin', points: this.score - before, combo: 1 };
    }

    this.hits++;
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);

    const gained = points[pop.kind] * this.multiplier;

    this.score += gained;

    return { result: pop.kind, points: gained, combo: this.multiplier };
  }
}
