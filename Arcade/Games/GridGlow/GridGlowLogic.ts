export const gridSize = 5;


/** The cells a press toggles: the cell itself and its direct neighbours (no wrapping) */
export function affectedCells(index: number, size: number = gridSize): number[] {
  const row = Math.floor(index / size);
  const column = index % size;
  const cells = [index];

  if (row > 0) { cells.push(index - size); }
  if (row < size - 1) { cells.push(index + size); }
  if (column > 0) { cells.push(index - 1); }
  if (column < size - 1) { cells.push(index + 1); }

  return cells;
}


/** Presses a cell, changing the board in place */
export function press(lights: boolean[], index: number, size: number = gridSize) {
  affectedCells(index, size).forEach((cell) => { lights[cell] = !lights[cell]; });
}


export function isSolved(lights: readonly boolean[]): boolean {
  return lights.every((light) => !light);
}


/**
 * Builds a puzzle by pressing random distinct cells on a solved board, so it can always be solved
 * and `presses` is an upper bound on the moves needed.
 * @param random returns a number from 0 to 1 (exclusive)
 */
export function scramble(presses: number, random: () => number, size: number = gridSize): boolean[] {
  for (; ;) {
    const lights: boolean[] = new Array(size * size).fill(false);
    const cells: number[] = [];

    for (let i = 0; i < size * size; i++) { cells.push(i); }

    for (let i = 0; i < presses; i++) {
      const pick = Math.floor(random() * cells.length);

      press(lights, cells[pick], size);
      cells.splice(pick, 1);
    }

    // A few unlucky combinations cancel out completely, try again
    if (!isSolved(lights)) {
      return lights;
    }
  }
}


/**
 * Finds the smallest set of cells that turns every light off (solving the puzzle over GF(2) with Gaussian elimination).
 * Pressing order does not matter and pressing a cell twice does nothing, so a solution is just a set of cells.
 * @returns cell indexes, or undefined if the board has no solution
 */
export function solve(lights: readonly boolean[], size: number = gridSize): number[] | undefined {
  const n = size * size;

  // Row r of the matrix says which presses toggle light r, the last column is the light itself
  const rows: number[][] = [];

  for (let r = 0; r < n; r++) {
    const row: number[] = new Array(n + 1).fill(0);

    affectedCells(r, size).forEach((c) => { row[c] = 1; }); // symmetric, so the press columns equal the toggled rows
    row[n] = lights[r] ? 1 : 0;
    rows.push(row);
  }

  const pivotColumnOfRow: number[] = [];
  let rank = 0;

  for (let column = 0; column < n && rank < n; column++) {
    let pivot = -1;

    for (let r = rank; r < n; r++) {
      if (rows[r][column] === 1) { pivot = r; break; }
    }

    if (pivot < 0) {
      continue;
    }

    [rows[rank], rows[pivot]] = [rows[pivot], rows[rank]];

    for (let r = 0; r < n; r++) {
      if (r !== rank && rows[r][column] === 1) {
        for (let k = column; k <= n; k++) { rows[r][k] ^= rows[rank][k]; }
      }
    }

    pivotColumnOfRow[rank] = column;
    rank++;
  }

  // A row of all zeros that still equals 1 means no solution
  for (let r = rank; r < n; r++) {
    if (rows[r][n] === 1) {
      return undefined;
    }
  }

  const pivotColumns = new Set(pivotColumnOfRow);
  const freeColumns: number[] = [];

  for (let c = 0; c < n; c++) {
    if (!pivotColumns.has(c)) { freeColumns.push(c); }
  }

  // Try every setting of the free presses (2^free, only 4 for 5x5), the pivot presses follow from them
  let best: number[] | undefined;

  for (let mask = 0; mask < (1 << freeColumns.length); mask++) {
    const presses: number[] = new Array(n).fill(0);

    freeColumns.forEach((column, i) => { presses[column] = (mask >> i) & 1; });

    for (let r = 0; r < rank; r++) {
      let value = rows[r][n];

      freeColumns.forEach((column) => { value ^= rows[r][column] & presses[column]; });
      presses[pivotColumnOfRow[r]] = value;
    }

    const cells = presses.map((value, i) => (value ? i : -1)).filter((i) => i >= 0);

    if (!best || cells.length < best.length) {
      best = cells;
    }
  }

  return best;
}
