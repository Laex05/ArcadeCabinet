import { Vector2 } from "../../Yuu API/Basic Types/Vector2";
import { MenuPage } from "../../Yuu API/UI/Menu";
import { MenuLayer } from "../../Yuu API/UI/MenuLayer";
import { UIDrawFunction } from "../../Yuu API/UI/UI";
import { px } from "./Layout";


/**
 * Creates a layer that is drawn once around its center and then only moved, scaled, tinted and shown / hidden.
 * Those operations are free, redrawing is not, so anything that animates or changes often should be a sprite.
 * Draw sprites in white and tint them if the color needs to change.
 * @param page to create the layer on
 * @param pos center in UV
 * @param sizePx used as the layer scale (and the clickable area if the layer is made clickable)
 * @param draw drawn around (0, 0), the layer center. Leave undefined to draw later with `setSpriteDraw`.
 */
export function createSprite(page: MenuPage, name: string, pos: Vector2, sizePx: number, draw?: UIDrawFunction): MenuLayer {
  const layer = page.createLayer(name);
  const container = layer.containers[0];

  container.position = pos;
  container.scale = new Vector2(px(sizePx), px(sizePx));

  if (draw) {
    container.customDrawFunctions.push(draw);
  }

  return layer;
}

/**
 * Replaces what a sprite draws and redraws it. Call with no functions to clear the sprite.
 */
export function setSpriteDraw(layer: MenuLayer, ...draws: UIDrawFunction[]) {
  const container = layer.containers[0];

  container.customDrawFunctions.length = 0;
  container.customDrawFunctions.push(...draws);

  layer.redraw();
}

/**
 * Scales a sprite around its center (free)
 */
export function setSpriteScale(layer: MenuLayer, x: number, y: number = x) {
  layer.transform.set({ scale: new Vector2(x, y) });
}

/**
 * Moves a sprite (free). Also moves its click area if it is clickable.
 */
export function setSpritePos(layer: MenuLayer, pos: Vector2) {
  layer.containers[0].position = pos;
}
