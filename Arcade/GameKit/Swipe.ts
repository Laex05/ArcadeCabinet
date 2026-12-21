export type SwipeDirection = 'left' | 'right' | 'up' | 'down';


/**
 * Turns a swipe into a direction
 * @param dx pixels moved to the right
 * @param dy pixels moved down
 * @param thresholdPx how far the swipe must go before it counts
 * @returns the direction, or undefined if the swipe has not gone far enough yet
 */
export function swipeDirection(dx: number, dy: number, thresholdPx: number): SwipeDirection | undefined {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < thresholdPx) {
    return undefined;
  }

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? 'right' : 'left';
  }

  return dy > 0 ? 'down' : 'up';
}
