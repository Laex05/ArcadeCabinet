import { Vector2 } from "../../Yuu API/Basic Types/Vector2";
import { ArcadeLayout } from "./GameTypes";


/**
 * Converts pixels to a UV fraction of the 1024 x 1024 arcade screen
 */
export function px(pixels: number): number {
  return pixels / ArcadeLayout.sizePx;
}


/**
 * A grid of equally sized cells positioned on the screen. All measurements are in pixels except the center, which is a UV fraction.
 * Every point inside the grid belongs to a cell (a point in the gap between two cells belongs to the cell before it),
 * so taps never fall into dead space.
 */
export class GridLayout {
  readonly widthPx: number;
  readonly heightPx: number;

  constructor(
    readonly centerX: number,
    readonly centerY: number,
    readonly columns: number,
    readonly rows: number,
    readonly cellPx: number,
    readonly gapPx: number,
  ) {
    this.widthPx = (columns * cellPx) + ((columns - 1) * gapPx);
    this.heightPx = (rows * cellPx) + ((rows - 1) * gapPx);
  }

  get pitchPx(): number {
    return this.cellPx + this.gapPx;
  }

  /** Center of the whole grid as a UV position */
  get center(): Vector2 {
    return new Vector2(this.centerX, this.centerY);
  }

  /** Size of the whole grid as a UV scale (also the clickable area) */
  get size(): Vector2 {
    return new Vector2(px(this.widthPx), px(this.heightPx));
  }

  /** Center of a cell as a UV position */
  cellCenter(column: number, row: number): Vector2 {
    return new Vector2(this.centerX + px(this.cellOffsetPx(column, this.columns)), this.centerY + px(this.cellOffsetPx(row, this.rows)));
  }

  /** Center of a cell in pixels, relative to the center of the grid (useful inside a layer's draw function) */
  cellOffset(column: number, row: number): Vector2 {
    return new Vector2(this.cellOffsetPx(column, this.columns), this.cellOffsetPx(row, this.rows));
  }

  /**
   * Which cell a UV position is inside
   * @returns the cell, or undefined if the position is outside the grid
   */
  cellAt(uv: Vector2): { column: number, row: number, index: number } | undefined {
    const localX = ((uv.x - this.centerX) * ArcadeLayout.sizePx) + (this.widthPx / 2);
    const localY = ((uv.y - this.centerY) * ArcadeLayout.sizePx) + (this.heightPx / 2);

    if (localX < 0 || localY < 0 || localX > this.widthPx || localY > this.heightPx) {
      return undefined;
    }

    const column = Math.min(this.columns - 1, Math.floor(localX / this.pitchPx));
    const row = Math.min(this.rows - 1, Math.floor(localY / this.pitchPx));

    return { column: column, row: row, index: (row * this.columns) + column };
  }

  private cellOffsetPx(position: number, count: number): number {
    return (position - ((count - 1) / 2)) * this.pitchPx;
  }
}
