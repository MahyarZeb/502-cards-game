import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import Card from '../components/Card';
import GameLog from '../components/GameLog';
import GameOverModal from '../components/GameOverModal';
import TurnToast from '../components/TurnToast';
import { getBotMove, getMostCommonSuit } from '../logic/botAI';
import {
  checkValidMove,
  drawCard,
  playCard,
  startGame,
  startNewRound,
  evaluateRoundEnd,
  getDrawAmount,
  type GameState,
} from '../logic/gameEngine';
import {
  getCardPoints,
  getSuitSymbol,
  type Card as CardType,
} from '../logic/deck';

const sumHand = (hand: CardType[]) =>
  hand.reduce((total, card) => total + getCardPoints(card), 0);

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Log text for a played card. `before` is the state before the card was played. */
function describePlay(name: string, card: CardType, before: GameState): string {
  let message = `${name} played ${card.value}${getSuitSymbol(card.suit)}`;
  if (card.value === '2') {
    const total = before.pendingPenalty === 'draw2' ? before.penaltyAmount + 2 : 2;
    message += ` - next player must draw ${total}`;
  } else if (card.value === 'A' && card.suit === 'spades') {
    message += ' - next player must draw 5';
  } else if (card.value === 'A' && before.pendingPenalty === 'draw5') {
    message += ' - penalty passed on';
  } else if (card.value === '8') {
    message += ' - skip pending';
  }
  return message;
}

/** Log text for a draw action. */
function describeDraw(name: string, before: GameState, amount: number): string {
  if (before.pendingPenalty === 'skip') {
    return name === 'You' ? 'You accepted the skip' : `${name} accepted the skip`;
  }
  if (amount === 0) return `${name} had no cards to draw`;
  return `${name} drew ${amount} ${amount === 1 ? 'card' : 'cards'}`;
}

export default function GameScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ name?: string; bots?: string }>();
  const rawName = params.name?.trim() ?? '';
  const playerName = rawName && !/^Bot\s*\d+$/i.test(rawName) ? rawName : 'Player';
  const botCount = Math.min(5, Math.max(1, Number(params.bots) || 2));
  const { width } = useWindowDimensions();
  const isLarge = width >= 768;
  const isPhone = width < 768;

  const createScores = (): Record<string, number> =>
    Object.fromEntries([
      [playerName, 0],
      ...Array.from({ length: botCount }, (_, i) => [`Bot ${i + 1}`, 0]),
    ]);

  const [game, setGame] = useState<GameState>(() => startGame(botCount));
  const [scores, setScores] = useState<Record<string, number>>(createScores);
  const [gameLogs, setGameLogs] = useState<string[]>(['--- Round Started ---']);
  const [isPlayerDrawing, setIsPlayerDrawing] = useState(false);
  const [pendingJackCard, setPendingJackCard] = useState<CardType | null>(null);
  const [roundPoints, setRoundPoints] = useState(0);
  const [gameWinner, setGameWinner] = useState<string | null>(null);
  const [turnAlert, setTurnAlert] = useState<string | null>(null);
  const statusScale = useSharedValue(1);
  const statusAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: statusScale.value }],
  }));
  const pulse = useSharedValue(1);
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const roundEvaluatedRef = useRef(false);
  const previousLogRef = useRef<string | null>(null);
  const lastSkipTurnRef = useRef(-1);
  const hasSavedRef = useRef(false);
  const drawTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Always points at the latest game state so timers never read stale values.
  const gameRef = useRef(game);
  gameRef.current = game;

  useEffect(() => {
    return () => {
      if (drawTimerRef.current) clearTimeout(drawTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const latest = gameLogs[gameLogs.length - 1];
    if (!latest || latest === previousLogRef.current) return;
    previousLogRef.current = latest;
    if (latest.includes('Round Started') || latest.includes('won the round')) return;
    setTurnAlert(latest);
    const timer = setTimeout(() => setTurnAlert(null), 1500);
    return () => clearTimeout(timer);
  }, [gameLogs]);

  // Log auto-skipped players (reported by the engine through lastAutoSkip).
  useEffect(() => {
    if (!game.lastAutoSkip || lastSkipTurnRef.current === game.turnCounter) return;
    lastSkipTurnRef.current = game.turnCounter;
    const who = game.lastAutoSkip === 'player' ? playerName : game.lastAutoSkip;
    setGameLogs((prev) => [...prev, `${who} was skipped (no 8)`]);
  }, [game.lastAutoSkip, game.turnCounter, playerName]);

  const topCard = game.discardPile[game.discardPile.length - 1] ?? null;
  const participantCount = botCount + 1;
  const getPlacement = (name: string) => {
    if (gameWinner === name) return 1;
    const eliminationIndex = game.eliminatedPlayers.indexOf(name);
    if (eliminationIndex < 0) return null;
    return participantCount - eliminationIndex;
  };
  const getPlacementLabel = (name: string) => {
    const place = getPlacement(name);
    if (!place) return '';
    const suffix = place === 1 ? 'st' : place === 2 ? 'nd' : place === 3 ? 'rd' : 'th';
    return `${place}${suffix} place`;
  };

  const canPlayerAct =
    game.currentTurn === 'player' &&
    !game.roundWinner &&
    !gameWinner &&
    !game.playerEliminated &&
    !isPlayerDrawing &&
    !pendingJackCard;
  const shouldPulse = canPlayerAct && Boolean(game.pendingPenalty || game.namedSuit);

  useEffect(() => {
    if (shouldPulse) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.1, { duration: 500 }),
          withTiming(1, { duration: 500 }),
        ),
        -1,
        false,
      );
    } else {
      pulse.value = withTiming(1, { duration: 150 });
    }
  }, [shouldPulse, pulse]);

  const statusText = useMemo(() => {
    if (gameWinner) return 'Game Over';
    if (game.roundWinner) return 'Round Over';
    if (pendingJackCard) return 'Choose a suit';
    if (isPlayerDrawing) return 'Drawing cards';
    const turn = game.currentTurn;
    const who = turn === 'player' ? 'Your turn' : `Bot ${turn + 1}'s turn`;
    let detail = '';
    if (game.pendingPenalty === 'draw2') detail = `Draw ${game.penaltyAmount} pending`;
    else if (game.pendingPenalty === 'draw5') detail = 'Draw 5 pending';
    else if (game.pendingPenalty === 'skip') detail = 'Skip pending';
    else if (game.namedSuit) {
      detail = `Demanded ${getSuitSymbol(game.namedSuit)}`;
    }
    return detail ? `${who} \u2014 ${detail}` : who;
  }, [game, isPlayerDrawing, gameWinner, pendingJackCard]);

  useEffect(() => {
    statusScale.value = withSequence(
      withSpring(1.06, { damping: 8, stiffness: 180 }),
      withSpring(1, { damping: 10, stiffness: 180 })
    );
  }, [statusText, statusScale]);

  // Bot loop: one move per bot turn. turnCounter makes it re-fire even when
  // the same bot gets the turn again (e.g. after an auto-skip).
  useEffect(() => {
    if (pendingJackCard || game.roundWinner || gameWinner || game.currentTurn === 'player') return;
    const botIndex = game.currentTurn;
    if (game.botEliminated[botIndex]) return;

    const timer = setTimeout(() => {
      const current = gameRef.current;
      if (current.roundWinner || current.currentTurn !== botIndex) return;

      const name = `Bot ${botIndex + 1}`;
      const move = getBotMove(current, botIndex);
      let next: GameState | null = null;
      let message = '';

      if (move.action === 'play') {
        const played = playCard(current, botIndex, move.card);
        if (played !== current) {
          next = played;
          message = describePlay(name, move.card, current);
          if (move.card.value === 'J' && !played.roundWinner) {
            const suit = getMostCommonSuit(
              current.botHands[botIndex].filter((c) => c.id !== move.card.id),
            );
            next = { ...played, namedSuit: suit };
            message += ` and demanded ${capitalize(suit)} ${getSuitSymbol(suit)}`;
          }
        }
      }

      if (!next) {
        const amount = getDrawAmount(current);
        message = describeDraw(name, current, amount);
        next = drawCard(current, botIndex, amount);
      }

      setGameLogs((prev) => [...prev, message]);
      setGame(next);
    }, 1500);
    return () => clearTimeout(timer);
  }, [game.currentTurn, game.turnCounter, game.roundWinner, gameWinner, pendingJackCard]);

  // Round end: score every hand, then apply eliminations.
  useEffect(() => {
    if (!game.roundWinner || roundEvaluatedRef.current) return;
    roundEvaluatedRef.current = true;

    const winner = game.roundWinner;
    const winnerKey = winner === 'Player' ? playerName : winner;
    const lastCard = game.discardPile[game.discardPile.length - 1];
    const winnerPlayed7H = lastCard?.value === '7' && lastCard?.suit === 'hearts';

    const hands: Array<[string, CardType[]]> = [
      [playerName, game.playerHand],
      ...game.botHands.map((hand, i): [string, CardType[]] => [`Bot ${i + 1}`, hand]),
    ];

    const updatedScores = { ...scores };
    hands.forEach(([key, hand]) => {
      if (key === winnerKey) {
        // Emptying the hand scores 0 (the hand is empty anyway); a 7♥ win keeps its leftovers.
        if (winnerPlayed7H) updatedScores[key] = (updatedScores[key] ?? 0) + sumHand(hand);
        else updatedScores[key] = updatedScores[key] ?? 0;
      } else {
        updatedScores[key] = (updatedScores[key] ?? 0) + sumHand(hand);
      }
    });

    setGameLogs((prev) => [...prev, winner === 'Player' ? 'You won the round!' : `${winner} won the round!`]);
    setRoundPoints((updatedScores[playerName] ?? 0) - (scores[playerName] ?? 0));
    setScores(updatedScores);

    const result = evaluateRoundEnd(updatedScores, game.botCount, playerName, winner, {
      playerEliminated: game.playerEliminated,
      botEliminated: game.botEliminated,
    });

    setGame((g) => ({
      ...g,
      playerEliminated: result.playerEliminated,
      botEliminated: result.botEliminated,
      eliminatedPlayers: result.eliminatedPlayers,
    }));

    if (result.gameWinner) {
      setGameWinner(result.gameWinner);
    }
  }, [game, scores, playerName]);

  // Save the finished game to Firestore once. Fire-and-forget: a slow or
  // offline database never blocks the game-over modal or navigation.
  useEffect(() => {
    // The game is over when one player is left, or when the human is out.
    const gameOver = Boolean(gameWinner) || game.playerEliminated;
    if (!gameOver || hasSavedRef.current) return;
    hasSavedRef.current = true;
    (async () => {
      try {
        await addDoc(collection(db, 'game_history'), {
          playerName,
          playerScore: scores[playerName] ?? 0,
          winner: gameWinner ?? 'Bots',
          botCount,
          timestamp: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Failed to save game result:', err);
      }
    })();
  }, [gameWinner, game.playerEliminated, scores, playerName, botCount]);

  const handlePlayerCard = (card: CardType) => {
    if (!canPlayerAct) return;

    const next = playCard(game, 'player', card);
    if (next === game) return; // rejected as an illegal move

    setGame(next);
    if (card.value === 'J' && !next.roundWinner) {
      setPendingJackCard(card);
      setGameLogs((prev) => [...prev, `You played J${getSuitSymbol(card.suit)} - choose a suit`]);
      return;
    }
    setGameLogs((prev) => [...prev, describePlay('You', card, game)]);
  };

  const handleDraw = () => {
    if (!canPlayerAct) return;
    const amount = getDrawAmount(game);
    setGameLogs((prev) => [...prev, describeDraw('You', game, amount)]);
    setIsPlayerDrawing(true);
    drawTimerRef.current = setTimeout(() => {
      setGame((current) => drawCard(current, 'player'));
      setIsPlayerDrawing(false);
      drawTimerRef.current = null;
    }, 1000);
  };

  const handleDemandSuit = (suit: CardType['suit']) => {
    if (!pendingJackCard) return;
    setGame((current) => ({ ...current, namedSuit: suit }));
    setGameLogs((prev) => [...prev, `You demanded ${capitalize(suit)} ${getSuitSymbol(suit)}`]);
    setPendingJackCard(null);
  };

  const nextRound = () => {
    if (gameWinner || game.playerEliminated) return;
    roundEvaluatedRef.current = false; // Reset the ref for the next round
    setRoundPoints(0);
    setGameLogs((prev) => [...prev, '--- Round Started ---']);
    setGame((current) => startNewRound(current));
  };

  const resetGame = () => {
    if (drawTimerRef.current) {
      clearTimeout(drawTimerRef.current);
      drawTimerRef.current = null;
    }
    roundEvaluatedRef.current = false;
    hasSavedRef.current = false;
    lastSkipTurnRef.current = -1;
    previousLogRef.current = null;
    setGame(startGame(botCount));
    setScores(createScores());
    setGameLogs(['--- Round Started ---']);
    setPendingJackCard(null);
    setGameWinner(null);
    setRoundPoints(0);
    setIsPlayerDrawing(false);
    setTurnAlert(null);
  };

  const handleRestart = () => {
    const message = 'Restart the game? Current progress will be lost.';
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(message)) resetGame();
      return;
    }
    Alert.alert('Restart', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Restart', style: 'destructive', onPress: resetGame },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <TurnToast message={turnAlert} />
      <View style={[styles.screen, isLarge && styles.screenLarge]}>
        <View style={styles.gameColumn}>
          
          <View style={[styles.botArea, isPhone && styles.botAreaPhone, isLarge && styles.botAreaLarge]}>
            {isPhone ? (
              <View style={styles.botGridPhone}>
                {game.botHands.map((hand, botIndex) => (
                  <View key={`Bot ${botIndex + 1}`} style={[styles.botColumn, styles.botColumnPhone, game.currentTurn === botIndex && !game.botEliminated[botIndex] && styles.botActive, game.botEliminated[botIndex] && styles.botEliminated]}>
                    <Text style={[styles.botName, styles.botNamePhone]}>Bot {botIndex + 1}</Text>
                    {game.botEliminated[botIndex] ? (
                      <Text style={styles.eliminatedLabelPhone}>
                        {getPlacementLabel(`Bot ${botIndex + 1}`)}
                      </Text>
                    ) : (
                      <>
                        <View style={[styles.botCards, styles.botCardsPhone]}>
                          {hand.slice(0, 5).map((_, cIdx) => (
                            <View key={cIdx} style={[styles.faceDownMini, styles.faceDownMiniPhone, cIdx > 0 && styles.faceDownOverlapPhone]}>
                              <View style={styles.faceDownPattern} />
                            </View>
                          ))}
                        </View>
                        <Text style={[styles.cardCount, styles.cardCountPhone]}>{hand.length} cards</Text>
                        <Text style={[styles.botScore, styles.botScorePhone]}>{scores[`Bot ${botIndex + 1}`] ?? 0} pts</Text>
                      </>
                    )}
                  </View>
                ))}
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.botRow}>
                {game.botHands.map((hand, botIndex) => (
                  <View key={`Bot ${botIndex + 1}`} style={[styles.botColumn, game.currentTurn === botIndex && !game.botEliminated[botIndex] && styles.botActive, game.botEliminated[botIndex] && styles.botEliminated]}>
                    <Text style={styles.botName}>Bot {botIndex + 1}</Text>
                    {game.botEliminated[botIndex] ? (
                      <Text style={styles.eliminatedLabel}>
                        {getPlacementLabel(`Bot ${botIndex + 1}`)}
                      </Text>
                    ) : (
                      <>
                        <View style={styles.botCards}>
                          {hand.slice(0, 5).map((_, cIdx) => (
                            <View key={cIdx} style={[styles.faceDownMini, cIdx > 0 && styles.faceDownOverlap]}>
                              <View style={styles.faceDownPattern} />
                            </View>
                          ))}
                        </View>
                        <Text style={styles.cardCount}>{hand.length} cards</Text>
                        <Text style={styles.botScore}>Score: {scores[`Bot ${botIndex + 1}`] ?? 0}</Text>
                      </>
                    )}
                  </View>
                ))}
              </ScrollView>
            )}
          </View>

          <View style={[styles.centerArea, isPhone && styles.centerAreaPhone, isLarge && styles.centerAreaLarge]}>
            <View style={[styles.pileColumn, isPhone && styles.drawPilePhone]}>
              <Text style={[styles.pileLabel, isPhone && styles.pileLabelPhone]}>Draw Pile</Text>
              <Animated.View style={pulseStyle}>
                <View style={[styles.drawButton, shouldPulse && styles.drawButtonPending]}>
                  <Card card={{ id: 'draw', suit: 'spades', value: 'A' }} isFaceDown isPlayable={canPlayerAct} disabled={!canPlayerAct} onPress={handleDraw} compact={isPhone} />
                </View>
              </Animated.View>
              <Text style={[styles.pileCount, isPhone && styles.pileCountPhone]}>
                {game.drawPile.length}
              </Text>
            </View>

            <Animated.View style={[styles.statusBox, isPhone && styles.statusBoxPhone, statusAnimatedStyle]}>
              <Text style={styles.statusText}>{statusText}</Text>
            </Animated.View>

            <View style={[styles.pileColumn, isPhone && styles.discardPilePhone]}>
              <Text style={[styles.pileLabel, isPhone && styles.pileLabelPhone]}>Discard Pile</Text>
              {topCard ? <Card card={topCard} isPlayable={false} disabled={false} compact={isPhone} /> : <View style={[styles.emptyPile, isPhone && styles.emptyPileCompact]} />}
            </View>
          </View>

          <View style={[styles.playerArea, isPhone && styles.playerAreaPhone]}>
            <View style={[styles.playerHeader, isPhone && styles.playerHeaderPhone]}>
              <View style={styles.playerHeaderLeft}>
                <Text style={[styles.playerTitle, isPhone && styles.playerTitlePhone]}>
                  {playerName}'s Hand ({game.playerHand.length})
                  {game.playerEliminated ? `  · ${getPlacementLabel(playerName)}` : ''}
                </Text>
                <Text style={[styles.playerScore, isPhone && styles.playerScorePhone]}>{scores[playerName] ?? 0} pts</Text>
              </View>
              <Pressable
                onPress={handleRestart}
                style={styles.restartButton}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Restart game"
              >
                <Text style={styles.restartButtonText}>Restart</Text>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.hand, isLarge && styles.handLarge]}>
              {game.playerHand.map((card) => {
                const playable = canPlayerAct && checkValidMove(game, card);
                return (
                  <View key={card.id} style={styles.handCard}>
                    <Card card={card} isPlayable={playable} disabled={!playable} glow={playable} compact={isPhone} onPress={() => handlePlayerCard(card)} />
                  </View>
                );
              })}
            </ScrollView>
          </View>

          {!isLarge && (
            <View style={[styles.turnFeedPhoneWrap, isPhone && styles.turnFeedPhoneWrapShift]}>
              <GameLog logs={gameLogs} compact />
            </View>
          )}
        </View>

        {isLarge && <GameLog logs={gameLogs} />}
      </View>

      {pendingJackCard && (
        <View style={styles.suitOverlay}>
          <View style={styles.suitModal}>
            <Text style={styles.suitTitle}>Choose a suit to demand</Text>
            {(['hearts', 'diamonds', 'clubs', 'spades'] as const).map((suit) => (
              <Pressable key={suit} style={styles.suitButton} onPress={() => handleDemandSuit(suit)}>
                <Text style={styles.suitButtonText}>{getSuitSymbol(suit)} {suit.charAt(0).toUpperCase() + suit.slice(1)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      <GameOverModal
        visible={Boolean(game.roundWinner) || Boolean(gameWinner)}
        winner={game.roundWinner}
        gameWinner={gameWinner}
        pointsGained={roundPoints}
        playerName={playerName}
        playerEliminated={game.playerEliminated}
        allBotsEliminated={game.botEliminated.every(Boolean)}
        onNextRound={nextRound}
        onHome={() => router.replace('/')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#121826' },
  screen: { flex: 1, minWidth: 320, backgroundColor: '#121826' },
  screenLarge: { flexDirection: 'row' },
  gameColumn: { flex: 1 },
  botArea: { minHeight: 150, flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: 'rgba(255, 255, 255, 0.12)' },
  botAreaPhone: { minHeight: 178, height: 178, paddingTop: 14, marginBottom: 4, borderBottomWidth: 0 },
  botAreaLarge: { minHeight: 180 },
  botRow: { minWidth: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', paddingHorizontal: 12 },
  botGridPhone: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', rowGap: 4, columnGap: 4, paddingHorizontal: 8, paddingTop: 6 },
  botColumn: { alignItems: 'center', minWidth: 112, borderRadius: 12, paddingVertical: 6 },
  botColumnPhone: { width: '31%', minWidth: 0, minHeight: 78, maxHeight: 82, paddingVertical: 3 },
  botActive: { backgroundColor: 'rgba(255, 216, 77, 0.12)', borderWidth: 1, borderColor: '#FFD84D' },
  botEliminated: { opacity: 0.45, backgroundColor: 'rgba(128, 128, 128, 0.20)' },
  eliminatedLabel: { color: '#FFB4B4', fontSize: 12, fontWeight: '900', marginVertical: 24 },
  eliminatedLabelPhone: { color: '#FFB4B4', fontSize: 9, fontWeight: '900', marginVertical: 18 },
  botName: { color: '#FFFFFF', fontSize: 14, fontWeight: '800', marginBottom: 6 },
  botNamePhone: { fontSize: 11, marginBottom: 2 },
  botCards: { width: 105, height: 74, flexDirection: 'row' },
  botCardsPhone: { width: 52, height: 42 },
  faceDownMini: { width: 54, height: 74, borderRadius: 7, backgroundColor: '#1F4B78', borderWidth: 3, borderColor: '#D9B86C' },
  faceDownMiniPhone: { width: 28, height: 42, borderRadius: 4, borderWidth: 2 },
  faceDownPattern: { flex: 1, margin: 5, borderRadius: 3, borderWidth: 1, borderColor: '#FFFFFF' },
  faceDownOverlap: { marginLeft: -42 },
  faceDownOverlapPhone: { marginLeft: -18 },
  botScore: { color: '#FFFFFF', fontSize: 12, marginTop: 2 },
  botScorePhone: { fontSize: 9, marginTop: 1 },
  cardCount: { color: '#D7EBDD', marginTop: 4 },
  cardCountPhone: { fontSize: 9, marginTop: 2 },
  centerArea: {
    flex: 1,
    minHeight: 210,
    marginHorizontal: 18,
    marginVertical: 10,
    borderRadius: 28,
    backgroundColor: '#0C6B37',
    borderWidth: 4,
    borderColor: '#094A26',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
  },
  centerAreaLarge: { gap: 56 },
  centerAreaPhone: {
    flex: 0,
    minHeight: 112,
    height: 112,
    marginHorizontal: 10,
    marginTop: 14,
    marginBottom: 6,
    borderRadius: 18,
    borderWidth: 2,
    gap: 8,
  },
  turnFeedPhoneWrap: { marginTop: 8 },
  turnFeedPhoneWrapShift: { marginTop: 46 },
  pileColumn: { alignItems: 'center' },
  drawPilePhone: { marginRight: 12 },
  discardPilePhone: { marginLeft: 12 },
  pileLabel: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', marginBottom: 8 },
  pileLabelPhone: { fontSize: 9, marginBottom: 2 },
  drawButton: { borderRadius: 10 },
  drawButtonPending: { borderWidth: 3, borderColor: '#FFD84D', shadowColor: '#FFD84D', shadowOpacity: 0.9, shadowRadius: 10, elevation: 10 },
  pileCount: { color: '#D7EBDD', marginTop: 6 },
  pileCountPhone: { fontSize: 9, marginTop: 2 },
  statusBox: { minWidth: 130, maxWidth: 180, minHeight: 74, borderRadius: 12, backgroundColor: 'rgba(0, 0, 0, 0.24)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  statusBoxPhone: { minWidth: 104, maxWidth: 112, minHeight: 52, borderRadius: 9, paddingHorizontal: 6 },
  statusText: { color: '#FFFFFF', fontSize: 13, lineHeight: 16, fontWeight: '900', textAlign: 'center' },
  namedSuit: { color: '#D7EBDD', marginTop: 5 },
  emptyPile: { width: 82, height: 116, borderRadius: 10, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255, 255, 255, 0.35)' },
  emptyPileCompact: { width: 64, height: 92, borderRadius: 9 },
  playerArea: { minHeight: 176, marginHorizontal: 18, marginBottom: 10, borderRadius: 18, backgroundColor: '#182235', paddingTop: 8 },
  playerAreaPhone: { minHeight: 136, height: 136, marginHorizontal: 10, marginTop: 8, marginBottom: 5, borderRadius: 14, paddingTop: 3 },
  playerHeader: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 6, marginBottom: 4 },
  playerHeaderPhone: { minHeight: 44, paddingHorizontal: 10 },
  playerHeaderLeft: { flex: 1 },
  restartButton: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.3)', backgroundColor: 'rgba(255, 255, 255, 0.08)', marginLeft: 8 },
  restartButtonText: { color: '#FFD84D', fontSize: 12, fontWeight: '700' },
  playerTitle: { color: '#FFFFFF', fontWeight: '900' },
  playerTitlePhone: { fontSize: 12 },
  playerScore: { color: '#D7EBDD' },
  playerScorePhone: { fontSize: 11 },
  hand: { alignItems: 'flex-end', paddingHorizontal: 32, gap: 10 },
  handLarge: { justifyContent: 'center' },
  handCard: { marginRight: 8 },
  suitOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(7, 13, 25, 0.78)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  suitModal: { width: '100%', maxWidth: 360, borderRadius: 18, backgroundColor: '#182235', borderWidth: 1, borderColor: '#37455D', padding: 18 },
  suitTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '900', textAlign: 'center', marginBottom: 14 },
  suitButton: { minHeight: 52, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  suitButtonText: { color: '#171717', fontSize: 18, fontWeight: '900' },
});
