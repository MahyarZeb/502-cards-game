import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import RoundCelebration from './RoundCelebration';

interface GameOverModalProps {
  visible: boolean;
  winner: string | null;
  gameWinner: string | null;
  pointsGained: number;
  playerName?: string;
  onNextRound: () => void;
  onHome: () => void;
}

export default function GameOverModal({
  visible,
  winner,
  gameWinner,
  pointsGained,
  playerName = 'Player',
  onNextRound,
  onHome,
}: GameOverModalProps) {
  const isGameOver = Boolean(gameWinner);
  const didPlayerWin = gameWinner === playerName || gameWinner === 'Player';

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        {!isGameOver && (
          <RoundCelebration
            visible
          />
        )}
        <View style={styles.modal}>
          
          <Text style={styles.eyebrow}>
            {isGameOver ? 'Game Over' : 'Round Over'}
          </Text>
          
          <Text style={styles.title}>
            {isGameOver
              ? didPlayerWin
                ? 'You Win! You are the last player under 502.'
                : `${gameWinner} wins the game! You hit 502 points.`
              : winner === playerName || winner === 'Player'
                ? `You won the round!`
                : `${winner} won the round!`}
          </Text>

          {!isGameOver && (
            <Text style={styles.detail}>
              {winner === playerName || winner === 'Player' ? 'You' : 'They'} scored {pointsGained} points this round.
            </Text>
          )}

          <Pressable
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            onPress={isGameOver ? onHome : onNextRound}
          >
            <Text style={styles.primaryText}>
              {isGameOver ? 'Return to Home' : 'Next Round'}
            </Text>
          </Pressable>

          {!isGameOver && (
            <Pressable
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
              onPress={onHome}
            >
              <Text style={styles.secondaryText}>Exit Game</Text>
            </Pressable>
          )}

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