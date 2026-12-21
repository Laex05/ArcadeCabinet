import { Color } from "../../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../../Yuu API/Basic Types/Vector2";
import { arrayUtils } from "../../../Yuu API/ArrayUtils";
import { MenuLayer } from "../../../Yuu API/UI/MenuLayer";
import { ArcadeAudio } from "../../Audio/ArcadeAudio";
import { GameContext, GameInstance } from "../../GameKit/GameTypes";
import { GridLayout, px } from "../../GameKit/Layout";
import { drawCenteredEmoji, drawCenteredText, fillRoundedRect, GameColors, strokeRoundedRect, withAlpha } from "../../GameKit/Shapes";
import { createSprite, setSpriteDraw } from "../../GameKit/Sprites";
import { Easing, lerp, Tweens } from "../../GameKit/Tween";
import { createButton, createLabel, setText } from "../../GameKit/Widgets";
import { MemoryBoard } from "./MemoryMatchLogic";


/** 18 different faces, Easy uses the first 8, Hard the first 15, Expert all 18 */
const symbols = ['😀', '😎', '🤖', '👻', '🎮', '🕹', '🎲', '🐍', '🐱', '🐶', '🍕', '🚀', '⭐', '🍎', '🌈', '🎃', '🐸', '🦄'];

type Level = { name: string, columns: number, rows: number, cellPx: number, gapPx: number, centerY: number };

const levels: Level[] = [
  { name: 'Easy', columns: 4, rows: 4, cellPx: 140, gapPx: 12, centerY: 0.545 },
  { name: 'Hard', columns: 6, rows: 5, cellPx: 112, gapPx: 8, centerY: 0.55 },
  { name: 'Expert', columns: 6, rows: 6, cellPx: 100, gapPx: 8, centerY: 0.56 },
];

/** Card sprites are drawn once at this size and scaled for the smaller boards, scaling is free and redrawing is not */
const baseCellPx = 140;
const maxCards = 36;

const mismatchDelayMs = 800;
const flipMs = 110;
const hiddenScale = 0.001; // scaling to exactly 0 can break the transform

const matchedTint = new Color(0.75, 1, 0.8, 1);


export function createMemoryMatch(ctx: GameContext): GameInstance {
  const { page, timers } = ctx;
  const tweens = new Tweens(timers);

  let levelIndex = 0;
  let grid = gridOf(levels[levelIndex]);
  let board = new MemoryBoard(1, arrayUtils.shuffleArray);
  let isPlaying = false;
  let gameID = 0;
  let startTime = 0;
  let clockID = -1;
  const bestMoves: number[] = [0, 0, 0]; // per level, 0 = none yet this session
  const cancelFlip: (() => void)[] = [];

  const status = createLabel(page, 'Status', '', new Vector2(0.5, 0.17), new Vector2(0.9, 0.055), 38);
  const bestLabel = createLabel(page, 'Best', '', new Vector2(0.5, 0.215), new Vector2(0.9, 0.04), 26, { alphaMultiplier: 0.75 });

  const boardLayer = page.createLayer('Board');
  boardLayer.click.isClickable = true;
  boardLayer.click.onClick = (rayHit) => {
    const cell = rayHit.uv ? grid.cellAt(rayHit.uv) : undefined;

    if (cell) {
      tapCard(cell.index);
    }
  };

  const backs: MenuLayer[] = [];
  const fronts: MenuLayer[] = [];

  for (let i = 0; i < maxCards; i++) {
    backs.push(createSprite(page, 'CardBack', grid.cellCenter(0, 0), baseCellPx, (p, element) => {
      fillRoundedRect(element, p.x, p.y, baseCellPx, baseCellPx, 22, new Color(0.25, 0.4, 0.85, 1));
      fillRoundedRect(element, p.x, p.y, baseCellPx - 20, baseCellPx - 20, 16, new Color(0.18, 0.28, 0.65, 1));
      strokeRoundedRect(element, p.x, p.y, baseCellPx - 20, baseCellPx - 20, 16, withAlpha(Color.white, 0.35), 3);
      drawCenteredText(element, p.x, p.y, '?', 64, withAlpha(Color.white, 0.55), 120);
    }));

    // The face is drawn when the game starts, once it is known which symbol is on this card
    fronts.push(createSprite(page, 'CardFront', grid.cellCenter(0, 0), baseCellPx));
  }

  createButton(page, 'NewGame', 'New Game', new Vector2(0.3, 0.915), new Vector2(0.3, 0.055), () => { startGame(); }, 28);
  const levelButton = createButton(page, 'Level', 'Level: ' + levels[levelIndex].name, new Vector2(0.7, 0.915), new Vector2(0.3, 0.055), () => {
    levelIndex = (levelIndex + 1) % levels.length;
    setText(levelButton, 'Level: ' + levels[levelIndex].name);
    startGame();
  }, 28);


  function gridOf(level: Level): GridLayout {
    return new GridLayout(0.5, level.centerY, level.columns, level.rows, level.cellPx, level.gapPx);
  }

  /** How much the card sprites are scaled on this level */
  function cardScale(): number {
    return levels[levelIndex].cellPx / baseCellPx;
  }

  function formatTime(seconds: number): string {
    return Math.floor(seconds / 60) + ':' + (seconds % 60 < 10 ? '0' : '') + (seconds % 60);
  }

  function elapsedSeconds(): number {
    return startTime > 0 ? Math.floor((Date.now() - startTime) / 1000) : 0;
  }

  function updateStatus() {
    setText(status, 'Moves ' + board.moves + '    Time ' + formatTime(elapsedSeconds()));
  }

  function updateBest() {
    const best = bestMoves[levelIndex];

    setText(bestLabel, best > 0 ? 'Best on ' + levels[levelIndex].name + ': ' + best + ' moves' : 'Find all ' + board.pairs + ' pairs');
  }

  /** A card's two sprites scaled for a flip: `across` is how wide it looks (1 is full, near 0 is edge on) */
  function setCardWidth(layer: MenuLayer, across: number, extra: number = 1) {
    layer.transform.set({ scale: new Vector2(cardScale() * across * extra, cardScale() * extra) });
  }

  /** Puts a card in its final look immediately, cancelling any flip in progress */
  function snapCard(index: number) {
    cancelFlip[index]?.();

    const state = board.states[index];
    const faceUp = state !== 'hidden';

    setCardWidth(backs[index], faceUp ? hiddenScale : 1);
    setCardWidth(fronts[index], faceUp ? 1 : hiddenScale);
    fronts[index].tint.set(state === 'matched' ? matchedTint : Color.white);
  }

  /** Animates a card to face up or face down: the visible side narrows to a sliver, then the other side widens */
  function flipCard(index: number, faceUp: boolean) {
    cancelFlip[index]?.();

    const hide = faceUp ? backs[index] : fronts[index];
    const show = faceUp ? fronts[index] : backs[index];
    const matchedAtEnd = board.states[index] === 'matched';

    cancelFlip[index] = tweens.run(flipMs * 2, (t) => {
      if (t < 0.5) {
        setCardWidth(hide, lerp(1, hiddenScale, Easing.easeInOutQuad(t * 2)));
        setCardWidth(show, hiddenScale);
      }
      else {
        setCardWidth(hide, hiddenScale);
        setCardWidth(show, lerp(hiddenScale, 1, Easing.easeInOutQuad((t - 0.5) * 2)));
      }
    }, () => { fronts[index].tint.set(matchedAtEnd ? matchedTint : Color.white); });
  }

  function startGame() {
    gameID++;

    if (clockID >= 0) {
      timers.cancel(clockID);
      clockID = -1;
    }

    const level = levels[levelIndex];

    grid = gridOf(level);
    boardLayer.containers[0].position = grid.center;
    boardLayer.containers[0].scale = grid.size;

    const cardCount = level.columns * level.rows;

    board = new MemoryBoard(cardCount / 2, arrayUtils.shuffleArray);
    startTime = 0;
    isPlaying = true;
    status.tint.set(Color.white);

    for (let i = 0; i < maxCards; i++) {
      cancelFlip[i]?.();

      const inPlay = i < cardCount;

      backs[i].visibility.set(inPlay);
      fronts[i].visibility.set(inPlay);

      if (inPlay) {
        const pos = grid.cellCenter(i % level.columns, Math.floor(i / level.columns));

        backs[i].containers[0].position = pos;
        fronts[i].containers[0].position = pos;

        setSpriteDraw(fronts[i], (p, element) => {
          fillRoundedRect(element, p.x, p.y, baseCellPx, baseCellPx, 22, new Color(0.95, 0.95, 1, 1));
          drawCenteredEmoji(element, p.x, p.y, symbols[board.symbols[i]], 76, 130);
        });

        snapCard(i);
      }
    }

    updateStatus();
    updateBest();
  }

  function startClock() {
    startTime = Date.now();

    clockID = timers.every(1000, () => {
      if (isPlaying) {
        updateStatus();
      }
    });
  }

  function resolveMismatch() {
    const pair = board.resolveMismatch();

    if (pair) {
      flipCard(pair[0], false);
      flipCard(pair[1], false);
    }
  }

  function tapCard(index: number) {
    if (!isPlaying) {
      return;
    }

    // Tapping while a wrong pair is showing turns it back straight away instead of making the player wait
    if (board.mismatch) {
      resolveMismatch();
    }

    const result = board.flip(index);

    if (result.kind === 'ignored') {
      return;
    }

    if (startTime === 0) {
      startClock();
    }

    flipCard(index, true);
    ArcadeAudio.playSfx('flip', { pitch: 0.95 + (Math.random() * 0.1) });

    if (result.kind === 'mismatch') {
      const thisGame = gameID;
      const pair = result.cells;

      updateStatus();
      timers.after(250, () => {
        if (thisGame === gameID) {
          ArcadeAudio.playSfx('mismatch');
        }
      });
      timers.after(mismatchDelayMs, () => {
        if (thisGame === gameID && board.mismatch && board.mismatch[0] === pair[0] && board.mismatch[1] === pair[1]) {
          resolveMismatch();
        }
      });
    }
    else if (result.kind === 'match') {
      result.cells.forEach((cell) => { fronts[cell].tint.set(matchedTint); });
      updateStatus();

      if (board.isComplete) {
        win();
      }
      else {
        const thisGame = gameID;

        timers.after(220, () => {
          if (thisGame === gameID) {
            ArcadeAudio.playSfx('match');
          }
        });
      }
    }
  }

  function win() {
    isPlaying = false;

    if (clockID >= 0) {
      timers.cancel(clockID);
      clockID = -1;
    }

    const seconds = elapsedSeconds();

    if (bestMoves[levelIndex] === 0 || board.moves < bestMoves[levelIndex]) {
      bestMoves[levelIndex] = board.moves;
    }

    setText(status, 'You win! ' + board.moves + ' moves in ' + formatTime(seconds));
    status.tint.set(GameColors.good);
    updateBest();

    const thisGame = gameID;

    timers.after(300, () => {
      if (thisGame === gameID) {
        ArcadeAudio.playSfx('win');
      }
    });

    // The cards bounce one after another
    const cardCount = board.symbols.length;

    tweens.run(900, (t) => {
      if (thisGame !== gameID) {
        return;
      }

      for (let i = 0; i < cardCount; i++) {
        const local = Math.max(0, Math.min(1, (t * 1.6) - ((i / cardCount) * 0.6)));

        setCardWidth(fronts[i], 1, 1 + (0.14 * Math.sin(local * Math.PI)));
      }
    }, () => {
      for (let i = 0; i < cardCount; i++) {
        setCardWidth(fronts[i], 1);
      }
    });
  }

  return {
    onShown: () => { startGame(); },
    dispose: () => { },
  };
}
