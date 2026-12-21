import { Color } from "../../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../../Yuu API/Basic Types/Vector2";
import { MenuLayer } from "../../../Yuu API/UI/MenuLayer";
import { ArcadeAudio } from "../../Audio/ArcadeAudio";
import { GameContext, GameInstance } from "../../GameKit/GameTypes";
import { GridLayout, px } from "../../GameKit/Layout";
import { fillDisc, fillRoundedRect, GameColors, withAlpha } from "../../GameKit/Shapes";
import { createSprite, setSpriteScale } from "../../GameKit/Sprites";
import { Easing, Tweens } from "../../GameKit/Tween";
import { createButton, createLabel, setEnabled, setText } from "../../GameKit/Widgets";
import { UIElement } from "../../../Yuu API/UI/UI";
import { difficulties, fallMs, GhoulKind, hitMs, holeCount, Pop, riseMs, WhackRound } from "./WhackLogic";


const grid = new GridLayout(0.5, 0.57, 3, 3, 210, 14);

/** The ghoul sprites are drawn in a box this big */
const boxPx = 140;

/** Where the hole's middle line is, below the center of its cell */
const anchorOffsetPx = 30;

/** The bottom of a standing ghoul sits this far below the middle line, hidden behind the front rim of the hole */
const dipPx = 18;

const loopMs = 30;

const barWidthPx = 640;
const barY = 0.881;

const groundColor = new Color(0.16, 0.2, 0.14, 1);
const moundColor = new Color(0.36, 0.25, 0.15, 1);
const moundDark = new Color(0.27, 0.18, 0.1, 1);
const holeColor = new Color(0.04, 0.025, 0.02, 1);

const kindTints: Record<GhoulKind, Color> = {
  ghoul: new Color(0.55, 0.95, 0.55, 1),
  golden: new Color(1, 0.85, 0.25, 1),
  pumpkin: Color.white,
};

type Phase = 'idle' | 'playing' | 'over';


/** Points of an ellipse arc (angles in radians, 0 is to the right and pi/2 is down) */
function ellipsePoints(cx: number, cy: number, rx: number, ry: number, from: number, to: number, segments: number): Vector2[] {
  const points: Vector2[] = [];

  for (let i = 0; i <= segments; i++) {
    const a = from + ((to - from) * (i / segments));

    points.push(new Vector2(cx + (Math.cos(a) * rx), cy + (Math.sin(a) * ry)));
  }

  return points;
}

function fillEllipse(element: UIElement, cx: number, cy: number, rx: number, ry: number, color: Color, from: number = 0, to: number = Math.PI * 2) {
  const points = ellipsePoints(cx, cy, rx, ry, from, to, 28);

  element.draw.polygon(points, points.map(() => color));
}

function holeCenter(index: number): Vector2 {
  const center = grid.cellCenter(index % 3, Math.floor(index / 3));

  return new Vector2(center.x, center.y + px(anchorOffsetPx));
}


export function createWhackAGhoul(ctx: GameContext): GameInstance {
  const { page, timers } = ctx;
  const tweens = new Tweens(timers);

  let phase: Phase = 'idle';
  let round: WhackRound | undefined;
  let levelIndex = 1;
  let gameID = 0;
  const best = [0, 0, 0];

  // What each hole is showing right now, so a sprite is only switched when something changes
  const shownPop: (Pop | undefined)[] = new Array<Pop | undefined>(holeCount).fill(undefined);
  const shownSprite: (MenuLayer | undefined)[] = new Array<MenuLayer | undefined>(holeCount).fill(undefined);

  let lastScoreText = '';
  let lastInfoText = '';
  let lastStatusText = '';

  const scoreLabel = createLabel(page, 'Score', '', new Vector2(0.5, 0.155), new Vector2(0.9, 0.05), 32);
  const statusLabel = createLabel(page, 'Status', '', new Vector2(0.5, 0.19), new Vector2(0.9, 0.035), 24, { alphaMultiplier: 0.8 });

  // The ground and the holes. It is the only clickable layer on the board: a tap is turned into a hole.
  const board = page.createLayer('Board');
  board.containers[0].position = grid.center;
  board.containers[0].scale = new Vector2(px(grid.widthPx + 40), px(grid.heightPx + 40));
  board.containers[0].customDrawFunctions.push((p, element) => {
    fillRoundedRect(element, p.x, p.y, grid.widthPx + 40, grid.heightPx + 40, 28, groundColor);

    for (let i = 0; i < holeCount; i++) {
      const offset = grid.cellOffset(i % 3, Math.floor(i / 3));
      const cx = p.x + offset.x;
      const cy = p.y + offset.y + anchorOffsetPx;

      fillEllipse(element, cx, cy, 96, 42, moundDark);
      fillEllipse(element, cx, cy - 3, 92, 38, moundColor);
      fillEllipse(element, cx, cy, 74, 28, holeColor);
    }
  });
  board.click.isClickable = true;
  board.click.onClick = (rayHit) => {
    const cell = rayHit.uv ? grid.cellAt(rayHit.uv) : undefined;

    if (cell) {
      whack(cell.index);
    }
  };

  // Ghouls (the golden ones are the same sprite with a different tint), pumpkins, then the front rims so everything sits inside its hole
  const ghouls: MenuLayer[] = [];
  const pumpkins: MenuLayer[] = [];

  for (let i = 0; i < holeCount; i++) {
    ghouls.push(createSprite(page, 'Ghoul', holeCenter(i), boxPx, (p, element) => { drawGhoul(element, p.x, p.y); }));
  }

  for (let i = 0; i < holeCount; i++) {
    pumpkins.push(createSprite(page, 'Pumpkin', holeCenter(i), boxPx, (p, element) => { drawPumpkin(element, p.x, p.y); }));
  }

  for (let i = 0; i < holeCount; i++) {
    createSprite(page, 'Rim', holeCenter(i), boxPx, (p, element) => {
      fillEllipse(element, p.x, p.y, 92, 38, moundColor, 0, Math.PI);
      element.draw.polyLine(ellipsePoints(p.x, p.y, 74, 28, 0, Math.PI, 24), [moundDark], 5);
    });
  }

  const popups: MenuLayer[] = [];

  for (let i = 0; i < holeCount; i++) {
    popups.push(createLabel(page, 'Popup', '', holeCenter(i), new Vector2(0.2, 0.05), 44));
  }

  const infoLabel = createLabel(page, 'Info', '', new Vector2(0.5, 0.848), new Vector2(0.9, 0.03), 24, { alphaMultiplier: 0.8 });

  // Time left
  createSprite(page, 'TimeTrack', new Vector2(0.5, barY), 14, (p, element) => {
    fillRoundedRect(element, p.x, p.y, barWidthPx, 14, 7, new Color(1, 1, 1, 0.12));
  });
  const timeBar = createSprite(page, 'TimeBar', new Vector2(0.5, barY), 14, (p, element) => {
    fillRoundedRect(element, p.x, p.y, barWidthPx, 14, 7, Color.white);
  });

  const startButton = createButton(page, 'Start', 'Start', new Vector2(0.28, 0.925), new Vector2(0.34, 0.055), () => { startRound(); }, 28);
  const levelButton = createButton(page, 'Level', difficulties[levelIndex].name, new Vector2(0.7, 0.925), new Vector2(0.3, 0.055), () => {
    levelIndex = (levelIndex + 1) % difficulties.length;
    setText(levelButton, difficulties[levelIndex].name);
    updateHud(Date.now());
  }, 28);


  function drawGhoul(element: UIElement, cx: number, cy: number) {
    // A rounded head, a wavy bottom, and a mean face. Drawn white, so the tint gives it its color.
    const head = ellipsePoints(cx, cy - 14, 46, 46, Math.PI, Math.PI * 2, 14);
    const bottom: [number, number][] = [[46, 52], [31, 40], [15, 52], [0, 40], [-15, 52], [-31, 40], [-46, 52]];
    const points = [...head, ...bottom.map(([x, y]) => new Vector2(cx + x, cy + y))];

    element.draw.polygon(points, points.map(() => Color.white));

    // Stubby arms
    fillDisc(element, cx - 49, cy + 12, 9, Color.white);
    fillDisc(element, cx + 49, cy + 12, 9, Color.white);

    const dark = new Color(0.06, 0.05, 0.08, 1);

    fillDisc(element, cx - 17, cy - 16, 8, dark);
    fillDisc(element, cx + 17, cy - 16, 8, dark);
    fillDisc(element, cx - 15, cy - 18, 2.5, Color.white);
    fillDisc(element, cx + 19, cy - 18, 2.5, Color.white);

    // Angry eyebrows and a gaping mouth
    element.draw.polyLine([new Vector2(cx - 29, cy - 34), new Vector2(cx - 8, cy - 26)], [dark], 5);
    element.draw.polyLine([new Vector2(cx + 29, cy - 34), new Vector2(cx + 8, cy - 26)], [dark], 5);
    fillEllipse(element, cx, cy + 10, 9, 13, dark);
  }

  function drawPumpkin(element: UIElement, cx: number, cy: number) {
    const orange = new Color(0.98, 0.52, 0.12, 1);
    const orangeDark = new Color(0.82, 0.38, 0.08, 1);
    const dark = new Color(0.12, 0.06, 0.02, 1);

    fillEllipse(element, cx - 24, cy + 6, 30, 40, orangeDark);
    fillEllipse(element, cx + 24, cy + 6, 30, 40, orangeDark);
    fillEllipse(element, cx - 12, cy + 4, 30, 42, orange);
    fillEllipse(element, cx + 12, cy + 4, 30, 42, orange);
    fillRoundedRect(element, cx + 3, cy - 44, 12, 18, 4, new Color(0.35, 0.55, 0.2, 1));

    // Triangle eyes and a jagged smile
    const eye = (x: number) => {
      const points = [new Vector2(x, cy - 14), new Vector2(x + 11, cy + 4), new Vector2(x - 11, cy + 4)];

      element.draw.polygon(points, points.map(() => dark));
    };

    eye(cx - 20);
    eye(cx + 20);
    element.draw.polyLine([[-30, 18], [-20, 28], [-10, 18], [0, 28], [10, 18], [20, 28], [30, 18]].map(([x, y]) => new Vector2(cx + x, cy + y)), [dark], 5);
  }

  function setStatus(text: string, tint: Color = GameColors.white) {
    if (text !== lastStatusText) {
      lastStatusText = text;
      statusLabel.tint.set(tint);
      setText(statusLabel, text);
    }
  }

  /** Redraws the text labels, but only the ones whose words changed */
  function updateHud(now: number) {
    const level = difficulties[levelIndex];

    if (phase === 'playing' && round) {
      const scoreText = 'Score ' + round.score + '    Time ' + round.secondsLeft(now) + '    Best ' + best[levelIndex];
      const infoText = 'Hits ' + round.hits + '    Escaped ' + round.escapedCount + (round.multiplier > 1 ? '    Combo x' + round.multiplier : '');

      if (scoreText !== lastScoreText) {
        lastScoreText = scoreText;
        setText(scoreLabel, scoreText);
      }

      if (infoText !== lastInfoText) {
        lastInfoText = infoText;
        setText(infoLabel, infoText);
      }
    }
    else {
      const scoreText = (round ? 'Score ' + round.score + '    ' : '') + level.name + '    Best ' + best[levelIndex];

      if (scoreText !== lastScoreText) {
        lastScoreText = scoreText;
        setText(scoreLabel, scoreText);
      }
    }
  }

  function startRound() {
    gameID++;
    round = new WhackRound(difficulties[levelIndex], Date.now());
    phase = 'playing';

    lastScoreText = '';
    lastInfoText = '';
    lastStatusText = '';

    clearHoles();
    setEnabled(levelButton, false);
    setText(startButton, 'Restart');
    setStatus('Whack the ghouls! Leave the pumpkins.');
    updateHud(Date.now());
    renderBar(Date.now());
  }

  function endRound() {
    if (!round) {
      return;
    }

    phase = 'over';

    const isBest = round.score > best[levelIndex];

    best[levelIndex] = Math.max(best[levelIndex], round.score);
    clearHoles();
    setEnabled(levelButton, true);
    setText(startButton, 'Play Again');
    setStatus(isBest ? "Time's up! New best: " + round.score : "Time's up! You scored " + round.score, isBest ? GameColors.gold : GameColors.white);
    setText(infoLabel, 'Hits ' + round.hits + '    Escaped ' + round.escapedCount + '    Best streak ' + round.bestStreak);

    lastScoreText = '';
    updateHud(Date.now());
    ArcadeAudio.playSfx(isBest && round.score > 0 ? 'win' : round.score > 0 ? 'draw' : 'lose');
  }

  function clearHoles() {
    for (let i = 0; i < holeCount; i++) {
      hideHole(i);
    }

    popups.forEach((popup) => { popup.visibility.set(false); });
  }

  function hideHole(index: number) {
    shownSprite[index]?.visibility.set(false);
    shownSprite[index] = undefined;
    shownPop[index] = undefined;
  }

  function whack(hole: number) {
    if (phase !== 'playing' || !round) {
      return;
    }

    const outcome = round.whack(hole, Date.now());

    if (outcome.result === 'miss') {
      return;
    }

    const color = outcome.result === 'pumpkin' ? GameColors.bad : outcome.result === 'golden' ? GameColors.gold : GameColors.good;

    ArcadeAudio.playSfx(outcome.result === 'pumpkin' ? 'wrong' : 'whack', { pitch: outcome.result === 'golden' ? 1.3 : 1 });

    if (outcome.result === 'golden') {
      ArcadeAudio.playSfx('bonus');
    }

    showPopup(hole, outcome.result === 'pumpkin' ? (outcome.points === 0 ? 'Oops!' : outcome.points.toString()) : '+' + outcome.points, color);
    updateHud(Date.now());
  }

  /** A score that floats up from a hole and fades */
  function showPopup(hole: number, text: string, color: Color) {
    const popup = popups[hole];
    const start = holeCenter(hole);
    const thisGame = gameID;

    setText(popup, text);
    popup.visibility.set(true);

    tweens.run(650, (t) => {
      if (thisGame === gameID) {
        popup.containers[0].position = new Vector2(start.x, start.y - px(60 + (60 * Easing.easeOutCubic(t))));
        popup.tint.set(withAlpha(color, 1 - (t * t)));
      }
    }, () => {
      if (thisGame === gameID) {
        popup.visibility.set(false);
      }
    });
  }

  /** Puts a hole on screen the way its pop looks at this moment */
  function renderHole(index: number, now: number) {
    const pop = round?.holes[index];

    if (pop !== shownPop[index]) {
      shownSprite[index]?.visibility.set(false);
      shownPop[index] = pop;

      if (pop) {
        const sprite = pop.kind === 'pumpkin' ? pumpkins[index] : ghouls[index];

        sprite.tint.set(kindTints[pop.kind]);
        sprite.visibility.set(true);
        shownSprite[index] = sprite;
      }
      else {
        shownSprite[index] = undefined;
      }
    }

    const sprite = shownSprite[index];

    if (!pop || !sprite) {
      return;
    }

    let scaleY = 1;
    let scaleX = 1;
    let alpha = 1;

    if (pop.hitAt !== undefined) {
      // Squashed flat
      const t = Math.min(1, (now - pop.hitAt) / hitMs);

      scaleY = 1 - (0.7 * Easing.easeOutCubic(t));
      scaleX = 1 + (0.35 * Easing.easeOutCubic(t));
      alpha = 1 - (t * t);
    }
    else {
      const since = now - pop.spawnedAt;

      if (since < riseMs) {
        scaleY = Math.max(0.02, Easing.easeOutBack(since / riseMs));
        scaleX = 0.8 + (0.2 * Math.min(1, scaleY));
      }
      else if (since > riseMs + pop.stayMs) {
        const f = Math.min(1, (since - riseMs - pop.stayMs) / fallMs);

        scaleY = Math.max(0.02, 1 - (f * f));
        scaleX = 0.8 + (0.2 * scaleY);
      }
    }

    const base = holeCenter(index);

    sprite.containers[0].position = new Vector2(base.x, base.y + px(dipPx - ((boxPx / 2) * scaleY)));
    sprite.transform.set({ scale: new Vector2(scaleX, scaleY) });

    if (pop.hitAt !== undefined) {
      sprite.tint.set(withAlpha(pop.kind === 'pumpkin' ? new Color(1, 0.55, 0.45, 1) : kindTints[pop.kind], alpha));
    }
  }

  function renderBar(now: number) {
    if (!round) {
      timeBar.visibility.set(false);

      return;
    }

    const remaining = 1 - round.progress(now);

    timeBar.visibility.set(true);
    timeBar.transform.set({ scale: new Vector2(Math.max(0.001, remaining), 1) });
    timeBar.containers[0].position = new Vector2(0.5 - px((barWidthPx / 2) * (1 - remaining)), barY);
    timeBar.tint.set(remaining > 0.5 ? new Color(0.4, 0.9, 0.5, 1) : remaining > 0.2 ? new Color(1, 0.8, 0.3, 1) : new Color(1, 0.4, 0.4, 1));
  }

  function loop() {
    if (phase !== 'playing' || !round) {
      return;
    }

    const now = Date.now();
    const update = round.update(now);

    update.spawned.forEach((spawn) => {
      ArcadeAudio.playSfx('pop', { pitch: spawn.kind === 'golden' ? 1.5 : spawn.kind === 'pumpkin' ? 0.75 : 0.9 + (spawn.hole * 0.04) });
    });

    if (update.isOver) {
      renderBar(now);
      endRound();

      return;
    }

    for (let i = 0; i < holeCount; i++) {
      renderHole(i, now);
    }

    renderBar(now);
    updateHud(now);

    if (round.multiplier > 1) {
      setStatus('Combo x' + round.multiplier + '!', GameColors.gold);
    }
    else if (lastStatusText.startsWith('Combo')) {
      setStatus('Whack the ghouls! Leave the pumpkins.');
    }
  }

  return {
    onShown: () => {
      ghouls.forEach((sprite) => { sprite.visibility.set(false); });
      pumpkins.forEach((sprite) => { sprite.visibility.set(false); });
      popups.forEach((popup) => { popup.visibility.set(false); });
      timeBar.visibility.set(false);

      timers.every(loopMs, loop);
      setStatus('Whack the ghouls! Leave the pumpkins.');
      setText(infoLabel, 'Hit golden ghouls for 30. Five in a row raises your combo.');
      updateHud(Date.now());
    },
    dispose: () => { },
  };
}
