export const columns = 7;
export const rows = 6;

/** What is in a slot */
export const emptySlot = 0;
export const playerDisc = 1;
export const aiDisc = 2;

export type Disc = 0 | 1 | 2;

const winScore = 100_000;


export function otherDisc(disc: Disc): Disc {
  return disc === playerDisc ? aiDisc : playerDisc;
}


/**
 * A Four In A Row board. Slots are stored column by column, row 0 is the bottom.
 * Moves can be made and taken back, which is what the AI search does.
 */
export class ConnectBoard {
  readonly slots: Disc[] = new Array(columns * rows).fill(emptySlot);
  readonly heights: number[] = new Array(columns).fill(0);
  moveCount = 0;

  static index(column: number, row: number): number {
    return (column * rows) + row;
  }

  at(column: number, row: number): Disc {
    return this.slots[ConnectBoard.index(column, row)];
  }

  canDrop(column: number): boolean {
    return column >= 0 && column < columns && this.heights[column] < rows;
  }

  get isFull(): boolean {
    return this.moveCount >= columns * rows;
  }

  /**
   * Drops a disc
   * @returns the row it landed in, or -1 if the column is full
   */
  drop(column: number, disc: Disc): number {
    if (!this.canDrop(column)) {
      return -1;
    }

    const row = this.heights[column]++;

    this.slots[ConnectBoard.index(column, row)] = disc;
    this.moveCount++;

    return row;
  }

  /** Takes back the last disc dropped in a column */
  undo(column: number) {
    const row = --this.heights[column];

    this.slots[ConnectBoard.index(column, row)] = emptySlot;
    this.moveCount--;
  }

  /**
   * If the disc at this slot is part of four or more in a row, returns every slot in that line (as slot indexes)
   */
  winningLine(column: number, row: number): number[] | undefined {
    const disc = this.at(column, row);

    if (disc === emptySlot) {
      return undefined;
    }

    for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const line = [ConnectBoard.index(column, row)];

      for (const sign of [1, -1]) {
        let c = column + (dc * sign);
        let r = row + (dr * sign);

        while (c >= 0 && c < columns && r >= 0 && r < rows && this.at(c, r) === disc) {
          line.push(ConnectBoard.index(c, r));
          c += dc * sign;
          r += dr * sign;
        }
      }

      if (line.length >= 4) {
        return line;
      }
    }

    return undefined;
  }

  clone(): ConnectBoard {
    const copy = new ConnectBoard();

    this.slots.forEach((disc, i) => { copy.slots[i] = disc; });
    this.heights.forEach((height, i) => { copy.heights[i] = height; });
    copy.moveCount = this.moveCount;

    return copy;
  }
}


// Every group of four slots that wins, as slot indexes
const windows: number[][] = [];

for (let c = 0; c < columns; c++) {
  for (let r = 0; r < rows; r++) {
    for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const endC = c + (3 * dc);
      const endR = r + (3 * dr);

      if (endC < columns && endR >= 0 && endR < rows) {
        windows.push([0, 1, 2, 3].map((k) => ConnectBoard.index(c + (k * dc), r + (k * dr))));
      }
    }
  }
}

/** Search order, the middle columns are best so they are tried first (it makes the search much faster) */
const columnOrder = [3, 2, 4, 1, 5, 0, 6];


/** How good the board looks for `disc` (positive is good), used when the search runs out of depth */
function evaluate(board: ConnectBoard, disc: Disc): number {
  const slots = board.slots;
  let score = 0;

  for (let r = 0; r < rows; r++) {
    if (slots[ConnectBoard.index(3, r)] === disc) { score += 4; }
    else if (slots[ConnectBoard.index(3, r)] !== emptySlot) { score -= 4; }
  }

  for (let w = 0; w < windows.length; w++) {
    const window = windows[w];
    let mine = 0;
    let theirs = 0;

    for (let k = 0; k < 4; k++) {
      const value = slots[window[k]];

      if (value === disc) { mine++; }
      else if (value !== emptySlot) { theirs++; }
    }

    if (theirs === 0) {
      if (mine === 3) { score += 6; }
      else if (mine === 2) { score += 2; }
    }
    else if (mine === 0) {
      if (theirs === 3) { score -= 7; }
      else if (theirs === 2) { score -= 2; }
    }
  }

  return score;
}


export type SearchOptions = {
  /** How many moves ahead to look at most */
  maxDepth: number,

  /** Stop deepening after this long. The best move from the last completed depth is used. */
  timeBudgetMs?: number,

  /** The chance (0 to 1) of ignoring the search and dropping anywhere, so that easier levels make mistakes */
  blunderChance?: number,

  /** Pick randomly between equally good moves (otherwise the one nearest the middle) */
  randomizeTies?: boolean,

  random?: () => number,
};


/**
 * Chooses the column for `disc` to play. Never returns a full column (the board must have a free column).
 */
export function chooseColumn(board: ConnectBoard, disc: Disc, options: SearchOptions): number {
  const random = options.random ?? Math.random;
  const open = columnOrder.filter((column) => board.canDrop(column));

  if (open.length === 1) {
    return open[0];
  }

  if (options.blunderChance && random() < options.blunderChance) {
    return open[Math.floor(random() * open.length)];
  }

  const work = board.clone();
  const deadline = options.timeBudgetMs ? Date.now() + options.timeBudgetMs : Infinity;
  let nodes = 0;
  let isOutOfTime = false;

  // Scores from the point of view of the disc that is about to move
  const negamax = (depth: number, alpha: number, beta: number, mover: Disc): number => {
    if (work.isFull) {
      return 0;
    }

    if (depth === 0) {
      return evaluate(work, mover);
    }

    if ((++nodes & 1023) === 0 && Date.now() > deadline) {
      isOutOfTime = true;
    }

    if (isOutOfTime) {
      return 0;
    }

    let best = -Infinity;

    for (const column of columnOrder) {
      if (!work.canDrop(column)) {
        continue;
      }

      const row = work.drop(column, mover);
      const score = work.winningLine(column, row) ? winScore + depth : -negamax(depth - 1, -beta, -alpha, otherDisc(mover));

      work.undo(column);

      if (score > best) {
        best = score;
      }

      if (best > alpha) {
        alpha = best;
      }

      if (alpha >= beta) {
        break;
      }
    }

    return best;
  };

  let chosen = open[0];

  for (let depth = 1; depth <= options.maxDepth; depth++) {
    const scores: { column: number, score: number }[] = [];
    let alpha = -Infinity;

    for (const column of open) {
      const row = work.drop(column, disc);
      const score = work.winningLine(column, row) ? winScore + depth : -negamax(depth - 1, -Infinity, -alpha + (options.randomizeTies ? 1 : 0), otherDisc(disc));

      work.undo(column);

      if (isOutOfTime) {
        break;
      }

      scores.push({ column: column, score: score });

      if (score > alpha) {
        alpha = score;
      }
    }

    if (isOutOfTime) {
      break;
    }

    const best = Math.max(...scores.map((entry) => entry.score));
    const bestColumns = scores.filter((entry) => entry.score === best).map((entry) => entry.column);

    chosen = options.randomizeTies ? bestColumns[Math.floor(random() * bestColumns.length)] : bestColumns[0];

    // A forced win or loss will not change by looking deeper
    if (Math.abs(best) >= winScore) {
      break;
    }
  }

  return chosen;
}


export type Level = 'Easy' | 'Normal' | 'Hard';

export const levelSearch: Record<Level, SearchOptions> = {
  Easy: { maxDepth: 2, blunderChance: 0.3, randomizeTies: true },
  Normal: { maxDepth: 4, blunderChance: 0.05, randomizeTies: true },
  Hard: { maxDepth: 8, timeBudgetMs: 600, randomizeTies: false },
};
