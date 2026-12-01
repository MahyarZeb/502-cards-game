import { Card } from './deck';
import { GameState, checkValidMove } from './gameEngine';

export type BotMove =
  | { action: 'play'; card: Card }
  | { action: 'draw' };

const isSevenHearts = (card: Card) => card.value === '7' && card.suit === 'hearts';

export function getBotMove(state: GameState, botIndex: number): BotMove {
  const botHand = state.botHands[botIndex] ?? [];

  // A pending 2 / A / 8 penalty: counter with a matching card or accept it.
  // (Jacks and 7♥ can never cancel a penalty; checkValidMove enforces this.)
  if (state.pendingPenalty) {
    const penaltyCard = botHand.find(
      (card) => checkValidMove(state, card) && !isSevenHearts(card) && card.value !== 'J',
    );
    return penaltyCard ? { action: 'play', card: penaltyCard } : { action: 'draw' };
  }

  const specialCard =
    botHand.find((card) => card.value === 'A' && card.suit === 'spades') ??
    botHand.find((card) => card.value === '2') ??
    botHand.find((card) => card.value === '8');
  if (specialCard && checkValidMove(state, specialCard)) {
    return { action: 'play', card: specialCard };
  }

  // Keep 7♥ unless the hand is small, because ending the round with many
  // cards in hand scores them against the bot.
  const validCards = botHand.filter(
    (card) =>
      checkValidMove(state, card) &&
      (!isSevenHearts(card) || botHand.length <= 3),
  );
  if (validCards.length === 0) return { action: 'draw' };

  validCards.sort(
    (first, second) =>
      cardPriority(second, botHand.length) - cardPriority(first, botHand.length),
  );
  return { action: 'play', card: validCards[0] };
}

function cardPriority(card: Card, handSize: number): number {
  if (isSevenHearts(card)) return handSize <= 3 ? 500 : 10;
  if (card.value === 'A' && card.suit === 'spades') return 400;
  if (card.value === '2') return 300;
  if (card.value === '8') return 200;
  if (card.value === 'J') return 100;
  if (card.value === 'A') return 80;
  if (card.value === '10' || card.value === 'Q' || card.value === 'K') return 60;
  return 30;
}

export function getMostCommonSuit(hand: readonly Card[]): Card['suit'] {
  const suitCounts: Record<Card['suit'], number> = {
    hearts: 0,
    diamonds: 0,
    clubs: 0,
    spades: 0,
  };

  hand.forEach((card) => {
    suitCounts[card.suit] += 1;
  });

  return (Object.keys(suitCounts) as Card['suit'][]).reduce(
    (best, suit) => (suitCounts[suit] > suitCounts[best] ? suit : best),
    'hearts',
  );
}
