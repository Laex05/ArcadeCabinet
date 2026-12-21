/** Rank 1 is an ace, 11 to 13 are jack, queen and king */
export type Card = { rank: number, suit: number };

/** Suit 0 to 3. Hearts and diamonds are red. */
export const suitSymbols = ['♠', '♥', '♦', '♣'];

export function isRed(card: Card): boolean {
  return card.suit === 1 || card.suit === 2;
}

export function rankLabel(rank: number): string {
  return rank === 1 ? 'A' : rank === 11 ? 'J' : rank === 12 ? 'Q' : rank === 13 ? 'K' : rank.toString();
}

/** What a card counts for with an ace as 11 */
export function cardValue(rank: number): number {
  return rank === 1 ? 11 : Math.min(rank, 10);
}

export type HandValue = {
  /** The best total that does not go over 21, or the smallest total if every count goes over */
  total: number,

  /** True if an ace is counted as 11 */
  soft: boolean,
  isBust: boolean,
};

export function handValue(cards: Card[]): HandValue {
  let total = 0;
  let aces = 0;

  cards.forEach((card) => {
    total += cardValue(card.rank);

    if (card.rank === 1) {
      aces++;
    }
  });

  // Aces drop from 11 to 1 one at a time while the hand is over 21
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }

  return { total: total, soft: aces > 0, isBust: total > 21 };
}

/** The dealer hits until 17 and stands on every 17, including soft 17 */
export function dealerShouldHit(cards: Card[]): boolean {
  return handValue(cards).total < 17;
}


/**
 * A shoe of several decks. It is shuffled again by the game once `needsShuffle` is true.
 */
export class Shoe {
  private cards: Card[] = [];
  private index = 0;
  private readonly isFixed: boolean;

  /**
   * @param fixedCards if given, cards are dealt in exactly this order and the shoe never reshuffles (for tests)
   */
  constructor(readonly decks: number = 6, private readonly random: () => number = Math.random, fixedCards?: Card[]) {
    this.isFixed = fixedCards !== undefined;

    if (fixedCards) {
      this.cards = [...fixedCards];
    }
    else {
      this.shuffle();
    }
  }

  get remaining(): number {
    return this.cards.length - this.index;
  }

  get size(): number {
    return this.decks * 52;
  }

  /** True once a quarter of the shoe is left */
  get needsShuffle(): boolean {
    return !this.isFixed && this.remaining < this.size * 0.25;
  }

  shuffle() {
    this.cards = [];
    this.index = 0;

    for (let d = 0; d < this.decks; d++) {
      for (let suit = 0; suit < 4; suit++) {
        for (let rank = 1; rank <= 13; rank++) {
          this.cards.push({ rank: rank, suit: suit });
        }
      }
    }

    for (let i = this.cards.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      const swap = this.cards[i];

      this.cards[i] = this.cards[j];
      this.cards[j] = swap;
    }
  }

  draw(): Card {
    if (this.index >= this.cards.length) {
      if (this.isFixed) {
        throw new Error('The test shoe ran out of cards');
      }

      this.shuffle();
    }

    return this.cards[this.index++];
  }
}


export type PlayerHand = {
  cards: Card[],

  /** Chips on this hand, including a double down */
  bet: number,
  doubled: boolean,
  finished: boolean,
  fromSplit: boolean,
};

export type Outcome = 'blackjack' | 'win' | 'push' | 'lose' | 'bust';

export type HandResult = {
  outcome: Outcome,

  /** Chips handed back to the player, including the bet itself (0 for a loss) */
  payout: number,

  /** Payout minus everything staked on the hand, negative for a loss */
  net: number,
};

export type RoundPhase = 'player' | 'dealer' | 'done';


/**
 * One round of blackjack against a dealer who stands on 17. Rules: blackjack pays 3 to 2, double down on any two cards,
 * one split (a pair or two ten-value cards), split aces get one card each, no insurance, no surrender.
 * Chips are handled by the caller: take the bet when the round starts and the extra stake when doubling or splitting,
 * then hand back `payout` from `settle()`.
 */
export class BlackjackRound {
  readonly dealer: Card[] = [];
  readonly hands: PlayerHand[] = [];
  private readonly originalBet: number;

  /** Index of the hand being played */
  active = 0;
  phase: RoundPhase = 'player';

  /** Deals two cards each. If anyone has blackjack the round is over straight away. */
  constructor(private readonly shoe: Shoe, bet: number) {
    this.originalBet = bet;

    const hand: PlayerHand = { cards: [], bet: bet, doubled: false, finished: false, fromSplit: false };

    this.hands.push(hand);

    hand.cards.push(shoe.draw());
    this.dealer.push(shoe.draw());
    hand.cards.push(shoe.draw());
    this.dealer.push(shoe.draw());

    if (this.isNatural(hand) || this.dealerHasBlackjack) {
      hand.finished = true;
      this.phase = 'done';
    }
  }

  get activeHand(): PlayerHand {
    return this.hands[this.active];
  }

  get dealerHasBlackjack(): boolean {
    return this.dealer.length === 2 && handValue(this.dealer).total === 21;
  }

  /** Chips on the table across every hand */
  get totalStaked(): number {
    return this.hands.reduce((sum, hand) => sum + hand.bet, 0);
  }

  isNatural(hand: PlayerHand): boolean {
    return !hand.fromSplit && hand.cards.length === 2 && handValue(hand.cards).total === 21;
  }

  canHit(): boolean {
    return this.phase === 'player' && !this.activeHand.finished;
  }

  canStand(): boolean {
    return this.canHit();
  }

  canDouble(chips: number): boolean {
    return this.canHit() && this.activeHand.cards.length === 2 && chips >= this.activeHand.bet;
  }

  canSplit(chips: number): boolean {
    const hand = this.activeHand;

    return this.canHit() && this.hands.length === 1 && hand.cards.length === 2 && cardValue(hand.cards[0].rank) === cardValue(hand.cards[1].rank) && chips >= hand.bet;
  }

  /** Takes a card for the active hand. Going over 21 or reaching 21 ends the hand. */
  hit(): Card {
    if (!this.canHit()) {
      throw new Error('Cannot hit now');
    }

    const hand = this.activeHand;
    const card = this.shoe.draw();

    hand.cards.push(card);

    if (handValue(hand.cards).total >= 21) {
      hand.finished = true;
    }

    this.moveOn();

    return card;
  }

  stand() {
    if (!this.canStand()) {
      throw new Error('Cannot stand now');
    }

    this.activeHand.finished = true;
    this.moveOn();
  }

  /**
   * Doubles the bet on the active hand, takes exactly one card and stands
   * @returns the extra chips the player has to put down
   */
  double(): { extra: number, card: Card } {
    if (!this.canHit() || this.activeHand.cards.length !== 2) {
      throw new Error('Cannot double now');
    }

    const hand = this.activeHand;
    const extra = hand.bet;

    hand.bet += extra;
    hand.doubled = true;

    const card = this.shoe.draw();

    hand.cards.push(card);
    hand.finished = true;

    this.moveOn();

    return { extra: extra, card: card };
  }

  /**
   * Splits a pair into two hands, each with its own bet and a second card. Aces get one card each and stand.
   * @returns the extra chips the player has to put down and the two new cards (first hand, second hand)
   */
  split(): { extra: number, cards: [Card, Card] } {
    if (!this.canSplit(Number.MAX_SAFE_INTEGER)) {
      throw new Error('Cannot split now');
    }

    const first = this.hands[0];
    const isAces = first.cards[0].rank === 1;
    const second: PlayerHand = { cards: [first.cards.pop() as Card], bet: this.originalBet, doubled: false, finished: false, fromSplit: true };

    first.fromSplit = true;
    this.hands.push(second);

    const cardA = this.shoe.draw();
    const cardB = this.shoe.draw();

    first.cards.push(cardA);
    second.cards.push(cardB);

    if (isAces) {
      first.finished = true;
      second.finished = true;
    }

    this.active = 0;
    this.moveOn();

    return { extra: this.originalBet, cards: [cardA, cardB] };
  }

  /** The dealer plays out their hand. Returns the cards drawn (none if the dealer does not need to play). */
  dealerPlay(): Card[] {
    const drawn: Card[] = [];

    if (this.phase !== 'dealer') {
      return drawn;
    }

    while (dealerShouldHit(this.dealer)) {
      const card = this.shoe.draw();

      this.dealer.push(card);
      drawn.push(card);
    }

    this.phase = 'done';

    return drawn;
  }

  /** The result of every hand. Only available when the round is over. */
  settle(): HandResult[] {
    if (this.phase !== 'done') {
      throw new Error('The round is not over');
    }

    const dealer = handValue(this.dealer);
    const dealerBlackjack = this.dealerHasBlackjack;

    return this.hands.map((hand) => {
      const value = handValue(hand.cards);
      let outcome: Outcome;
      let payout = 0;

      if (value.isBust) {
        outcome = 'bust';
      }
      else if (this.isNatural(hand)) {
        outcome = dealerBlackjack ? 'push' : 'blackjack';
        payout = dealerBlackjack ? hand.bet : hand.bet * 2.5;
      }
      else if (dealerBlackjack) {
        outcome = 'lose';
      }
      else if (dealer.isBust || value.total > dealer.total) {
        outcome = 'win';
        payout = hand.bet * 2;
      }
      else if (value.total === dealer.total) {
        outcome = 'push';
        payout = hand.bet;
      }
      else {
        outcome = 'lose';
      }

      return { outcome: outcome, payout: payout, net: payout - hand.bet };
    });
  }

  /** After a hand ends: go to the next hand that still needs playing, or to the dealer */
  private moveOn() {
    for (let i = 0; i < this.hands.length; i++) {
      // A hand that already reached 21 does not need any decisions
      if (!this.hands[i].finished && handValue(this.hands[i].cards).total >= 21) {
        this.hands[i].finished = true;
      }
    }

    const next = this.hands.findIndex((hand) => !hand.finished);

    if (next >= 0) {
      this.active = next;

      return;
    }

    // Every hand is done. The dealer only plays if some hand could still win.
    const someLive = this.hands.some((hand) => !handValue(hand.cards).isBust && !this.isNatural(hand));

    this.phase = someLive ? 'dealer' : 'done';
  }
}
