import { Color } from "../../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../../Yuu API/Basic Types/Vector2";
import { MenuLayer } from "../../../Yuu API/UI/MenuLayer";
import { ArcadeAudio } from "../../Audio/ArcadeAudio";
import { GameContext, GameInstance } from "../../GameKit/GameTypes";
import { GridLayout, px } from "../../GameKit/Layout";
import { fillDisc, fillRoundedRect, GameColors, strokeCircle, withAlpha } from "../../GameKit/Shapes";
import { createSprite, setSpriteScale } from "../../GameKit/Sprites";
import { Tweens } from "../../GameKit/Tween";
import { createButton, createLabel, setText } from "../../GameKit/Widgets";
import { aiDisc, chooseColumn, columns, ConnectBoard, Level, levelSearch, playerDisc, rows } from "./FourInARowLogic";


const grid = new GridLayout(0.5, 0.565, columns, rows, 104, 8);
const levelOrder: Level[] = ['Easy', 'Normal', 'Hard'];

const discColors = {
  [playerDisc]: new Color(0.95, 0.25, 0.25, 1),
  [aiDisc]: new Color(1, 0.85, 0.2, 1),
};

const aiThinkMs = 350;
const discRadius = 44;


/** A ball that drops and bounces once as it lands (0 to 1 in, 0 to 1 out) */
function fallWithBounce(t: number): number {
  if (t < 0.78) {
    const f = t / 0.78;

    return f * f;
  }

  // A small rebound
  const f = (t - 0.78) / 0.22;

  return 1 - (0.06 * Math.sin(f * Math.PI));
}


export function createFourInARow(ctx: GameContext): GameInstance {
  const { page, timers } = ctx;
  const tweens = new Tweens(timers);

  let board = new ConnectBoard();
  let turn: 'player' | 'ai' | 'busy' | 'over' = 'over';
  let levelIndex = 1;
  let gameID = 0;
  let playerStarts = false; // flipped when a game starts, so the player goes first in game 1 and then it alternates
  const score = { wins: 0, losses: 0, draws: 0 };

  const status = createLabel(page, 'Status', '', new Vector2(0.5, 0.16), new Vector2(0.9, 0.05), 36);
  const scoreLabel = createLabel(page, 'Score', '', new Vector2(0.5, 0.2), new Vector2(0.9, 0.035), 24, { alphaMultiplier: 0.75 });

  // The frame with the holes. It is the only clickable layer, a tap is turned into a column.
  const boardLayer = page.createLayer('Board');
  boardLayer.containers[0].position = grid.center;
  boardLayer.containers[0].scale = new Vector2(px(grid.widthPx + 28), px(grid.heightPx + 28));
  boardLayer.containers[0].customDrawFunctions.push((pos, element) => {
    fillRoundedRect(element, pos.x, pos.y, grid.widthPx + 28, grid.heightPx + 28, 26, new Color(0.15, 0.3, 0.8, 1));

    for (let c = 0; c < columns; c++) {
      for (let r = 0; r < rows; r++) {
        const offset = grid.cellOffset(c, rows - 1 - r);

        fillDisc(element, pos.x + offset.x, pos.y + offset.y, discRadius + 3, new Color(0.08, 0.17, 0.5, 1));
        fillDisc(element, pos.x + offset.x, pos.y + offset.y, discRadius, new Color(0.05, 0.05, 0.12, 1));
      }
    }
  });
  boardLayer.click.isClickable = true;
  boardLayer.click.onClick = (rayHit) => {
    const column = rayHit.uv ? columnAt(rayHit.uv) : -1;

    if (column >= 0) {
      playerDrop(column);
    }
  };

  // One disc sprite for every slot, shown when something lands there
  const discs: MenuLayer[] = [];

  for (let c = 0; c < columns; c++) {
    for (let r = 0; r < rows; r++) {
      discs.push(createSprite(page, 'Disc', slotPos(c, r), discRadius * 2, (pos, element) => {
        fillDisc(element, pos.x, pos.y, discRadius, Color.white);
        fillDisc(element, pos.x, pos.y, discRadius - 9, new Color(0.88, 0.88, 0.88, 1));
        strokeCircle(element, pos.x, pos.y, discRadius - 14, withAlpha(Color.white, 0.5), 3);
      }));
    }
  }

  createButton(page, 'NewGame', 'New Game', new Vector2(0.3, 0.925), new Vector2(0.3, 0.055), () => { startGame(); }, 28);
  const levelButton = createButton(page, 'Level', 'AI: ' + levelOrder[levelIndex], new Vector2(0.7, 0.925), new Vector2(0.3, 0.055), () => {
    levelIndex = (levelIndex + 1) % levelOrder.length;
    setText(levelButton, 'AI: ' + levelOrder[levelIndex]);
  }, 28);


  /** Where the center of a slot is (row 0 is the bottom) */
  function slotPos(column: number, row: number): Vector2 {
    return grid.cellCenter(column, rows - 1 - row);
  }

  function columnAt(uv: Vector2): number {
    const localX = ((uv.x - grid.centerX) * 1024) + (grid.widthPx / 2);

    if (localX < -14 || localX > grid.widthPx + 14) {
      return -1;
    }

    return Math.min(columns - 1, Math.max(0, Math.floor(localX / grid.pitchPx)));
  }

  function setStatus(text: string, tint: Color) {
    status.tint.set(tint);
    setText(status, text);
  }

  function updateScore() {
    setText(scoreLabel, 'Wins ' + score.wins + '    Losses ' + score.losses + '    Draws ' + score.draws);
  }

  function startGame() {
    gameID++;
    board = new ConnectBoard();
    playerStarts = !playerStarts;

    discs.forEach((disc) => {
      disc.visibility.set(false);
      disc.tint.set(Color.white);
      setSpriteScale(disc, 1);
    });

    updateScore();

    if (playerStarts) {
      turn = 'player';
      setStatus('Your turn, you are red', GameColors.white);
    }
    else {
      turn = 'ai';
      setStatus('AI goes first', GameColors.white);
      scheduleAI();
    }
  }

  function playerDrop(column: number) {
    if (turn !== 'player') {
      return;
    }

    if (!board.canDrop(column)) {
      ArcadeAudio.playSfx('error');

      return;
    }

    dropDisc(column, playerDisc);
  }

  function dropDisc(column: number, disc: typeof playerDisc | typeof aiDisc) {
    const row = board.drop(column, disc);
    const sprite = discs[(column * rows) + row];
    const target = slotPos(column, row);
    const startY = slotPos(column, rows - 1).y - px(grid.pitchPx * 0.9);
    const thisGame = gameID;
    const fallPx = ((target.y - startY) * 1024);

    turn = 'busy';
    sprite.tint.set(discColors[disc]);
    sprite.containers[0].position = new Vector2(target.x, startY);
    sprite.visibility.set(true);

    // Longer falls take a bit longer, but not proportionally
    const duration = 160 + (Math.sqrt(fallPx) * 14);
    let landedPlayed = false;

    tweens.run(duration, (t) => {
      sprite.containers[0].position = new Vector2(target.x, startY + ((target.y - startY) * fallWithBounce(t)));

      if (t >= 0.78 && !landedPlayed) {
        landedPlayed = true;
        ArcadeAudio.playSfx('drop', { pitch: disc === playerDisc ? 1 : 0.85 });
      }
    }, () => {
      if (thisGame === gameID) {
        landed(column, row, disc);
      }
    });
  }

  function landed(column: number, row: number, disc: typeof playerDisc | typeof aiDisc) {
    const line = board.winningLine(column, row);

    if (line) {
      finish(disc === playerDisc ? 'win' : 'loss', line);
    }
    else if (board.isFull) {
      finish('draw');
    }
    else if (disc === playerDisc) {
      turn = 'ai';
      setStatus('AI is thinking...', GameColors.white);
      scheduleAI();
    }
    else {
      turn = 'player';
      setStatus('Your turn', GameColors.white);
    }
  }

  function scheduleAI() {
    const thisGame = gameID;

    timers.after(aiThinkMs, () => {
      if (thisGame === gameID && turn === 'ai') {
        const level = levelOrder[levelIndex];
        const column = chooseColumn(board, aiDisc, levelSearch[level]);

        dropDisc(column, aiDisc);
      }
    });
  }

  function finish(result: 'win' | 'loss' | 'draw', line?: number[]) {
    turn = 'over';

    if (result === 'win') {
      score.wins++;
      setStatus('You win!', GameColors.good);
      ArcadeAudio.playSfx('win');
    }
    else if (result === 'loss') {
      score.losses++;
      setStatus('AI wins', GameColors.bad);
      ArcadeAudio.playSfx('lose');
    }
    else {
      score.draws++;
      setStatus("It's a draw", GameColors.gold);
      ArcadeAudio.playSfx('draw');
    }

    updateScore();

    if (line) {
      const thisGame = gameID;

      // Dim every disc that is not part of the four
      board.slots.forEach((slot, i) => {
        if (slot !== 0 && !line.includes(i)) {
          discs[i].tint.set(withAlpha(discColors[slot], 0.35));
        }
      });

      // The four pulse
      tweens.run(1200, (t) => {
        if (thisGame === gameID) {
          line.forEach((index) => { setSpriteScale(discs[index], 1 + (0.14 * Math.sin(t * Math.PI * 4))); });
        }
      }, () => {
        line.forEach((index) => { setSpriteScale(discs[index], 1); });
      });
    }
  }

  return {
    onShown: () => { startGame(); },
    dispose: () => { },
  };
}
