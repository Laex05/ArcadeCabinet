import { Color } from "../../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../../Yuu API/Basic Types/Vector2";
import { MenuLayer } from "../../../Yuu API/UI/MenuLayer";
import { ArcadeAudio } from "../../Audio/ArcadeAudio";
import { GameContext, GameInstance } from "../../GameKit/GameTypes";
import { GridLayout, px } from "../../GameKit/Layout";
import { fillDisc, fillRoundedRect, GameColors } from "../../GameKit/Shapes";
import { createSprite, setSpriteScale } from "../../GameKit/Sprites";
import { swipeDirection } from "../../GameKit/Swipe";
import { Easing, Tweens } from "../../GameKit/Tween";
import { createArrowButton, createButton, createLabel, setText } from "../../GameKit/Widgets";
import { columns, rows, SnakeBoard, SnakeDirection, speeds, steerToward } from "./SnakeLogic";


const cellPx = 38;
const grid = new GridLayout(0.5, 0.54, columns, rows, cellPx, 0);

const swipeThresholdPx = 45;

/** A tap (not a swipe) must stay within this many pixels */
const tapSlopPx = 25;

/** The loop checks the clock this often. Steps are timed from the clock, so a late check never slows the snake down. */
const loopMs = 25;

const bodyColors = [new Color(0.35, 0.85, 0.45, 1), new Color(0.28, 0.75, 0.4, 1)];
const headColor = new Color(0.55, 1, 0.6, 1);
const deadColor = new Color(1, 0.4, 0.4, 1);

type Phase = 'ready' | 'playing' | 'paused' | 'dead' | 'won';


export function createSnake(ctx: GameContext): GameInstance {
  const { page, timers } = ctx;
  const tweens = new Tweens(timers);

  let board = new SnakeBoard();
  let phase: Phase = 'ready';
  let speedIndex = 1;
  let gameID = 0;
  let lastStepAt = 0;
  const best = [0, 0, 0];

  const scoreLabel = createLabel(page, 'Score', '', new Vector2(0.5, 0.155), new Vector2(0.9, 0.05), 32);
  const statusLabel = createLabel(page, 'Status', '', new Vector2(0.5, 0.19), new Vector2(0.9, 0.035), 24, { alphaMultiplier: 0.75 });

  // The playing field, drawn once
  const field = page.createLayer('Field');
  field.containers[0].position = grid.center;
  field.containers[0].scale = new Vector2(px(grid.widthPx + 12), px(grid.heightPx + 12));
  field.containers[0].customDrawFunctions.push((p, element) => {
    fillRoundedRect(element, p.x, p.y, grid.widthPx + 12, grid.heightPx + 12, 14, new Color(0.1, 0.16, 0.2, 1));
    fillRoundedRect(element, p.x, p.y, grid.widthPx, grid.heightPx, 6, new Color(0.04, 0.07, 0.1, 1));

    const lines: Vector2[] = [];
    const half = grid.widthPx / 2;

    for (let i = 1; i < columns; i++) {
      const offset = (i * cellPx) - half;

      lines.push(new Vector2(p.x + offset, p.y - half), new Vector2(p.x + offset, p.y + half));
      lines.push(new Vector2(p.x - half, p.y + offset), new Vector2(p.x + half, p.y + offset));
    }

    element.draw.multiLine(lines, [new Color(1, 1, 1, 0.045)], 1);
  });

  // The food
  const foodSprite = createSprite(page, 'Food', grid.cellCenter(0, 0), cellPx, (p, element) => {
    fillDisc(element, p.x, p.y + 2, 14, new Color(0.95, 0.2, 0.25, 1));
    fillDisc(element, p.x - 5, p.y - 3, 4, new Color(1, 1, 1, 0.35));
    fillRoundedRect(element, p.x + 1, p.y - 14, 3, 8, 1, new Color(0.45, 0.28, 0.12, 1));
    fillDisc(element, p.x + 8, p.y - 13, 5, new Color(0.4, 0.85, 0.3, 1));
  });

  // Body sprites are moved around instead of redrawn. More are created only if the snake gets longer than the pool.
  const freeBody: MenuLayer[] = [];
  const segments: MenuLayer[] = []; // the sprite on each body cell after the head, nearest the head first

  for (let i = 0; i < 24; i++) {
    freeBody.push(createBodySprite());
  }

  const head = createSprite(page, 'Head', grid.cellCenter(0, 0), cellPx, (p, element) => {
    fillRoundedRect(element, p.x, p.y, cellPx - 2, cellPx - 2, 11, Color.white);
    fillDisc(element, p.x - 7, p.y - 5, 5.5, Color.white);
    fillDisc(element, p.x + 7, p.y - 5, 5.5, Color.white);
    fillDisc(element, p.x - 6, p.y - 5, 3, new Color(0.02, 0.05, 0.05, 1));
    fillDisc(element, p.x + 8, p.y - 5, 3, new Color(0.02, 0.05, 0.05, 1));
  });

  // Swiping or tapping anywhere on the field steers
  const swipe = page.createLayer('Swipe');
  swipe.containers[0].position = grid.center;
  swipe.containers[0].scale = new Vector2(px(grid.widthPx + 12), px(grid.heightPx + 12));
  swipe.click.isClickable = true;

  let swipeStart: Vector2 | undefined;
  let swiped = false;

  swipe.click.onClick = (rayHit) => {
    swipeStart = rayHit.uv;
    swiped = false;
  };
  swipe.click.onHeld = (rayHit) => {
    if (swipeStart && rayHit.uv) {
      const direction = swipeDirection((rayHit.uv.x - swipeStart.x) * 1024, (rayHit.uv.y - swipeStart.y) * 1024, swipeThresholdPx);

      if (direction) {
        swiped = true;
        swipeStart = rayHit.uv;
        steer(direction);
      }
    }
  };
  swipe.click.onRelease = (lastUV) => {
    // A tap steers toward the tapped spot: above or below the head turns up or down, left or right of it turns that way
    if (swipeStart && !swiped && (Math.abs(lastUV.x - swipeStart.x) + Math.abs(lastUV.y - swipeStart.y)) * 1024 < tapSlopPx) {
      const headPos = cellCenter(board.head);
      const turn = steerToward((lastUV.x - headPos.x) * 1024, (lastUV.y - headPos.y) * 1024, board.heading, cellPx * 0.4);

      if (turn) {
        steer(turn);
      }
      else {
        startIfReady();
      }
    }

    swipeStart = undefined;
  };

  createButton(page, 'NewGame', 'New Game', new Vector2(0.12, 0.925), new Vector2(0.17, 0.055), () => { newGame(); }, 24);
  const speedButton = createButton(page, 'Speed', speeds[speedIndex].name, new Vector2(0.3, 0.925), new Vector2(0.17, 0.055), () => {
    speedIndex = (speedIndex + 1) % speeds.length;
    setText(speedButton, speeds[speedIndex].name);
    newGame();
  }, 24);
  const pauseButton = createButton(page, 'Pause', 'Pause', new Vector2(0.47, 0.925), new Vector2(0.15, 0.055), () => { togglePause(); }, 24);
  createArrowButton(page, 'Left', 'left', new Vector2(0.62, 0.925), new Vector2(0.07, 0.055), () => { steer('left'); });
  createArrowButton(page, 'Up', 'up', new Vector2(0.7, 0.925), new Vector2(0.07, 0.055), () => { steer('up'); });
  createArrowButton(page, 'Down', 'down', new Vector2(0.78, 0.925), new Vector2(0.07, 0.055), () => { steer('down'); });
  createArrowButton(page, 'Right', 'right', new Vector2(0.86, 0.925), new Vector2(0.07, 0.055), () => { steer('right'); });


  function createBodySprite(): MenuLayer {
    return createSprite(page, 'Body', grid.cellCenter(0, 0), cellPx, (p, element) => {
      fillRoundedRect(element, p.x, p.y, cellPx - 4, cellPx - 4, 9, Color.white);
      fillRoundedRect(element, p.x, p.y - 5, cellPx - 14, 6, 3, new Color(1, 1, 1, 0.22));
    });
  }

  function cellCenter(cell: number): Vector2 {
    return grid.cellCenter(board.xOf(cell), board.yOf(cell));
  }

  function placeBody(sprite: MenuLayer, cell: number) {
    sprite.containers[0].position = cellCenter(cell);
    sprite.tint.set(bodyColors[(board.xOf(cell) + board.yOf(cell)) % 2]);
    sprite.visibility.set(true);
  }

  function takeBodySprite(): MenuLayer {
    return freeBody.pop() ?? createBodySprite();
  }

  function updateScore() {
    const score = board.eaten * 10;

    best[speedIndex] = Math.max(best[speedIndex], score);
    setText(scoreLabel, 'Score ' + score + '    Length ' + board.length + '    Best ' + best[speedIndex]);
  }

  function setStatus(text: string, tint: Color = GameColors.white) {
    statusLabel.tint.set(tint);
    setText(statusLabel, text);
  }

  function newGame() {
    gameID++;
    phase = 'ready';
    swipeStart = undefined;

    segments.forEach((sprite) => {
      sprite.visibility.set(false);
      freeBody.push(sprite);
    });
    segments.length = 0;

    board = new SnakeBoard();

    // Body cells after the head
    for (let i = 1; i < board.body.length; i++) {
      const sprite = takeBodySprite();

      placeBody(sprite, board.body[i]);
      segments.push(sprite);
    }

    head.containers[0].position = cellCenter(board.head);
    head.tint.set(headColor);
    head.visibility.set(true);
    setSpriteScale(head, 1);

    showFood(true);
    updateScore();
    setStatus('Swipe, tap where to turn, or use the arrows');
    setText(pauseButton, 'Pause');
  }

  function showFood(animate: boolean) {
    foodSprite.containers[0].position = cellCenter(board.food);
    foodSprite.visibility.set(board.food >= 0);

    if (animate && board.food >= 0) {
      const thisGame = gameID;

      tweens.run(180, (t) => {
        if (thisGame === gameID) {
          setSpriteScale(foodSprite, Math.max(0.001, Easing.easeOutBack(t)));
        }
      });
    }
    else {
      setSpriteScale(foodSprite, 1);
    }
  }

  function startIfReady() {
    if (phase === 'ready') {
      phase = 'playing';
      lastStepAt = Date.now();
      setStatus(speeds[speedIndex].name + ' speed');
    }
  }

  function steer(direction: SnakeDirection) {
    if (phase === 'dead' || phase === 'won' || phase === 'paused') {
      return;
    }

    // The first valid input starts the snake. Straight back is refused and does not start it.
    if (board.turn(direction) || direction === board.heading) {
      startIfReady();
    }
  }

  function togglePause() {
    if (phase === 'playing') {
      phase = 'paused';
      setText(pauseButton, 'Resume');
      setStatus('Paused');
    }
    else if (phase === 'paused') {
      phase = 'playing';
      lastStepAt = Date.now();
      setText(pauseButton, 'Pause');
      setStatus(speeds[speedIndex].name + ' speed');
    }
  }

  function loop() {
    if (phase !== 'playing') {
      return;
    }

    const stepMs = speeds[speedIndex].stepMs;
    const now = Date.now();

    // If the game was held up for a while, carry on from now instead of racing to catch up
    if (now - lastStepAt > stepMs * 4) {
      lastStepAt = now - stepMs;
    }

    let steps = 0;

    while (phase === 'playing' && now - lastStepAt >= stepMs && steps < 3) {
      lastStepAt += stepMs;
      steps++;
      step();
    }
  }

  function step() {
    const oldHead = board.head;
    const result = board.step();

    if (result.outcome === 'wall' || result.outcome === 'self') {
      crash();

      return;
    }

    // The old head becomes body. A moving snake reuses its tail sprite, a growing one takes a new sprite.
    const sprite = result.outcome === 'moved' ? (segments.pop() ?? takeBodySprite()) : takeBodySprite();

    placeBody(sprite, oldHead);
    segments.unshift(sprite);

    head.containers[0].position = cellCenter(result.head);

    if (result.outcome === 'moved') {
      return;
    }

    ArcadeAudio.playSfx(board.eaten % 5 === 0 ? 'bonus' : 'eat', { pitch: 1 + (Math.min(board.eaten, 20) * 0.015) });
    showFood(true);
    updateScore();

    if (result.outcome === 'won') {
      phase = 'won';
      setStatus('You filled the whole board!', GameColors.gold);
      ArcadeAudio.playSfx('win');
    }
  }

  function crash() {
    phase = 'dead';
    ArcadeAudio.playSfx('lose');
    setStatus('Crashed! You reached length ' + board.length, GameColors.bad);

    const thisGame = gameID;
    const bodyNow = [...segments];

    head.tint.set(deadColor);

    // The snake blinks
    tweens.run(700, (t) => {
      if (thisGame === gameID) {
        const on = Math.floor(t * 6) % 2 === 0;
        const tint = on ? new Color(1, 0.5, 0.5, 1) : Color.white;

        bodyNow.forEach((sprite) => { sprite.tint.set(tint); });
      }
    });
  }

  return {
    onShown: () => {
      freeBody.forEach((sprite) => { sprite.visibility.set(false); });
      timers.every(loopMs, loop);
      newGame();
    },
    dispose: () => { },
  };
}
