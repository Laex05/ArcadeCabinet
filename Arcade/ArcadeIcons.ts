import { Color } from "../Yuu API/Basic Types/Color";
import { Vector2 } from "../Yuu API/Basic Types/Vector2";
import { UIDrawFunction, UIElement } from "../Yuu API/UI/UI";


// Icons are drawn around the origin (0, 0) of the tile, shifted up to leave room for the game name below.
// Everything is drawn with shapes so it works even if the font has no symbol glyphs.
const iconShiftY = -26;

const palette = {
  red: new Color(1, 0.35, 0.4, 1),
  yellow: new Color(1, 0.85, 0.25, 1),
  green: new Color(0.35, 0.9, 0.45, 1),
  blue: new Color(0.35, 0.6, 1, 1),
  cyan: new Color(0.4, 0.9, 1, 1),
  dark: new Color(0.06, 0.06, 0.12, 1),
  dim: new Color(0.22, 0.22, 0.3, 1),
  paper: new Color(0.95, 0.96, 1, 1),
  tile: new Color(0.93, 0.75, 0.3, 1),
};


export const ArcadeIcons: Record<string, UIDrawFunction> = {
  ticTacToe: (pos, element, style) => {
    const o = origin(pos);
    const c = style.text.color;

    line(element, o, -16, -50, -16, 50, c, 5);
    line(element, o, 16, -50, 16, 50, c, 5);
    line(element, o, -50, -16, 50, -16, c, 5);
    line(element, o, -50, 16, 50, 16, c, 5);

    line(element, o, -42, -42, -24, -24, palette.red, 7);
    line(element, o, -42, -24, -24, -42, palette.red, 7);
    ring(element, o, 0, 0, 11, palette.cyan, 6);
    line(element, o, 24, 24, 42, 42, palette.red, 7);
    line(element, o, 24, 42, 42, 24, palette.red, 7);
  },

  fourInARow: (pos, element) => {
    const o = origin(pos);

    box(element, o, 0, 0, 112, 92, new Color(0.18, 0.35, 0.9, 1));

    const grid = ['....', '.YR.', 'RYRY'];
    const xs = [-39, -13, 13, 39];
    const ys = [-27, 0, 27];

    grid.forEach((row, r) => {
      row.split('').forEach((cell, col) => {
        const color = cell === 'R' ? palette.red : (cell === 'Y' ? palette.yellow : palette.dark);
        disc(element, o, xs[col], ys[r], 10, color);
      });
    });
  },

  memoryMatch: (pos, element, style) => {
    const o = origin(pos);

    // Face down card
    box(element, o, -30, 0, 46, 66, new Color(0.3, 0.35, 0.8, 1));
    outline(element, o, -30, 0, 46, 66, style.text.color, 3);
    ring(element, o, -30, 0, 9, style.text.color, 3);

    // Face up card
    box(element, o, 30, 0, 46, 66, palette.paper);
    disc(element, o, 30, 0, 13, palette.red);
  },

  gridGlow: (pos, element) => {
    const o = origin(pos);
    const lit = [0, 1, 0, 1, 1, 1, 0, 1, 0];

    lit.forEach((isLit, i) => {
      const x = ((i % 3) - 1) * 36;
      const y = (Math.floor(i / 3) - 1) * 36;

      box(element, o, x, y, 30, 30, isLit === 1 ? palette.yellow : palette.dim);
    });
  },

  codebreaker: (pos, element) => {
    const o = origin(pos);
    const pegs = [palette.red, palette.blue, palette.green, palette.yellow];

    pegs.forEach((color, i) => {
      disc(element, o, -51 + (i * 34), -10, 14, color);
    });

    for (let i = 0; i < 4; i++) {
      disc(element, o, -39 + (i * 26), 32, 6, i < 2 ? palette.paper : palette.dim);
    }
  },

  hangman: (pos, element, style) => {
    const o = origin(pos);
    const c = style.text.color;

    line(element, o, -44, 50, 6, 50, c, 5);
    line(element, o, -20, 50, -20, -50, c, 5);
    line(element, o, -20, -50, 26, -50, c, 5);
    line(element, o, 26, -50, 26, -34, c, 4);

    ring(element, o, 26, -24, 10, palette.red, 4);
    line(element, o, 26, -14, 26, 14, palette.red, 4);
    line(element, o, 26, -6, 11, 6, palette.red, 4);
    line(element, o, 26, -6, 41, 6, palette.red, 4);
    line(element, o, 26, 14, 13, 38, palette.red, 4);
    line(element, o, 26, 14, 39, 38, palette.red, 4);
  },

  hiddenHazards: (pos, element) => {
    const o = origin(pos);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;

      line(element, o, Math.cos(a) * 14, Math.sin(a) * 14, Math.cos(a) * 36, Math.sin(a) * 36, palette.red, 7);
    }

    disc(element, o, 0, 0, 22, palette.red);
    disc(element, o, -7, -7, 6, palette.paper);
  },

  sudoku: (pos, element, style) => {
    const o = origin(pos);
    const c = style.text.color;

    outline(element, o, 0, 0, 102, 102, c, 5);
    line(element, o, -17, -51, -17, 51, c, 2);
    line(element, o, 17, -51, 17, 51, c, 2);
    line(element, o, -51, -17, 51, -17, c, 2);
    line(element, o, -51, 17, 51, 17, c, 2);

    text(element, o, -34, -34, '5', 30, palette.cyan);
    text(element, o, 0, 0, '9', 30, palette.cyan);
    text(element, o, 34, 34, '3', 30, palette.cyan);
    text(element, o, 34, -34, '7', 30, c);
  },

  blackjack: (pos, element) => {
    const o = origin(pos);

    poly(element, o, rotatedBox(-16, 2, 54, 76, -0.25), new Color(0.3, 0.35, 0.8, 1));
    poly(element, o, rotatedBox(16, 2, 54, 76, 0.2), palette.paper);
    text(element, o, 17, 2, 'A', 44, palette.red);
  },

  game4096: (pos, element) => {
    const o = origin(pos);

    box(element, o, 0, 0, 100, 100, palette.tile);
    text(element, o, 0, 0, '4096', 36, palette.dark);
  },

  snake: (pos, element) => {
    const o = origin(pos);
    const points = [[-46, 32], [-20, 32], [-20, 8], [12, 8], [12, -16], [40, -16]];

    element.draw.polyLine(points.map(([x, y]) => pt(o, x, y)), [palette.green], 12);

    disc(element, o, 40, -16, 11, palette.green);
    disc(element, o, 43, -20, 3, palette.dark);
    disc(element, o, -34, -28, 8, palette.red);
  },

  whackAGhoul: (pos, element) => {
    const o = origin(pos);
    const points: [number, number][] = [];

    // Rounded head, drawn from the left edge over the top to the right edge
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI - ((i / 12) * Math.PI);

      points.push([Math.cos(a) * 34, -8 - (Math.sin(a) * 34)]);
    }

    // Wavy bottom, drawn right to left
    points.push([34, 38], [23, 28], [11, 38], [0, 28], [-11, 38], [-23, 28], [-34, 38]);

    poly(element, o, points, palette.paper);

    disc(element, o, -12, -10, 5, palette.dark);
    disc(element, o, 12, -10, 5, palette.dark);
    disc(element, o, 0, 6, 5, palette.dark);
  },
};


function origin(pos: Vector2): Vector2 {
  return new Vector2(pos.x, pos.y + iconShiftY);
}

function pt(o: Vector2, x: number, y: number): Vector2 {
  return new Vector2(o.x + x, o.y + y);
}

function line(element: UIElement, o: Vector2, x1: number, y1: number, x2: number, y2: number, color: Color, width: number) {
  element.draw.singleLine(pt(o, x1, y1), pt(o, x2, y2), color, width);
}

function ring(element: UIElement, o: Vector2, cx: number, cy: number, radius: number, color: Color, width: number) {
  const points: Vector2[] = [];
  const segments = 28;

  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;

    points.push(pt(o, cx + (Math.cos(a) * radius), cy + (Math.sin(a) * radius)));
  }

  element.draw.polyLine(points, [color], width);
}

function disc(element: UIElement, o: Vector2, cx: number, cy: number, radius: number, color: Color) {
  element.draw.circle(pt(o, cx, cy), radius, color);
}

function poly(element: UIElement, o: Vector2, points: [number, number][], color: Color) {
  const finalPoints = points.map(([x, y]) => pt(o, x, y));

  element.draw.polygon(finalPoints, finalPoints.map(() => color));
}

function box(element: UIElement, o: Vector2, cx: number, cy: number, w: number, h: number, color: Color) {
  poly(element, o, [[cx - (w / 2), cy - (h / 2)], [cx + (w / 2), cy - (h / 2)], [cx + (w / 2), cy + (h / 2)], [cx - (w / 2), cy + (h / 2)]], color);
}

function outline(element: UIElement, o: Vector2, cx: number, cy: number, w: number, h: number, color: Color, width: number) {
  const l = cx - (w / 2);
  const r = cx + (w / 2);
  const t = cy - (h / 2);
  const b = cy + (h / 2);

  element.draw.polyLine([pt(o, l, t), pt(o, r, t), pt(o, r, b), pt(o, l, b), pt(o, l, t)], [color], width);
}

function rotatedBox(cx: number, cy: number, w: number, h: number, angle: number): [number, number][] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  return ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as [number, number][]).map(([x, y]) => {
    return [cx + (x * cos) - (y * sin), cy + (x * sin) + (y * cos)] as [number, number];
  });
}

/**
 * Draws text centered on (cx, cy), using the same vertical offset the menu uses for centered text
 */
function text(element: UIElement, o: Vector2, cx: number, cy: number, value: string, size: number, color: Color) {
  element.draw.text(pt(o, cx - 150, cy - (4 + (size / 2))), value, 'Center', 300, size, 1, 0, color, undefined, 0);
}
