import { Card, createDeck, shuffleDeck } from './deck';

export type PendingPenalty = 'draw2' | 'draw5' | 'skip' | null;
export type PlayerRef = 'player' | number;

export interface GameState {
  playerHand: Card[];
  botHands: Card[][];
  botCount: number;
  playerEliminated: boolean;
  botEliminated: boolean[];
  eliminatedPlayers: string[];
  discardPile: Card[];
  /** Single shared draw pile used by every player. */
  drawPile: Card[];
  currentTurn: PlayerRef;
  pendingPenalty: PendingPenalty;
  penaltyAmount: number;
  namedSuit: string | null;
  roundWinner: string | null;
  /** Incremented on every play/draw so the UI can react to same-player turns. */
  turnCounter: number;
  /** Set (to 'player' or 'Bot N') when an 8 auto-skipped a player this action. */
  lastAutoSkip?: string;
}

export interface RoundEliminationResult {
  playerEliminated: boolean;
  botEliminated: boolean[];
  eliminatedPlayers: string[];
  remainingPlayers: number;
  gameWinner: string | null;
}

/** Cards that may not be flipped as the neutral start card. */
function isForbiddenStartCard(card: Card): boolean {
  return (
    card.value === '2' ||
    card.value === 'J' ||
    card.value === '8' ||
    (card.value === 'A' && card.suit === 'spades') ||
    (card.value === '7' && card.suit === 'hearts')
  );
}

function refName(ref: PlayerRef): string {
  return ref === 'player' ? 'player' : `Bot ${ref + 1}`;
}

/**
 * Takes `amount` cards from the shared draw pile. If the pile is too small,
 * the discard pile (minus its top card) is shuffled into the draw pile first.
 */
function takeCards(
  drawPile: Card[],
  discardPile: Card[],
  amount: number,
): { cards: Card[]; drawPile: Card[]; discardPile: Card[] } {
  let pile = [...drawPile];
  let discard = discardPile;
  if (pile.length < amount && discard.length > 1) {
    const top = discard[discard.length - 1];
    pile = [...pile, ...shuffleDeck(discard.slice(0, -1))];
    discard = [top];
  }
  const cards = pile.slice(0, amount);
  return { cards, drawPile: pile.slice(cards.length), discardPile: discard };
}

export function startGame(botCount = 2, previousState?: GameState): GameState {
  const deck = shuffleDeck(createDeck());

  const activeBots = Array.from({ length: botCount }).map((_, i) =>
    previousState ? !previousState.botEliminated[i] : true,
  );
  const isPlayerActive = previousState ? !previousState.playerEliminated : true;

  const playerHand = isPlayerActive ? deck.slice(0, 7) : [];
  let currentIndex = isPlayerActive ? 7 : 0;

  const botHands = activeBots.map((isActive) => {
    if (!isActive) return [];
    const hand = deck.slice(currentIndex, currentIndex + 7);
    currentIndex += 7;
    return hand;
  });

  const remaining = deck.slice(currentIndex);
  let startIndex = remaining.findIndex((card) => !isForbiddenStartCard(card));
  if (startIndex < 0) startIndex = 0;
  const startCard = remaining[startIndex];
  const drawPile = remaining.filter((_, i) => i !== startIndex);

  const firstTurn: PlayerRef = isPlayerActive ? 'player' : Math.max(0, activeBots.indexOf(true));

  return {
    playerHand,
    botHands,
    botCount,
    playerEliminated: previousState ? previousState.playerEliminated : false,
    botEliminated: previousState
      ? [...previousState.botEliminated]
      : Array.from({ length: botCount }, () => false),
    eliminatedPlayers: previousState ? [...previousState.eliminatedPlayers] : [],
    discardPile: [startCard],
    drawPile,
    currentTurn: firstTurn,
    pendingPenalty: null,
    penaltyAmount: 0,
    namedSuit: null,
    roundWinner: null,
    turnCounter: previousState ? previousState.turnCounter + 1 : 0,
    lastAutoSkip: undefined,
  };
}

export function startNewRound(previous: GameState): GameState {
  return startGame(previous.botCount, previous);
}

/**
 * Applies elimination after a round. `scores` must already include this
 * round's points. The round winner is never eliminated. If every candidate
 * would be eliminated, the lowest-scoring one is spared.
 */
export function evaluateRoundEnd(
  scores: Record<string, number>,
  botCount: number,
  playerName: string,
  roundWinner: string | null,
  previousEliminations: { playerEliminated: boolean; botEliminated: boolean[] },
): RoundEliminationResult {
  type Entry = { name: string; kind: 'player' | number };

  const active: Entry[] = [];
  if (!previousEliminations.playerEliminated) {
    active.push({ name: playerName, kind: 'player' });
  }
  for (let i = 0; i < botCount; i += 1) {
    if (!previousEliminations.botEliminated[i]) {
      active.push({ name: `Bot ${i + 1}`, kind: i });
    }
  }

  const isWinner = (entry: Entry) =>
    entry.name === roundWinner || (entry.kind === 'player' && roundWinner === 'Player');
  const scoreOf = (entry: Entry) => scores[entry.name] ?? 0;

  // Every active non-winner at or above 502 crosses the line this round.
  const crossed = active.filter((entry) => !isWinner(entry) && scoreOf(entry) >= 502);

  // If this would eliminate everybody, the lowest score survives.
  let eliminatedNow = crossed;
  if (crossed.length > 0 && crossed.length === active.length) {
    const lowest = [...crossed].sort((a, b) => scoreOf(a) - scoreOf(b))[0];
    eliminatedNow = crossed.filter((entry) => entry !== lowest);
  }

  const playerEliminated =
    previousEliminations.playerEliminated || eliminatedNow.some((e) => e.kind === 'player');
  const botEliminated = Array.from(
    { length: botCount },
    (_, i) => previousEliminations.botEliminated[i] || eliminatedNow.some((e) => e.kind === i),
  );

  // Highest score is eliminated first (gets the worst placement).
  const newlyEliminatedNames = [...eliminatedNow]
    .sort((a, b) => scoreOf(b) - scoreOf(a))
    .map((e) => e.name);

  const eliminatedPlayers: string[] = [
    ...(previousEliminations.playerEliminated ? [playerName] : []),
    ...previousEliminations.botEliminated
      .map((eliminated, i) => (eliminated ? `Bot ${i + 1}` : null))
      .filter((name): name is string => name !== null),
    ...newlyEliminatedNames,
  ];

  const remaining = active.filter((entry) => !eliminatedNow.includes(entry));
  const gameWinner = remaining.length === 1 ? remaining[0].name : null;

  return {
    playerEliminated,
    botEliminated,
    eliminatedPlayers,
    remainingPlayers: remaining.length,
    gameWinner,
  };
}

export function checkValidMove(state: GameState, card: Card): boolean {
  if (state.roundWinner) return false;

  if (state.pendingPenalty) {
    if (state.pendingPenalty === 'draw2') return card.value === '2';
    if (state.pendingPenalty === 'draw5') return card.value === 'A';
    if (state.pendingPenalty === 'skip') return card.value === '8';
  }

  if (state.namedSuit) {
    return (
      card.suit === state.namedSuit ||
      card.value === 'J' ||
      (card.value === '7' && card.suit === 'hearts')
    );
  }

  if (card.value === 'J') return true;
  if (card.value === '7' && card.suit === 'hearts') return true;

  const topCard = state.discardPile[state.discardPile.length - 1];
  if (!topCard) return true;

  return card.suit === topCard.suit || card.value === topCard.value;
}

export function nextTurn(
  currentTurn: PlayerRef,
  botCount: number,
  playerEliminated = false,
  botEliminated: boolean[] = [],
): PlayerRef {
  let candidate: PlayerRef =
    currentTurn === 'player'
      ? 0
      : currentTurn >= botCount - 1
      ? 'player'
      : currentTurn + 1;

  for (let index = 0; index <= botCount; index += 1) {
    if (candidate === 'player') {
      if (!playerEliminated) return candidate;
      candidate = 0;
      continue;
    }
    if (!botEliminated[candidate]) return candidate;
    candidate = candidate >= botCount - 1 ? 'player' : candidate + 1;
  }

  return playerEliminated ? 0 : 'player';
}

export function playCard(state: GameState, player: PlayerRef, card: Card): GameState {
  if (state.roundWinner) return state;
  if (player !== state.currentTurn) return state;

  const hand = player === 'player' ? state.playerHand : state.botHands[player];
  if (!hand?.some((c) => c.id === card.id)) return state;
  if (!checkValidMove(state, card)) return state;

  let updatedPlayerHand =
    player === 'player' ? hand.filter((c) => c.id !== card.id) : state.playerHand;
  let updatedBotHands = state.botHands.map((botHand, i) =>
    i === player ? botHand.filter((c) => c.id !== card.id) : botHand,
  );

  const isSevenHearts = card.suit === 'hearts' && card.value === '7';

  let pendingPenalty: PendingPenalty = null;
  let penaltyAmount = 0;
  const namedSuit: string | null = null; // Jack: the UI / bot chooses the suit afterwards

  if (card.value === '2') {
    pendingPenalty = 'draw2';
    penaltyAmount = state.pendingPenalty === 'draw2' ? state.penaltyAmount + 2 : 2;
  } else if (card.value === 'A' && card.suit === 'spades') {
    pendingPenalty = 'draw5';
    penaltyAmount = 5;
  } else if (card.value === 'A' && state.pendingPenalty === 'draw5') {
    pendingPenalty = 'draw5';
    penaltyAmount = 5; // flat, does not grow
  } else if (card.value === '8') {
    pendingPenalty = 'skip';
    penaltyAmount = 0;
  }

  const remainingHand = player === 'player' ? updatedPlayerHand : updatedBotHands[player];
  const roundWinner =
    isSevenHearts || remainingHand.length === 0
      ? player === 'player'
        ? 'Player'
        : `Bot ${player + 1}`
      : null;

  let next = nextTurn(player, state.botCount, state.playerEliminated, state.botEliminated);
  let drawPile = state.drawPile;
  let discardPile = [...state.discardPile, card];
  let lastAutoSkip: string | undefined;

  if (roundWinner) {
    // Last card was a 2 / A: the next player still draws the penalty before scoring.
    if ((pendingPenalty === 'draw2' || pendingPenalty === 'draw5') && penaltyAmount > 0) {
      const taken = takeCards(drawPile, discardPile, penaltyAmount);
      drawPile = taken.drawPile;
      discardPile = taken.discardPile;
      if (next === 'player') {
        updatedPlayerHand = [...updatedPlayerHand, ...taken.cards];
      } else {
        updatedBotHands = updatedBotHands.map((botHand, i) =>
          i === next ? [...botHand, ...taken.cards] : botHand,
        );
      }
    }
  } else if (pendingPenalty === 'skip') {
    const nextHand = next === 'player' ? updatedPlayerHand : updatedBotHands[next];
    if (!nextHand.some((c) => c.value === '8')) {
      lastAutoSkip = refName(next);
      next = nextTurn(next, state.botCount, state.playerEliminated, state.botEliminated);
      pendingPenalty = null;
    }
  }

  return {
    ...state,
    playerHand: updatedPlayerHand,
    botHands: updatedBotHands,
    discardPile,
    drawPile,
    currentTurn: roundWinner ? player : next,
    pendingPenalty: roundWinner ? null : pendingPenalty,
    penaltyAmount: roundWinner ? 0 : penaltyAmount,
    namedSuit: roundWinner ? null : namedSuit,
    roundWinner,
    turnCounter: state.turnCounter + 1,
    lastAutoSkip,
  };
}

/** Number of cards the current player would draw right now. */
export function getDrawAmount(state: GameState): number {
  const requested = state.pendingPenalty ? state.penaltyAmount : 1;
  const available = state.drawPile.length + Math.max(0, state.discardPile.length - 1);
  return Math.min(requested, available);
}

export function drawCard(state: GameState, player: PlayerRef, amount?: number): GameState {
  if (state.roundWinner || player !== state.currentTurn) return state;

  const requested = amount ?? getDrawAmount(state);
  const taken = takeCards(state.drawPile, state.discardPile, requested);

  const updatedPlayerHand =
    player === 'player' ? [...state.playerHand, ...taken.cards] : state.playerHand;
  const updatedBotHands = state.botHands.map((botHand, i) =>
    i === player ? [...botHand, ...taken.cards] : botHand,
  );

  const next = nextTurn(player, state.botCount, state.playerEliminated, state.botEliminated);

  return {
    ...state,
    playerHand: updatedPlayerHand,
    botHands: updatedBotHands,
    drawPile: taken.drawPile,
    discardPile: taken.discardPile,
    currentTurn: next,
    pendingPenalty: null,
    penaltyAmount: 0,
    // namedSuit intentionally persists: only a played card clears a Jack demand.
    turnCounter: state.turnCounter + 1,
    lastAutoSkip: undefined,
  };
}
