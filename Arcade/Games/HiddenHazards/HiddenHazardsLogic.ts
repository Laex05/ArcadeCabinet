export type Difficulty = { name: string, columns: number, rows: number, mines: number };

export const difficulties: Difficulty[] = [
  { name: 'Easy', columns: 8, rows: 8, mines: 10 },
  { name: 'Normal', columns: 11, rows: 11, mines: 22 },
  { name: 'Hard', columns: 14, rows: 14, mines: 40 },
];


export type CellView = 'covered' | 'flagged' | 'open';

export type RevealResult = {
  /** Slots that were uncovered by this move (several when an empty area opened up) */
  opened: number[],
  hitMine: boolean,
};


/**
 * The rules of Hidden Hazards (Minesweeper), no drawing.
 * Mines are placed on the first reveal, never on the slot that was tapped or next to it, so the first tap always opens something.
 */
export class Minefield {
  readonly size: number;
  readonly isMine: boolean[];
  readonly counts: number[];
  readonly view: CellView[];

  private isPlaced = false;
  private openCount = 0;
  private flagCount = 0;
  private lost = false;
  private explodedAt = -1;

  /**
   * @param random returns a number from 0 to 1 (exclusive)
   */
  constructor(readonly columns: number, readonly rows: number, readonly mines: number, private readonly random: () => number) {
    this.size = columns * rows;
    this.isMine = new Array(this.size).fill(false);
    this.counts = new Array(this.size).fill(0);
    this.view = new Array(this.size).fill('covered');
  }

  get isLost(): boolean {
    return this.lost;
  }

  get isWon(): boolean {
    return !this.lost && this.isPlaced && this.openCount === this.size - this.mines;
  }

  get isOver(): boolean {
    return this.lost || this.isWon;
  }

  /** Mines minus flags, can go below zero if too many flags are placed */
  get minesLeft(): number {
    return this.mines - this.flagCount;
  }

  get hasStarted(): boolean {
    return this.isPlaced;
  }

  /** The slot of the mine that was hit, or -1 */
  get exploded(): number {
    return this.explodedAt;
  }

  neighbors(index: number): number[] {
    const column = index % this.columns;
    const row = Math.floor(index / this.columns);
    const result: number[] = [];

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = column + dc;
        const r = row + dr;

        if ((dc !== 0 || dr !== 0) && c >= 0 && c < this.columns && r >= 0 && r < this.rows) {
          result.push((r * this.columns) + c);
        }
      }
    }

    return result;
  }

  toggleFlag(index: number): boolean {
    if (this.isOver || this.view[index] === 'open') {
      return false;
    }

    if (this.view[index] === 'flagged') {
      this.view[index] = 'covered';
      this.flagCount--;
    }
    else {
      this.view[index] = 'flagged';
      this.flagCount++;
    }

    return true;
  }

  /** Uncovers a slot. Flagged and already open slots are left alone. */
  reveal(index: number): RevealResult {
    const nothing: RevealResult = { opened: [], hitMine: false };

    if (this.isOver || this.view[index] !== 'covered') {
      return nothing;
    }

    if (!this.isPlaced) {
      this.placeMines(index);
    }

    if (this.isMine[index]) {
      this.lost = true;
      this.explodedAt = index;
      this.view[index] = 'open';
      this.openCount++;

      return { opened: [index], hitMine: true };
    }

    return { opened: this.floodOpen(index), hitMine: false };
  }

  /**
   * Tapping an open number whose flags add up to its number opens all the other slots around it.
   * (If a flag is in the wrong place that opens a mine, which is the player's own mistake.)
   */
  chord(index: number): RevealResult {
    const nothing: RevealResult = { opened: [], hitMine: false };

    if (this.isOver || this.view[index] !== 'open' || this.counts[index] === 0) {
      return nothing;
    }

    const around = this.neighbors(index);
    const flags = around.filter((n) => this.view[n] === 'flagged').length;

    if (flags !== this.counts[index]) {
      return nothing;
    }

    const opened: number[] = [];
    let hitMine = false;

    around.forEach((n) => {
      if (this.view[n] === 'covered') {
        const result = this.reveal(n);

        opened.push(...result.opened);
        hitMine = hitMine || result.hitMine;
      }
    });

    return { opened: opened, hitMine: hitMine };
  }

  /** Flags every mine (done when the game is won) and returns the slots that changed */
  flagAllMines(): number[] {
    const changed: number[] = [];

    for (let i = 0; i < this.size; i++) {
      if (this.isMine[i] && this.view[i] !== 'flagged') {
        this.view[i] = 'flagged';
        this.flagCount++;
        changed.push(i);
      }
    }

    return changed;
  }

  private floodOpen(start: number): number[] {
    const opened: number[] = [];
    const stack = [start];

    while (stack.length > 0) {
      const index = stack.pop()!;

      if (this.view[index] !== 'covered') {
        continue;
      }

      this.view[index] = 'open';
      this.openCount++;
      opened.push(index);

      if (this.counts[index] === 0) {
        this.neighbors(index).forEach((n) => {
          if (this.view[n] === 'covered') {
            stack.push(n);
          }
        });
      }
    }

    return opened;
  }

  private placeMines(safeIndex: number) {
    const forbidden = new Set<number>([safeIndex, ...this.neighbors(safeIndex)]);
    let candidates: number[] = [];

    for (let i = 0; i < this.size; i++) {
      if (!forbidden.has(i)) {
        candidates.push(i);
      }
    }

    // If the board is so full that the safe area cannot be kept, at least keep the tapped slot itself safe
    if (candidates.length < this.mines) {
      candidates = [];

      for (let i = 0; i < this.size; i++) {
        if (i !== safeIndex) {
          candidates.push(i);
        }
      }
    }

    for (let placed = 0; placed < this.mines && candidates.length > 0; placed++) {
      const pick = Math.min(candidates.length - 1, Math.floor(this.random() * candidates.length));
      const mine = candidates[pick];

      candidates[pick] = candidates[candidates.length - 1];
      candidates.pop();
      this.isMine[mine] = true;
    }

    for (let i = 0; i < this.size; i++) {
      this.counts[i] = this.neighbors(i).filter((n) => this.isMine[n]).length;
    }

    this.isPlaced = true;
  }
}
