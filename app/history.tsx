import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface MatchHistory {
  id: number;
  date: string;
  winner: string;
  score: number;
}

const DUMMY_HISTORY: MatchHistory[] = [
  { id: 1, date: '2023-10-01', winner: 'Player', score: 120 },
  { id: 2, date: '2023-10-02', winner: 'Bot 1', score: 85 },
  { id: 3, date: '2023-10-03', winner: 'Player', score: 210 },
];

export default function HistoryScreen() {
  const [history] = useState<MatchHistory[]>(DUMMY_HISTORY);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <Text style={styles.title}>Match History</Text>
        <FlatList
          data={history}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View>
                <Text style={styles.winner}>{item.winner}</Text>
                <Text style={styles.date}>{item.date}</Text>
              </View>
              <View style={styles.scoreBadge}>
                <Text style={styles.scoreLabel}>Score</Text>
                <Text style={styles.score}>{item.score}</Text>
              </View>
            </View>
          )}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
