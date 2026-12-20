import { MathUtils } from "../MathUtils";
import { AtomicObject } from "./AtomicObject";
import { Vector3 } from "./Vector3";


const colorEpsilon = 0.000001;


// Need to go back through the Yuu API and use the alpha component of color instead of having a secondary property everywhere
export class Color extends AtomicObject {
  public r: number;
  public g: number;
  public b: number;
  public a: number;


  constructor(r: number = 0, g: number = 0, b: number = 0, a: number = 1) {
    super();

    this.r = r;
    this.g = g;
    this.b = b;
    this.a = a;
  }

  equals(vector: Color, epsilon: number = colorEpsilon): boolean {
    return Math.abs(this.r - vector.r) < epsilon &&
      Math.abs(this.g - vector.g) < epsilon &&
      Math.abs(this.b - vector.b) < epsilon &&
      Math.abs(this.a - vector.a) < epsilon;
  }

  clone(): Color {
    return new Color(this.r, this.g, this.b, this.a);
  }

  toString(): string {
    return `Color(${this.r}, ${this.g}, ${this.b}, ${this.a})`;
  }

  toHSV(): Vector3 {
    return Color.toHSV(this);
  }

  lerp(toColor: Color, percent: number): Color {
    return new Color(MathUtils.lerp(this.r, toColor.r, percent), MathUtils.lerp(this.g, toColor.g, percent), MathUtils.lerp(this.b, toColor.b, percent), MathUtils.lerp(this.a, toColor.a, percent));
  }


  static get black(): Color { return new Color(0, 0, 0); }
  static get darkGray(): Color { return new Color(0.25, 0.25, 0.25); }
  static get gray(): Color { return new Color(0.5, 0.5, 0.5); }
  static get lightGray(): Color { return new Color(0.75, 0.75, 0.75); }
  static get white(): Color { return new Color(1, 1, 1); }

  static get red(): Color { return new Color(1, 0, 0); }
  static get green(): Color { return new Color(0, 1, 0); }
  static get blue(): Color { return new Color(0, 0, 1); }

  static get cyan(): Color { return new Color(0, 1, 1); }
  static get magenta(): Color { return new Color(1, 0, 1); }
  static get yellow(): Color { return new Color(1, 1, 0); }

  static get orange(): Color { return new Color(1, 0.5, 0); }
  static get purple(): Color { return new Color(0.5, 0, 1); }
  static get pink(): Color { return new Color(1, 0.4, 0.698); }
  static get lavender(): Color { return new Color(0.53, 0.4, 1); }

  static randomHue(saturation: number = 1, value: number = 1, alpha: number = 1): Color {
    return Color.fromHSV(Math.random(), saturation, value, alpha);
  }

  static equals(v1: Color, v2: Color, epsilon: number = colorEpsilon): boolean { return v1.equals(v2, epsilon); }
  static clone(color: Color): Color { return color.clone(); }
  static toString(color: Color): string { return color.toString(); }

  static lerp(startColor: Color, endColor: Color, percent: number): Color { return startColor.lerp(endColor, percent); }

  /**
 * Returns an RGB Color from an HSV Color with ranges from 0 to 1
 */
  static fromHSV(h: number, s: number, v: number, a: number = 1) {
    let r = 0;
    let g = 0;
    let b = 0;

    const i = Math.floor(h * 6);
    const f = h * 6 - i;
    const p = v * (1 - s);
    const q = v * (1 - f * s);
    const t = v * (1 - (1 - f) * s);

    switch (i % 6) {
      case 0: r = v, g = t, b = p; break;
      case 1: r = q, g = v, b = p; break;
      case 2: r = p, g = v, b = t; break;
      case 3: r = p, g = q, b = v; break;
      case 4: r = t, g = p, b = v; break;
      case 5: r = v, g = p, b = q; break;
    }

    return new Color(r, g, b, a);
  }

  static toHSV(color: Color): Vector3 {
    const max = Math.max(color.r, color.g, color.b);
    const min = Math.min(color.r, color.g, color.b);
    const delta = max - min;

    let h = 0;
    let s = 0;
    const v = max;

    if (delta > colorEpsilon) {
      s = delta / max;

      if (max === color.r) {
        h = ((color.g - color.b) / delta);
      } else if (max === color.g) {
        h = (color.b - color.r) / delta + 2;
      } else {
        h = (color.r - color.g) / delta + 4;
      }

      h /= 6;
      if (h < 0) h += 1;
    }

    return new Vector3(h, s, v);
  }
}
