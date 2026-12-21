import { Color } from "../../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../../Yuu API/Basic Types/Vector2";
import { MenuLayer } from "../../../Yuu API/UI/MenuLayer";
import { arrayUtils } from "../../../Yuu API/ArrayUtils";
import { GameContext, GameInstance } from "../../GameKit/GameTypes";
import { GridLayout } from "../../GameKit/Layout";
import { drawCenteredText, fillRoundedRect, GameColors, strokeRoundedRect, withAlpha } from "../../GameKit/Shapes";
import { createSprite, setSpriteDraw, setSpriteScale } from "../../GameKit/Sprites";
import { Easing, lerp, Tweens } from "../../GameKit/Tween";
import { createButton, createLabel, setText } from "../../GameKit/Widgets";
import { MemoryBoard } from "./MemoryMatchLogic";


const grid = new GridLayout(0.5, 0.545, 4, 4, 140, 12);

const symbols = ['😀', '😎', '🤖', '👻', '🎮', '🕹', '🎲', '🐍'];

const mismatchDelayMs = 800;
const flipMs = 110;
const hiddenScale = 0.001; // scaling to exactly 0 can break the transform

const matchedTint = new Color(0.75, 1, 0.8, 1);


export function createMemoryMatch(ctx: GameContext): GameInstance {
  const { page, timers } = ctx;
  const tweens = new Tweens(timers);

  let board = new MemoryBoard(symbols.length, arrayUtils.shuffleArray);
  let isPlaying = false;
  let gameID = 0;
  let startTime = 0;
  let clockID = -1;
  let bestMoves = 0; // 0 = none yet this session
  const cancelFlip: (() => void)[] = [];

  const status = createLabel(page, 'Status', '', new Vector2(0.5, 0.17), new Vector2(0.9, 0.055), 38);
  const bestLabel = createLabel(page, 'Best', '', new Vector2(0.5, 0.215), new Vector2(0.9, 0.04), 26, { alphaMultiplier: 0.75 });

  const boardLayer = page.createLayer('Board');
  boardLayer.containers[0].position = grid.center;
  boardLayer.containers[0].scale = grid.size;
  boardLayer.click.isClickable = true;
  boardLayer.click.onClick = (rayHit) => {
    const cell = rayHit.uv ? grid.cellAt(rayHit.uv) : undefined;

    if (cell) {
      tapCard(cell.index);
    }
  };

  const backs: MenuLayer[] = [];
  const fronts: MenuLayer[] = [];

  for (let i = 0; i < 16; i++) {
    const pos = grid.cellCenter(i % 4, Math.floor(i / 4));

    backs.push(createSprite(page, 'CardBack', pos, grid.cellPx, (p, element) => {
      fillRoundedRect(element, p.x, p.y, grid.cellPx, grid.cellPx, 22, new Color(0.25, 0.4, 0.85, 1));
      fillRoundedRect(element, p.x, p.y, grid.cellPx - 20, grid.cellPx - 20, 16, new Color(0.18, 0.28, 0.65, 1));
      strokeRoundedRect(element, p.x, p.y, grid.cellPx - 20, grid.cellPx - 20, 16, withAlpha(Color.white, 0.35), 3);
      drawCenteredText(element, p.x, p.y, '?', 64, withAlpha(Color.white, 0.55), 120);
    }));

    // The face is drawn when the game starts, once it is known which symbol is on this card
    fronts.push(createSprite(page, 'CardFront', pos, grid.cellPx));
  }

  createButton(page, 'NewGame', 'New Game', new Vector2(0.5, 0.9), new Vector2(0.34, 0.06), () => { startGame(); }, 30);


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
    setText(bestLabel, bestMoves > 0 ? 'Best this session: ' + bestMoves + ' moves' : 'Find all 8 pairs');
  }

  /** Puts a card in its final look immediately, cancelling any flip in progress */
  function snapCard(index: number) {
    cancelFlip[index]?.();

    const state = board.states[index];
    const faceUp = state !== 'hidden';

    setSpriteScale(backs[index], faceUp ? hiddenScale : 1, 1);
    setSpriteScale(fronts[index], faceUp ? 1 : hiddenScale, 1);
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
        setSpriteScale(hide, lerp(1, hiddenScale, Easing.easeInOutQuad(t * 2)), 1);
        setSpriteScale(show, hiddenScale, 1);
      }
      else {
        setSpriteScale(hide, hiddenScale, 1);
        setSpriteScale(show, lerp(hiddenScale, 1, Easing.easeInOutQuad((t - 0.5) * 2)), 1);
      }
    }, () => { fronts[index].tint.set(matchedAtEnd ? matchedTint : Color.white); });
  }

  function startGame() {
    gameID++;

    if (clockID >= 0) {
      timers.cancel(clockID);
      clockID = -1;
    }

    board = new MemoryBoard(symbols.length, arrayUtils.shuffleArray);
    startTime = 0;
    isPlaying = true;
    status.tint.set(Color.white);

    board.symbols.forEach((symbol, i) => {
      setSpriteDraw(fronts[i], (p, element) => {
        fillRoundedRect(element, p.x, p.y, grid.cellPx, grid.cellPx, 22, new Color(0.95, 0.95, 1, 1));
        drawCenteredText(element, p.x, p.y, symbols[symbol], 76, Color.white, 130);
      });

      snapCard(i);
    });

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

    if (result.kind === 'mismatch') {
      const thisGame = gameID;
      const pair = result.cells;

      updateStatus();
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
    }
  }

  function win() {
    isPlaying = false;

    if (clockID >= 0) {
      timers.cancel(clockID);
      clockID = -1;
    }

    const seconds = elapsedSeconds();

    if (bestMoves === 0 || board.moves < bestMoves) {
      bestMoves = board.moves;
    }

    setText(status, 'You win! ' + board.moves + ' moves in ' + formatTime(seconds));
    status.tint.set(GameColors.good);
    updateBest();

    // The cards bounce one after another
    const thisGame = gameID;

    tweens.run(900, (t) => {
      if (thisGame !== gameID) {
        return;
      }

      fronts.forEach((layer, i) => {
        const local = Math.max(0, Math.min(1, (t * 1.6) - ((i / 16) * 0.6)));

        setSpriteScale(layer, 1 + (0.14 * Math.sin(local * Math.PI)));
      });
    }, () => { fronts.forEach((layer) => { setSpriteScale(layer, 1); }); });
  }

  return {
    onShown: () => { startGame(); },
    dispose: () => { },
  };
}
