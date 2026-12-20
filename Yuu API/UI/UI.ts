import { arrayUtils } from "../ArrayUtils";
import { AtomicObject } from "../Basic Types/AtomicObject";
import { Color } from "../Basic Types/Color";
import { Vector2 } from "../Basic Types/Vector2";
import { MenuStyle } from "./MenuStyle";
import { uiData } from "./UI_Data";


// Are UIs and their canvas items destroyed automatically when the VM is closed? do they need to be, or is it different than images?
export class UI extends AtomicObject {
  public uiID: number;
  public readonly width: number;
  public readonly height: number;
  public elements: UIElement[] = [];

  /**
   * Creates a UI that can be applied as a texture to a mesh
   * Note: will not work unless run after registerStart priority 3 or later
   * @param width in pixels
   * @param height in pixels
   */
  constructor(width: number, height: number) {
    super();

    const id = Godot.ui.create(uiData.parentID, Math.max(2, width), Math.max(2, height));

    this.uiID = (id !== undefined) ? id : -1;

    this.width = width;
    this.height = height;
  }

  delete() {
    if (this.uiID !== -1) {
      Godot.ui.delete(this.uiID);

      this.uiID = -1;
    }
  }

  /**
   * Goes through elements and deletes them from the UI
   */
  deleteAllElements() {
    this.elements.forEach((element) => {
      element.delete();
    });

    this.elements.length = 0;
  }

  deleteElement(element: UIElement) {
    if (this.elements.includes(element)) {
      element.delete();

      arrayUtils.removeItemFromArray(this.elements, element);
    }
  }

  /**
   * Creates a UI element that can be drawn on
   * @returns a UIElement
   */
  createElement(): UIElement {
    const element = new UIElement(this);

    this.elements.push(element);

    return element;
  }

  settings = {
    updateMode: {
      set: (updateMode: UIUpdateMode) => {
        Godot.ui.updateMode.set(this.uiID, updateMode);
      },

      /**
       * @returns the current UIUpdateMode, or undefined if there's an error
       */
      get: (): UIUpdateMode | undefined => {
        const updateMode = Godot.ui.updateMode.get(this.uiID);

        return updateMode;
      },
    },

    clearMode: {
      set: (clearMode: UIClearMode) => {
        Godot.ui.clearMode.set(this.uiID, clearMode);
      },

      get: (): UIClearMode | undefined => {
        const clearMode = Godot.ui.clearMode.get(this.uiID);

        return clearMode;
      },
    },
  }
}


export class UIElement extends AtomicObject {
  private readonly ui: UI;
  elementID: number;
  private useAntiAliasing: boolean = true;
  private isVisible = true;
  private tintColor = Color.white;
  private readonly transformData: UIElementTransform;
  private zIndexValue: number = -1;

  constructor(ui: UI) {
    super();

    this.ui = ui;

    this.elementID = Godot.ui.canvasItem.create(this.ui.uiID) ?? -1;

    this.transformData = { pos: Vector2.zero, rot: 0, scale: Vector2.one, skew: 0 };
  }

  delete() {
    Godot.ui.canvasItem.delete(this.elementID);
  }

  clear() {
    Godot.ui.canvasItem.clear(this.elementID);
  }

  transform = {
    /**
     * Update the transform of the element
     */
    set: (transform: Partial<UIElementTransform>) => {
      if (transform.pos !== undefined) {
        this.transformData.pos = transform.pos;
      }
      if (transform.rot !== undefined) {
        this.transformData.rot = transform.rot;
      }
      if (transform.scale !== undefined) {
        this.transformData.scale = transform.scale;
      }
      if (transform.skew !== undefined) {
        this.transformData.skew = transform.skew;
      }

      Godot.ui.canvasItem.transform.set(this.elementID, this.transformData.pos.x, this.transformData.pos.y, this.transformData.rot, this.transformData.scale.x, this.transformData.scale.y, this.transformData.skew);
    },

    /**
     * Get the elements transform data
     * Note: if you modify the transform values, you still have to call `transform.set({})` for the updated JSON object values to be applied
     * @returns the transform object
     */
    get: (): UIElementTransform => {
      return this.transformData;
    },
  }

  zIndex = {
    set: (zIndex: number) => {
      this.zIndexValue = zIndex;
      Godot.ui.canvasItem.zIndex.set(this.elementID, zIndex);
    },
    /**
     * Get the current zIndex
     * @returns -1 if it has never been set, 
     */
    get: (): number => {
      return this.zIndexValue;
    },
  }

  draw = {
    /**
     * Defines how future elements are drawn
     * Note: does not change already drawn elements
     * @param isUsed whether or not to use AntiAliasing (default set to true)
     */
    setAntiAliasingMode: (isUsed: boolean) => {
      this.useAntiAliasing = isUsed;
    },

    rect: (pos: Vector2, scaleInPixels: Vector2, color: Color) => {
      Godot.ui.draw.rect(this.ui.uiID, pos.x, pos.y, scaleInPixels.x, scaleInPixels.y, color.r, color.g, color.b, color.a, this.useAntiAliasing, this.elementID);
    },

    circle: (pos: Vector2, radius: number, color: Color) => {
      Godot.ui.draw.circle(this.ui.uiID, pos.x, pos.y, radius, color.r, color.g, color.b, color.a, this.useAntiAliasing, this.elementID);
    },

    ellipse: (pos: Vector2, majorRadius: number, minorRadius: number, color: Color) => {
      Godot.ui.draw.ellipse(this.ui.uiID, pos.x, pos.y, majorRadius, minorRadius, color.r, color.g, color.b, color.a, this.useAntiAliasing, this.elementID);
    },

    polygon: (points: Vector2[], colors: Color[]) => {
      if (points.length < 3) {
        Godot.ui.draw.primitive(this.ui.uiID, flattenPoints(points), flattenColors(colors), this.elementID);
      }
      else {
        Godot.ui.draw.polygon(this.ui.uiID, flattenPoints(points), flattenColors(colors), this.elementID);
      }
    },

    singleLine: (fromPos: Vector2, toPos: Vector2, color: Color, width: number) => {
      Godot.ui.draw.singleLine(this.ui.uiID, fromPos.x, fromPos.y, toPos.x, toPos.y, color.r, color.g, color.b, color.a, width, this.useAntiAliasing, this.elementID);
    },

    polyLine: (points: Vector2[], colors: Color[], width: number) => {
      if (points.length < 3) {
        Godot.ui.draw.primitive(this.ui.uiID, flattenPoints(points), flattenColors(colors), this.elementID);
      }
      else {
        Godot.ui.draw.polyline(this.ui.uiID, flattenPoints(points), flattenColors(colors), width, this.useAntiAliasing, this.elementID);
      }
    },

    multiLine: (points: Vector2[], colors: Color[], width: number) => {
      Godot.ui.draw.multiLine(this.ui.uiID, flattenPoints(points), flattenColors(colors), width, this.useAntiAliasing, this.elementID);
    },

    /**
     * Draw text on the UI
     * @param pos to start the first line of text (where x is the left bounds, and y is the baseline of the first text line)
     * @param text to draw
     * @param textAlignment to apply
     * @param width of the text box
     * @param fontSize in pixels
     * @param maxLines use -1 for unlimited, or specify the max lines to draw (extra characters are omitted).
     * @param outlineSize in pixels to extend the font size, if 0, no outline is drawn.
     * @param color of the text
     * @param outlineColor to use, color is ignored if outline size is 0 or lower, defaults to white if undefined
     * @param fontID to use, or use 0 for the default font.
     */
    text: (pos: Vector2, text: string, textAlignment: UITextAlignment, width: number, fontSize: number, maxLines: number, outlineSize: number, color: Color, outlineColor: Color | undefined, fontID: number) => {
      const alignment = getAlignmentEnum(textAlignment);

      if (outlineSize > 0) {
        outlineColor = outlineColor ?? Color.white;
        
        // Consider adding math to the 50% alpha outline so that it varies in size based on the font size
        Godot.ui.draw.textOutline(this.ui.uiID, pos.x, pos.y, text, alignment, width, fontSize + outlineSize + 1, maxLines, outlineSize, outlineColor.r, outlineColor.g, outlineColor.b, outlineColor.a / 2, fontID, this.elementID);
        Godot.ui.draw.textOutline(this.ui.uiID, pos.x, pos.y, text, alignment, width, fontSize + outlineSize, maxLines, outlineSize, outlineColor.r, outlineColor.g, outlineColor.b, outlineColor.a, fontID, this.elementID);
      }

      Godot.ui.draw.textOutline(this.ui.uiID, pos.x, pos.y, text, alignment, width, fontSize + 1, maxLines, outlineSize, color.r, color.g, color.b, color.a / 2, fontID, this.elementID);
      Godot.ui.draw.text(this.ui.uiID, pos.x, pos.y, text, alignment, width, fontSize, maxLines, color.r, color.g, color.b, color.a, fontID, this.elementID);
    },
  }

  visibility = {
    set: (isVisible: boolean) => {
      this.isVisible = isVisible;
      Godot.ui.canvasItem.visible.set(this.elementID, isVisible);
    },
    get: () => {
      return this.isVisible;
    },
  }

  tint = {
    set: (color: Color) => {
      this.tintColor = color;

      Godot.ui.canvasItem.modulate.set(this.elementID, color.r, color.g, color.b, color.a);
    },
    get: () => {
      return this.tintColor;
    },
  }
}

function flattenPoints(points: Vector2[]): number[] {
  const flattenedPoints: number[] = [];

  for (let i = 0; i < points.length; i++) {
    flattenedPoints[i * 2] = points[i].x;
    flattenedPoints[i * 2 + 1] = points[i].y;
  }

  return flattenedPoints;
}

function flattenColors(colors: Color[]): number[] {
  const flattenedColors: number[] = [];

  for (let i = 0; i < colors.length; i++) {
    flattenedColors[i * 4] = colors[i].r;
    flattenedColors[i * 4 + 1] = colors[i].g;
    flattenedColors[i * 4 + 2] = colors[i].b;
    flattenedColors[i * 4 + 3] = colors[i].a;
  }

  return flattenedColors;
}


function getAlignmentEnum(alignment: UITextAlignment): number {
  let alignmentEnum = 0;

  if (alignment === 'Center') {
    alignmentEnum = 1;
  }
  else if (alignment === 'Right') {
    alignmentEnum = 2;
  }
  else if (alignment === 'Fill') {
    alignmentEnum = 3;
  }

  return alignmentEnum;
}



/**
 * It is recommended to draw the element centered on `(0, 0)` and then move it into position as these effects are applied relative to the origin
 * @param pos in pixels, where `(0, 0)` is where it was originally drawn
 * @param rot in radians around the origin
 * @param scale as a percent from the origin, defaults to `(1, 1)`
 * @param skew in radians, the default is 0. Skewing creates a slanted look by rotating the y relative to the x without changing the x axis. Note: Avoid using exactly PI / 2 or -PI / 2.
 */
export type UIElementTransform = { pos: Vector2, rot: number, scale: Vector2, skew: number };


/**
 * @param pos in pixels
 * @param element to draw to
 * @param style to use when drawing
 */
export type UIDrawFunction = ((pos: Vector2, element: UIElement, style: MenuStyle) => void);