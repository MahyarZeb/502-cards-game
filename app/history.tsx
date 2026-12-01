import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase/config';

interface HistoryEntry {
  id: string;
  playerName: string;
  playerScore: number;
  winner: string;
  botCount: number;
  /** Firestore Timestamp (null while the server timestamp is still pending). */
  timestamp: { toDate?: () => Date } | null;
}

function formatDate(timestamp: HistoryEntry['timestamp']): string {
  if (timestamp?.toDate) return new Date(timestamp.toDate()).toLocaleString();
  return 'Just now';
}

export default function HistoryScreen() {
  const router = useRouter();
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'game_history'), orderBy('timestamp', 'desc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const rows = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...(doc.data() as Omit<HistoryEntry, 'id'>),
        }));
        setHistory(rows);
        setError(null);
        setLoading(false);
      },
      (err) => {
        console.warn('History read failed:', err);
        setError('Could not load history. Check your connection.');
        setLoading(false);
      },
    );
    return () => unsub();
  }, []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <Text style={styles.title}>Match History</Text>

        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.message}>Loading history...</Text>
          </View>
        ) : error || history.length === 0 ? (
          <View style={styles.centered}>
            <Text style={styles.message}>
              {error ?? 'No games recorded yet. Play a round to see your history here.'}
            </Text>
            <Pressable style={styles.playButton} onPress={() => router.push('/game')}>
              <Text style={styles.playButtonText}>Play</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={history}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <View style={styles.card}>
                <View style={styles.cardInfo}>
                  <View style={styles.nameRow}>
                    <Text style={styles.winner}>{item.playerName}</Text>
                    {item.winner === item.playerName ? (
                      <View style={styles.wonBadge}>
                        <Text style={styles.wonBadgeText}>WON</Text>
                      </View>
                    ) : (
                      <Text style={styles.detail}>Winner: {item.winner}</Text>
                    )}
                  </View>
                  <Text style={styles.detail}>
                    Score: {item.playerScore}  ·  Bots: {item.botCount}
                  </Text>
                  <Text style={styles.date}>{formatDate(item.timestamp)}</Text>
                </View>
              </View>
            )}
          />
        )}
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  message: { color: '#FFFFFF', fontSize: 16, textAlign: 'center', marginTop: 12 },
  playButton: { marginTop: 20, minHeight: 48, paddingHorizontal: 32, borderRadius: 12, backgroundColor: '#FFD84D', alignItems: 'center', justifyContent: 'center' },
  playButtonText: { color: '#171717', fontSize: 16, fontWeight: '900' },
  cardInfo: { flex: 1, paddingVertical: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  detail: { color: '#666666', fontSize: 14, marginTop: 4 },
  wonBadge: { borderRadius: 8, backgroundColor: '#FFD84D', paddingHorizontal: 8, paddingVertical: 2 },
  wonBadgeText: { color: '#171717', fontSize: 11, fontWeight: '900' },
  safeArea: { flex: 1, backgroundColor: '#0B5A2B' },
  container: { flex: 1, paddingTop: 12 },
  title: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  card: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  winner: { color: '#171717', fontSize: 18, fontWeight: '900' },
  date: { color: '#666666', marginTop: 5 },
  scoreBadge: {
    minWidth: 72,
    height: 58,
    borderRadius: 10,
    backgroundColor: '#EAF4EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreLabel: { color: '#4A6353', fontSize: 11 },
  score: { color: '#0B5A2B', fontSize: 20, fontWeight: '900' },
});
