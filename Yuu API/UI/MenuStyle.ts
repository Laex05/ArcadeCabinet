import { Color } from "../Basic Types/Color"
import { Vector2 } from "../Basic Types/Vector2"


export type MenuStyle = {
  shape: {
    /**
     * Number of pixels to round out on each corner, 0 pixels will create a rectangle
     */
    roundness: number,
  },

  border: {
    /**
     * Width in pixels of the border
     */
    width: number,

    /**
     * Color and transparency of the border
    */
    color: Color,

    /**
     * Value multiplied against the colors alpha component. Useful when you want to preserve the style, but adjust opacity.
     */
    alphaMultiplier: number,

    /**
     * Applies spotlight and gradient effects if values are provided
     */
    lightingEffect: Partial<MenuLightingEffect> | undefined,
  },

  background: {
    /**
     * Color and transparency of the background
     */
    color: Color,

    /**
     * Value multiplied against the colors alpha component. Useful when you want to preserve the style, but adjust opacity.
     */
    alphaMultiplier: number,

    /**
     * Applies spotlight and gradient effects if values are provided
     */
    lightingEffect: Partial<MenuLightingEffect> | undefined,
  },

  text: MenuTextStyle,
}


export type MenuLightingEffect = {
  /**
   * Position of light, where x is amount to the right, and y is amount down
   * 
   * `Vector2(-0.5, -0.5)` is used if no value is provided (top left)
   */
  spotlightPos: Vector2,

  /**
   * How intense the highlights and shadows are applied
   * Note: 0 creates no effect, 1 is the maximum recommended effect, 0.5 used if no value is provided.
   * Larger values act like high contrast, with bright white highlights, and deep black shadows
   */
  spotlightIntensity: number,
}


export type MenuTextStyle = {
  /**
   * Color and transparency of the text
   */
  color: Color,

  /**
   * Value multiplied against the colors alpha component. Useful when you want to preserve the style, but adjust opacity.
   */
  alphaMultiplier: number,

  /**
   * The height of the characters in pixels
   */
  fontSize: number,

  // font: FontType, // need to determine a way to get the IDs for all fonts and make this super easy to use, even for custom fonts

  alignment: UITextAlignment;

  outline: undefined | {
    /**
     * Color and transparency of the outline
     */
    color: Color,

    /**
    * Value multiplied against the colors alpha component. Useful when you want to preserve the style, but adjust opacity.
    */
    alphaMultiplier: number,

    /**
     * Thickness of the outline in pixels
     */
    width: number,
  },

  /**
   * If defined, text is aligned to the top of the container + the topMargin.
   */
  topMargin: number | undefined,
}