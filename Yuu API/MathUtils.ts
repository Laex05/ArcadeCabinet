


export const MathUtils = {
  lerp,
}


/**
 * Linear interpolate from a starting value to an ending value
 * @param start value
 * @param end value
 * @param percent of the way there
 * @returns number
 */
function lerp(start: number, end: number, percent: number): number {
  const distance = end - start;
  return start + (distance * percent);
}