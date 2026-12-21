import { Color } from "../../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../../Yuu API/Basic Types/Vector2";
import { MenuLayer } from "../../../Yuu API/UI/MenuLayer";
import { ArcadeAudio } from "../../Audio/ArcadeAudio";
import { GameContext, GameInstance } from "../../GameKit/GameTypes";
import { GridLayout } from "../../GameKit/Layout";
import { fillRoundedRect, GameColors, strokeCircle, withAlpha } from "../../GameKit/Shapes";
import { createSprite, setSpriteScale } from "../../GameKit/Sprites";
import { Easing, lerp, Tweens } from "../../GameKit/Tween";
import { createButton, createLabel, setEnabled, setText } from "../../GameKit/Widgets";
import { gridSize, isSolved, press, affectedCells, scramble, solve } from "./GridGlowLogic";


const grid = new GridLayout(0.5, 0.52, gridSize, gridSize, 118, 12);

const levels = [
  { name: 'Easy', presses: 3 },
  { name: 'Normal', presses: 7 },
  { name: 'Hard', presses: 12 },
];

const onColor = new Color(1, 0.88, 0.3, 1);
const offColor = new Color(0.2, 0.2, 0.28, 1);
const winColor = new Color(0.5, 1, 0.6, 1);


export function createGridGlow(ctx: GameContext): GameInstance {
  const { page, timers } = ctx;
  const tweens = new Tweens(timers);

  let lights: boolean[] = [];
  let moves = 0;
  let level = 0;
  let isPlaying = false;
  let puzzleID = 0; // animations from an earlier puzzle are ignored
  let hintCell = -1;
  const cancelCellTweens: (() => void)[] = [];

  const status = createLabel(page, 'Status', '', new Vector2(0.5, 0.18), new Vector2(0.9, 0.055), 38);

  // One clickable layer over the whole grid, the cells themselves are sprites that only change tint and scale
  const gridLayer = page.createLayer('Grid');
  gridLayer.containers[0].position = grid.center;
  gridLayer.containers[0].scale = grid.size;
  gridLayer.click.isClickable = true;
  gridLayer.click.onClick = (rayHit) => {
    const cell = rayHit.uv ? grid.cellAt(rayHit.uv) : undefined;

    if (cell) {
      pressCell(cell.index);
    }
  };

  const cells: MenuLayer[] = [];

  for (let i = 0; i < gridSize * gridSize; i++) {
    cells.push(createSprite(page, 'Cell', grid.cellCenter(i % gridSize, Math.floor(i / gridSize)), grid.cellPx, (pos, element) => {
      fillRoundedRect(element, pos.x, pos.y, grid.cellPx - 8, grid.cellPx - 8, 26, withAlpha(Color.white, 0.25));
      fillRoundedRect(element, pos.x, pos.y, grid.cellPx - 16, grid.cellPx - 16, 22, Color.white);
    }));
  }

  const hintRing = createSprite(page, 'HintRing', grid.cellCenter(0, 0), grid.cellPx, (pos, element) => {
    strokeCircle(element, pos.x, pos.y, 54, GameColors.good, 8);
  });

  const buttonY = 0.895;
  const buttonSize = new Vector2(0.27, 0.06);

  createButton(page, 'NewPuzzle', 'New Puzzle', new Vector2(0.19, buttonY), buttonSize, () => { startPuzzle(); }, 28);
  const levelButton = createButton(page, 'Level', 'Level: ' + levels[level].name, new Vector2(0.49, buttonY), buttonSize, () => {
    level = (level + 1) % levels.length;
    setText(levelButton, 'Level: ' + levels[level].name);
    startPuzzle();
  }, 28);
  const hintButton = createButton(page, 'Hint', 'Hint', new Vector2(0.79, buttonY), buttonSize, () => { showHint(); }, 28);


  function cellColor(index: number): Color {
    return lights[index] ? onColor : offColor;
  }

  function paintCell(index: number) {
    cells[index].tint.set(cellColor(index));
  }

  function squash(index: number) {
    cancelCellTweens[index]?.();

    const layer = cells[index];

    cancelCellTweens[index] = tweens.run(200, (t) => {
      // Shrinks then springs back past full size
      const scale = t < 0.35 ? lerp(1, 0.78, t / 0.35) : lerp(0.78, 1, Easing.easeOutBack((t - 0.35) / 0.65));

      setSpriteScale(layer, scale);
    }, () => { setSpriteScale(layer, 1); });
  }

  function clearHint() {
    hintCell = -1;
    hintRing.visibility.set(false);
  }

  function updateStatus() {
    const lit = lights.filter((light) => light).length;

    setText(status, 'Moves ' + moves + '    Lights left ' + lit);
  }

  function startPuzzle() {
    puzzleID++;

    cancelCellTweens.forEach((cancel) => { cancel(); });
    cancelCellTweens.length = 0;

    lights = scramble(levels[level].presses, Math.random);
    moves = 0;
    isPlaying = true;
    status.tint.set(Color.white);

    cells.forEach((layer, i) => {
      setSpriteScale(layer, 1);
      paintCell(i);
    });

    clearHint();
    setEnabled(hintButton, true);
    updateStatus();
  }

  function pressCell(index: number) {
    if (!isPlaying) {
      return;
    }

    press(lights, index);
    moves++;
    ArcadeAudio.playSfx('place', { pitch: 0.9 + (0.04 * (index % 5)) });

    affectedCells(index).forEach((cell) => {
      paintCell(cell);
      squash(cell);
    });

    clearHint();

    if (isSolved(lights)) {
      win();
    }
    else {
      updateStatus();
    }
  }

  function showHint() {
    if (!isPlaying) {
      return;
    }

    const solution = solve(lights);

    if (solution && solution.length > 0) {
      hintCell = solution[0];
      ArcadeAudio.playSfx('hint');

      hintRing.containers[0].position = grid.cellCenter(hintCell % gridSize, Math.floor(hintCell / gridSize));
      hintRing.visibility.set(true);

      const thisPuzzle = puzzleID;
      const thisHint = hintCell;

      // Pulse until the player presses something
      tweens.run(900, (t) => {
        if (thisPuzzle === puzzleID && thisHint === hintCell) {
          setSpriteScale(hintRing, 1 + (0.12 * Math.sin(t * Math.PI * 2)));
        }
      });
    }
  }

  function win() {
    isPlaying = false;
    setEnabled(hintButton, false);
    ArcadeAudio.playSfx('win');

    setText(status, 'All lights out in ' + moves + ' moves!');
    status.tint.set(GameColors.good);

    // A wave of color moves across the grid, then everything settles on green
    const thisPuzzle = puzzleID;

    tweens.run(2000, (t) => {
      if (thisPuzzle !== puzzleID) {
        return;
      }

      cells.forEach((layer, i) => {
        const distance = ((i % gridSize) + Math.floor(i / gridSize)) / ((gridSize - 1) * 2);
        const phase = Math.max(0, Math.min(1, (t * 1.6) - (distance * 0.6)));
        const hue = (phase * 2) % 1;

        layer.tint.set(phase >= 1 ? winColor : hueColor(hue));
      });
    });
  }

  function hueColor(hue: number): Color {
    const h = hue * 6;
    const x = 1 - Math.abs((h % 2) - 1);
    const [r, g, b] = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];

    return new Color(0.35 + (r * 0.65), 0.35 + (g * 0.65), 0.35 + (b * 0.65), 1);
  }

  return {
    onShown: () => {
      hintRing.visibility.set(false);
      startPuzzle();
    },
    dispose: () => { },
  };
}
