import { Color } from "../../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../../Yuu API/Basic Types/Vector2";
import { UIElement } from "../../../Yuu API/UI/UI";
import { MenuLayer } from "../../../Yuu API/UI/MenuLayer";
import { ArcadeAudio } from "../../Audio/ArcadeAudio";
import { GameContext, GameInstance } from "../../GameKit/GameTypes";
import { GridLayout, px } from "../../GameKit/Layout";
import { drawCenteredText, fillDisc, fillRoundedRect, GameColors, strokeCircle, strokeRoundedRect, withAlpha } from "../../GameKit/Shapes";
import { createButton, createLabel, setEnabled, setText } from "../../GameKit/Widgets";
import { CodebreakerRound, codeLength, colorCount, empty, maxGuesses, randomSecret } from "./CodebreakerLogic";


const pegColors: Color[] = [
  new Color(0.95, 0.25, 0.25, 1), // red
  new Color(0.25, 0.55, 1, 1), // blue
  new Color(0.3, 0.85, 0.35, 1), // green
  new Color(1, 0.85, 0.2, 1), // yellow
  new Color(0.7, 0.4, 0.95, 1), // purple
  new Color(1, 0.6, 0.15, 1), // orange
];

const rowWidthPx = 720;
const rowHeightPx = 50;
const rowPitchPx = 53;
const firstRowY = 0.28;
const secretRowY = 0.215;

// Positions inside a row, in pixels from the row center
const numberX = -320;
const pegX = (slot: number) => -205 + (slot * 80);
const pegRadius = 24;
const pinX = 130;

const palette = new GridLayout(0.5, 0.82, colorCount, 1, 76, 18);

const rowY = (row: number) => firstRowY + px(row * rowPitchPx);


export function createCodebreaker(ctx: GameContext): GameInstance {
  const { page } = ctx;

  let round = new CodebreakerRound(randomSecret(Math.random));
  let revealed = false;

  const status = createLabel(page, 'Status', '', new Vector2(0.5, 0.16), new Vector2(0.9, 0.055), 38);

  // The code to crack, hidden until the game ends
  const secretLayer = page.createLayer('Secret');
  secretLayer.containers[0].position = new Vector2(0.5, secretRowY);
  secretLayer.containers[0].scale = new Vector2(px(rowWidthPx), px(rowHeightPx));
  secretLayer.containers[0].customDrawFunctions.push((pos, element, style) => {
    drawCenteredText(element, pos.x + numberX, pos.y, 'Code', 22, withAlpha(style.text.color, 0.8), 90);

    for (let slot = 0; slot < codeLength; slot++) {
      if (revealed) {
        drawPeg(element, pos.x + pegX(slot), pos.y, round.secret[slot]);
      }
      else {
        fillDisc(element, pos.x + pegX(slot), pos.y, pegRadius, new Color(0.15, 0.15, 0.25, 1));
        strokeCircle(element, pos.x + pegX(slot), pos.y, pegRadius, withAlpha(Color.white, 0.4), 3);
        drawCenteredText(element, pos.x + pegX(slot), pos.y, '?', 30, withAlpha(Color.white, 0.6), 50);
      }
    }

    // Legend for the feedback pins
    drawPin(element, pos.x + pinX - 10, pos.y - 12, 'exact');
    drawPin(element, pos.x + pinX - 10, pos.y + 12, 'partial');
    drawCenteredText(element, pos.x + pinX + 110, pos.y - 12, 'right spot', 20, withAlpha(style.text.color, 0.85), 150);
    drawCenteredText(element, pos.x + pinX + 110, pos.y + 12, 'right color', 20, withAlpha(style.text.color, 0.85), 150);
  });

  // A tap on the row being filled in empties the peg that was tapped
  const rowsArea = page.createLayer('Rows');
  rowsArea.containers[0].position = new Vector2(0.5, firstRowY + px(((maxGuesses - 1) * rowPitchPx) / 2));
  rowsArea.containers[0].scale = new Vector2(px(rowWidthPx), px(maxGuesses * rowPitchPx));
  rowsArea.click.isClickable = true;
  rowsArea.click.onClick = (rayHit) => {
    if (!rayHit.uv) {
      return;
    }

    const row = Math.floor(((rayHit.uv.y - firstRowY) / px(rowPitchPx)) + 0.5);

    if (row !== round.history.length) {
      return;
    }

    const localX = ((rayHit.uv.x - 0.5) * 1024);
    const slot = Math.floor(((localX - pegX(0)) / 80) + 0.5);

    if (slot >= 0 && slot < codeLength && round.clearSlot(slot)) {
      ArcadeAudio.playSfx('click');
      refreshCurrentRow();
    }
  };

  const rows: MenuLayer[] = [];

  for (let row = 0; row < maxGuesses; row++) {
    const layer = page.createLayer('Row');

    layer.containers[0].position = new Vector2(0.5, rowY(row));
    layer.containers[0].scale = new Vector2(px(rowWidthPx), px(rowHeightPx));
    layer.containers[0].customDrawFunctions.push((pos, element, style) => { drawRow(row, pos, element, style.text.color); });
    rows.push(layer);
  }

  const paletteLayer = page.createLayer('Palette');
  paletteLayer.containers[0].position = palette.center;
  paletteLayer.containers[0].scale = palette.size;
  paletteLayer.containers[0].customDrawFunctions.push((pos, element) => {
    for (let color = 0; color < colorCount; color++) {
      const offset = palette.cellOffset(color, 0);

      drawPeg(element, pos.x + offset.x, pos.y + offset.y, color, 32);
    }
  });
  paletteLayer.click.isClickable = true;
  paletteLayer.click.onClick = (rayHit) => {
    const cell = rayHit.uv ? palette.cellAt(rayHit.uv) : undefined;

    if (cell && round.place(cell.column)) {
      ArcadeAudio.playSfx('place', { pitch: 0.85 + (cell.column * 0.08) });
      refreshCurrentRow();
    }
  };

  const buttonY = 0.9;
  const buttonSize = new Vector2(0.25, 0.06);

  createButton(page, 'Delete', 'Delete', new Vector2(0.2, buttonY), buttonSize, () => {
    if (round.removeLast()) {
      refreshCurrentRow();
    }
  }, 28);
  const submitButton = createButton(page, 'Submit', 'Submit', new Vector2(0.5, buttonY), buttonSize, () => { submit(); }, 28);
  createButton(page, 'NewGame', 'New Game', new Vector2(0.8, buttonY), buttonSize, () => { startGame(); }, 28);


  function drawPeg(element: UIElement, x: number, y: number, color: number, radius: number = pegRadius) {
    const base = pegColors[color];

    fillDisc(element, x, y, radius, new Color(base.r * 0.55, base.g * 0.55, base.b * 0.55, 1));
    fillDisc(element, x, y, radius - 3, base);
    fillDisc(element, x - (radius * 0.3), y - (radius * 0.3), radius * 0.28, new Color(1, 1, 1, 0.45));
  }

  function drawPin(element: UIElement, x: number, y: number, kind: 'exact' | 'partial') {
    fillDisc(element, x, y, 9, kind === 'exact' ? new Color(0.08, 0.08, 0.1, 1) : new Color(0.95, 0.95, 0.95, 1));
    strokeCircle(element, x, y, 9, withAlpha(Color.white, 0.6), 2, 16);
  }

  function drawRow(row: number, pos: Vector2, element: UIElement, textColor: Color) {
    const isCurrent = row === round.history.length && round.status === 'playing';
    const done = round.history[row];

    fillRoundedRect(element, pos.x, pos.y, rowWidthPx, rowHeightPx - 4, 14, withAlpha(Color.white, isCurrent ? 0.16 : 0.07));

    if (isCurrent) {
      strokeRoundedRect(element, pos.x, pos.y, rowWidthPx, rowHeightPx - 4, 14, GameColors.gold, 3);
    }

    drawCenteredText(element, pos.x + numberX, pos.y, String(row + 1), 24, withAlpha(textColor, 0.7), 60);

    for (let slot = 0; slot < codeLength; slot++) {
      const color = done ? done.guess[slot] : (isCurrent ? round.current[slot] : empty);

      if (color !== empty) {
        drawPeg(element, pos.x + pegX(slot), pos.y, color);
      }
      else {
        strokeCircle(element, pos.x + pegX(slot), pos.y, pegRadius - 4, withAlpha(Color.white, 0.25), 3);
      }
    }

    if (done) {
      // Black pins first, then white, in a 2 x 2 block
      for (let i = 0; i < codeLength; i++) {
        const kind = i < done.feedback.exact ? 'exact' : (i < done.feedback.exact + done.feedback.partial ? 'partial' : undefined);

        if (kind) {
          drawPin(element, pos.x + pinX + ((i % 2) * 24) - 12, pos.y + (Math.floor(i / 2) * 24) - 12, kind);
        }
      }
    }
  }

  function refreshCurrentRow() {
    const current = round.history.length;

    if (current < maxGuesses) {
      rows[current].redraw();
    }

    setEnabled(submitButton, round.canSubmit);
  }

  function updateStatus() {
    status.tint.set(Color.white);

    if (round.status === 'won') {
      status.tint.set(GameColors.good);
      setText(status, 'Code cracked in ' + round.history.length + (round.history.length === 1 ? ' guess!' : ' guesses!'));
    }
    else if (round.status === 'lost') {
      status.tint.set(GameColors.bad);
      setText(status, 'Out of guesses. The code is revealed');
    }
    else {
      setText(status, 'Guess ' + (round.history.length + 1) + ' of ' + maxGuesses);
    }
  }

  function submit() {
    const row = round.history.length;

    if (!round.submit()) {
      ArcadeAudio.playSfx('error');

      return;
    }

    rows[row].redraw();

    if (round.status === 'playing') {
      rows[row + 1].redraw(); // becomes the highlighted row
    }
    else {
      revealed = true;
      secretLayer.redraw();
    }

    if (round.status === 'won') {
      ArcadeAudio.playSfx('win');
    }
    else if (round.status === 'lost') {
      ArcadeAudio.playSfx('lose');
    }
    else {
      ArcadeAudio.playSfx('correct');
    }

    updateStatus();
    setEnabled(submitButton, round.canSubmit);
  }

  function startGame() {
    round = new CodebreakerRound(randomSecret(Math.random));
    revealed = false;

    rows.forEach((layer) => { layer.redraw(); });
    secretLayer.redraw();
    updateStatus();
    setEnabled(submitButton, false);
  }

  return {
    onShown: () => { startGame(); },
    dispose: () => { },
  };
}
