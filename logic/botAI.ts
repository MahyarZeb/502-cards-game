import { Card } from './deck';
import { GameState, checkValidMove } from './gameEngine';

export type BotMove =
  | { action: 'play'; card: Card }
  | { action: 'draw' };

export function getBotMove(state: GameState, botIndex: number): BotMove {
  const botHand = state.botHands[botIndex] ?? [];

  if (state.pendingPenalty) {
    const penaltyCard = botHand.find((card) => {
      if (state.pendingPenalty === 'draw2') return card.value === '2';
      if (state.pendingPenalty === 'draw5') {
        return card.value === 'A';
      }
      return card.value === '8';
    });
    return penaltyCard
      ? { action: 'play', card: penaltyCard }
      : { action: 'draw' };
  }

  if (state.namedSuit) {
    const demandedCard =
      botHand.find(
        (card) =>
          card.suit === state.namedSuit ||
          card.value === 'J' ||
          (card.value === '7' && card.suit === 'hearts'),
      );
    return demandedCard
      ? { action: 'play', card: demandedCard }
      : { action: 'draw' };
  }

  const specialCard =
    botHand.find(
      (card) => card.value === 'A' && card.suit === 'spades',
    ) ??
    botHand.find((card) => card.value === '2') ??
    botHand.find((card) => card.value === '8');
  if (specialCard && checkValidMove(state, specialCard)) {
    return { action: 'play', card: specialCard };
  }

  const sevenHearts = botHand.find(
    (card) => card.value === '7' && card.suit === 'hearts',
  );
  if (sevenHearts && botHand.length <= 3) {
    return { action: 'play', card: sevenHearts };
  }

  const validCards = botHand.filter((card) => checkValidMove(state, card));
  if (validCards.length === 0) return { action: 'draw' };

  validCards.sort((first, second) => cardPriority(second) - cardPriority(first));
  return { action: 'play', card: validCards[0] };
}

function cardPriority(card: Card): number {
  if (card.value === 'A' && card.suit === 'spades') return 400;
  if (card.value === '2') return 300;
  if (card.value === '8') return 200;
  if (card.value === 'J') return 100;
  if (card.value === 'A') return 80;
  if (card.value === '10' || card.value === 'Q' || card.value === 'K') return 60;
  if (card.value === '7' && card.suit === 'hearts') return 500;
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
    (best, suit) =>
      suitCounts[suit] > suitCounts[best] ? suit : best,
    'hearts',
  );
}
