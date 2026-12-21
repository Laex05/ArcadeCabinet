import { Color } from "../../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../../Yuu API/Basic Types/Vector2";
import { Words } from "../../../Yuu API/Basic Types/Words";
import { MenuLayer } from "../../../Yuu API/UI/MenuLayer";
import { UIElement } from "../../../Yuu API/UI/UI";
import { ArcadeAudio } from "../../Audio/ArcadeAudio";
import { GameContext, GameInstance } from "../../GameKit/GameTypes";
import { GridLayout, px } from "../../GameKit/Layout";
import { drawCenteredText, fillRoundedRect, GameColors, strokeCircle, strokeRoundedRect, withAlpha } from "../../GameKit/Shapes";
import { createSprite, setSpriteScale } from "../../GameKit/Sprites";
import { Easing, Tweens } from "../../GameKit/Tween";
import { createButton, createLabel, setText } from "../../GameKit/Widgets";
import { hangmanBlocklist } from "./HangmanBlocklist";
import { buildWordPools, HangmanRound, Level, pickWord } from "./HangmanLogic";


const letters = 'abcdefghijklmnopqrstuvwxyz';
const levelOrder: Level[] = ['Easy', 'Normal', 'Hard'];

// 9 x 3 cells hold the 26 letters, the last cell is empty
const keyboard = new GridLayout(0.5, 0.775, 9, 3, 84, 10);

const gallowsPos = new Vector2(0.5, 0.39);
const gallowsSizePx = 300;

const wordPos = new Vector2(0.5, 0.585);
const wordHeightPx = 110;

const keyColors = {
  fresh: new Color(0.3, 0.35, 0.55, 1),
  hit: new Color(0.25, 0.6, 0.35, 1),
  miss: new Color(0.55, 0.25, 0.3, 1),
};


/** Everything is drawn around the center of a 300px sprite: [pole + beam + rope] is the gallows, the rest are the 6 body parts in the order they appear */
type Stroke = { from: Vector2, to: Vector2, width: number };

const gallowsStrokes: Stroke[] = [
  { from: new Vector2(-110, 140), to: new Vector2(50, 140), width: 14 },
  { from: new Vector2(-60, 140), to: new Vector2(-60, -140), width: 14 },
  { from: new Vector2(-67, -140), to: new Vector2(60, -140), width: 14 },
  { from: new Vector2(60, -140), to: new Vector2(60, -105), width: 8 },
];

const bodyParts: ((pos: Vector2, element: UIElement) => void)[] = [
  (pos, element) => { strokeCircle(element, pos.x + 60, pos.y - 80, 26, Color.white, 9); },
  (pos, element) => { element.draw.singleLine(pos.add(new Vector2(60, -54)), pos.add(new Vector2(60, 35)), Color.white, 9); },
  (pos, element) => { element.draw.singleLine(pos.add(new Vector2(60, -40)), pos.add(new Vector2(28, 5)), Color.white, 9); },
  (pos, element) => { element.draw.singleLine(pos.add(new Vector2(60, -40)), pos.add(new Vector2(92, 5)), Color.white, 9); },
  (pos, element) => { element.draw.singleLine(pos.add(new Vector2(60, 35)), pos.add(new Vector2(32, 95)), Color.white, 9); },
  (pos, element) => { element.draw.singleLine(pos.add(new Vector2(60, 35)), pos.add(new Vector2(88, 95)), Color.white, 9); },
];

let pools: ReturnType<typeof buildWordPools> | undefined;


export function createHangman(ctx: GameContext): GameInstance {
  const { page, timers } = ctx;
  const tweens = new Tweens(timers);

  if (!pools) {
    pools = buildWordPools(Words.english10kClean, hangmanBlocklist);
  }

  const usedWords: Record<Level, Set<string>> = { Easy: new Set(), Normal: new Set(), Hard: new Set() };

  let levelIndex = 0;
  let round = new HangmanRound('hangman');
  let roundID = 0;
  let streak = 0;
  let cancelShake: (() => void) | undefined;

  const status = createLabel(page, 'Status', '', new Vector2(0.5, 0.16), new Vector2(0.9, 0.055), 38);
  const lives = createLabel(page, 'Lives', '', new Vector2(0.5, 0.205), new Vector2(0.5, 0.04), 30);
  lives.tint.set(GameColors.bad);

  // Gallows and body parts are sprites, a mistake just shows the next one
  const gallows = createSprite(page, 'Gallows', gallowsPos, gallowsSizePx, (pos, element) => {
    gallowsStrokes.forEach((stroke) => {
      element.draw.singleLine(stroke.from.add(pos), stroke.to.add(pos), new Color(0.75, 0.6, 0.45, 1), stroke.width);
    });
  });

  const parts: MenuLayer[] = bodyParts.map((draw) => createSprite(page, 'BodyPart', gallowsPos, gallowsSizePx, (pos, element) => { draw(pos, element); }));

  // The word is one layer that is redrawn after each guess
  const wordLayer = page.createLayer('Word');
  wordLayer.containers[0].position = wordPos;
  wordLayer.containers[0].scale = new Vector2(0.94, px(wordHeightPx));
  wordLayer.containers[0].customDrawFunctions.push((pos, element, style) => {
    const count = round.word.length;
    const slotPx = Math.min(76, 900 / count);
    const lost = round.status === 'lost';

    for (let i = 0; i < count; i++) {
      const x = pos.x + ((i - ((count - 1) / 2)) * slotPx);
      const letter = round.word[i];
      const isKnown = round.guessed.has(letter);

      element.draw.singleLine(new Vector2(x - (slotPx * 0.38), pos.y + 38), new Vector2(x + (slotPx * 0.38), pos.y + 38), withAlpha(style.text.color, 0.6), 6);

      if (isKnown || lost) {
        drawCenteredText(element, x, pos.y - 4, letter.toUpperCase(), 62, isKnown ? style.text.color : GameColors.bad, 90);
      }
    }
  });

  // The keyboard is one clickable layer, a tap is converted to a letter
  const keyboardLayer = page.createLayer('Keyboard');
  keyboardLayer.containers[0].position = keyboard.center;
  keyboardLayer.containers[0].scale = keyboard.size;
  keyboardLayer.containers[0].customDrawFunctions.push((pos, element, style) => {
    for (let i = 0; i < letters.length; i++) {
      const offset = keyboard.cellOffset(i % 9, Math.floor(i / 9));
      const letter = letters[i];
      const isGuessed = round.guessed.has(letter);
      const fill = !isGuessed ? keyColors.fresh : (round.isCorrect(letter) ? keyColors.hit : keyColors.miss);
      const alpha = isGuessed ? 0.6 : 1;

      fillRoundedRect(element, pos.x + offset.x, pos.y + offset.y, keyboard.cellPx, keyboard.cellPx, 16, withAlpha(fill, alpha));
      strokeRoundedRect(element, pos.x + offset.x, pos.y + offset.y, keyboard.cellPx, keyboard.cellPx, 16, withAlpha(Color.white, isGuessed ? 0.15 : 0.4), 3);
      drawCenteredText(element, pos.x + offset.x, pos.y + offset.y, letter.toUpperCase(), 40, withAlpha(style.text.color, isGuessed ? 0.45 : 1), 80);
    }
  });
  keyboardLayer.click.isClickable = true;
  keyboardLayer.click.onClick = (rayHit) => {
    const cell = rayHit.uv ? keyboard.cellAt(rayHit.uv) : undefined;

    if (cell && cell.index < letters.length) {
      guess(letters[cell.index]);
    }
  };

  createButton(page, 'NewWord', 'New Word', new Vector2(0.15, 0.3), new Vector2(0.22, 0.06), () => { startRound(); }, 26);
  const levelButton = createButton(page, 'Level', 'Level: ' + levelOrder[levelIndex], new Vector2(0.85, 0.3), new Vector2(0.22, 0.06), () => {
    levelIndex = (levelIndex + 1) % levelOrder.length;
    setText(levelButton, 'Level: ' + levelOrder[levelIndex]);
    startRound();
  }, 26);


  function updateLives() {
    setText(lives, '♥'.repeat(round.livesLeft));
  }

  function startRound() {
    roundID++;
    cancelShake?.();
    cancelShake = undefined;

    const level = levelOrder[levelIndex];

    round = new HangmanRound(pickWord(pools![level], usedWords[level], Math.random));

    parts.forEach((part) => { part.visibility.set(false); });
    setSpriteScale(gallows, 1);

    status.tint.set(Color.white);
    setText(status, 'Guess the ' + round.word.length + ' letter word' + (streak > 1 ? '    Streak ' + streak : ''));
    updateLives();

    wordLayer.redraw();
    keyboardLayer.redraw();
  }

  function guess(letter: string) {
    const result = round.guess(letter);

    if (result === 'repeat') {
      ArcadeAudio.playSfx('error');
    }

    if (result === 'ignored' || result === 'repeat') {
      return;
    }

    if (result === 'wrong') {
      parts[round.mistakes - 1].visibility.set(true);
      shakeGallows();
    }

    wordLayer.redraw();
    keyboardLayer.redraw();
    updateLives();

    ArcadeAudio.playSfx(result === 'correct' ? 'correct' : 'wrong');

    if (round.status === 'won') {
      ArcadeAudio.playSfx('win');
      streak++;
      status.tint.set(GameColors.good);
      setText(status, 'You got it!' + (streak > 1 ? '    Streak ' + streak : ''));
    }
    else if (round.status === 'lost') {
      ArcadeAudio.playSfx('lose');
      streak = 0;
      status.tint.set(GameColors.bad);
      setText(status, 'Out of lives. The word was ' + round.word.toUpperCase());
    }
    else if (result === 'correct') {
      setText(status, 'Yes! ' + letter.toUpperCase() + ' is in the word');
    }
    else {
      setText(status, 'No ' + letter.toUpperCase() + ' here');
    }
  }

  /** A quick wobble of the whole gallows on a mistake */
  function shakeGallows() {
    cancelShake?.();

    const wobble = (t: number) => {
      const scale = 1 + (0.05 * Math.sin(t * Math.PI) * (1 - Easing.easeOutCubic(t)));

      setSpriteScale(gallows, scale);
      parts.forEach((part) => { setSpriteScale(part, scale); });
    };

    cancelShake = tweens.run(260, wobble, () => {
      setSpriteScale(gallows, 1);
      parts.forEach((part) => { setSpriteScale(part, 1); });
    });
  }

  return {
    onShown: () => {
      streak = 0;
      startRound();
    },
    dispose: () => { },
  };
}
