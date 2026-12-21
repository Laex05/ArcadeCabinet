import { Color } from "../Basic Types/Color";
import { Vector2 } from "../Basic Types/Vector2";
import { jsonUtils } from "../JsonUtils";
import { DrawUtils } from "./DrawUtils";
import { MenuLightingEffect, MenuStyle } from "./MenuStyle";
import { MenuContainer } from "./MenuContainer";
import { UI, UIElement, UIElementTransform } from "./UI";
import { RayHit } from "../Raycast";
import { AtomicObject } from "../Basic Types/AtomicObject";


export class MenuLayer extends AtomicObject {
  private readonly element: UIElement;
  readonly name: string;
  readonly containers: MenuContainer[];
  private readonly ui: UI;
  private styleData: MenuStyle;

  /**
   * Create a new MenuLayer and a MenuContainer at containers[0] which is used as the base container, affecting transform position and scale
   * @param ui displayed on
   * @param element to draw to
   * @param name used for layer identification
   * @param style 
   */
  constructor(ui: UI, element: UIElement, name: string, style: MenuStyle) {
    super();

    this.ui = ui;
    this.element = element;
    this.name = name;
    this.containers = [];
    this.styleData = style;

    new MenuContainer(this);

    this.containers[0].subscribeToPositionChange((pos) => {
      this.transform.set({ pos: pos });
    });
  }


  zIndex = {
    set: (zIndex: number) => {
      this.element.zIndex.set(zIndex);
    },
    /**
     * Get the current zIndex
     * @returns zIndex or -1 if it has never been set
     */
    get: (): number => {
      return this.element.zIndex.get();
    },
  }

  transform = {
    /**
     * Update the transform of the layer
     * Note: if x and y pos values are between -2 and 2 (not inclusive), they are used as percentages and converted to pixels 
     */
    set: (transform: Partial<UIElementTransform>) => {
      if (transform.pos) {
        if (transform.pos.x < 2 && transform.pos.y < 2 && transform.pos.x > -2 && transform.pos.y > -2) {
          const pixelPos = new Vector2(Math.round(transform.pos.x * this.ui.width), Math.round(transform.pos.y * this.ui.height));

          transform.pos = pixelPos;
        }
      }

      this.element.transform.set(transform);
    },

    /**
     * Get the elements transform data
     * Note: if you modify the transform values, you still have to call `transform.set({})` for the updated JSON object values to be applied
     * Note: the transform object's pos uses pixel position
     * @returns the transform object
     */
    get: (): UIElementTransform => {
      return this.element.transform.get();
    },
  }

  /**
   * Get/set the visibility of a layer
   */
  visibility = {
    /**
     * Set the visibility
     * @param isVisible 
     */
    set: (isVisible: boolean) => {
      this.element.visibility.set(isVisible);
    },
    get: () => {
      return this.element.visibility.get();
    },
  }

  tint = {
    /**
     * Set the layer tint
     * @param color to apply, use white with alpha 1 to turn tinting off
     * @param recursive when true, searches through all children looking for layers and applies the same tint change
     */
    set: (color: Color) => {
      this.element.tint.set(color);
    },
    get: () => {
      return this.element.tint.get();
    },
  }

  style = {
    set: (style: MenuStyle) => {
      this.styleData = style;
    },
    /**
     * Get the current style
     * Note: if you modify the style values, you still have to call `redraw()` for the updated JSON object values to be applied
     * @returns the style object 
     */
    get: (): MenuStyle => {
      return this.styleData;
    },
  }

  uiElement = {
    /**
     * Gets the layers UIElement. Be careful, using an element may have unintended consequences.
     * Note: this allows use of the UIElement draw APIs to create custom art and animations.
     * @returns UIElement
     */
    get: (): UIElement => {
      return this.element;
    },
  }

  /**
   * Clears and redraws with latest style changes
  */
  redraw() {
    this.element.clear();

    this.containers.forEach((container) => {
      redrawHelper(this, container, this.ui);
    });
  }

  click = {
    /**
     * When true, the position and scale of the containers[0] is used to define the clickable area.
     * Note: Only one layer can be clicked at a time, the newest or top most layer is prioritized (adjust using zIndex).
     * Note: containers[0] if the container is set to be drawn, the opacity is automatically increased on hover to indicate it is clickable.
     */
    isClickable: false,

    /**
     * Set this function, then when isClickable is true, your function is called on click.
     * Note: to clear, just set the function to an empty function call, eg. `() => {}`
     */
    onClick: (rayHit: RayHit) => { },

    /**
     * Set this function, then when isClickable is true, your function is called on release.
     * Note: to clear, just set the function to an empty function call, eg. `() => {}`
     * Note: isWithinBounds when false means the user moved the cursor out of the clickable area.
     */
    onRelease: (lastUV: Vector2, isWithinBounds: boolean) => { },
    
    /**
     * Set this function, then when isClickable is true, your function is called on click and on every frame update while held.
     * Note: to clear, just set the function to an empty function call, eg. `() => {}`
     * Note: isWithinBounds when false means the user moved the cursor out of the clickable area.
     */
    onHeld: (rayHit: RayHit, isWithinBounds: boolean) => { },
  }
}

function redrawHelper(layer: MenuLayer, container: MenuContainer, ui: UI) {
  if (container.isDrawn) {
    const style = jsonUtils.deepMerge<MenuStyle>(layer.style.get(), container.styleOverrides);

    const scale = (container.scale.x > 2 || container.scale.y > 2) ? container.scale : new Vector2(container.scale.x * ui.width, container.scale.y * ui.height);
    let centerPos = Vector2.zero;

    if (container !== layer.containers[0]) {
      centerPos = container.position;
    }

    if (container.isContainerDrawn) {
      drawContainer(layer, centerPos, scale, style, ui);
    }

    if (container.text !== undefined) {
      const textColor = style.text.color.clone();
      textColor.a = textColor.a * style.text.alphaMultiplier;

      const outlineColor = style.text.outline?.color.clone();
      if (style.text.outline && outlineColor) {
        outlineColor.a = outlineColor.a * style.text.outline.alphaMultiplier;
      }

      layer.uiElement.get().draw.text(centerPos.subtract(new Vector2(Math.floor(scale.x / 2), ((style.text.topMargin === undefined) ? 0 : (Math.floor(scale.y / 2) - (style.text.fontSize + style.text.topMargin))) + Math.floor(4 + (style.text.fontSize / 2)))), container.text, style.text.alignment, scale.x, style.text.fontSize, -1, style.text.outline?.width ?? 0, textColor, outlineColor, 0);
    }

    container.customDrawFunctions.forEach((func) => {
      func(centerPos, layer.uiElement.get(), style);
    });
  }
}

/**
 * Draw a container background and outline
 * @param layer to draw to
 * @param center of the drawn container
 * @param scale in pixels
 * @param style to use
 * @param ui to use for width and height calculations
 */
function drawContainer(layer: MenuLayer, center: Vector2, scale: Vector2, style: MenuStyle, ui: UI) {
  const pixelPosCenter = new Vector2(Math.floor(ui.width * center.x), Math.floor(ui.height * center.y));
  const pixelScale = new Vector2(Math.floor(scale.x), Math.floor(scale.y));

  const halfXScale = Math.floor(pixelScale.x / 2);
  const halfYScale = Math.floor(pixelScale.y / 2);

  const radiusInPixels = Math.min(halfXScale, halfYScale, style.shape.roundness);

  const leftBorder = pixelPosCenter.x - halfXScale;
  const rightBorder = pixelPosCenter.x + halfXScale;
  const bottomBorder = pixelPosCenter.y + halfYScale;
  const topBorder = pixelPosCenter.y - halfYScale;

  const points: Vector2[] = generateContainerPoints(radiusInPixels, leftBorder, rightBorder, bottomBorder, topBorder);

  const borderColor = new Color(style.border.color.r, style.border.color.g, style.border.color.b, style.border.color.a * style.border.alphaMultiplier);
  const bgColor = new Color(style.background.color.r, style.background.color.g, style.background.color.b, style.background.color.a * style.background.alphaMultiplier);

  const borderColors: Color[] = generateContainerPointColors(points, borderColor, style.border.lightingEffect, topBorder, rightBorder);
  const bgColors: Color[] = generateContainerPointColors(points, bgColor, style.background.lightingEffect, topBorder, rightBorder);

  const element = layer.uiElement.get();

  element.draw.polygon(points, bgColors);
  element.draw.polyLine(points, [new Color(borderColors[0].r, borderColors[0].g, borderColors[0].b, borderColors[0].a / 4)], style.border.width + 4);
  element.draw.polyLine(points, [new Color(borderColors[0].r, borderColors[0].g, borderColors[0].b, borderColors[0].a / 2)], style.border.width + 2);
  element.draw.polyLine(points, borderColors, style.border.width);
}


function generateContainerPoints(radiusInPixels: number, leftBorder: number, rightBorder: number, bottomBorder: number, topBorder: number) {
  const points: Vector2[] = [];

  const segments = Math.max(3, Math.ceil(radiusInPixels / 8));

  const topRightCorner = DrawUtils.singleLineShapes.pointsAlongCircle(new Vector2(rightBorder - radiusInPixels, topBorder), radiusInPixels, 0, Math.PI * 0.5, segments);
  const bottomRightCorner = DrawUtils.singleLineShapes.pointsAlongCircle(new Vector2(rightBorder, bottomBorder - radiusInPixels), radiusInPixels, Math.PI * 0.5, Math.PI, segments);
  const bottomLeftCorner = DrawUtils.singleLineShapes.pointsAlongCircle(new Vector2(leftBorder + radiusInPixels, bottomBorder), radiusInPixels, Math.PI, Math.PI * 1.5, segments);
  const topLeftCorner = DrawUtils.singleLineShapes.pointsAlongCircle(new Vector2(leftBorder, topBorder + radiusInPixels), radiusInPixels, Math.PI * 1.5, Math.PI * 2, segments);

  const yLineSegments = Math.max(1, Math.ceil((bottomBorder - (radiusInPixels * 2)) / 8));
  const xLineSegments = Math.max(1, Math.ceil((rightBorder - (radiusInPixels * 2)) / 8));

  const rightBorderPoints = DrawUtils.singleLineShapes.pointsAlongLine(topRightCorner.pop() ?? Vector2.zero, bottomRightCorner.shift() ?? Vector2.zero, yLineSegments);
  const bottomBorderPoints = DrawUtils.singleLineShapes.pointsAlongLine(bottomRightCorner.pop() ?? Vector2.zero, bottomLeftCorner.shift() ?? Vector2.zero, xLineSegments);
  const leftBorderPoints = DrawUtils.singleLineShapes.pointsAlongLine(bottomLeftCorner.pop() ?? Vector2.zero, topLeftCorner.shift() ?? Vector2.zero, yLineSegments);
  const topBorderPoints = DrawUtils.singleLineShapes.pointsAlongLine(topLeftCorner.pop() ?? Vector2.zero, topRightCorner.shift() ?? Vector2.zero, yLineSegments);

  points.push(...topRightCorner, ...rightBorderPoints);
  points.push(...bottomRightCorner, ...bottomBorderPoints);
  points.push(...bottomLeftCorner, ...leftBorderPoints);
  points.push(...topLeftCorner, ...topBorderPoints);
  points.push(points[0]);

  return points;
}

function generateContainerPointColors(points: Vector2[], baseColor: Color, lightingEffect: Partial<MenuLightingEffect> | undefined, topBorder: number, rightBorder: number) {
  const colors: Color[] = [];

  const usedLightingEffect: MenuLightingEffect = { spotlightPos: new Vector2(-0.5, -0.5), spotlightIntensity: 0.5, ...lightingEffect };

  if (lightingEffect && lightingEffect.spotlightIntensity !== 0) {
    const colorHSV = baseColor.toHSV();

    const halfMaxDistance = Math.sqrt((topBorder * topBorder) + (rightBorder * rightBorder)) / 2;

    const spotlightPos = new Vector2(rightBorder * usedLightingEffect.spotlightPos.x, topBorder * usedLightingEffect.spotlightPos.y);

    points.forEach((point) => {
      const distanceToSpotlight = spotlightPos.distanceTo(point);
      const baseEffect = 1 - (distanceToSpotlight / halfMaxDistance);
      const finalMultiplier = baseEffect * usedLightingEffect.spotlightIntensity;
      colors.push(Color.fromHSV(colorHSV.x, colorHSV.y, colorHSV.z + finalMultiplier, baseColor.a));
    });
  }
  else {
    colors.push(baseColor);
  }

  return colors;
}

