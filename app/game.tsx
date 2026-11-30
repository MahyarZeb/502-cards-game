import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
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

export default function GameScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ name?: string; bots?: string }>();
  const playerName = params.name?.trim() || 'Player';
  const botCount = Math.min(5, Math.max(1, Number(params.bots) || 2));
  const { width } = useWindowDimensions();
  const isLarge = width >= 768;
  const isPhone = width < 768;

  const [game, setGame] = useState<GameState>(() => startGame(botCount));
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries([
      [playerName, 0],
      ...Array.from({ length: botCount }, (_, i) => [`Bot ${i + 1}`, 0]),
    ])
  );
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

  const roundEvaluatedRef = useRef(false);
  const previousLogRef = useRef<string | null>(null);

  useEffect(() => {
    const latest = gameLogs[gameLogs.length - 1];
    if (!latest || latest === previousLogRef.current) return;
    previousLogRef.current = latest;
    if (latest.includes('Round Started') || latest.includes('won the round')) return;
    setTurnAlert(latest);
    const timer = setTimeout(() => setTurnAlert(null), 1500);
    return () => clearTimeout(timer);
  }, [gameLogs]);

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

  const statusText = useMemo(() => {
    if (gameWinner) return 'Game Over';
    if (game.roundWinner) return 'Round Over';
    if (isPlayerDrawing) return 'Drawing cards';
    if (game.pendingPenalty === 'draw2') return `Pending Draw ${game.penaltyAmount}`;
    if (game.pendingPenalty === 'draw5') return 'Pending Draw 5';
    if (game.pendingPenalty === 'skip') return 'Pending Skip - Play an 8 or accept';
    if (game.namedSuit) return `Demanded Suit: ${getSuitSymbol(game.namedSuit as CardType['suit'])}`;
    if (game.currentTurn === 'player') return `${playerName}'s Turn`;
    return `Bot ${(game.currentTurn as number) + 1}'s Turn`;
  }, [game, isPlayerDrawing, gameWinner, playerName]);

  useEffect(() => {
    statusScale.value = withSequence(
      withSpring(1.06, { damping: 8, stiffness: 180 }),
      withSpring(1, { damping: 10, stiffness: 180 })
    );
  }, [statusText, statusScale]);

  // Bot Loop
  useEffect(() => {
    if (game.roundWinner || gameWinner || game.currentTurn === 'player') return;
    const botIndex = game.currentTurn as number;
    if (game.botEliminated[botIndex]) return;
    const botOwner = `Bot ${botIndex + 1}`;
    if ((game.drawPiles?.[botOwner] ?? game.drawPile).length === 0) return;

    const timer = setTimeout(() => {
      setGame((current) => {
        const botOwner = `Bot ${botIndex + 1}`;
        const botPile = current.drawPiles?.[botOwner] ?? current.drawPile;
        if (current.roundWinner || current.currentTurn !== botIndex || botPile.length === 0) return current;

        const move = getBotMove(current, botIndex);
        if (move.action === 'play') {
          const next = playCard(current, botIndex, move.card);
          let message = `Bot ${botIndex + 1} played ${move.card.value}${getSuitSymbol(move.card.suit)}`;
          
          if (move.card.value === '2') message += ` - Next player must draw ${next.penaltyAmount}`;
          else if (move.card.value === 'A' && move.card.suit === 'spades') message += ' - Next player must draw 5';
          else if (move.card.value === '8') message += ' - Skip pending';
          else if (move.card.value === 'J') {
            const demandedSuit = getMostCommonSuit(current.botHands[botIndex].filter(c => c.id !== move.card.id));
            next.namedSuit = demandedSuit;
            message += ` and demanded ${demandedSuit.charAt(0).toUpperCase() + demandedSuit.slice(1)} ${getSuitSymbol(demandedSuit)}`;
          }

          setGameLogs((prev) => [...prev, message]);
          return next;
        }
        const drawAmount = getDrawAmount(current);
        setGameLogs((prev) => [
          ...prev,
          `Bot ${botIndex + 1} drew ${drawAmount} ${drawAmount === 1 ? 'card' : 'cards'}`,
        ]);
        return drawCard(current, botIndex);
      });
    }, 1500);
    return () => clearTimeout(timer);
  }, [game.currentTurn, game.roundWinner, gameWinner]);

  // Round End Logic
  useEffect(() => {
    if (!game.roundWinner || roundEvaluatedRef.current) return;
    roundEvaluatedRef.current = true;

    const winner = game.roundWinner;
    setGameLogs((prev) => [...prev, winner === 'Player' ? 'You won the round!' : `${winner} won the round!`]);

    const hands = winner === 'Player' ? game.botHands : [game.playerHand, ...game.botHands.filter((_, i) => `Bot ${i + 1}` !== winner)];
    const points = hands.reduce((total, hand) => total + hand.reduce((sum, c) => sum + getCardPoints(c), 0), 0);
    setRoundPoints(points);

    const winnerName = winner === 'Player' ? playerName : winner;
    const updatedScores = { ...scores, [winnerName]: (scores[winnerName] ?? 0) + points };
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
  }, [game.roundWinner, scores, playerName, game.playerHand, game.botHands, game.botCount, game.playerEliminated, game.botEliminated]);

  const handlePlayerCard = (card: CardType) => {
    if (game.playerEliminated || game.roundWinner) return;
    
    if (card.value === 'J') {
      setGame((current) => playCard(current, 'player', card));
      setPendingJackCard(card);
      setGameLogs((prev) => [...prev, `You played J${getSuitSymbol(card.suit)} - choose a suit`]);
      return;
    }

    setGame((current) => {
      const next = playCard(current, 'player', card);
      let message = `You played ${card.value}${getSuitSymbol(card.suit)}`;
      if (card.value === '2') message += ` - Next player must draw ${next.penaltyAmount}`;
      else if (card.value === 'A' && card.suit === 'spades') message += ' - Next player must draw 5';
      else if (card.value === '8') message += ' - Skip pending';
      setGameLogs((prev) => [...prev, message]);
      return next;
    });
  };

  const handleDraw = () => {
    if (
      game.currentTurn !== 'player'
      || game.roundWinner
      || isPlayerDrawing
      || (game.drawPiles?.player ?? game.drawPile).length === 0
    ) return;
    const drawAmount = getDrawAmount(game);
    setGameLogs((prev) => [
      ...prev,
      `You drew ${drawAmount} ${drawAmount === 1 ? 'card' : 'cards'}`,
    ]);
    setIsPlayerDrawing(true);
    setTimeout(() => {
      setGame((current) => drawCard(current, 'player'));
      setIsPlayerDrawing(false);
    }, 1000);
  };

  const handleDemandSuit = (suit: CardType['suit']) => {
    if (!pendingJackCard) return;
    setGame((current) => ({
      ...current,
      namedSuit: suit,
      currentTurn: current.botCount === 1 ? 0 : current.currentTurn === 'player' ? 0 : current.currentTurn,
    }));
    setGameLogs((prev) => [...prev, `You played J${getSuitSymbol(pendingJackCard.suit)} and demanded ${suit.charAt(0).toUpperCase() + suit.slice(1)} ${getSuitSymbol(suit)}`]);
    setPendingJackCard(null);
  };

  const nextRound = () => {
    if (gameWinner) return;
    roundEvaluatedRef.current = false; // Reset the ref for the next round
    setRoundPoints(0);
    setGameLogs((prev) => [...prev, '--- Round Started ---']);
    setGame((current) => startNewRound(current));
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
              <View style={[styles.drawButton, game.pendingPenalty && styles.drawButtonPending]}>
                <Card card={{ id: 'draw', suit: 'spades', value: 'A' }} isFaceDown isPlayable={!game.roundWinner && game.currentTurn === 'player' && !isPlayerDrawing && (game.drawPiles?.player ?? game.drawPile).length > 0} onPress={handleDraw} compact={isPhone} />
              </View>
              <Text style={[styles.pileCount, isPhone && styles.pileCountPhone]}>
                {(game.drawPiles?.[(game.currentTurn === 'player' ? 'player' : `Bot ${game.currentTurn + 1}`)] ?? game.drawPile).length}
              </Text>
            </View>

            <Animated.View style={[styles.statusBox, isPhone && styles.statusBoxPhone, statusAnimatedStyle]}>
              <Text style={styles.statusText}>{statusText}</Text>
              {game.namedSuit && <Text style={styles.namedSuit}>Named suit: {getSuitSymbol(game.namedSuit as CardType['suit'])}</Text>}
            </Animated.View>

            <View style={[styles.pileColumn, isPhone && styles.discardPilePhone]}>
              <Text style={[styles.pileLabel, isPhone && styles.pileLabelPhone]}>Discard Pile</Text>
              {topCard ? <Card card={topCard} isPlayable={false} compact={isPhone} /> : <View style={[styles.emptyPile, isPhone && styles.emptyPileCompact]} />}
            </View>
          </View>

          <View style={[styles.playerArea, isPhone && styles.playerAreaPhone]}>
            <View style={[styles.playerHeader, isPhone && styles.playerHeaderPhone]}>
              <Text style={[styles.playerTitle, isPhone && styles.playerTitlePhone]}>
                {playerName}'s Hand ({game.playerHand.length})
                {game.playerEliminated ? `  · ${getPlacementLabel(playerName)}` : ''}
              </Text>
              <Text style={[styles.playerScore, isPhone && styles.playerScorePhone]}>{scores[playerName] ?? 0} pts</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.hand, isLarge && styles.handLarge]}>
              {game.playerHand.map((card) => {
                const playable = game.currentTurn === 'player' && !game.roundWinner && !isPlayerDrawing && checkValidMove(game, card);
                return (
                  <View key={card.id} style={styles.handCard}>
                    <Card card={card} isPlayable={playable} glow={playable} compact={isPhone} onPress={() => handlePlayerCard(card)} />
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
  playerAreaPhone: { minHeight: 112, height: 112, marginHorizontal: 10, marginTop: 26, marginBottom: 5, borderRadius: 14, paddingTop: 3 },
  playerHeader: { height: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  playerHeaderPhone: { height: 25, paddingHorizontal: 10 },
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