import { Color } from "../../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../../Yuu API/Basic Types/Vector2";
import { MenuLayer } from "../../../Yuu API/UI/MenuLayer";
import { UIDrawFunction } from "../../../Yuu API/UI/UI";
import { ArcadeAudio } from "../../Audio/ArcadeAudio";
import { GameContext, GameInstance } from "../../GameKit/GameTypes";
import { GridLayout, px } from "../../GameKit/Layout";
import { drawCenteredText, fillRoundedRect, GameColors, strokeRoundedRect } from "../../GameKit/Shapes";
import { createSprite, setSpriteDraw, setSpriteScale } from "../../GameKit/Sprites";
import { Easing, Tweens } from "../../GameKit/Tween";
import { createArrowButton, createButton, createLabel, setText } from "../../GameKit/Widgets";
import { Board4096, boardSize, cellCount, Direction, goalValue, SlideResult, SpawnResult, swipeDirection } from "./Game4096Logic";


const cellPx = 150;
const grid = new GridLayout(0.5, 0.54, boardSize, boardSize, cellPx, 12);
const swipeThresholdPx = 60;
const slideMs = 110;
const popMs = 150;

/** Live tiles plus the ones that are sliding into another tile at the end of a move */
const spritePoolSize = cellCount * 2;


type TileStyle = { fill: Color, text: Color };

const darkText = new Color(0.36, 0.32, 0.3, 1);

/** Colors by tile value (index is log2 of the value minus 1). Anything bigger than the table uses the last entry. */
const tileStyles: TileStyle[] = [
  { fill: new Color(0.93, 0.89, 0.85, 1), text: darkText },
  { fill: new Color(0.93, 0.88, 0.78, 1), text: darkText },
  { fill: new Color(0.95, 0.69, 0.47, 1), text: Color.white },
  { fill: new Color(0.96, 0.58, 0.39, 1), text: Color.white },
  { fill: new Color(0.96, 0.49, 0.37, 1), text: Color.white },
  { fill: new Color(0.96, 0.37, 0.23, 1), text: Color.white },
  { fill: new Color(0.93, 0.81, 0.45, 1), text: Color.white },
  { fill: new Color(0.93, 0.8, 0.38, 1), text: Color.white },
  { fill: new Color(0.93, 0.78, 0.31, 1), text: Color.white },
  { fill: new Color(0.93, 0.77, 0.25, 1), text: Color.white },
  { fill: new Color(0.93, 0.76, 0.18, 1), text: Color.white },
  { fill: new Color(0.35, 0.8, 0.9, 1), text: Color.white },
  { fill: new Color(0.6, 0.45, 0.95, 1), text: Color.white },
];

const emptyCellColor = new Color(1, 1, 1, 0.1);


export function styleForValue(value: number): TileStyle {
  const index = Math.max(0, Math.round(Math.log2(Math.max(2, value))) - 1);

  return tileStyles[Math.min(index, tileStyles.length - 1)];
}

function fontSizeFor(value: number): number {
  const digits = value.toString().length;

  return digits <= 2 ? 68 : digits === 3 ? 58 : digits === 4 ? 50 : 40;
}

function drawTile(value: number): UIDrawFunction {
  const style = styleForValue(value);

  return (p, element) => {
    fillRoundedRect(element, p.x, p.y, cellPx, cellPx, 16, style.fill);
    fillRoundedRect(element, p.x, p.y - (cellPx * 0.3), cellPx - 24, 18, 9, new Color(1, 1, 1, 0.16));

    if (value >= goalValue) {
      strokeRoundedRect(element, p.x, p.y, cellPx - 8, cellPx - 8, 14, new Color(1, 1, 1, 0.8), 4);
    }

    drawCenteredText(element, p.x, p.y, value.toString(), fontSizeFor(value), style.text, cellPx);
  };
}


export function createGame4096(ctx: GameContext): GameInstance {
  const { page, timers } = ctx;
  const tweens = new Tweens(timers);

  let board = new Board4096();
  let state: 'idle' | 'busy' | 'over' = 'idle';
  let gameID = 0;
  let pending: Direction | undefined;
  let reachedGoal = false;
  let best = 0;

  const scoreLabel = createLabel(page, 'Score', '', new Vector2(0.5, 0.155), new Vector2(0.9, 0.05), 34);
  const statusLabel = createLabel(page, 'Status', '', new Vector2(0.5, 0.194), new Vector2(0.9, 0.035), 24, { alphaMultiplier: 0.75 });

  // The empty cells
  const frame = page.createLayer('Frame');
  frame.containers[0].position = grid.center;
  frame.containers[0].scale = new Vector2(px(grid.widthPx + 28), px(grid.heightPx + 28));
  frame.containers[0].customDrawFunctions.push((p, element) => {
    fillRoundedRect(element, p.x, p.y, grid.widthPx + 28, grid.heightPx + 28, 24, new Color(0.08, 0.08, 0.14, 0.9));

    for (let i = 0; i < cellCount; i++) {
      const offset = grid.cellOffset(i % boardSize, Math.floor(i / boardSize));

      fillRoundedRect(element, p.x + offset.x, p.y + offset.y, cellPx, cellPx, 16, emptyCellColor);
    }
  });

  // A swipe anywhere over the board slides it. The tiles are not clickable so they never get in the way.
  const swipe = page.createLayer('Swipe');
  swipe.containers[0].position = grid.center;
  swipe.containers[0].scale = new Vector2(0.96, 0.7);
  swipe.click.isClickable = true;

  let swipeStart: Vector2 | undefined;

  swipe.click.onClick = (rayHit) => { swipeStart = rayHit.uv; };
  swipe.click.onHeld = (rayHit) => {
    if (swipeStart && rayHit.uv) {
      const direction = swipeDirection((rayHit.uv.x - swipeStart.x) * 1024, (rayHit.uv.y - swipeStart.y) * 1024, swipeThresholdPx);

      if (direction) {
        // Start measuring again, so one long drag can make several moves
        swipeStart = rayHit.uv;
        move(direction);
      }
    }
  };
  swipe.click.onRelease = () => { swipeStart = undefined; };

  // Tile sprites are reused. A sprite only redraws when it has to show a different number.
  const pool: MenuLayer[] = [];
  const drawnValue = new Map<MenuLayer, number>();
  const spriteOf = new Map<number, MenuLayer>();

  for (let i = 0; i < spritePoolSize; i++) {
    const sprite = createSprite(page, 'Block', grid.cellCenter(0, 0), cellPx);

    pool.push(sprite);
  }

  createButton(page, 'NewGame', 'New Game', new Vector2(0.2, 0.925), new Vector2(0.28, 0.055), () => { newGame(); }, 28);
  createArrowButton(page, 'Left', 'left', new Vector2(0.47, 0.925), new Vector2(0.08, 0.055), () => { move('left'); });
  createArrowButton(page, 'Up', 'up', new Vector2(0.57, 0.925), new Vector2(0.08, 0.055), () => { move('up'); });
  createArrowButton(page, 'Down', 'down', new Vector2(0.67, 0.925), new Vector2(0.08, 0.055), () => { move('down'); });
  createArrowButton(page, 'Right', 'right', new Vector2(0.77, 0.925), new Vector2(0.08, 0.055), () => { move('right'); });


  function cellPos(index: number): Vector2 {
    return grid.cellCenter(index % boardSize, Math.floor(index / boardSize));
  }

  function acquire(id: number, value: number, index: number): MenuLayer {
    const sprite = pool.pop() ?? createSprite(page, 'Block', cellPos(index), cellPx);

    showValue(sprite, value);
    sprite.containers[0].position = cellPos(index);
    setSpriteScale(sprite, 1);
    sprite.visibility.set(true);
    spriteOf.set(id, sprite);

    return sprite;
  }

  function showValue(sprite: MenuLayer, value: number) {
    if (drawnValue.get(sprite) !== value) {
      drawnValue.set(sprite, value);
      setSpriteDraw(sprite, drawTile(value));
    }
  }

  function release(id: number) {
    const sprite = spriteOf.get(id);

    if (sprite) {
      sprite.visibility.set(false);
      spriteOf.delete(id);
      pool.push(sprite);
    }
  }

  function updateLabels() {
    best = Math.max(best, board.score);

    setText(scoreLabel, 'Score ' + board.score + '     Best ' + best);
  }

  function setStatus(text: string, tint: Color = GameColors.white) {
    statusLabel.tint.set(tint);
    setText(statusLabel, text);
  }

  function newGame() {
    gameID++;
    state = 'idle';
    pending = undefined;
    reachedGoal = false;

    [...spriteOf.keys()].forEach((id) => { release(id); });

    board = new Board4096();

    updateLabels();
    setStatus('Swipe the board or use the arrows');

    spawnTile(board.spawn());
    spawnTile(board.spawn());
  }

  /** Shows a tile that was just created, growing in from nothing */
  function spawnTile(spawned: SpawnResult | undefined) {
    if (!spawned) {
      return;
    }

    const sprite = acquire(spawned.id, spawned.value, spawned.index);
    const thisGame = gameID;

    setSpriteScale(sprite, 0);
    tweens.run(popMs, (t) => {
      if (thisGame === gameID) {
        setSpriteScale(sprite, Math.max(0.001, Easing.easeOutBack(t)));
      }
    });
  }

  function move(direction: Direction) {
    if (state === 'over') {
      return;
    }

    if (state === 'busy') {
      pending = direction;

      return;
    }

    const result = board.slide(direction);

    if (!result.moved) {
      return;
    }

    state = 'busy';
    animate(result);
  }

  function animate(result: SlideResult) {
    const thisGame = gameID;
    const moving = result.moves.map((m) => ({ move: m, sprite: spriteOf.get(m.id), from: cellPos(m.from), to: cellPos(m.to) }));

    ArcadeAudio.playSfx('slide');

    tweens.run(slideMs, (t) => {
      if (thisGame !== gameID) {
        return;
      }

      const eased = Easing.easeOutCubic(t);

      moving.forEach((m) => {
        if (m.sprite) {
          m.sprite.containers[0].position = new Vector2(m.from.x + ((m.to.x - m.from.x) * eased), m.from.y + ((m.to.y - m.from.y) * eased));
        }
      });
    }, () => {
      if (thisGame === gameID) {
        afterSlide(result);
      }
    });
  }

  function afterSlide(result: SlideResult) {
    const thisGame = gameID;
    const survivors: { sprite: MenuLayer, value: number }[] = [];

    result.moves.forEach((m) => {
      if (m.mergesInto !== undefined) {
        release(m.id);
      }
    });

    result.merged.forEach((m) => {
      const sprite = spriteOf.get(m.id);

      if (sprite) {
        showValue(sprite, m.value);
        survivors.push({ sprite: sprite, value: m.value });
      }
    });

    if (result.merged.length > 0) {
      const biggest = Math.max(...result.merged.map((m) => m.value));

      ArcadeAudio.playSfx('merge', { pitch: Math.min(1.8, 0.85 + (0.08 * Math.log2(biggest))) });
    }

    const spawned = board.spawn();

    spawnTile(spawned);
    updateLabels();

    tweens.run(popMs, (t) => {
      if (thisGame === gameID) {
        const scale = 1 + (0.18 * Math.sin(t * Math.PI));

        survivors.forEach((s) => { setSpriteScale(s.sprite, scale); });
      }
    }, () => {
      if (thisGame !== gameID) {
        return;
      }

      survivors.forEach((s) => { setSpriteScale(s.sprite, 1); });
      state = 'idle';
      checkEnd();

      const next = pending;

      pending = undefined;

      if (next && state === 'idle') {
        move(next);
      }
    });
  }

  function checkEnd() {
    if (!reachedGoal && board.highest >= goalValue) {
      reachedGoal = true;
      setStatus(goalValue + '! You win! Keep going for a higher score.', GameColors.gold);
      ArcadeAudio.playSfx('win');
      celebrate();
    }

    if (!board.canMove()) {
      state = 'over';
      pending = undefined;
      setStatus(reachedGoal ? 'No moves left. What a game!' : 'No moves left. Game over', GameColors.bad);

      if (!reachedGoal) {
        ArcadeAudio.playSfx('lose');
      }
    }
  }

  /** The biggest tiles pulse */
  function celebrate() {
    const thisGame = gameID;
    const winners = board.cells.filter((id) => id !== 0 && board.valueOf(id) >= goalValue).map((id) => spriteOf.get(id)).filter((s): s is MenuLayer => s !== undefined);

    tweens.run(1200, (t) => {
      if (thisGame === gameID) {
        winners.forEach((sprite) => { setSpriteScale(sprite, 1 + (0.12 * Math.sin(t * Math.PI * 4))); });
      }
    }, () => {
      winners.forEach((sprite) => { setSpriteScale(sprite, 1); });
    });
  }

  return {
    onShown: () => {
      pool.forEach((sprite) => { sprite.visibility.set(false); });
      newGame();
    },
    dispose: () => { },
  };
}
