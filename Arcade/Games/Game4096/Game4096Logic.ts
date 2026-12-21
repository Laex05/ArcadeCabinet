import { swipeDirection } from "../../GameKit/Swipe";


export const boardSize = 4;
export const cellCount = boardSize * boardSize;
export const goalValue = 4096;

export type Direction = 'left' | 'right' | 'up' | 'down';

export type TileMove = {
  /** The tile that moves */
  id: number,

  /** Cell index (row * 4 + column) before and after */
  from: number,
  to: number,

  /** If set, this tile slides into the tile with this id and disappears (the other tile doubles) */
  mergesInto?: number,
};

export type SlideResult = {
  /** False if nothing could move, in which case nothing changed */
  moved: boolean,
  moves: TileMove[],

  /** Tiles that doubled this move (id and the new value) */
  merged: { id: number, value: number }[],
  scoreGained: number,
};

export type SpawnResult = { id: number, index: number, value: number };


/**
 * The 4 x 4 board. Every tile has an id so the game can animate each one separately.
 * Cells hold a tile id (0 is empty).
 */
export class Board4096 {
  /** Tile id in each cell, 0 when empty */
  readonly cells: number[] = new Array<number>(cellCount).fill(0);
  private readonly values = new Map<number, number>();
  private nextID = 1;

  score = 0;

  constructor(private readonly random: () => number = Math.random) { }

  /** The number on the tile in a cell, 0 when empty */
  valueAt(index: number): number {
    return this.cells[index] === 0 ? 0 : (this.values.get(this.cells[index]) ?? 0);
  }

  valueOf(id: number): number {
    return this.values.get(id) ?? 0;
  }

  get highest(): number {
    let best = 0;

    this.cells.forEach((id) => { best = Math.max(best, this.valueOf(id)); });

    return best;
  }

  get emptyCount(): number {
    return this.cells.filter((id) => id === 0).length;
  }

  /** Puts a new tile on a random empty cell: 90% a 2 and 10% a 4. Returns undefined if the board is full. */
  spawn(forcedValue?: number): SpawnResult | undefined {
    const empty: number[] = [];

    this.cells.forEach((id, i) => { if (id === 0) { empty.push(i); } });

    if (empty.length === 0) {
      return undefined;
    }

    const index = empty[Math.floor(this.random() * empty.length)];
    const value = forcedValue ?? (this.random() < 0.9 ? 2 : 4);

    return this.place(index, value);
  }

  /** Puts a tile on a specific empty cell (used by spawn and by tests) */
  place(index: number, value: number): SpawnResult {
    const id = this.nextID++;

    this.cells[index] = id;
    this.values.set(id, value);

    return { id: id, index: index, value: value };
  }

  /**
   * Slides every tile as far as it goes in a direction. Two equal tiles that meet join once per move,
   * the tiles closest to the wall join first (so 2 2 2 2 sliding left becomes 4 4).
   */
  slide(direction: Direction): SlideResult {
    const result: SlideResult = { moved: false, moves: [], merged: [], scoreGained: 0 };

    for (let line = 0; line < boardSize; line++) {
      const indices = lineIndices(direction, line);

      // The tiles in this line, starting with the one closest to the wall they slide toward
      const tiles = indices.filter((index) => this.cells[index] !== 0).map((index) => ({ id: this.cells[index], from: index }));

      const placed: { id: number, to: number, value: number, canMerge: boolean }[] = [];

      tiles.forEach((tile) => {
        const value = this.valueOf(tile.id);
        const last = placed[placed.length - 1];

        if (last && last.canMerge && last.value === value) {
          last.value = value * 2;
          last.canMerge = false;

          result.moves.push({ id: tile.id, from: tile.from, to: last.to, mergesInto: last.id });
          result.merged.push({ id: last.id, value: last.value });
          result.scoreGained += last.value;
        }
        else {
          placed.push({ id: tile.id, to: indices[placed.length], value: value, canMerge: true });
        }
      });

      // Moves for tiles that did not merge
      placed.forEach((tile) => {
        const from = tiles.find((t) => t.id === tile.id)?.from ?? -1;

        if (from !== tile.to) {
          result.moves.push({ id: tile.id, from: from, to: tile.to });
        }
      });

      // Write the line back
      const mergedAway = new Set(result.moves.filter((m) => m.mergesInto !== undefined).map((m) => m.id));

      indices.forEach((index) => { this.cells[index] = 0; });
      placed.forEach((tile) => {
        this.cells[tile.to] = tile.id;
        this.values.set(tile.id, tile.value);
      });
      mergedAway.forEach((id) => { this.values.delete(id); });
    }

    result.moved = result.moves.length > 0;
    this.score += result.scoreGained;

    return result;
  }

  /** True if any slide would change the board */
  canMove(): boolean {
    if (this.emptyCount > 0) {
      return true;
    }

    for (let row = 0; row < boardSize; row++) {
      for (let column = 0; column < boardSize; column++) {
        const value = this.valueAt((row * boardSize) + column);

        if ((column + 1 < boardSize && this.valueAt((row * boardSize) + column + 1) === value) || (row + 1 < boardSize && this.valueAt(((row + 1) * boardSize) + column) === value)) {
          return true;
        }
      }
    }

    return false;
  }

  /** The numbers on the board as rows, 0 for empty (handy for tests and debugging) */
  toRows(): number[][] {
    const rows: number[][] = [];

    for (let row = 0; row < boardSize; row++) {
      rows.push(this.cells.slice(row * boardSize, (row + 1) * boardSize).map((id) => this.valueOf(id)));
    }

    return rows;
  }
}


/** Cell indices of one row or column, starting at the wall the tiles slide toward */
export function lineIndices(direction: Direction, line: number): number[] {
  const indices: number[] = [];

  for (let i = 0; i < boardSize; i++) {
    switch (direction) {
      case 'left': indices.push((line * boardSize) + i); break;
      case 'right': indices.push((line * boardSize) + (boardSize - 1 - i)); break;
      case 'up': indices.push((i * boardSize) + line); break;
      case 'down': indices.push(((boardSize - 1 - i) * boardSize) + line); break;
    }
  }

  return indices;
}


export { swipeDirection };
