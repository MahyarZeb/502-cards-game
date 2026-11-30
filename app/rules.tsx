import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

const RULES = [
  { icon: '🎴', title: 'Match the pile', text: 'Play a card with the same suit or the same value as the top discard.' },
  { icon: '2️⃣', title: 'Draw Two', text: 'A 2 forces the next player to draw 2 cards, unless they play a 2 to pass the penalty.' },
  { icon: '♠️', title: 'Five of pain', text: 'The Ace of Spades makes the next player draw 5 cards.' },
  { icon: '8️⃣', title: 'Skip turn', text: 'An 8 skips the next player. You can also play an 8 to escape a skip penalty.' },
  { icon: '🃏', title: 'Demand a suit', text: 'A Jack lets you choose any suit. The next play must follow that demand.' },
  { icon: '🏁', title: 'Win the round', text: 'Empty your hand to win. Other hands add points to the winner’s score.' },
  { icon: '⚠️', title: 'Avoid 502', text: 'Players reach 502 points get eliminated. The last player standing wins!' },
];

export default function RulesScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.headerTitle}>How to Play</Text>
        <View style={styles.headerSpacer} />
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Text style={styles.heroIcon}>🎉</Text>
          <Text style={styles.heroTitle}>Easy to learn, tricky to master</Text>
          <Text style={styles.heroText}>Be the first to empty your hand and avoid reaching 502 points.</Text>
        </View>
        {RULES.map((rule) => (
          <View key={rule.title} style={styles.ruleCard}>
            <View style={styles.ruleIcon}>
              <Text style={styles.ruleIconText}>{rule.icon}</Text>
            </View>
            <View style={styles.ruleCopy}>
              <Text style={styles.ruleTitle}>{rule.title}</Text>
              <Text style={styles.ruleText}>{rule.text}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#071A2E' },
  header: { height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  backButton: { width: 82, minHeight: 42, borderRadius: 12, backgroundColor: '#102A44', alignItems: 'center', justifyContent: 'center' },
  backText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  headerTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  headerSpacer: { width: 82 },
  content: { paddingHorizontal: 16, paddingBottom: 30 },
  hero: { borderRadius: 22, backgroundColor: '#55D58B', alignItems: 'center', paddingHorizontal: 22, paddingVertical: 24, marginBottom: 14 },
  heroIcon: { fontSize: 42, marginBottom: 6 },
  heroTitle: { color: '#071A2E', fontSize: 20, fontWeight: '900', textAlign: 'center' },
  heroText: { color: '#19452F', fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 6 },
  ruleCard: { minHeight: 94, borderRadius: 16, backgroundColor: '#102A44', borderWidth: 1, borderColor: '#1E4566', flexDirection: 'row', alignItems: 'center', padding: 12, marginBottom: 10 },
  ruleIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  ruleIconText: { fontSize: 25 },
  ruleCopy: { flex: 1 },
  ruleTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', marginBottom: 4 },
  ruleText: { color: '#C7D6E7', fontSize: 13, lineHeight: 19 },
});
