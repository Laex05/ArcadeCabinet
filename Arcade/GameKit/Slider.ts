import { Color } from "../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../Yuu API/Basic Types/Vector2";
import { MenuPage } from "../../Yuu API/UI/Menu";
import { MenuLayer } from "../../Yuu API/UI/MenuLayer";
import { fillDisc, fillRoundedRect, withAlpha } from "./Shapes";
import { px } from "./Layout";
import { createSprite, setSpriteScale } from "./Sprites";
import { ArcadeLayout } from "./GameTypes";


export type Slider = {
  /** Moves the knob and fill without calling onChange */
  setValue: (value: number) => void,
  getValue: () => number,
  layers: MenuLayer[],
};


/**
 * A horizontal slider the player can press and drag with the ray (needs MenuLayer `click.onHeld`).
 * Only the invisible track layer is clickable, the fill and knob are sprites that are moved and scaled (no redrawing while dragging).
 * @param center position in UV
 * @param widthPx length of the track
 * @param steps the value snaps to this many steps, so a drag causes at most this many changes
 * @param onChange called when the value changes while pressing or dragging
 * @param onRelease called when the player lets go
 */
export function createSlider(
  page: MenuPage,
  name: string,
  center: Vector2,
  widthPx: number,
  initial: number,
  steps: number,
  onChange: (value: number) => void,
  onRelease?: (value: number) => void,
): Slider {
  const heightPx = 64;
  const barHeightPx = 16;
  const knobRadius = 22;
  const color = new Color(1, 0.85, 0.3, 1);

  let value = Math.min(1, Math.max(0, initial));

  const track = page.createLayer(name + 'Track');
  track.containers[0].position = center;
  track.containers[0].scale = new Vector2(px(widthPx + (knobRadius * 2)), px(heightPx));
  track.containers[0].customDrawFunctions.push((pos, element, style) => {
    fillRoundedRect(element, pos.x, pos.y, widthPx, barHeightPx, barHeightPx / 2, withAlpha(style.text.color, 0.25));
  });

  const fill = createSprite(page, name + 'Fill', center, widthPx, (pos, element) => {
    fillRoundedRect(element, pos.x, pos.y, widthPx, barHeightPx, barHeightPx / 2, Color.white);
  });
  fill.tint.set(color);

  const knob = createSprite(page, name + 'Knob', center, knobRadius * 2, (pos, element) => {
    fillDisc(element, pos.x, pos.y, knobRadius, new Color(0.3, 0.24, 0.05, 1));
    fillDisc(element, pos.x, pos.y, knobRadius - 4, Color.white);
  });
  knob.tint.set(color);

  const place = () => {
    const leftX = center.x - px(widthPx / 2);

    // Scaling happens around the middle of the layer, so the fill is moved to keep its left end fixed
    setSpriteScale(fill, Math.max(0.001, value), 1);
    fill.containers[0].position = new Vector2(leftX + px((widthPx * value) / 2), center.y);
    knob.containers[0].position = new Vector2(leftX + px(widthPx * value), center.y);
  };

  const fromUV = (uv: Vector2): number => {
    const local = ((uv.x - center.x) * ArcadeLayout.sizePx) + (widthPx / 2);
    const raw = Math.min(1, Math.max(0, local / widthPx));

    return Math.round(raw * steps) / steps;
  };

  const update = (uv: Vector2 | undefined) => {
    if (uv) {
      const next = fromUV(uv);

      if (next !== value) {
        value = next;
        place();
        onChange(value);
      }
    }
  };

  track.click.isClickable = true;
  track.click.onClick = (rayHit) => { update(rayHit.uv); };
  track.click.onHeld = (rayHit) => { update(rayHit.uv); };
  track.click.onRelease = () => { onRelease?.(value); };

  place();

  return {
    setValue: (next) => { value = Math.min(1, Math.max(0, next)); place(); },
    getValue: () => value,
    layers: [track, fill, knob],
  };
}
