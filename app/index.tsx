import { useState } from 'react';
import { useRouter } from 'expo-router';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  const router = useRouter();
  const [playerName, setPlayerName] = useState('Player');
  const [botCount, setBotCount] = useState(2);
  const [nameError, setNameError] = useState<string | null>(null);

  const startMatch = () => {
    const name = playerName.trim();
    if (!name || /^Bot\s*\d+$/i.test(name)) {
      setNameError('Please choose a different name (not empty, not "Bot 1"). Try "Player".');
      return;
    }
    setNameError(null);
    router.push({ pathname: '/game', params: { name, bots: String(botCount) } });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.cardMark}>
          <Text style={styles.cardMarkText}>502</Text>
        </View>
        <Text style={styles.title}>502 Card Game</Text>
        <Text style={styles.subtitle}>Shedding card challenge</Text>

        <View style={styles.actions}>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Player name</Text>
            <TextInput
              value={playerName}
              onChangeText={(text) => {
                setPlayerName(text);
                if (nameError) setNameError(null);
              }}
              style={styles.input}
              placeholder="Player"
              placeholderTextColor="#9AA9BC"
              maxLength={24}
            />
            {nameError && <Text style={styles.errorText}>{nameError}</Text>}
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>AI opponents</Text>
            <View style={styles.selector}>
              {[1, 2, 3, 4, 5].map((count) => (
                <Pressable
                  key={count}
                  onPress={() => setBotCount(count)}
                  style={[
                    styles.selectorButton,
                    botCount === count && styles.selectorButtonActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.selectorText,
                      botCount === count && styles.selectorTextActive,
                    ]}
                  >
                    {count}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            onPress={startMatch}

          >
            <Text style={styles.buttonText}>Play vs AI</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.button,
              styles.historyButton,
              pressed && styles.pressed,
            ]}
            onPress={() => router.push('/history')}
          >
            <Text style={styles.buttonText}>Match History</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.button,
              styles.rulesButton,
              pressed && styles.pressed,
            ]}
            onPress={() => router.push('/rules')}
          >
            <Text style={styles.buttonText}>How to Play</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#071A2E' },
  container: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  cardMark: {
    width: 108,
    height: 108,
    borderRadius: 20,
    borderWidth: 6,
    borderColor: '#55D58B',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    elevation: 8,
  },
  cardMarkText: { color: '#B91C1C', fontSize: 34, fontWeight: '900' },
  title: { color: '#FFFFFF', fontSize: 38, fontWeight: '900', textAlign: 'center' },
  subtitle: { color: '#D7EBDD', fontSize: 16, marginTop: 8, marginBottom: 40 },
  actions: { width: '100%', maxWidth: 380, gap: 14 },
  field: {
    borderRadius: 16,
    backgroundColor: '#102A44',
    padding: 14,
  },
  fieldLabel: {
    color: '#C7D6E7',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 8,
  },
  input: {
    height: 48,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    color: '#172033',
    paddingHorizontal: 14,
    fontSize: 16,
  },
  selector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectorButton: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#1B3B58',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectorButtonActive: { backgroundColor: '#55D58B' },
  selectorText: { color: '#FFFFFF', fontWeight: '900' },
  selectorTextActive: { color: '#071A2E' },
  button: {
    minHeight: 58,
    borderRadius: 14,
    backgroundColor: '#55D58B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyButton: { backgroundColor: '#1675A8' },
  rulesButton: { backgroundColor: '#FFD84D' },
  errorText: { color: '#FF98AE', fontSize: 13, marginTop: 8 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  buttonText: { color: '#071A2E', fontSize: 18, fontWeight: '900' },
});
