import { Color } from "../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../Yuu API/Basic Types/Vector2";
import { RayHit } from "../../Yuu API/Raycast";
import { MenuPage } from "../../Yuu API/UI/Menu";
import { MenuLayer } from "../../Yuu API/UI/MenuLayer";
import { ArcadeAudio } from "../Audio/ArcadeAudio";
import { ArrowDirection, drawArrow } from "./Shapes";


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
  layer.click.onClick = (rayHit) => {
    ArcadeAudio.playSfx('tap');
    onClick(rayHit);
  };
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


/**
 * Creates a text label on a page
 * @param pos center in UV
 * @param scale size in UV
 */
export function createLabel(
  page: MenuPage,
  name: string,
  text: string,
  pos: Vector2,
  scale: Vector2,
  fontSize: number,
  options: { alignment?: UITextAlignment, topMargin?: number, alphaMultiplier?: number } = {},
): MenuLayer {
  const layer = page.createLayer(name);

  setupLabel(layer, text, pos, scale, fontSize, options);

  return layer;
}

/**
 * Creates a clickable button on a page
 * @param pos center in UV
 * @param scale size in UV
 */
export function createButton(
  page: MenuPage,
  name: string,
  text: string,
  pos: Vector2,
  scale: Vector2,
  onClick: () => void,
  fontSize: number = 32,
): MenuLayer {
  const layer = page.createLayer(name);

  setupButton(layer, text, pos, scale, () => { onClick(); }, fontSize);

  return layer;
}

/**
 * Changes the text of a layer's base container and redraws that layer (only use for text that changes occasionally)
 */
export function setText(layer: MenuLayer, text: string) {
  layer.containers[0].text = text;
  layer.redraw();
}

/**
 * Greys out a button and stops it from being clicked (both are free, nothing is redrawn)
 */
export function setEnabled(layer: MenuLayer, isEnabled: boolean) {
  layer.click.isClickable = isEnabled;
  layer.tint.set(isEnabled ? new Color(1, 1, 1, 1) : new Color(1, 1, 1, 0.35));
}


/**
 * Creates a square button that shows an arrow (drawn as a shape, so it does not depend on the font)
 * @param pos center in UV
 * @param scale size in UV
 */
export function createArrowButton(
  page: MenuPage,
  name: string,
  direction: ArrowDirection,
  pos: Vector2,
  scale: Vector2,
  onClick: () => void,
): MenuLayer {
  const layer = page.createLayer(name);

  setupButton(layer, '', pos, scale, () => { onClick(); }, 32, 18);

  const container = layer.containers[0];
  const sizePx = Math.min(scale.x, scale.y) * 1024 * 0.5;

  container.text = undefined;
  container.customDrawFunctions.push((p, element, style) => {
    drawArrow(element, p.x, p.y, direction, sizePx, style.text.color);
  });

  return layer;
}
