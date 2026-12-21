import { Color } from "../../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../../Yuu API/Basic Types/Vector2";
import { MenuLayer } from "../../../Yuu API/UI/MenuLayer";
import { ArcadeAudio } from "../../Audio/ArcadeAudio";
import { GameContext, GameInstance } from "../../GameKit/GameTypes";
import { GridLayout } from "../../GameKit/Layout";
import { drawCenteredText, fillRoundedRect, GameColors, hueColor, strokeRoundedRect, withAlpha } from "../../GameKit/Shapes";
import { createSprite, setSpriteDraw } from "../../GameKit/Sprites";
import { Tweens } from "../../GameKit/Tween";
import { createButton, createLabel, setText } from "../../GameKit/Widgets";
import { boxOf, columnOf, findConflicts, generatePuzzle, Grid, isSolved, Level, peers, rowOf } from "./SudokuLogic";


const grid = new GridLayout(0.5, 0.475, 9, 9, 64, 0);
const pad = new GridLayout(0.5, 0.815, 10, 1, 76, 6);
const levelOrder: Level[] = ['Easy', 'Normal', 'Hard'];

const givenColor = new Color(0.92, 0.92, 0.97, 1);
const enteredColor = new Color(0.5, 0.82, 1, 1);
const hintedColor = new Color(0.55, 1, 0.65, 1);
const conflictColor = new Color(1, 0.4, 0.4, 1);
const sameDigitColor = new Color(1, 0.88, 0.35, 1);


export function createSudoku(ctx: GameContext): GameInstance {
  const { page, timers } = ctx;
  const tweens = new Tweens(timers);

  let levelIndex = 0;
  let given: Grid = new Array(81).fill(0);
  let solution: Grid = new Array(81).fill(0);
  let values: Grid = new Array(81).fill(0);
  let notes: number[] = new Array(81).fill(0); // bit mask of the pencil marks of each cell
  const hinted = new Set<number>();
  let selected = -1;
  let notesMode = false;
  let hints = 0;
  let startTime = 0;
  let clockID = -1;
  let isPlaying = false;
  let gameID = 0;

  const status = createLabel(page, 'Status', '', new Vector2(0.5, 0.155), new Vector2(0.9, 0.05), 34);

  // The board: background, lines and the clickable area
  const boardLayer = page.createLayer('Board');
  boardLayer.containers[0].position = grid.center;
  boardLayer.containers[0].scale = grid.size;
  boardLayer.containers[0].customDrawFunctions.push((pos, element, style) => {
    const half = grid.widthPx / 2;

    fillRoundedRect(element, pos.x, pos.y, grid.widthPx + 12, grid.heightPx + 12, 14, withAlpha(style.text.color, 0.12));

    // Every other box is a little lighter, which helps the eye find the 3 x 3 groups
    for (let box = 0; box < 9; box++) {
      if ((Math.floor(box / 3) + (box % 3)) % 2 === 0) {
        const c = ((box % 3) * 3) + 1;
        const r = (Math.floor(box / 3) * 3) + 1;
        const offset = grid.cellOffset(c, r);

        element.draw.polygon(
          [new Vector2(-96, -96), new Vector2(96, -96), new Vector2(96, 96), new Vector2(-96, 96)].map((v) => v.add(pos).add(offset)),
          [0, 1, 2, 3].map(() => withAlpha(style.text.color, 0.1)),
        );
      }
    }

    for (let i = 0; i <= 9; i++) {
      const at = (i * 64) - half;
      const isBox = i % 3 === 0;
      const color = withAlpha(style.text.color, isBox ? 0.85 : 0.35);
      const width = isBox ? 4 : 1.5;

      element.draw.singleLine(new Vector2(pos.x + at, pos.y - half), new Vector2(pos.x + at, pos.y + half), color, width);
      element.draw.singleLine(new Vector2(pos.x - half, pos.y + at), new Vector2(pos.x + half, pos.y + at), color, width);
    }
  });
  boardLayer.click.isClickable = true;
  boardLayer.click.onClick = (rayHit) => {
    const cell = rayHit.uv ? grid.cellAt(rayHit.uv) : undefined;

    if (cell) {
      select(cell.index);
    }
  };

  // Highlights for the selected cell's row, column and box, they only move
  const bandColor = withAlpha(GameColors.gold, 0.16);
  const rowBand = createSprite(page, 'RowBand', grid.center, 64, (pos, element) => { fillRoundedRect(element, pos.x, pos.y, grid.widthPx, 64, 4, bandColor); });
  const columnBand = createSprite(page, 'ColumnBand', grid.center, 64, (pos, element) => { fillRoundedRect(element, pos.x, pos.y, 64, grid.heightPx, 4, bandColor); });
  const boxBand = createSprite(page, 'BoxBand', grid.center, 64, (pos, element) => { fillRoundedRect(element, pos.x, pos.y, 192, 192, 4, bandColor); });

  const contents: MenuLayer[] = [];

  for (let i = 0; i < 81; i++) {
    contents.push(createSprite(page, 'Cell', grid.cellCenter(columnOf(i), rowOf(i)), 64));
  }

  const selectionBox = createSprite(page, 'Selection', grid.center, 64, (pos, element) => {
    strokeRoundedRect(element, pos.x, pos.y, 60, 60, 6, GameColors.gold, 5);
  });

  // The number pad: 1 to 9 with how many of each are still missing, and an eraser
  const padLayer = page.createLayer('Pad');
  padLayer.containers[0].position = pad.center;
  padLayer.containers[0].scale = pad.size;
  padLayer.containers[0].customDrawFunctions.push((pos, element, style) => {
    for (let k = 0; k < 10; k++) {
      const offset = pad.cellOffset(k, 0);
      const x = pos.x + offset.x;
      const y = pos.y + offset.y;

      if (k < 9) {
        const left = 9 - values.filter((v) => v === k + 1).length;
        const isDone = left <= 0;

        fillRoundedRect(element, x, y, pad.cellPx, pad.cellPx, 14, withAlpha(style.text.color, isDone ? 0.05 : 0.2));
        drawCenteredText(element, x, y - 6, String(k + 1), 40, withAlpha(style.text.color, isDone ? 0.3 : 1), 70);
        drawCenteredText(element, x, y + 24, isDone ? '' : String(left), 16, withAlpha(style.text.color, 0.6), 70);
      }
      else {
        fillRoundedRect(element, x, y, pad.cellPx, pad.cellPx, 14, withAlpha(GameColors.bad, 0.3));
        drawCenteredText(element, x, y, '✕', 38, style.text.color, 70);
      }
    }
  });
  padLayer.click.isClickable = true;
  padLayer.click.onClick = (rayHit) => {
    const cell = rayHit.uv ? pad.cellAt(rayHit.uv) : undefined;

    if (cell) {
      if (cell.index < 9) {
        enter(cell.index + 1);
      }
      else {
        erase();
      }
    }
  };

  const buttonY = 0.915;
  const buttonSize = new Vector2(0.2, 0.055);

  createButton(page, 'NewPuzzle', 'New', new Vector2(0.125, buttonY), buttonSize, () => { startPuzzle(); }, 26);
  const levelButton = createButton(page, 'Level', levelOrder[levelIndex], new Vector2(0.345, buttonY), buttonSize, () => {
    levelIndex = (levelIndex + 1) % levelOrder.length;
    setText(levelButton, levelOrder[levelIndex]);
    startPuzzle();
  }, 26);
  const notesButton = createButton(page, 'Notes', 'Notes: Off', new Vector2(0.565, buttonY), buttonSize, () => {
    notesMode = !notesMode;
    setText(notesButton, notesMode ? 'Notes: On' : 'Notes: Off');
  }, 26);
  createButton(page, 'Hint', 'Hint', new Vector2(0.785, buttonY), buttonSize, () => { hint(); }, 26);


  function formatTime(seconds: number): string {
    return Math.floor(seconds / 60) + ':' + (seconds % 60 < 10 ? '0' : '') + (seconds % 60);
  }

  function elapsedSeconds(): number {
    return Math.floor((Date.now() - startTime) / 1000);
  }

  function updateStatus() {
    setText(status, 'Time ' + formatTime(elapsedSeconds()) + '    Hints ' + hints);
  }

  /** Draws one cell: its number, or its pencil marks */
  function drawCell(index: number) {
    const value = values[index];
    const mask = notes[index];

    if (value !== 0) {
      setSpriteDraw(contents[index], (p, element) => { drawCenteredText(element, p.x, p.y, String(value), 40, Color.white, 64); });
    }
    else if (mask !== 0) {
      setSpriteDraw(contents[index], (p, element) => {
        for (let d = 1; d <= 9; d++) {
          if (mask & (1 << (d - 1))) {
            const x = p.x + ((((d - 1) % 3) - 1) * 19);
            const y = p.y + ((Math.floor((d - 1) / 3) - 1) * 19);

            drawCenteredText(element, x, y, String(d), 17, Color.white, 20);
          }
        }
      });
    }
    else {
      setSpriteDraw(contents[index]);
    }
  }

  /** Colors every cell (conflicts, the digit of the selected cell) and moves the highlights. All free, nothing is redrawn. */
  function refreshColors() {
    const conflicts = findConflicts(values);
    const selectedValue = selected >= 0 ? values[selected] : 0;

    for (let i = 0; i < 81; i++) {
      let color: Color;

      if (conflicts.has(i)) {
        color = conflictColor;
      }
      else if (selectedValue !== 0 && values[i] === selectedValue) {
        color = sameDigitColor;
      }
      else if (given[i] !== 0) {
        color = givenColor;
      }
      else if (hinted.has(i)) {
        color = hintedColor;
      }
      else {
        color = enteredColor;
      }

      contents[i].tint.set(color);
    }

    const hasSelection = selected >= 0;

    rowBand.visibility.set(hasSelection);
    columnBand.visibility.set(hasSelection);
    boxBand.visibility.set(hasSelection);
    selectionBox.visibility.set(hasSelection);

    if (hasSelection) {
      const c = columnOf(selected);
      const r = rowOf(selected);
      const box = boxOf(selected);

      rowBand.containers[0].position = new Vector2(grid.centerX, grid.cellCenter(0, r).y);
      columnBand.containers[0].position = new Vector2(grid.cellCenter(c, 0).x, grid.centerY);
      boxBand.containers[0].position = grid.cellCenter(((box % 3) * 3) + 1, (Math.floor(box / 3) * 3) + 1);
      selectionBox.containers[0].position = grid.cellCenter(c, r);
    }
  }

  function startPuzzle() {
    gameID++;

    if (clockID >= 0) {
      timers.cancel(clockID);
      clockID = -1;
    }

    const made = generatePuzzle(levelOrder[levelIndex], Math.random);

    given = made.puzzle.slice();
    solution = made.solution;
    values = made.puzzle.slice();
    notes = new Array(81).fill(0);
    hinted.clear();
    hints = 0;
    selected = -1;
    isPlaying = true;
    startTime = Date.now();
    status.tint.set(Color.white);

    for (let i = 0; i < 81; i++) {
      drawCell(i);
    }

    padLayer.redraw();
    refreshColors();
    updateStatus();

    clockID = timers.every(1000, () => {
      if (isPlaying) {
        updateStatus();
      }
    });
  }

  function select(index: number) {
    if (!isPlaying) {
      return;
    }

    selected = index;
    ArcadeAudio.playSfx('click');
    refreshColors();
  }

  function canEdit(): boolean {
    return isPlaying && selected >= 0 && given[selected] === 0;
  }

  function enter(digit: number) {
    if (!canEdit()) {
      ArcadeAudio.playSfx('error');

      return;
    }

    if (notesMode) {
      if (values[selected] === 0) {
        notes[selected] ^= 1 << (digit - 1);
        drawCell(selected);
        ArcadeAudio.playSfx('click', { pitch: 1.3 });
      }

      return;
    }

    // Pressing the number that is already there takes it out again
    if (values[selected] === digit) {
      erase();

      return;
    }

    hinted.delete(selected);
    values[selected] = digit;
    notes[selected] = 0;
    drawCell(selected);

    // The number can no longer be a pencil mark anywhere it now rules out
    peers[selected].forEach((peer) => {
      if (notes[peer] & (1 << (digit - 1))) {
        notes[peer] &= ~(1 << (digit - 1));
        drawCell(peer);
      }
    });

    const conflicts = findConflicts(values);

    ArcadeAudio.playSfx(conflicts.has(selected) ? 'wrong' : 'place');

    padLayer.redraw();
    refreshColors();
    checkWin();
  }

  function erase() {
    if (!canEdit()) {
      return;
    }

    if (values[selected] !== 0 || notes[selected] !== 0) {
      values[selected] = 0;
      notes[selected] = 0;
      hinted.delete(selected);
      drawCell(selected);
      padLayer.redraw();
      refreshColors();
      ArcadeAudio.playSfx('click', { pitch: 0.8 });
    }
  }

  function hint() {
    if (!isPlaying) {
      return;
    }

    // The selected cell if it is not right yet, otherwise a random cell that is empty or wrong
    let target = selected;

    if (target < 0 || given[target] !== 0 || values[target] === solution[target]) {
      const open: number[] = [];

      for (let i = 0; i < 81; i++) {
        if (values[i] !== solution[i]) {
          open.push(i);
        }
      }

      target = open.length > 0 ? open[Math.floor(Math.random() * open.length)] : -1;
    }

    if (target < 0) {
      return;
    }

    selected = target;
    values[target] = solution[target];
    notes[target] = 0;
    hinted.add(target);
    hints++;

    peers[target].forEach((peer) => {
      if (notes[peer] & (1 << (solution[target] - 1))) {
        notes[peer] &= ~(1 << (solution[target] - 1));
        drawCell(peer);
      }
    });

    drawCell(target);
    padLayer.redraw();
    refreshColors();
    updateStatus();
    ArcadeAudio.playSfx('hint');
    checkWin();
  }

  function checkWin() {
    if (!isSolved(values)) {
      return;
    }

    isPlaying = false;

    if (clockID >= 0) {
      timers.cancel(clockID);
      clockID = -1;
    }

    selected = -1;
    refreshColors();

    const seconds = elapsedSeconds();

    setText(status, 'Solved in ' + formatTime(seconds) + (hints > 0 ? ' with ' + hints + (hints === 1 ? ' hint' : ' hints') : '!'));
    status.tint.set(GameColors.good);
    ArcadeAudio.playSfx('win');

    // A rainbow wave runs across the numbers, then they settle on green
    const thisGame = gameID;

    tweens.run(1800, (t) => {
      if (thisGame !== gameID) {
        return;
      }

      for (let i = 0; i < 81; i++) {
        const distance = (columnOf(i) + rowOf(i)) / 16;
        const phase = Math.max(0, Math.min(1, (t * 1.7) - (distance * 0.7)));

        contents[i].tint.set(phase >= 1 ? GameColors.good : hueColor(phase * 2));
      }
    });
  }

  return {
    onShown: () => { startPuzzle(); },
    dispose: () => { },
  };
}
