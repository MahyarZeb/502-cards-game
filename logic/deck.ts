export type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades';
export type CardValue =
  | '2' | '3' | '4' | '5' | '6' | '7' | '8'
  | '9' | '10' | 'J' | 'Q' | 'K' | 'A';

export interface Card {
  suit: Suit;
  value: CardValue;
  id: string;
}

const SUITS: Suit[] = ['hearts', 'diamonds', 'clubs', 'spades'];
const VALUES: CardValue[] = [
  '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A',
];

export function createDeck(): Card[] {
  return SUITS.flatMap((suit) =>
    VALUES.map((value) => ({
      suit,
      value,
      id: `${suit}-${value}`,
    })),
  );
}

export function shuffleDeck(deck: readonly Card[]): Card[] {
  const shuffled = [...deck];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [
      shuffled[randomIndex],
      shuffled[index],
    ];
  }
  return shuffled;
}

export function getCardPoints(card: Card): number {
  if (
    (card.suit === 'hearts' && card.value === '7') ||
    (card.suit === 'spades' && card.value === 'A')
  ) {
    return 100;
  }
  if (card.value === '2' || card.value === '8' || card.value === 'J') {
    return 30;
  }
  if (card.value === 'A') {
    return 20;
  }
  if (card.value === '10' || card.value === 'Q' || card.value === 'K') {
    return 10;
  }
  return 5;
}

export function getSuitSymbol(suit: string): string {
  switch (suit) {
    case 'hearts':
      return '\u2665';
    case 'diamonds':
      return '\u2666';
    case 'clubs':
      return '\u2663';
    case 'spades':
      return '\u2660';
    default:
      return suit;
  }
}
