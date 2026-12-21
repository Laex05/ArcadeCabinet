/** Boards are 81 numbers, row by row, 0 is an empty cell */
export type Grid = number[];

export type Level = 'Easy' | 'Normal' | 'Hard';

/** How many numbers are given at the start. Fewer clues means a harder puzzle. */
export const clueTargets: Record<Level, number> = { Easy: 38, Normal: 31, Hard: 26 };

const allDigits = 0b1_1111_1111;


export const rowOf = (index: number) => Math.floor(index / 9);
export const columnOf = (index: number) => index % 9;
export const boxOf = (index: number) => (Math.floor(rowOf(index) / 3) * 3) + Math.floor(columnOf(index) / 3);

/** Every cell that shares a row, column or box with this one (not including itself) */
export const peers: number[][] = [];

for (let i = 0; i < 81; i++) {
  const list: number[] = [];

  for (let j = 0; j < 81; j++) {
    if (j !== i && (rowOf(j) === rowOf(i) || columnOf(j) === columnOf(i) || boxOf(j) === boxOf(i))) {
      list.push(j);
    }
  }

  peers.push(list);
}


/**
 * Counts how many solutions a puzzle has, stopping at `limit` (2 is enough to know if it is unique).
 * Uses bit masks and always fills the cell with the fewest options next, which is fast enough for generating puzzles.
 * @param solutionOut if given, receives the first solution found
 */
export function countSolutions(puzzle: Grid, limit: number, solutionOut?: Grid): number {
  const grid = puzzle.slice();
  const rowMask = new Array(9).fill(0);
  const columnMask = new Array(9).fill(0);
  const boxMask = new Array(9).fill(0);

  for (let i = 0; i < 81; i++) {
    if (grid[i] !== 0) {
      const bit = 1 << (grid[i] - 1);

      if ((rowMask[rowOf(i)] & bit) || (columnMask[columnOf(i)] & bit) || (boxMask[boxOf(i)] & bit)) {
        return 0; // the given numbers already clash
      }

      rowMask[rowOf(i)] |= bit;
      columnMask[columnOf(i)] |= bit;
      boxMask[boxOf(i)] |= bit;
    }
  }

  let found = 0;

  const search = (): boolean => {
    let bestIndex = -1;
    let bestOptions = 0;
    let bestCount = 10;

    for (let i = 0; i < 81; i++) {
      if (grid[i] === 0) {
        const options = allDigits & ~(rowMask[rowOf(i)] | columnMask[columnOf(i)] | boxMask[boxOf(i)]);
        const count = bitCount(options);

        if (count < bestCount) {
          bestCount = count;
          bestIndex = i;
          bestOptions = options;

          if (count <= 1) {
            break;
          }
        }
      }
    }

    if (bestIndex < 0) {
      found++;

      if (found === 1 && solutionOut) {
        for (let i = 0; i < 81; i++) { solutionOut[i] = grid[i]; }
      }

      return found >= limit;
    }

    if (bestCount === 0) {
      return false;
    }

    const r = rowOf(bestIndex);
    const c = columnOf(bestIndex);
    const b = boxOf(bestIndex);

    for (let digit = 1; digit <= 9; digit++) {
      const bit = 1 << (digit - 1);

      if (bestOptions & bit) {
        grid[bestIndex] = digit;
        rowMask[r] |= bit;
        columnMask[c] |= bit;
        boxMask[b] |= bit;

        const isDone = search();

        grid[bestIndex] = 0;
        rowMask[r] &= ~bit;
        columnMask[c] &= ~bit;
        boxMask[b] &= ~bit;

        if (isDone) {
          return true;
        }
      }
    }

    return false;
  };

  search();

  return found;
}


function bitCount(value: number): number {
  let count = 0;

  while (value) {
    value &= value - 1;
    count++;
  }

  return count;
}


/** A complete valid board, different every time */
export function generateSolution(random: () => number): Grid {
  // Fill the board by solving an empty one with shuffled digit order
  const grid: Grid = new Array(81).fill(0);
  const rowMask = new Array(9).fill(0);
  const columnMask = new Array(9).fill(0);
  const boxMask = new Array(9).fill(0);

  const fill = (index: number): boolean => {
    if (index === 81) {
      return true;
    }

    const r = rowOf(index);
    const c = columnOf(index);
    const b = boxOf(index);
    const digits = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], random);

    for (const digit of digits) {
      const bit = 1 << (digit - 1);

      if (!((rowMask[r] | columnMask[c] | boxMask[b]) & bit)) {
        grid[index] = digit;
        rowMask[r] |= bit;
        columnMask[c] |= bit;
        boxMask[b] |= bit;

        if (fill(index + 1)) {
          return true;
        }

        grid[index] = 0;
        rowMask[r] &= ~bit;
        columnMask[c] &= ~bit;
        boxMask[b] &= ~bit;
      }
    }

    return false;
  };

  fill(0);

  return grid;
}


function shuffled<T>(items: T[], random: () => number): T[] {
  const copy = items.slice();

  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));

    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}


export type Puzzle = { puzzle: Grid, solution: Grid };

/**
 * Makes a puzzle with exactly one solution by taking numbers out of a finished board, one at a time,
 * keeping each removal only if the puzzle still has a single solution.
 * @param random returns a number from 0 to 1 (exclusive)
 */
export function generatePuzzle(level: Level, random: () => number): Puzzle {
  const solution = generateSolution(random);
  const puzzle = solution.slice();
  const order = shuffled([...Array(81).keys()], random);
  const target = clueTargets[level];
  let clues = 81;

  for (const index of order) {
    if (clues <= target) {
      break;
    }

    const kept = puzzle[index];

    puzzle[index] = 0;

    if (countSolutions(puzzle, 2) === 1) {
      clues--;
    }
    else {
      puzzle[index] = kept;
    }
  }

  return { puzzle: puzzle, solution: solution };
}


/**
 * Cells whose number appears again in the same row, column or box
 */
export function findConflicts(grid: Grid): Set<number> {
  const conflicts = new Set<number>();

  for (let i = 0; i < 81; i++) {
    if (grid[i] !== 0 && peers[i].some((p) => grid[p] === grid[i])) {
      conflicts.add(i);
    }
  }

  return conflicts;
}


export function isSolved(grid: Grid): boolean {
  return grid.every((value) => value !== 0) && findConflicts(grid).size === 0;
}
