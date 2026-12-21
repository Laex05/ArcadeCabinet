import { Menu, MenuPage } from "../../Yuu API/UI/Menu";
import { UIDrawFunction } from "../../Yuu API/UI/UI";
import { GameTimers } from "./GameTimers";


/**
 * Shared layout numbers for the 1024 x 1024 arcade screen.
 * Positions and scales given to layers are UV fractions (0 - 1) unless the name ends in Px.
 */
export const ArcadeLayout = {
  sizePx: 1024,

  /** Vertical center of the header row (Back button, title, style button) */
  headerCenterY: 0.07,

  /** Games should keep their content between these two Y values */
  contentTopY: 0.15,
  contentBottomY: 0.94,

  /** The palette (style) button. Keep the bottom right corner below contentBottomY free for it. */
  styleButton: { x: 0.945, y: 0.955 },
};


/**
 * Everything a game needs to build itself. Layers must be created through `page`, so they are
 * deleted automatically when the player leaves the game.
 */
export type GameContext = {
  readonly menu: Menu,

  /** Create every layer of the game here (`page.createLayer`) */
  readonly page: MenuPage,

  /** Use these instead of Async directly, they are cancelled when the game exits */
  readonly timers: GameTimers,

  /** Changes the title in the header */
  setTitle: (title: string) => void,

  /** Returns to the home screen (the Back button does the same thing) */
  exitToHome: () => void,
};


export type GameInstance = {
  /**
   * Called once the page is drawn and visible. Do the initial game setup here (start the first round, hide sprites that should
   * start hidden), because showing a page makes every layer on it visible again, which would undo anything hidden earlier.
   */
  onShown?: () => void,

  /** Called when leaving the game, before the page is deleted. Timers are cancelled automatically. */
  dispose: () => void,
};


export type ArcadeGameDef = {
  id: string,
  title: string,
  tagline: string,

  /** Draws the home screen tile icon, centered on `pos` */
  icon: UIDrawFunction,

  /** Builds the game on ctx.page. Do not call page.redrawThisPage(), the arcade does it. */
  create: (ctx: GameContext) => GameInstance,
};
