import { Color } from "../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../Yuu API/Basic Types/Vector2";
import { UIElement } from "../../Yuu API/UI/UI";


export const GameColors = {
  x: new Color(1, 0.45, 0.55, 1),
  o: new Color(0.4, 0.85, 1, 1),
  gold: new Color(1, 0.85, 0.3, 1),
  good: new Color(0.5, 1, 0.6, 1),
  bad: new Color(1, 0.5, 0.5, 1),
  white: new Color(1, 1, 1, 1),
  dark: new Color(0.06, 0.06, 0.12, 1),
};


export function withAlpha(color: Color, alpha: number): Color {
  return new Color(color.r, color.g, color.b, color.a * alpha);
}


/**
 * Points around a rounded rectangle (convex, clockwise), usable for polygon fills and closed polylines
 */
export function roundedRectPoints(cx: number, cy: number, width: number, height: number, radius: number, segmentsPerCorner: number = 5): Vector2[] {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  const points: Vector2[] = [];

  // Corner centers and the angle each corner starts at, going clockwise from the top left
  const corners: [number, number, number][] = [
    [cx - (width / 2) + r, cy - (height / 2) + r, Math.PI],
    [cx + (width / 2) - r, cy - (height / 2) + r, Math.PI * 1.5],
    [cx + (width / 2) - r, cy + (height / 2) - r, 0],
    [cx - (width / 2) + r, cy + (height / 2) - r, Math.PI * 0.5],
  ];

  corners.forEach(([x, y, startAngle]) => {
    for (let i = 0; i <= segmentsPerCorner; i++) {
      const a = startAngle + ((i / segmentsPerCorner) * (Math.PI / 2));

      points.push(new Vector2(x + (Math.cos(a) * r), y + (Math.sin(a) * r)));
    }
  });

  return points;
}

export function fillRoundedRect(element: UIElement, cx: number, cy: number, width: number, height: number, radius: number, color: Color) {
  const points = roundedRectPoints(cx, cy, width, height, radius);

  element.draw.polygon(points, points.map(() => color));
}

export function strokeRoundedRect(element: UIElement, cx: number, cy: number, width: number, height: number, radius: number, color: Color, lineWidth: number) {
  const points = roundedRectPoints(cx, cy, width, height, radius);

  points.push(points[0].clone());

  element.draw.polyLine(points, [color], lineWidth);
}

export function fillDisc(element: UIElement, cx: number, cy: number, radius: number, color: Color) {
  element.draw.circle(new Vector2(cx, cy), radius, color);
}

export function strokeCircle(element: UIElement, cx: number, cy: number, radius: number, color: Color, lineWidth: number, segments: number = 32) {
  const points: Vector2[] = [];

  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;

    points.push(new Vector2(cx + (Math.cos(a) * radius), cy + (Math.sin(a) * radius)));
  }

  element.draw.polyLine(points, [color], lineWidth);
}

/**
 * Draws text centered on a point, using the same vertical offset the Menu uses for centered text
 */
export function drawCenteredText(element: UIElement, cx: number, cy: number, text: string, fontSize: number, color: Color, boxWidth: number = 400) {
  element.draw.text(new Vector2(cx - (boxWidth / 2), cy - (4 + (fontSize / 2))), text, 'Center', boxWidth, fontSize, 1, 0, color, undefined, 0);
}


/**
 * How far an emoji sits below where ordinary text of the same size would, as a fraction of the font size.
 * Emoji glyphs have a taller ascent, so drawing them like normal text leaves them in the lower half of the space.
 */
export const emojiOffsetEm = 0.26;

/**
 * Draws an emoji centered on a point (compensates for the emoji font's taller ascent)
 */
export function drawCenteredEmoji(element: UIElement, cx: number, cy: number, emoji: string, fontSize: number, boxWidth: number = 400) {
  drawCenteredText(element, cx, cy - (emojiOffsetEm * fontSize), emoji, fontSize, Color.white, boxWidth);
}


/**
 * A bright color for a hue from 0 to 1 (red, yellow, green, cyan, blue, magenta, back to red), good for rainbow celebrations
 */
export function hueColor(hue: number): Color {
  const h = ((hue % 1) + 1) % 1 * 6;
  const x = 1 - Math.abs((h % 2) - 1);
  const [r, g, b] = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];

  return new Color(0.35 + (r * 0.65), 0.35 + (g * 0.65), 0.35 + (b * 0.65), 1);
}


export type ArrowDirection = 'left' | 'right' | 'up' | 'down';

/**
 * Draws a solid arrow (a triangle head and a stem) centered on a point, so direction buttons do not depend on font glyphs
 * @param size width and height of the arrow in pixels
 */
export function drawArrow(element: UIElement, cx: number, cy: number, direction: ArrowDirection, size: number, color: Color) {
  const s = size / 2;

  // Drawn pointing right, then turned
  const head: [number, number][] = [[0, -s * 0.8], [s, 0], [0, s * 0.8]];
  const stem: [number, number][] = [[-s, -s * 0.28], [0.05 * s, -s * 0.28], [0.05 * s, s * 0.28], [-s, s * 0.28]];

  const turn = ([x, y]: [number, number]): Vector2 => {
    switch (direction) {
      case 'right': return new Vector2(cx + x, cy + y);
      case 'left': return new Vector2(cx - x, cy - y);
      case 'up': return new Vector2(cx + y, cy - x);
      case 'down': return new Vector2(cx - y, cy + x);
    }
  };

  [head, stem].forEach((shape) => {
    const points = shape.map(turn);

    element.draw.polygon(points, points.map(() => color));
  });
}
