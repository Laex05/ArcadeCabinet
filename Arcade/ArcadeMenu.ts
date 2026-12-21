import { Quaternion } from "../Yuu API/Basic Types/Quaternion";
import { Vector2 } from "../Yuu API/Basic Types/Vector2";
import { Vector3 } from "../Yuu API/Basic Types/Vector3";
import { DefaultMenuStyles } from "../Yuu API/UI/DefaultMenuStyles";
import { DrawUtils } from "../Yuu API/UI/DrawUtils";
import { Menu, MenuPage } from "../Yuu API/UI/Menu";
import { MenuLayer } from "../Yuu API/UI/MenuLayer";
import { MenuStyle } from "../Yuu API/UI/MenuStyle";
import { ArcadeAudio } from "./Audio/ArcadeAudio";
import { ArcadeGames } from "./ArcadeGames";
import { GameTimers } from "./GameKit/GameTimers";
import { ArcadeGameDef, ArcadeLayout, GameContext, GameInstance } from "./GameKit/GameTypes";
import { createSlider, Slider } from "./GameKit/Slider";
import { setText, setupButton, setupLabel, topMarginForCenter, createLabel } from "./GameKit/Widgets";
import { createSprite, setSpriteDraw } from "./GameKit/Sprites";
import { withAlpha } from "./GameKit/Shapes";
import { Color } from "../Yuu API/Basic Types/Color";
import { UIElement } from "../Yuu API/UI/UI";


const homeTitle = 'ARCADE';

// The style button cycles through these (in memory only, nothing is saved)
const styleFactories: (() => MenuStyle)[] = [
  DefaultMenuStyles.silly.getGalacticPurpleStyle,
  DefaultMenuStyles.sleek.getDark,
  DefaultMenuStyles.silly.getFlexPinkStyle,
  DefaultMenuStyles.silly.getLexyPowderElectricBlueStyle,
  DefaultMenuStyles.silly.getLexyGreenStyle,
  DefaultMenuStyles.silly.getLaexMidnightBlueStyle,
  DefaultMenuStyles.sleek.getLight,
];

// Home screen grid, in UV fractions of the 1024 x 1024 screen
const columns = 4;
const tileWidth = 0.209;
const tileHeight = 0.235;
const tileGapX = 0.0234;
const tileGapY = 0.0234;
const gridTop = 0.172;

const tileNameFontSize = 26;


type ActiveGame = {
  def: ArcadeGameDef,
  page: MenuPage,
  timers: GameTimers,
  instance: GameInstance,
};


/**
 * The arcade screen: a 1024 x 1024 menu with a home screen of games.
 * Layers that exist on every screen (title, back, style) are created once, each game gets its own page
 * that is deleted when the player leaves.
 */
export class ArcadeMenu {
  readonly menu: Menu;

  private styleIndex = 0;
  private readonly titleLayer: MenuLayer;
  private readonly backLayer: MenuLayer;
  private readonly homePage: MenuPage;
  private active: ActiveGame | undefined;

  /**
   * @param pos world position of the screen center
   * @param rot world rotation of the screen
   */
  constructor(pos: Vector3, rot: Quaternion) {
    this.menu = new Menu(pos, rot, ArcadeLayout.sizePx, ArcadeLayout.sizePx, styleFactories[0]());

    // The screen lives inside a cabinet, so there is nothing to close
    this.menu.setCloseButtonVisibility(false);

    // The cabinet bezel frames the screen, so the rounded outline around the whole menu is switched off (the fill stays)
    const backgroundLayer = this.menu.getLayer('Background');

    if (backgroundLayer) {
      backgroundLayer.containers[0].styleOverrides = { border: { width: 0, alphaMultiplier: 0 } };
    }

    this.titleLayer = this.menu.createLayer('Title', false);
    setupLabel(this.titleLayer, homeTitle, new Vector2(0.5, ArcadeLayout.headerCenterY), new Vector2(0.56, 0.09), 64);

    this.backLayer = this.menu.createLayer('Back', false);
    setupButton(this.backLayer, 'Home', new Vector2(0.115, ArcadeLayout.headerCenterY), new Vector2(0.17, 0.075), () => { this.exitToHome(); }, 34);
    this.backLayer.visibility.set(false);

    // Small palette icon in the bottom right corner. Games must keep that corner free (see ArcadeLayout.contentBottomY).
    const styleLayer = this.menu.createLayer('Style', false);
    const styleContainer = styleLayer.containers[0];
    styleContainer.position = new Vector2(ArcadeLayout.styleButton.x, ArcadeLayout.styleButton.y);
    styleContainer.scale = new Vector2(0.06, 0.055);
    styleContainer.customDrawFunctions.push(...DrawUtils.drawInstructions.palletIcon(17, 2, false));
    styleLayer.click.isClickable = true;
    styleLayer.click.onClick = () => {
      ArcadeAudio.playSfx('click');
      this.cycleStyle();
    };

    this.homePage = this.buildHomePage();

    this.menu.drawLayers();
    this.homePage.redrawThisPage();

    ArcadeAudio.setPosition(pos);
    ArcadeAudio.playMusic('home');
    ArcadeAudio.warmUpSfx();
  }

  /**
   * Moves the whole screen, used when the cabinet is moved
   */
  setScreenPose(pos: Vector3, rot: Quaternion) {
    this.menu.entity.pos = pos;
    this.menu.entity.rot = rot;

    ArcadeAudio.setPosition(pos);
  }

  private cycleStyle() {
    this.styleIndex = (this.styleIndex + 1) % styleFactories.length;

    this.menu.updateStyle(styleFactories[this.styleIndex]());
  }

  private setTitle(title: string) {
    this.titleLayer.containers[0].text = title;
    this.titleLayer.redraw();
  }

  private buildHomePage(): MenuPage {
    const page = this.menu.createPage();

    const firstColumnX = ((1 - ((columns * tileWidth) + ((columns - 1) * tileGapX))) / 2) + (tileWidth / 2);
    const firstRowY = gridTop + (tileHeight / 2);

    const tileHeightPx = tileHeight * ArcadeLayout.sizePx;
    const nameMargin = topMarginForCenter((tileHeightPx / 2) - 34, tileHeightPx / 2, tileNameFontSize);

    ArcadeGames.forEach((game, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);

      const layer = page.createLayer('Tile');
      const container = layer.containers[0];

      container.position = new Vector2(firstColumnX + (column * (tileWidth + tileGapX)), firstRowY + (row * (tileHeight + tileGapY)));
      container.scale = new Vector2(tileWidth, tileHeight);
      container.isContainerDrawn = true;
      container.text = game.title;
      container.styleOverrides = {
        shape: { roundness: 28 },
        background: { alphaMultiplier: 2.5 },
        text: { fontSize: tileNameFontSize, topMargin: nameMargin },
      };
      container.customDrawFunctions.push(game.icon);

      layer.click.isClickable = true;
      layer.click.onClick = () => {
        ArcadeAudio.playSfx('tap');
        this.launch(game);
      };
    });

    this.buildVolumeControls(page);

    return page;
  }

  /** Speaker button, volume slider and percentage along the bottom of the home screen */
  private buildVolumeControls(page: MenuPage) {
    const rowY = 0.958;

    const speaker = createSprite(page, 'Speaker', new Vector2(0.085, rowY), 64);
    speaker.click.isClickable = true;
    speaker.click.onClick = () => {
      ArcadeAudio.setMuted(!ArcadeAudio.isMuted);
      ArcadeAudio.playSfx('click');
    };

    const percent = createLabel(page, 'VolumePercent', '', new Vector2(0.745, rowY), new Vector2(0.14, 0.045), 28);

    const slider: Slider = createSlider(page, 'Volume', new Vector2(0.43, rowY), 500, ArcadeAudio.volume, 20, (value) => {
      ArcadeAudio.setVolume(value);

      // Dragging the slider up from the bottom also un-mutes
      if (ArcadeAudio.isMuted && value > 0) {
        ArcadeAudio.setMuted(false);
      }
    }, () => {
      ArcadeAudio.playSfx('click');
    });

    // The speaker, slider and text always follow the real volume, whoever changed it
    const refresh = () => {
      const level = ArcadeAudio.isMuted ? 0 : ArcadeAudio.volume;

      slider.setValue(ArcadeAudio.volume);
      setText(percent, ArcadeAudio.isMuted ? 'Muted' : Math.round(ArcadeAudio.volume * 100) + '%');
      setSpriteDraw(speaker, (pos, element) => { drawSpeaker(element, pos.x, pos.y, level); });
    };

    refresh();
    ArcadeAudio.onVolumeChanged(() => { refresh(); });
  }

  private launch(game: ArcadeGameDef) {
    if (this.active) {
      return;
    }

    const page = this.menu.createPage();
    const timers = new GameTimers();

    const context: GameContext = {
      menu: this.menu,
      page: page,
      timers: timers,
      setTitle: (title) => { this.setTitle(title); },
      exitToHome: () => { this.exitToHome(); },
    };

    let instance: GameInstance;

    try {
      instance = game.create(context);
    }
    catch (error) {
      console.log('Arcade: could not start ' + game.title + ': ' + String(error));

      timers.dispose();
      this.menu.deletePage(page);

      return;
    }

    this.active = { def: game, page: page, timers: timers, instance: instance };

    ArcadeAudio.playMusic(game.id);

    this.homePage.setPageVisibility(false, false);
    this.setTitle(game.title);
    this.backLayer.visibility.set(true);

    page.redrawThisPage();

    try {
      instance.onShown?.();
    }
    catch (error) {
      console.log('Arcade: ' + game.title + ' failed while starting: ' + String(error));

      this.exitToHome();
    }
  }

  private exitToHome() {
    if (!this.active) {
      return;
    }

    const { page, timers, instance } = this.active;

    this.active = undefined;

    instance.dispose();
    timers.dispose();
    this.menu.deletePage(page);

    this.backLayer.visibility.set(false);
    this.setTitle(homeTitle);

    ArcadeAudio.playMusic('home');

    // Redraws too, because the style may have been changed while a game was open
    this.homePage.redrawThisPage();
  }
}


/** A speaker icon: waves for the loudness (none when muted, with a cross) */
function drawSpeaker(element: UIElement, x: number, y: number, level: number) {
  const white = Color.white;

  // Body and cone
  element.draw.polygon(
    [new Vector2(x - 20, y - 8), new Vector2(x - 10, y - 8), new Vector2(x + 2, y - 20), new Vector2(x + 2, y + 20), new Vector2(x - 10, y + 8), new Vector2(x - 20, y + 8)],
    [white, white, white, white, white, white],
  );

  if (level <= 0) {
    element.draw.singleLine(new Vector2(x + 10, y - 10), new Vector2(x + 28, y + 10), new Color(1, 0.5, 0.5, 1), 4);
    element.draw.singleLine(new Vector2(x + 10, y + 10), new Vector2(x + 28, y - 10), new Color(1, 0.5, 0.5, 1), 4);

    return;
  }

  const waves = level < 0.34 ? 1 : (level < 0.67 ? 2 : 3);

  for (let wave = 1; wave <= waves; wave++) {
    const radius = 8 + (wave * 7);
    const points: Vector2[] = [];

    for (let i = 0; i <= 8; i++) {
      const angle = (-Math.PI / 3) + ((i / 8) * ((2 * Math.PI) / 3));

      points.push(new Vector2(x + 4 + (Math.cos(angle) * radius), y + (Math.sin(angle) * radius)));
    }

    element.draw.polyLine(points, [withAlpha(white, 0.9)], 3);
  }
}
