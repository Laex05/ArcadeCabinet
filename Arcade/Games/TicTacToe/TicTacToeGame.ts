import { Color } from "../../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../../Yuu API/Basic Types/Vector2";
import { MenuLayer } from "../../../Yuu API/UI/MenuLayer";
import { UIDrawFunction } from "../../../Yuu API/UI/UI";
import { ArcadeAudio } from "../../Audio/ArcadeAudio";
import { GameContext, GameInstance } from "../../GameKit/GameTypes";
import { GridLayout } from "../../GameKit/Layout";
import { fillRoundedRect, GameColors, strokeCircle, strokeRoundedRect, withAlpha } from "../../GameKit/Shapes";
import { createSprite, setSpriteDraw, setSpriteScale } from "../../GameKit/Sprites";
import { Easing, lerp, Tweens } from "../../GameKit/Tween";
import { createButton, createLabel, setText } from "../../GameKit/Widgets";
import { chooseEasyMove, chooseHardMove, emptyBoard, getWinner, isDraw, Mark, otherMark } from "./TicTacToeLogic";


const grid = new GridLayout(0.5, 0.55, 3, 3, 190, 12);

const aiThinkMs = 550;


export function createTicTacToe(ctx: GameContext): GameInstance {
  const { page, timers } = ctx;
  const tweens = new Tweens(timers);

  let board: Mark[] = emptyBoard();
  let playerMark: Mark = 'O'; // flipped to X when the first game starts, so the player goes first, then it alternates
  let turn: 'player' | 'ai' | 'over' = 'over';
  let isHard = true;
  let gameID = 0; // delayed AI moves from an earlier game are ignored
  const score = { wins: 0, losses: 0, draws: 0 };

  const status = createLabel(page, 'Status', '', new Vector2(0.5, 0.19), new Vector2(0.9, 0.055), 38);
  const scoreLabel = createLabel(page, 'Score', '', new Vector2(0.5, 0.235), new Vector2(0.9, 0.04), 26, { alphaMultiplier: 0.75 });

  // One clickable layer covers the whole board, the tap position is converted to a cell
  const boardLayer = page.createLayer('Board');
  const boardContainer = boardLayer.containers[0];
  boardContainer.position = grid.center;
  boardContainer.scale = grid.size;
  boardContainer.customDrawFunctions.push((pos, element, style) => {
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 3; column++) {
        const offset = grid.cellOffset(column, row);

        fillRoundedRect(element, pos.x + offset.x, pos.y + offset.y, grid.cellPx, grid.cellPx, 28, withAlpha(style.text.color, 0.1));
        strokeRoundedRect(element, pos.x + offset.x, pos.y + offset.y, grid.cellPx, grid.cellPx, 28, withAlpha(style.text.color, 0.35), 3);
      }
    }
  });
  boardLayer.click.isClickable = true;
  boardLayer.click.onClick = (rayHit) => {
    const cell = rayHit.uv ? grid.cellAt(rayHit.uv) : undefined;

    if (cell) {
      playerMove(cell.index);
    }
  };

  const marks: MenuLayer[] = [];
  for (let i = 0; i < 9; i++) {
    marks.push(createSprite(page, 'Mark', grid.cellCenter(i % 3, Math.floor(i / 3)), grid.cellPx));
  }

  const strike = createSprite(page, 'Strike', grid.center, Math.max(grid.widthPx, grid.heightPx));

  createButton(page, 'NewGame', 'New Game', new Vector2(0.27, 0.9), new Vector2(0.3, 0.06), () => { startGame(); }, 30);
  const difficultyButton = createButton(page, 'Difficulty', 'AI: Hard', new Vector2(0.62, 0.9), new Vector2(0.3, 0.06), () => {
    isHard = !isHard;
    setText(difficultyButton, isHard ? 'AI: Hard' : 'AI: Easy');
  }, 30);


  function markDrawing(mark: Mark): UIDrawFunction {
    return (pos, element) => {
      const color = mark === 'X' ? GameColors.x : GameColors.o;

      if (mark === 'X') {
        element.draw.singleLine(new Vector2(pos.x - 46, pos.y - 46), new Vector2(pos.x + 46, pos.y + 46), withAlpha(color, 0.3), 30);
        element.draw.singleLine(new Vector2(pos.x - 46, pos.y + 46), new Vector2(pos.x + 46, pos.y - 46), withAlpha(color, 0.3), 30);
        element.draw.singleLine(new Vector2(pos.x - 46, pos.y - 46), new Vector2(pos.x + 46, pos.y + 46), color, 18);
        element.draw.singleLine(new Vector2(pos.x - 46, pos.y + 46), new Vector2(pos.x + 46, pos.y - 46), color, 18);
      }
      else {
        strokeCircle(element, pos.x, pos.y, 50, withAlpha(color, 0.3), 30);
        strokeCircle(element, pos.x, pos.y, 50, color, 18);
      }
    };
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
    board = emptyBoard();
    playerMark = otherMark(playerMark);

    marks.forEach((layer) => {
      setSpriteDraw(layer);
      setSpriteScale(layer, 1);
      layer.tint.set(Color.white);
    });
    setSpriteDraw(strike);

    updateScore();

    if (playerMark === 'X') {
      turn = 'player';
      setStatus('Your turn, you are X', GameColors.white);
    }
    else {
      turn = 'ai';
      setStatus('You are O, AI goes first', GameColors.white);
      scheduleAIMove();
    }
  }

  function place(cell: number, mark: Mark) {
    board[cell] = mark;
    ArcadeAudio.playSfx(mark === playerMark ? 'place' : 'placeOther');

    const layer = marks[cell];

    setSpriteDraw(layer, markDrawing(mark));
    tweens.run(240, (t) => { setSpriteScale(layer, lerp(0.3, 1, Easing.easeOutBack(t))); });

    const winner = getWinner(board);

    if (winner) {
      finish(winner.mark === playerMark ? 'win' : 'loss', winner.line);
    }
    else if (isDraw(board)) {
      finish('draw');
    }
    else {
      turn = (mark === playerMark) ? 'ai' : 'player';

      if (turn === 'ai') {
        setStatus('AI is thinking...', GameColors.white);
        scheduleAIMove();
      }
      else {
        setStatus('Your turn, you are ' + playerMark, GameColors.white);
      }
    }
  }

  function playerMove(cell: number) {
    if (turn === 'player' && board[cell] === '') {
      place(cell, playerMark);
    }
    else if (turn !== 'over' && board[cell] !== '') {
      ArcadeAudio.playSfx('error');
    }
  }

  function scheduleAIMove() {
    const thisGame = gameID;

    timers.after(aiThinkMs, () => {
      if (thisGame === gameID && turn === 'ai') {
        const aiMark = otherMark(playerMark);
        const cell = isHard ? chooseHardMove(board, aiMark) : chooseEasyMove(board, aiMark);

        place(cell, aiMark);
      }
    });
  }

  function finish(result: 'win' | 'loss' | 'draw', line?: readonly number[]) {
    turn = 'over';

    if (result === 'win') {
      score.wins++;
      ArcadeAudio.playSfx('win');
      setStatus('You win!', GameColors.good);
    }
    else if (result === 'loss') {
      score.losses++;
      ArcadeAudio.playSfx('lose');
      setStatus('AI wins', GameColors.bad);
    }
    else {
      score.draws++;
      ArcadeAudio.playSfx('draw');
      setStatus("It's a draw", GameColors.gold);
    }

    updateScore();

    if (line) {
      // Dim the cells that were not part of the win and draw a line through the ones that were
      marks.forEach((layer, i) => {
        if (!line.includes(i)) {
          layer.tint.set(new Color(1, 1, 1, 0.35));
        }
      });

      const from = grid.cellOffset(line[0] % 3, Math.floor(line[0] / 3));
      const to = grid.cellOffset(line[2] % 3, Math.floor(line[2] / 3));
      const direction = to.subtract(from).normalize().multiply(70);

      setSpriteDraw(strike, (pos, element) => {
        const a = from.subtract(direction).add(pos);
        const b = to.add(direction).add(pos);

        element.draw.singleLine(a, b, withAlpha(GameColors.gold, 0.3), 30);
        element.draw.singleLine(a, b, GameColors.gold, 14);
      });
    }
  }

  return {
    onShown: () => { startGame(); },
    dispose: () => { },
  };
}
