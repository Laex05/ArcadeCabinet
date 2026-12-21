import { Color } from "../../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../../Yuu API/Basic Types/Vector2";
import { MenuLayer } from "../../../Yuu API/UI/MenuLayer";
import { UIDrawFunction } from "../../../Yuu API/UI/UI";
import { ArcadeAudio } from "../../Audio/ArcadeAudio";
import { GameContext, GameInstance } from "../../GameKit/GameTypes";
import { GridLayout } from "../../GameKit/Layout";
import { drawCenteredEmoji, drawCenteredText, fillRoundedRect, GameColors } from "../../GameKit/Shapes";
import { createSprite, setSpriteDraw, setSpriteScale } from "../../GameKit/Sprites";
import { Tweens } from "../../GameKit/Tween";
import { createButton, createLabel, setText } from "../../GameKit/Widgets";
import { difficulties, Minefield } from "./HiddenHazardsLogic";


type LevelLayout = { cellPx: number, gapPx: number };

/** Cell size for each difficulty so every board is about the same size on screen */
const layouts: LevelLayout[] = [
  { cellPx: 80, gapPx: 4 },
  { cellPx: 58, gapPx: 3 },
  { cellPx: 46, gapPx: 3 },
];

const centerY = 0.545;

/** Sprites are drawn once at this size and scaled for the smaller boards */
const baseCellPx = 80;
const maxCells = 14 * 14;

const numberColors = [
  Color.white,
  new Color(0.4, 0.6, 1, 1),
  new Color(0.4, 0.85, 0.4, 1),
  new Color(1, 0.45, 0.45, 1),
  new Color(0.65, 0.5, 1, 1),
  new Color(1, 0.65, 0.3, 1),
  new Color(0.3, 0.85, 0.85, 1),
  new Color(0.9, 0.9, 0.9, 1),
  new Color(0.6, 0.6, 0.6, 1),
];

const coverColor = new Color(0.38, 0.48, 0.8, 1);


const drawCover: UIDrawFunction = (p, element) => {
  fillRoundedRect(element, p.x, p.y, baseCellPx - 4, baseCellPx - 4, 14, new Color(0.25, 0.33, 0.62, 1));
  fillRoundedRect(element, p.x, p.y - 2, baseCellPx - 8, baseCellPx - 10, 12, coverColor);
  fillRoundedRect(element, p.x, p.y - 12, baseCellPx - 20, 14, 7, new Color(1, 1, 1, 0.18));
};

const drawFlaggedCover: UIDrawFunction = (p, element) => {
  drawCover(p, element, undefined as never);
  drawCenteredEmoji(element, p.x, p.y, '🚩', 50, 90);
};


export function createHiddenHazards(ctx: GameContext): GameInstance {
  const { page, timers } = ctx;
  const tweens = new Tweens(timers);

  let levelIndex = 0;
  let grid = gridOf(levelIndex);
  let field = new Minefield(1, 1, 0, Math.random);
  let isFlagMode = false;
  let gameID = 0;
  let startTime = 0;
  let clockID = -1;
  const bestSeconds: number[] = [0, 0, 0];

  const flaggedCovers = new Set<number>(); // covers currently drawn with a flag, so only those need redrawing on a new game
  const drawnContent = new Set<number>(); // content sprites that currently show something

  const status = createLabel(page, 'Status', '', new Vector2(0.5, 0.16), new Vector2(0.9, 0.05), 36);
  const infoLabel = createLabel(page, 'Info', '', new Vector2(0.5, 0.2), new Vector2(0.9, 0.035), 24, { alphaMultiplier: 0.75 });

  // The dark floor under every slot, and the only clickable layer
  const boardLayer = page.createLayer('Board');
  boardLayer.click.isClickable = true;
  boardLayer.click.onClick = (rayHit) => {
    const cell = rayHit.uv ? grid.cellAt(rayHit.uv) : undefined;

    if (cell) {
      tapCell(cell.index);
    }
  };
  boardLayer.containers[0].customDrawFunctions.push((pos, element) => {
    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.columns; c++) {
        const offset = grid.cellOffset(c, r);

        fillRoundedRect(element, pos.x + offset.x, pos.y + offset.y, grid.cellPx - 2, grid.cellPx - 2, grid.cellPx * 0.16, new Color(0.07, 0.08, 0.16, 1));
      }
    }
  });

  const contents: MenuLayer[] = [];
  const covers: MenuLayer[] = [];

  for (let i = 0; i < maxCells; i++) {
    contents.push(createSprite(page, 'Content', grid.cellCenter(0, 0), baseCellPx));
  }

  for (let i = 0; i < maxCells; i++) {
    covers.push(createSprite(page, 'Cover', grid.cellCenter(0, 0), baseCellPx, drawCover));
  }

  createButton(page, 'NewGame', 'New Game', new Vector2(0.15, 0.925), new Vector2(0.28, 0.055), () => { startGame(); }, 26);
  const modeButton = createButton(page, 'Mode', 'Tap: Dig', new Vector2(0.45, 0.925), new Vector2(0.28, 0.055), () => {
    isFlagMode = !isFlagMode;
    setText(modeButton, isFlagMode ? 'Tap: Flag' : 'Tap: Dig');
  }, 26);
  const levelButton = createButton(page, 'Level', 'Level: ' + difficulties[levelIndex].name, new Vector2(0.75, 0.925), new Vector2(0.28, 0.055), () => {
    levelIndex = (levelIndex + 1) % difficulties.length;
    setText(levelButton, 'Level: ' + difficulties[levelIndex].name);
    startGame();
  }, 26);


  function gridOf(level: number): GridLayout {
    const d = difficulties[level];
    const l = layouts[level];

    return new GridLayout(0.5, centerY, d.columns, d.rows, l.cellPx, l.gapPx);
  }

  function formatTime(seconds: number): string {
    return Math.floor(seconds / 60) + ':' + (seconds % 60 < 10 ? '0' : '') + (seconds % 60);
  }

  function elapsedSeconds(): number {
    return startTime > 0 ? Math.floor((Date.now() - startTime) / 1000) : 0;
  }

  function updateStatus() {
    setText(status, 'Mines ' + field.minesLeft + '    Time ' + formatTime(elapsedSeconds()));
  }

  function updateInfo() {
    const best = bestSeconds[levelIndex];

    setText(infoLabel, best > 0 ? 'Best on ' + difficulties[levelIndex].name + ': ' + formatTime(best) : 'Clear every slot without a hazard');
  }

  function cellScale(): number {
    return layouts[levelIndex].cellPx / baseCellPx;
  }

  function startGame() {
    gameID++;

    if (clockID >= 0) {
      timers.cancel(clockID);
      clockID = -1;
    }

    const d = difficulties[levelIndex];

    grid = gridOf(levelIndex);
    field = new Minefield(d.columns, d.rows, d.mines, Math.random);
    startTime = 0;
    status.tint.set(Color.white);

    boardLayer.containers[0].position = grid.center;
    boardLayer.containers[0].scale = grid.size;
    boardLayer.redraw();

    drawnContent.forEach((i) => { setSpriteDraw(contents[i]); });
    drawnContent.clear();

    flaggedCovers.forEach((i) => { setSpriteDraw(covers[i], drawCover); });
    flaggedCovers.clear();

    const scale = cellScale();

    for (let i = 0; i < maxCells; i++) {
      const inPlay = i < field.size;

      covers[i].visibility.set(inPlay);
      contents[i].visibility.set(inPlay);

      if (inPlay) {
        const pos = grid.cellCenter(i % d.columns, Math.floor(i / d.columns));

        covers[i].containers[0].position = pos;
        contents[i].containers[0].position = pos;
        setSpriteScale(covers[i], scale);
        setSpriteScale(contents[i], scale);
        covers[i].tint.set(Color.white);
      }
    }

    updateStatus();
    updateInfo();
  }

  function startClock() {
    startTime = Date.now();

    clockID = timers.every(1000, () => {
      if (!field.isOver) {
        updateStatus();
      }
    });
  }

  function showContent(index: number) {
    const draw: UIDrawFunction | undefined = field.isMine[index]
      ? (p, element) => {
        if (index === field.exploded) {
          fillRoundedRect(element, p.x, p.y, baseCellPx - 2, baseCellPx - 2, 12, new Color(0.85, 0.15, 0.15, 1));
        }

        drawCenteredEmoji(element, p.x, p.y, '💣', 50, 90);
      }
      : (field.counts[index] > 0
        ? (p, element) => { drawCenteredText(element, p.x, p.y, String(field.counts[index]), 48, numberColors[field.counts[index]], 80); }
        : undefined);

    if (draw) {
      setSpriteDraw(contents[index], draw);
      drawnContent.add(index);
    }
  }

  function uncover(index: number) {
    covers[index].visibility.set(false);
    showContent(index);
  }

  function tapCell(index: number) {
    if (field.isOver) {
      return;
    }

    if (isFlagMode) {
      flag(index);

      return;
    }

    if (field.view[index] === 'flagged') {
      ArcadeAudio.playSfx('error');

      return;
    }

    const result = field.view[index] === 'open' ? field.chord(index) : field.reveal(index);

    if (result.opened.length === 0 && !result.hitMine) {
      return;
    }

    if (field.hasStarted && startTime === 0) {
      startClock();
    }

    result.opened.forEach((opened) => { uncover(opened); });

    if (result.hitMine) {
      lose();
    }
    else if (field.isWon) {
      win();
    }
    else {
      ArcadeAudio.playSfx('reveal', { pitch: result.opened.length > 1 ? 0.8 : 1 });
      updateStatus();
    }
  }

  function flag(index: number) {
    if (!field.toggleFlag(index)) {
      return;
    }

    if (field.view[index] === 'flagged') {
      setSpriteDraw(covers[index], drawFlaggedCover);
      flaggedCovers.add(index);
    }
    else {
      setSpriteDraw(covers[index], drawCover);
      flaggedCovers.delete(index);
    }

    ArcadeAudio.playSfx('flag', { pitch: field.view[index] === 'flagged' ? 1 : 0.8 });
    updateStatus();
  }

  function stopClock() {
    if (clockID >= 0) {
      timers.cancel(clockID);
      clockID = -1;
    }
  }

  function win() {
    stopClock();

    const seconds = elapsedSeconds();

    field.flagAllMines().forEach((index) => {
      setSpriteDraw(covers[index], drawFlaggedCover);
      flaggedCovers.add(index);
    });

    if (bestSeconds[levelIndex] === 0 || seconds < bestSeconds[levelIndex]) {
      bestSeconds[levelIndex] = seconds;
    }

    setText(status, 'All clear in ' + formatTime(seconds) + '!');
    status.tint.set(GameColors.good);
    updateInfo();
    ArcadeAudio.playSfx('win');
  }

  function lose() {
    stopClock();

    status.tint.set(GameColors.bad);
    setText(status, 'Boom! Hazard hit');
    ArcadeAudio.playSfx('explode');

    const thisGame = gameID;

    timers.after(450, () => {
      if (thisGame === gameID) {
        ArcadeAudio.playSfx('lose');
      }
    });

    // Wrong flags show a cross, then the remaining hazards appear one after another, nearest to the one that went off first
    const hit = field.exploded;
    const hitColumn = hit % field.columns;
    const hitRow = Math.floor(hit / field.columns);

    for (let i = 0; i < field.size; i++) {
      if (field.view[i] === 'flagged' && !field.isMine[i]) {
        covers[i].visibility.set(false);
        setSpriteDraw(contents[i], (p, element) => {
          drawCenteredText(element, p.x, p.y, '✕', 52, GameColors.bad, 80);
        });
        drawnContent.add(i);
      }
    }

    const remaining: number[] = [];

    for (let i = 0; i < field.size; i++) {
      if (field.isMine[i] && field.view[i] === 'covered') {
        remaining.push(i);
      }
    }

    remaining.sort((a, b) => {
      const da = Math.hypot((a % field.columns) - hitColumn, Math.floor(a / field.columns) - hitRow);
      const db = Math.hypot((b % field.columns) - hitColumn, Math.floor(b / field.columns) - hitRow);

      return da - db;
    });

    let shown = 0;

    tweens.run(Math.min(1000, 300 + (remaining.length * 25)), (t) => {
      if (thisGame !== gameID) {
        return;
      }

      const target = Math.floor(t * remaining.length);

      while (shown < target) {
        uncover(remaining[shown]);
        shown++;
      }
    }, () => {
      if (thisGame === gameID) {
        while (shown < remaining.length) {
          uncover(remaining[shown]);
          shown++;
        }
      }
    });
  }

  return {
    onShown: () => { startGame(); },
    dispose: () => { },
  };
}
