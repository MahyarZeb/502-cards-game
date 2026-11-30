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
  drawPile: Card[];
  drawPiles: Record<string, Card[]>;
  currentTurn: PlayerRef;
  pendingPenalty: PendingPenalty;
  penaltyAmount: number;
  namedSuit: string | null;
  roundWinner: string | null;
}

export interface RoundEliminationResult {
  playerEliminated: boolean;
  botEliminated: boolean[];
  eliminatedPlayers: string[];
  remainingPlayers: number;
  gameWinner: string | null;
}

export function startGame(botCount = 2, previousState?: GameState): GameState {
  const deck = shuffleDeck(createDeck());
  
  const activeBots = Array.from({ length: botCount }).map((_, i) => 
    previousState ? !previousState.botEliminated[i] : true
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

  let neutralIndex = currentIndex;
  // Neutral start: No 2s, Jacks, Aces, 8s, or 7H
  while (
    neutralIndex < deck.length &&
    (
      deck[neutralIndex].value === 'J' ||
      deck[neutralIndex].value === '2' ||
      deck[neutralIndex].value === '8' ||
      deck[neutralIndex].value === 'A' ||
      (deck[neutralIndex].value === '7' && deck[neutralIndex].suit === 'hearts')
    )
  ) {
    neutralIndex += 1;
  }

  const topCard = deck[neutralIndex];
  const discardPile = topCard ? [topCard] : [];
  
  const usedIds = new Set([
    ...playerHand.map((c) => c.id),
    ...botHands.flatMap((h) => h.map((c) => c.id)),
    ...(topCard ? [topCard.id] : []),
  ]);
  let firstTurn: PlayerRef = isPlayerActive ? 'player' : activeBots.findIndex(b => b);

  const createDrawPile = (owner: string): Card[] =>
    shuffleDeck(createDeck()).slice(0, 37).map((card, index) => ({
      ...card,
      id: `${owner}-draw-${index}-${card.id}`,
    }));

  const drawPiles: Record<string, Card[]> = {};
  if (isPlayerActive) {
    drawPiles.player = createDrawPile('player');
  }
  for (let index = 0; index < botCount; index += 1) {
    if (activeBots[index]) {
      drawPiles[`Bot ${index + 1}`] = createDrawPile(`Bot-${index + 1}`);
    }
  }
  const firstPlayerKey = firstTurn === 'player' ? 'player' : `Bot ${firstTurn + 1}`;
  const drawPile = drawPiles[firstPlayerKey];

  return {
    playerHand,
    botHands,
    botCount,
    playerEliminated: previousState ? previousState.playerEliminated : false,
    botEliminated: previousState ? [...previousState.botEliminated] : Array.from({ length: botCount }, () => false),
    eliminatedPlayers: previousState ? [...previousState.eliminatedPlayers] : [],
    discardPile,
    drawPile,
    drawPiles,
    currentTurn: firstTurn,
    pendingPenalty: null,
    penaltyAmount: 0,
    namedSuit: null,
    roundWinner: null,
  };
}

export function startNewRound(previous: GameState): GameState {
  return startGame(previous.botCount, previous);
}

export function evaluateRoundEnd(
  scores: Record<string, number>,
  botCount: number,
  playerName: string,
  roundWinner: string | null,
  previousEliminations: { playerEliminated: boolean; botEliminated: boolean[] }
): RoundEliminationResult {
  const isPlayerWinner = roundWinner === playerName || roundWinner === 'Player';
  
  const playerEliminated =
    previousEliminations.playerEliminated ||
    (isPlayerWinner && (scores[playerName] ?? 0) >= 502);

  const botEliminated = Array.from({ length: botCount }, (_, index) => {
    const name = `Bot ${index + 1}`;
    const isBotWinner = roundWinner === name;
    return (
      previousEliminations.botEliminated[index] ||
      (isBotWinner && (scores[name] ?? 0) >= 502)
    );
  });

  const eliminatedPlayers: string[] = [
    ...(previousEliminations.playerEliminated ? [playerName] : []),
    ...previousEliminations.botEliminated
      .map((eliminated, index) => (eliminated ? `Bot ${index + 1}` : null))
      .filter((name): name is string => name !== null),
  ];

  if (playerEliminated && !previousEliminations.playerEliminated) {
    eliminatedPlayers.push(playerName);
  }
  botEliminated.forEach((eliminated, index) => {
    if (eliminated && !previousEliminations.botEliminated[index]) {
      eliminatedPlayers.push(`Bot ${index + 1}`);
    }
  });

  const remainingPlayers =
    (playerEliminated ? 0 : 1) +
    botEliminated.filter((eliminated) => !eliminated).length;

  let gameWinner: string | null = null;
  
  if (remainingPlayers === 1) {
    if (!playerEliminated) {
      gameWinner = playerName;
    } else {
      const activeBotIndex = botEliminated.findIndex((eliminated) => !eliminated);
      if (activeBotIndex >= 0) gameWinner = `Bot ${activeBotIndex + 1}`;
    }
  } else if (remainingPlayers === 0) {
    const candidates: Array<{ name: string; score: number }> = [];
    if (!previousEliminations.playerEliminated) {
      candidates.push({ name: playerName, score: scores[playerName] ?? 0 });
    }
    botEliminated.forEach((eliminated, index) => {
      if (!eliminated && !previousEliminations.botEliminated[index]) {
        candidates.push({ name: `Bot ${index + 1}`, score: scores[`Bot ${index + 1}`] ?? 0 });
      }
    });

    if (candidates.length > 0) {
      candidates.sort((a, b) => a.score - b.score);
      gameWinner = candidates[0].name;
    }
  }

  return {
    playerEliminated,
    botEliminated,
    eliminatedPlayers,
    remainingPlayers,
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
  botEliminated: boolean[] = []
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

  const updatedPlayerHand = player === 'player' ? hand.filter((c) => c.id !== card.id) : state.playerHand;
  const updatedBotHands = state.botHands.map((botHand, i) => 
    i === player ? botHand.filter((c) => c.id !== card.id) : botHand
  );

  const isSevenHearts = card.suit === 'hearts' && card.value === '7';
  
  let pendingPenalty: PendingPenalty = null;
  let penaltyAmount = 0;
  let namedSuit = null;

  if (card.value === '2') {
    pendingPenalty = 'draw2';
    penaltyAmount = state.pendingPenalty === 'draw2' ? state.penaltyAmount + 2 : 2;
  } else if (card.value === 'A' && card.suit === 'spades') {
    pendingPenalty = 'draw5';
    penaltyAmount = 5;
  } else if (card.value === 'A' && state.pendingPenalty === 'draw5') {
    pendingPenalty = 'draw5';
    penaltyAmount = 5; // Does not grow
  } else if (card.value === '8') {
    pendingPenalty = 'skip';
    penaltyAmount = 0;
  } else if (card.value === 'J') {
    namedSuit = null; 
  }

  const remainingHand = player === 'player' ? updatedPlayerHand : updatedBotHands[player];
  const isHandEmpty = remainingHand.length === 0;
  
  // Round ends immediately if 7H is played or hand is empty.
  // Note: If final card is 2 or A♠, the next player still draws the penalty (handled in UI before scoring)
  const roundWinner = (isSevenHearts || isHandEmpty)
    ? (player === 'player' ? 'Player' : `Bot ${player + 1}`) 
    : null;

  let next = nextTurn(player, state.botCount, state.playerEliminated, state.botEliminated);

  if (pendingPenalty === 'skip' && !roundWinner) {
    const nextHand = next === 'player' ? updatedPlayerHand : updatedBotHands[next];
    if (!nextHand.some((c) => c.value === '8')) {
      next = nextTurn(next, state.botCount, state.playerEliminated, state.botEliminated);
      pendingPenalty = null;
    }
  }

  return {
    ...state,
    playerHand: updatedPlayerHand,
    botHands: updatedBotHands,
    discardPile: [...state.discardPile, card],
    currentTurn: roundWinner ? player : next,
    pendingPenalty: roundWinner ? null : pendingPenalty,
    penaltyAmount: roundWinner ? 0 : penaltyAmount,
    namedSuit: roundWinner ? null : namedSuit,
    roundWinner,
  };
}

export function getDrawAmount(state: GameState): number {
  const owner = state.currentTurn === 'player' ? 'player' : `Bot ${state.currentTurn + 1}`;
  const ownerPile = state.drawPiles?.[owner] ?? state.drawPile;
  const requestedAmount = state.pendingPenalty ? state.penaltyAmount : 1;
  return Math.min(requestedAmount, ownerPile.length);
}

export function drawCard(state: GameState, player: PlayerRef): GameState {
  const owner = player === 'player' ? 'player' : `Bot ${player + 1}`;
  const ownerPile = state.drawPiles?.[owner] ?? state.drawPile;
  if (state.roundWinner || player !== state.currentTurn || ownerPile.length === 0) return state;

  const drawAmount = getDrawAmount(state);
  const cardsToDraw = ownerPile.slice(0, drawAmount);
  const remainingOwnerPile = ownerPile.slice(cardsToDraw.length);
  const drawPiles = { ...(state.drawPiles ?? {}), [owner]: remainingOwnerPile };

  const updatedPlayerHand = player === 'player' ? [...state.playerHand, ...cardsToDraw] : state.playerHand;
  const updatedBotHands = state.botHands.map((botHand, i) => 
    i === player ? [...botHand, ...cardsToDraw] : botHand
  );

  const next = nextTurn(player, state.botCount, state.playerEliminated, state.botEliminated);
  const nextOwner = next === 'player' ? 'player' : `Bot ${next + 1}`;
  const nextDrawPile = drawPiles[nextOwner] ?? [];

  return {
    ...state,
    playerHand: updatedPlayerHand,
    botHands: updatedBotHands,
    drawPile: nextDrawPile,
    drawPiles,
    currentTurn: next,
    pendingPenalty: null,
    penaltyAmount: 0,
    namedSuit: null,
  };
}