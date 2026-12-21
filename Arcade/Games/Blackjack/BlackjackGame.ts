import { Color } from "../../../Yuu API/Basic Types/Color";
import { Vector2 } from "../../../Yuu API/Basic Types/Vector2";
import { MenuLayer } from "../../../Yuu API/UI/MenuLayer";
import { UIDrawFunction } from "../../../Yuu API/UI/UI";
import { ArcadeAudio } from "../../Audio/ArcadeAudio";
import { GameContext, GameInstance } from "../../GameKit/GameTypes";
import { px } from "../../GameKit/Layout";
import { drawCenteredText, fillRoundedRect, GameColors, strokeRoundedRect } from "../../GameKit/Shapes";
import { createSprite, setSpriteDraw, setSpriteScale } from "../../GameKit/Sprites";
import { Easing, lerp, Tweens } from "../../GameKit/Tween";
import { createButton, createLabel, setEnabled, setText } from "../../GameKit/Widgets";
import { BlackjackRound, Card, cardValue, handValue, isRed, Outcome, rankLabel, Shoe, suitSymbols } from "./BlackjackLogic";


const cardW = 110;
const cardH = 154;
const cardSpritePool = 28;

const startingChips = 500;
const minBet = 10;

const dealerY = 0.33;
const handY = 0.64;
const shoePos = new Vector2(0.88, 0.3);

/** Time between cards being dealt, and how long one card takes to land */
const dealGapMs = 300;
const slideMs = 230;
const flipMs = 260;
const dealerDrawGapMs = 520;

type Phase = 'betting' | 'dealing' | 'playing' | 'dealerTurn';

/** A row of cards on the table (the dealer's, or one player hand) */
type Zone = {
  centerX: number,
  y: number,
  cards: MenuLayer[],
  values: Card[],
};


const drawCardBack: UIDrawFunction = (p, element) => {
  fillRoundedRect(element, p.x, p.y, cardW, cardH, 12, new Color(0.97, 0.97, 0.97, 1));
  fillRoundedRect(element, p.x, p.y, cardW - 12, cardH - 12, 8, new Color(0.18, 0.28, 0.7, 1));
  strokeRoundedRect(element, p.x, p.y, cardW - 24, cardH - 24, 6, new Color(1, 1, 1, 0.55), 2);

  // A diamond pattern
  const lines: Vector2[] = [];

  for (let i = -3; i <= 3; i++) {
    lines.push(new Vector2(p.x + (i * 14) - 40, p.y - 55), new Vector2(p.x + (i * 14) + 40, p.y + 55));
    lines.push(new Vector2(p.x + (i * 14) + 40, p.y - 55), new Vector2(p.x + (i * 14) - 40, p.y + 55));
  }

  element.draw.multiLine(lines, [new Color(1, 1, 1, 0.12)], 2);
};

function drawCardFace(card: Card): UIDrawFunction {
  const color = isRed(card) ? new Color(0.85, 0.1, 0.15, 1) : new Color(0.1, 0.1, 0.16, 1);
  const label = rankLabel(card.rank);
  const suit = suitSymbols[card.suit];

  return (p, element) => {
    fillRoundedRect(element, p.x, p.y, cardW, cardH, 12, new Color(0.97, 0.96, 0.93, 1));
    strokeRoundedRect(element, p.x, p.y, cardW, cardH, 12, new Color(0.2, 0.2, 0.28, 1), 2);

    drawCenteredText(element, p.x - 33, p.y - 54, label, 34, color, 50);
    drawCenteredText(element, p.x - 33, p.y - 24, suit, 28, color, 50);
    drawCenteredText(element, p.x + 6, p.y + 22, suit, 74, color, 100);
  };
}


export function createBlackjack(ctx: GameContext): GameInstance {
  const { page, timers } = ctx;
  const tweens = new Tweens(timers);

  let phase: Phase = 'betting';
  let shoe = new Shoe();
  let round: BlackjackRound | undefined;
  let chips = startingChips;
  let peak = startingChips;
  let bet = 50;
  let lastBet = 50;
  let token = 0;
  let dealCounter = 0;
  let isHoleHidden = false;

  /** What to add after each hand's text once the round is over (Win +50, Bust and so on) */
  const resultSuffix = ['', ''];

  const dealerZone: Zone = { centerX: 0.5, y: dealerY, cards: [], values: [] };
  const handZones: Zone[] = [
    { centerX: 0.5, y: handY, cards: [], values: [] },
    { centerX: 0.73, y: handY, cards: [], values: [] },
  ];

  const status = createLabel(page, 'Status', '', new Vector2(0.5, 0.165), new Vector2(0.9, 0.05), 34);
  const dealerLabel = createLabel(page, 'DealerLabel', '', new Vector2(0.5, 0.215), new Vector2(0.7, 0.03), 26, { alphaMultiplier: 0.85 });
  const banner = createLabel(page, 'Banner', '', new Vector2(0.5, 0.485), new Vector2(0.9, 0.08), 44);
  const handLabels = [
    createLabel(page, 'HandLabel', '', new Vector2(0.5, 0.745), new Vector2(0.45, 0.03), 26),
    createLabel(page, 'HandLabel', '', new Vector2(0.73, 0.745), new Vector2(0.45, 0.03), 26),
  ];
  const chipsLabel = createLabel(page, 'Chips', '', new Vector2(0.5, 0.793), new Vector2(0.9, 0.03), 26, { alphaMultiplier: 0.9 });

  // The shoe the cards come out of
  createSprite(page, 'Shoe', shoePos, cardH, (p, element) => {
    drawCardBack(new Vector2(p.x + 5, p.y + 5), element, undefined as never);
    drawCardBack(p, element, undefined as never);
  });

  // Card sprites are reused, a sprite only redraws when it has to show a different card
  const freeCards: MenuLayer[] = [];
  const drawnKey = new Map<MenuLayer, string>();

  for (let i = 0; i < cardSpritePool; i++) {
    freeCards.push(createSprite(page, 'Card', shoePos, cardH));
  }

  // Betting buttons and playing buttons share a row
  const rowAY = 0.855;
  const rowX = [0.14, 0.38, 0.62, 0.86];
  const buttonSize = new Vector2(0.21, 0.06);
  const betButtons = [
    createButton(page, 'Bet10', '+10', new Vector2(rowX[0], rowAY), buttonSize, () => { addBet(10); }, 30),
    createButton(page, 'Bet50', '+50', new Vector2(rowX[1], rowAY), buttonSize, () => { addBet(50); }, 30),
    createButton(page, 'Bet100', '+100', new Vector2(rowX[2], rowAY), buttonSize, () => { addBet(100); }, 30),
    createButton(page, 'ClearBet', 'Clear', new Vector2(rowX[3], rowAY), buttonSize, () => { clearBet(); }, 30),
  ];
  const hitButton = createButton(page, 'Hit', 'Hit', new Vector2(rowX[0], rowAY), buttonSize, () => { hit(); }, 30);
  const standButton = createButton(page, 'Stand', 'Stand', new Vector2(rowX[1], rowAY), buttonSize, () => { stand(); }, 30);
  const doubleButton = createButton(page, 'Double', 'Double', new Vector2(rowX[2], rowAY), buttonSize, () => { doubleDown(); }, 30);
  const splitButton = createButton(page, 'Split', 'Split', new Vector2(rowX[3], rowAY), buttonSize, () => { split(); }, 30);
  const actionButtons = [hitButton, standButton, doubleButton, splitButton];

  const bankrollButton = createButton(page, 'Bankroll', 'New Bankroll', new Vector2(0.27, 0.925), new Vector2(0.34, 0.055), () => { newBankroll(); }, 26);
  const dealButton = createButton(page, 'Deal', 'Deal', new Vector2(0.66, 0.925), new Vector2(0.36, 0.055), () => { deal(); }, 32);


  /** Runs a function later, unless the round has been left or restarted since */
  function later(ms: number, func: () => void) {
    const thisToken = token;

    timers.after(ms, () => {
      if (thisToken === token) {
        func();
      }
    });
  }

  function setLabelTint(layer: MenuLayer, tint: Color) {
    layer.tint.set(tint);
  }

  function takeCard(): MenuLayer {
    return freeCards.pop() ?? createSprite(page, 'Card', shoePos, cardH);
  }

  function showCard(sprite: MenuLayer, card: Card | undefined) {
    const key = card ? card.rank + ':' + card.suit : 'back';

    if (drawnKey.get(sprite) !== key) {
      drawnKey.set(sprite, key);
      setSpriteDraw(sprite, card ? drawCardFace(card) : drawCardBack);
    }
  }

  function spacingFor(count: number, widthPx: number): number {
    return count <= 1 ? 0 : Math.min(58, (widthPx - cardW) / (count - 1));
  }

  function slotPos(zone: Zone, index: number, count: number): Vector2 {
    const widthPx = zone === dealerZone || handCount() === 1 ? 640 : 400;

    return new Vector2(zone.centerX + px((index - ((count - 1) / 2)) * spacingFor(count, widthPx)), zone.y);
  }

  function handCount(): number {
    return round ? round.hands.length : 1;
  }

  /** Puts every card of a zone in its place (the one that is still flying is left alone) */
  function layoutZone(zone: Zone, skipLast: boolean = false) {
    const count = zone.cards.length;

    zone.cards.forEach((sprite, i) => {
      if (!(skipLast && i === count - 1)) {
        sprite.containers[0].position = slotPos(zone, i, count);
      }
    });
  }

  function layoutAllHands() {
    const count = handCount();

    handZones[0].centerX = count === 1 ? 0.5 : 0.27;
    handZones[1].centerX = 0.73;

    handLabels[0].containers[0].position = new Vector2(handZones[0].centerX, 0.745);
    layoutZone(handZones[0]);
    layoutZone(handZones[1]);
  }

  /** Deals a card onto a zone, sliding in from the shoe */
  function addCard(zone: Zone, card: Card, faceUp: boolean) {
    const sprite = takeCard();

    showCard(sprite, faceUp ? card : undefined);
    sprite.zIndex.set(100 + dealCounter++);
    sprite.visibility.set(true);

    zone.cards.push(sprite);
    zone.values.push(card);

    layoutZone(zone, true);

    const target = slotPos(zone, zone.cards.length - 1, zone.cards.length);
    const thisToken = token;

    ArcadeAudio.playSfx('deal', { pitch: 0.9 + (Math.random() * 0.25) });

    tweens.run(slideMs, (t) => {
      if (thisToken === token) {
        const e = Easing.easeOutCubic(t);

        sprite.containers[0].position = new Vector2(lerp(shoePos.x, target.x, e), lerp(shoePos.y, target.y, e));
        setSpriteScale(sprite, lerp(0.8, 1, e));
      }
    });
  }

  function clearTable() {
    [dealerZone, ...handZones].forEach((zone) => {
      zone.cards.forEach((sprite) => {
        sprite.visibility.set(false);
        setSpriteScale(sprite, 1);
        freeCards.push(sprite);
      });

      zone.cards.length = 0;
      zone.values.length = 0;
    });

    dealCounter = 0;
    resultSuffix[0] = '';
    resultSuffix[1] = '';
    handLabels.forEach((label) => { label.visibility.set(false); });
    setText(banner, '');
    setText(dealerLabel, '');
  }

  /** Flips the dealer's face down card */
  function revealHole(onDone: () => void) {
    if (!isHoleHidden || dealerZone.cards.length < 2) {
      onDone();

      return;
    }

    const sprite = dealerZone.cards[1];
    const card = dealerZone.values[1];
    const thisToken = token;
    let swapped = false;

    isHoleHidden = false;
    ArcadeAudio.playSfx('flip');

    tweens.run(flipMs, (t) => {
      if (thisToken !== token) {
        return;
      }

      if (t >= 0.5 && !swapped) {
        swapped = true;
        showCard(sprite, card);
      }

      setSpriteScale(sprite, Math.max(0.001, Math.abs((t * 2) - 1)), 1);
    }, () => {
      if (thisToken === token) {
        setSpriteScale(sprite, 1);
        updateLabels();
        onDone();
      }
    });
  }


  // ---- Text -------------------------------------------------------------------------------------------------------

  function describeHand(index: number): string {
    if (!round) {
      return '';
    }

    const hand = round.hands[index];
    const value = handValue(hand.cards);
    const total = value.isBust ? 'Bust ' + value.total : round.isNatural(hand) ? 'Blackjack' : (value.soft ? 'Soft ' : '') + value.total;

    return (round.hands.length > 1 ? 'Hand ' + (index + 1) + ': ' : '') + total + '   Bet ' + hand.bet + resultSuffix[index];
  }

  function updateLabels() {
    if (round) {
      const dealer = handValue(round.dealer);

      if (isHoleHidden) {
        setText(dealerLabel, 'Dealer shows ' + rankLabel(round.dealer[0].rank));
      }
      else {
        setText(dealerLabel, 'Dealer: ' + (dealer.isBust ? 'Bust ' + dealer.total : round.dealerHasBlackjack ? 'Blackjack' : (dealer.soft ? 'Soft ' : '') + dealer.total));
      }

      round.hands.forEach((hand, i) => {
        handLabels[i].visibility.set(true);
        handLabels[i].tint.set(round && round.hands.length > 1 && round.active === i && phase !== 'betting' ? GameColors.gold : GameColors.white);
        setText(handLabels[i], describeHand(i));
      });
    }

    setText(chipsLabel, 'Chips ' + chips + '     Bet ' + (phase === 'betting' ? bet : round ? round.totalStaked : 0) + '     Peak ' + peak);
  }

  function setStatus(text: string, tint: Color = GameColors.white) {
    setLabelTint(status, tint);
    setText(status, text);
  }

  function updateButtons() {
    const isBetting = phase === 'betting';
    const isActing = phase === 'playing' && round !== undefined;

    betButtons.forEach((button) => { button.visibility.set(isBetting); });
    bankrollButton.visibility.set(isBetting);
    dealButton.visibility.set(isBetting);
    actionButtons.forEach((button) => { button.visibility.set(!isBetting); });

    if (isBetting) {
      setEnabled(betButtons[0], bet + 10 <= chips);
      setEnabled(betButtons[1], bet + 50 <= chips);
      setEnabled(betButtons[2], bet + 100 <= chips);
      setEnabled(betButtons[3], bet > 0);
      setEnabled(dealButton, bet >= minBet && bet <= chips);
    }
    else {
      setEnabled(hitButton, isActing && round !== undefined && round.canHit());
      setEnabled(standButton, isActing && round !== undefined && round.canStand());
      setEnabled(doubleButton, isActing && round !== undefined && round.canDouble(chips));
      setEnabled(splitButton, isActing && round !== undefined && round.canSplit(chips));
    }
  }


  // ---- Betting ----------------------------------------------------------------------------------------------------

  function addBet(amount: number) {
    if (phase === 'betting' && bet + amount <= chips) {
      bet += amount;
      ArcadeAudio.playSfx('chip');
      updateLabels();
      updateButtons();
    }
  }

  function clearBet() {
    if (phase === 'betting') {
      bet = 0;
      updateLabels();
      updateButtons();
    }
  }

  function newBankroll() {
    if (phase !== 'betting') {
      return;
    }

    chips = startingChips;
    bet = Math.min(lastBet, chips);
    clearTable();
    round = undefined;
    isHoleHidden = false;

    setStatus('Place your bet');
    setText(banner, 'Fresh chips: ' + startingChips);
    updateLabels();
    updateButtons();
  }

  function enterBetting() {
    phase = 'betting';
    bet = chips >= lastBet ? lastBet : Math.floor(chips / minBet) * minBet;

    if (chips < minBet) {
      setStatus("You're out of chips! Tap New Bankroll", GameColors.bad);
    }
    else {
      setStatus('Place your bet');
    }

    updateLabels();
    updateButtons();
  }


  // ---- Playing a round --------------------------------------------------------------------------------------------

  function deal() {
    if (phase !== 'betting' || bet < minBet || bet > chips) {
      return;
    }

    token++;
    phase = 'dealing';
    chips -= bet;
    lastBet = bet;

    clearTable();

    if (shoe.needsShuffle) {
      shoe = new Shoe();
      setText(banner, 'New shoe');
    }

    round = new BlackjackRound(shoe, bet);
    isHoleHidden = true;
    layoutAllHands();

    setStatus('Dealing...');
    updateLabels();
    updateButtons();

    const hand = round.hands[0];

    // Player, dealer, player, dealer (the dealer's second card is face down)
    later(0, () => { addCard(handZones[0], hand.cards[0], true); });
    later(dealGapMs, () => { addCard(dealerZone, round!.dealer[0], true); updateLabels(); });
    later(dealGapMs * 2, () => { addCard(handZones[0], hand.cards[1], true); updateLabels(); });
    later(dealGapMs * 3, () => { addCard(dealerZone, round!.dealer[1], false); });
    later(dealGapMs * 3 + 350, () => { afterDeal(); });
  }

  function afterDeal() {
    if (!round) {
      return;
    }

    if (round.phase === 'done') {
      // Someone has blackjack
      revealHole(() => { later(250, () => { finishRound(); }); });

      return;
    }

    phase = 'playing';
    setStatus('Hit, Stand' + (round.canDouble(chips) ? ', Double' : '') + (round.canSplit(chips) ? ' or Split' : ''));
    updateLabels();
    updateButtons();
  }

  function hit() {
    if (phase !== 'playing' || !round || !round.canHit()) {
      return;
    }

    const index = round.active;
    const card = round.hit();

    phase = 'dealing';
    updateButtons();
    addCard(handZones[index], card, true);
    updateLabels();
    later(dealGapMs + 150, () => { afterAction(); });
  }

  function stand() {
    if (phase !== 'playing' || !round || !round.canStand()) {
      return;
    }

    round.stand();
    phase = 'dealing';
    updateButtons();
    later(150, () => { afterAction(); });
  }

  function doubleDown() {
    if (phase !== 'playing' || !round || !round.canDouble(chips)) {
      return;
    }

    const index = round.active;
    const result = round.double();

    chips -= result.extra;
    phase = 'dealing';
    ArcadeAudio.playSfx('chip');
    updateButtons();
    addCard(handZones[index], result.card, true);
    updateLabels();
    later(dealGapMs + 300, () => { afterAction(); });
  }

  function split() {
    if (phase !== 'playing' || !round || !round.canSplit(chips)) {
      return;
    }

    const result = round.split();

    chips -= result.extra;
    phase = 'dealing';
    ArcadeAudio.playSfx('chip');

    // The second card of the pair moves to the second hand
    const moved = handZones[0].cards.pop();
    const movedValue = handZones[0].values.pop();

    if (moved && movedValue) {
      handZones[1].cards.push(moved);
      handZones[1].values.push(movedValue);
    }

    layoutAllHands();
    updateLabels();
    updateButtons();

    later(dealGapMs, () => { addCard(handZones[0], result.cards[0], true); updateLabels(); });
    later(dealGapMs * 2, () => { addCard(handZones[1], result.cards[1], true); updateLabels(); });
    later(dealGapMs * 3 + 150, () => { afterAction(); });
  }

  /** Called after every player action has finished animating */
  function afterAction() {
    if (!round) {
      return;
    }

    updateLabels();

    if (round.phase === 'player') {
      phase = 'playing';
      setStatus('Hit, Stand' + (round.canDouble(chips) ? ', Double' : ''));
      updateButtons();

      return;
    }

    dealerTurn();
  }

  function dealerTurn() {
    if (!round) {
      return;
    }

    phase = 'dealerTurn';
    setStatus("Dealer's turn");
    updateButtons();

    revealHole(() => {
      if (!round) {
        return;
      }

      const drawn = round.dealerPlay();

      drawn.forEach((card, i) => {
        later(dealerDrawGapMs * (i + 1), () => {
          addCard(dealerZone, card, true);
          updateLabels();
        });
      });

      later((dealerDrawGapMs * (drawn.length + 1)) + 100, () => { finishRound(); });
    });
  }

  function finishRound() {
    if (!round) {
      return;
    }

    const results = round.settle();
    const payout = results.reduce((sum, result) => sum + result.payout, 0);
    const net = results.reduce((sum, result) => sum + result.net, 0);

    chips += payout;
    peak = Math.max(peak, chips);

    // What happened to each hand
    results.forEach((result, i) => {
      resultSuffix[i] = '   ' + describeResult(result.outcome, result.net);
    });

    const message = summarize(results.map((r) => r.outcome), net);

    setText(banner, message.text);
    banner.tint.set(message.color);
    ArcadeAudio.playSfx(net > 0 ? 'win' : net < 0 ? (results.every((r) => r.outcome === 'bust') ? 'wrong' : 'lose') : 'draw');

    enterBetting();
  }

  function describeResult(outcome: Outcome, net: number): string {
    switch (outcome) {
      case 'blackjack': return 'Blackjack +' + net;
      case 'win': return 'Win +' + net;
      case 'push': return 'Push';
      case 'bust': return 'Bust ' + net;
      default: return 'Lose ' + net;
    }
  }

  function summarize(outcomes: Outcome[], net: number): { text: string, color: Color } {
    const sign = net > 0 ? '+' + net : net.toString();

    if (outcomes.length === 1) {
      switch (outcomes[0]) {
        case 'blackjack': return { text: 'Blackjack! ' + sign, color: GameColors.gold };
        case 'win': return { text: 'You win ' + sign, color: GameColors.good };
        case 'push': return { text: 'Push', color: GameColors.white };
        case 'bust': return { text: 'Bust! ' + sign, color: GameColors.bad };
        default: return { text: 'Dealer wins ' + sign, color: GameColors.bad };
      }
    }

    return { text: net > 0 ? 'You win ' + sign : net < 0 ? 'Dealer wins ' + sign : 'Even', color: net > 0 ? GameColors.good : net < 0 ? GameColors.bad : GameColors.white };
  }

  return {
    onShown: () => {
      token++;
      freeCards.forEach((sprite) => { sprite.visibility.set(false); });
      handLabels.forEach((label) => { label.visibility.set(false); });

      chips = startingChips;
      peak = startingChips;
      bet = 50;
      lastBet = 50;
      isHoleHidden = false;
      phase = 'betting';

      setText(banner, 'Blackjack pays 3 to 2');
      banner.tint.set(new Color(1, 1, 1, 0.75));
      setText(dealerLabel, 'Dealer stands on 17');
      setStatus('Place your bet');
      updateLabels();
      updateButtons();
    },
    dispose: () => { },
  };
}
