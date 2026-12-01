import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import RoundCelebration from './RoundCelebration';

interface GameOverModalProps {
  visible: boolean;
  winner: string | null;
  gameWinner: string | null;
  pointsGained: number;
  playerName?: string;
  playerEliminated: boolean;
  allBotsEliminated: boolean;
  onNextRound: () => void;
  onHome: () => void;
}

export default function GameOverModal({
  visible,
  winner,
  gameWinner,
  pointsGained,
  playerName = 'Player',
  playerEliminated,
  allBotsEliminated,
  onNextRound,
  onHome,
}: GameOverModalProps) {
  const playerWonGame =
    allBotsEliminated || gameWinner === playerName || gameWinner === 'Player';
  // Player elimination always ends the game for the human.
  const playerLost = playerEliminated && !playerWonGame;
  const isFinal = playerWonGame || playerLost || Boolean(gameWinner);
  const roundWinnerIsPlayer = winner === playerName || winner === 'Player';

  let eyebrow = 'Round Over';
  let title = 'Round Over';
  let subtitle = `${roundWinnerIsPlayer ? 'You' : winner} won the round`;

  if (playerWonGame) {
    eyebrow = 'Game Over';
    title = 'You Win!';
    subtitle = 'You are the last player under 502';
  } else if (playerLost) {
    eyebrow = 'Game Over';
    title = 'You Lose';
    subtitle = 'You hit 502 points and were eliminated';
  } else if (gameWinner) {
    eyebrow = 'Game Over';
    title = 'Game Over';
    subtitle = `${gameWinner} is the last player under 502`;
  }

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        {!isFinal && <RoundCelebration visible />}
        <View style={styles.modal}>
          <Text style={styles.eyebrow}>{eyebrow}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.detail}>{subtitle}</Text>

          {!isFinal && (
            <Text style={styles.detail}>You gained {pointsGained} points this round.</Text>
          )}

          {!isFinal && (
            <Pressable
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
              onPress={onNextRound}
            >
              <Text style={styles.primaryText}>Next Round</Text>
            </Pressable>
          )}

          <Pressable
            style={({ pressed }) =>
              isFinal
                ? [styles.primaryButton, pressed && styles.pressed]
                : [styles.secondaryButton, pressed && styles.pressed]
            }
            onPress={onHome}
          >
            <Text style={isFinal ? styles.primaryText : styles.secondaryText}>Return Home</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.72)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modal: { width: '100%', maxWidth: 420, borderRadius: 20, backgroundColor: '#FFFFFF', padding: 24, alignItems: 'center' },
  eyebrow: { color: '#0B5A2B', fontSize: 14, fontWeight: '900', textTransform: 'uppercase' },
  title: { color: '#171717', fontSize: 24, fontWeight: '900', marginTop: 8, textAlign: 'center' },
  detail: { color: '#555555', fontSize: 16, marginTop: 8, textAlign: 'center' },
  primaryButton: { width: '100%', minHeight: 52, borderRadius: 12, backgroundColor: '#0B5A2B', alignItems: 'center', justifyContent: 'center', marginTop: 22 },
  primaryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  secondaryButton: { marginTop: 14, padding: 8 },
  secondaryText: { color: '#555555', fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.82 },
});