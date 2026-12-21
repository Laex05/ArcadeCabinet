import { Vector2 } from "../Yuu API/Basic Types/Vector2";
import { ArcadeIcons } from "./ArcadeIcons";
import { ArcadeGameDef, GameContext, GameInstance } from "./GameKit/GameTypes";
import { setupLabel, topMarginForCenter } from "./GameKit/Widgets";
import { createCodebreaker } from "./Games/Codebreaker/CodebreakerGame";
import { createHangman } from "./Games/Hangman/HangmanGame";
import { createMemoryMatch } from "./Games/MemoryMatch/MemoryMatchGame";
import { createFourInARow } from "./Games/FourInARow/FourInARowGame";
import { createHiddenHazards } from "./Games/HiddenHazards/HiddenHazardsGame";
import { createGame4096 } from "./Games/Game4096/Game4096Game";
import { createSnake } from "./Games/Snake/SnakeGame";
import { createWhackAGhoul } from "./Games/WhackAGhoul/WhackAGhoulGame";
import { createBlackjack } from "./Games/Blackjack/BlackjackGame";
import { createSudoku } from "./Games/Sudoku/SudokuGame";
import { createGridGlow } from "./Games/GridGlow/GridGlowGame";
import { createTicTacToe } from "./Games/TicTacToe/TicTacToeGame";


/**
 * The home screen shows these in order, 4 per row.
 * To replace a placeholder with a real game, pass a `create` function as the last argument of `makeGame`.
 */
export const ArcadeGames: ArcadeGameDef[] = [
  makeGame('tic-tac-toe', 'Tic-Tac-Toe', 'Beat the AI. Or tie it.', ArcadeIcons.ticTacToe, createTicTacToe),
  makeGame('four-in-a-row', 'Four In A Row', 'Drop discs, connect four.', ArcadeIcons.fourInARow, createFourInARow),
  makeGame('memory-match', 'Memory Match', 'Flip cards and find the pairs.', ArcadeIcons.memoryMatch, createMemoryMatch),
  makeGame('grid-glow', 'Grid Glow', 'Turn every light off.', ArcadeIcons.gridGlow, createGridGlow),

  makeGame('codebreaker', 'Codebreaker', 'Crack the hidden color code.', ArcadeIcons.codebreaker, createCodebreaker),
  makeGame('hangman', 'Hangman', 'Guess the word before it is too late.', ArcadeIcons.hangman, createHangman),
  makeGame('hidden-hazards', 'Hidden Hazards', 'Clear the field without a bang.', ArcadeIcons.hiddenHazards, createHiddenHazards),
  makeGame('sudoku', 'Sudoku', 'Fill the grid. No repeats.', ArcadeIcons.sudoku, createSudoku),

  makeGame('blackjack', 'Blackjack', 'Beat the dealer to 21.', ArcadeIcons.blackjack, createBlackjack),
  makeGame('4096', '4096', 'Slide, merge, reach 4096.', ArcadeIcons.game4096, createGame4096),
  makeGame('snake', 'Snake', 'Eat, grow, do not crash.', ArcadeIcons.snake, createSnake),
  makeGame('whack-a-ghoul', 'Whack-a-ghoul', 'Bonk the ghouls, fast.', ArcadeIcons.whackAGhoul, createWhackAGhoul),
];


function makeGame(id: string, title: string, tagline: string, icon: ArcadeGameDef['icon'], create?: ArcadeGameDef['create']): ArcadeGameDef {
  const game: ArcadeGameDef = {
    id: id,
    title: title,
    tagline: tagline,
    icon: icon,
    create: create ?? ((ctx) => buildComingSoon(ctx, game)),
  };

  return game;
}


function buildComingSoon(ctx: GameContext, game: ArcadeGameDef): GameInstance {
  const panelScale = new Vector2(0.84, 0.7);
  const halfHeightPx = (panelScale.y * 1024) / 2;

  const panel = ctx.page.createLayer('Panel');
  const container = panel.containers[0];

  container.position = new Vector2(0.5, 0.56);
  container.scale = panelScale;
  container.isContainerDrawn = true;
  container.text = 'Coming soon';
  container.styleOverrides = {
    background: { alphaMultiplier: 2 },
    text: { fontSize: 60, topMargin: topMarginForCenter(150, halfHeightPx, 60) },
  };
  container.customDrawFunctions.push((pos, element, style) => {
    game.icon(pos.add(new Vector2(0, -90)), element, style);
  });

  const tagline = ctx.page.createLayer('Tagline');
  setupLabel(tagline, game.tagline, new Vector2(0.5, 0.8), new Vector2(0.8, 0.07), 34, { alphaMultiplier: 0.8 });

  return {
    dispose: () => { },
  };
}
