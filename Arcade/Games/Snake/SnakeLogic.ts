export type SnakeDirection = 'left' | 'right' | 'up' | 'down';

export const columns = 18;
export const rows = 18;

const delta: Record<SnakeDirection, { x: number, y: number }> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};

const opposite: Record<SnakeDirection, SnakeDirection> = { left: 'right', right: 'left', up: 'down', down: 'up' };

export type Speed = { name: string, stepMs: number };

export const speeds: Speed[] = [
  { name: 'Slow', stepMs: 170 },
  { name: 'Normal', stepMs: 120 },
  { name: 'Fast', stepMs: 85 },
];

export type StepResult = {
  outcome: 'moved' | 'ate' | 'wall' | 'self' | 'won',

  /** The cell the head moved into (or tried to move into when it crashed) */
  head: number,

  /** The cell the tail left, -1 if the snake grew or crashed */
  vacated: number,

  /** The new food cell after eating, -1 otherwise */
  food: number,
};


/**
 * The rules of Snake on a grid. Cells are indices (y * columns + x).
 * `body` holds every cell the snake covers, the head first.
 */
export class SnakeBoard {
  body: number[] = [];

  /** The direction the snake moved in last */
  direction: SnakeDirection = 'right';
  food = -1;
  eaten = 0;

  private queue: SnakeDirection[] = [];
  private occupied: boolean[];

  constructor(
    readonly cols: number = columns,
    readonly rowCount: number = rows,
    private readonly random: () => number = Math.random,
    startLength: number = 3,
  ) {
    this.occupied = new Array<boolean>(cols * rowCount).fill(false);

    // Starts in the middle heading right
    const y = Math.floor(rowCount / 2);
    const headX = Math.floor(cols / 2);

    for (let i = 0; i < startLength; i++) {
      const cell = (y * cols) + (headX - i);

      this.body.push(cell);
      this.occupied[cell] = true;
    }

    this.food = this.pickFood();
  }

  get head(): number {
    return this.body[0];
  }

  get length(): number {
    return this.body.length;
  }

  get cellCount(): number {
    return this.cols * this.rowCount;
  }

  xOf(cell: number): number {
    return cell % this.cols;
  }

  yOf(cell: number): number {
    return Math.floor(cell / this.cols);
  }

  /** The direction the snake will be heading after every queued turn has been made */
  get heading(): SnakeDirection {
    return this.queue.length > 0 ? this.queue[this.queue.length - 1] : this.direction;
  }

  /**
   * Asks the snake to turn. Turns are queued (two at most), so a quick pair of turns around a corner both happen.
   * Turning back on itself or repeating the current direction is ignored.
   * @returns true if the turn was accepted
   */
  turn(direction: SnakeDirection): boolean {
    if (direction === this.heading || direction === opposite[this.heading] || this.queue.length >= 2) {
      return false;
    }

    this.queue.push(direction);

    return true;
  }

  isOccupied(cell: number): boolean {
    return this.occupied[cell];
  }

  /** Moves the snake one cell */
  step(): StepResult {
    const next = this.queue.shift();

    if (next) {
      this.direction = next;
    }

    const d = delta[this.direction];
    const x = this.xOf(this.head) + d.x;
    const y = this.yOf(this.head) + d.y;

    if (x < 0 || y < 0 || x >= this.cols || y >= this.rowCount) {
      return { outcome: 'wall', head: this.head, vacated: -1, food: -1 };
    }

    const target = (y * this.cols) + x;
    const eating = target === this.food;
    const tail = this.body[this.body.length - 1];

    // The tail cell is free to move into because the tail moves away, unless the snake is growing
    if (this.occupied[target] && (eating || target !== tail)) {
      return { outcome: 'self', head: target, vacated: -1, food: -1 };
    }

    this.body.unshift(target);
    this.occupied[target] = true;

    if (eating) {
      this.eaten++;
      this.food = this.pickFood();

      return { outcome: this.food < 0 ? 'won' : 'ate', head: target, vacated: -1, food: this.food };
    }

    this.body.pop();

    // When the head moved into the old tail cell it is occupied again
    this.occupied[tail] = tail === target;

    return { outcome: 'moved', head: target, vacated: tail, food: -1 };
  }

  /** A random empty cell, or -1 when the snake fills the board */
  private pickFood(): number {
    const free = this.cellCount - this.body.length;

    if (free <= 0) {
      return -1;
    }

    let pick = Math.floor(this.random() * free);

    for (let cell = 0; cell < this.cellCount; cell++) {
      if (!this.occupied[cell]) {
        if (pick === 0) {
          return cell;
        }

        pick--;
      }
    }

    return -1;
  }
}


/**
 * Which way to turn so the snake heads toward a point (used when the player taps the board)
 * @param dxPx how far right of the head the point is, in pixels
 * @param dyPx how far below the head the point is, in pixels
 * @param heading the direction the snake is going
 * @param deadZonePx a point closer than this to the head's line does not turn the snake
 * @returns the new direction, or undefined if the snake should keep going straight
 */
export function steerToward(dxPx: number, dyPx: number, heading: SnakeDirection, deadZonePx: number): SnakeDirection | undefined {
  if (heading === 'left' || heading === 'right') {
    return Math.abs(dyPx) < deadZonePx ? undefined : (dyPx < 0 ? 'up' : 'down');
  }

  return Math.abs(dxPx) < deadZonePx ? undefined : (dxPx < 0 ? 'left' : 'right');
}
