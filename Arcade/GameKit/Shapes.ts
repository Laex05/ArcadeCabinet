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
