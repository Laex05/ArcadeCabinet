import { Vector2 } from "../../Yuu API/Basic Types/Vector2";
import { RayHit } from "../../Yuu API/Raycast";
import { MenuLayer } from "../../Yuu API/UI/MenuLayer";


/**
 * Turns a layer into a text label. The layer must already exist, `layer.redraw()` (or the page redraw) draws it.
 * @param pos center of the label as a UV fraction
 * @param scale size of the label as a UV fraction
 * @param topMargin see `topMarginForCenter`, leave undefined to center the text vertically
 */
export function setupLabel(
  layer: MenuLayer,
  text: string,
  pos: Vector2,
  scale: Vector2,
  fontSize: number,
  options: { alignment?: UITextAlignment, topMargin?: number, alphaMultiplier?: number } = {},
) {
  const container = layer.containers[0];

  container.position = pos;
  container.scale = scale;
  container.text = text;
  container.styleOverrides = {
    text: {
      fontSize: fontSize,
      alignment: options.alignment ?? 'Center',
      topMargin: options.topMargin,
      alphaMultiplier: options.alphaMultiplier,
    },
  };
}


/**
 * Turns a layer into a clickable button with a drawn background and centered text.
 * @param pos center of the button as a UV fraction
 * @param scale size of the button as a UV fraction (also the clickable area)
 */
export function setupButton(
  layer: MenuLayer,
  text: string,
  pos: Vector2,
  scale: Vector2,
  onClick: (rayHit: RayHit) => void,
  fontSize: number = 36,
  roundness: number = 24,
) {
  const container = layer.containers[0];

  container.position = pos;
  container.scale = scale;
  container.isContainerDrawn = true;
  container.text = text;
  container.styleOverrides = {
    shape: { roundness: roundness },
    background: { alphaMultiplier: 2 },
    text: { fontSize: fontSize },
  };

  layer.click.isClickable = true;
  layer.click.onClick = onClick;
}


/**
 * The topMargin text style places text relative to the top of a container.
 * This converts "I want the text centered N pixels below the container center" into that margin.
 * @param centerYFromCenterPx pixels below the container center where the text should be centered (negative is above)
 * @param halfHeightPx half the container height in pixels
 * @param fontSize in pixels
 */
export function topMarginForCenter(centerYFromCenterPx: number, halfHeightPx: number, fontSize: number): number {
  return Math.round(centerYFromCenterPx + halfHeightPx - fontSize);
}
