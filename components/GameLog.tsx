import { useEffect, useRef, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

interface GameLogProps {
  logs: string[];
  compact?: boolean;
}

export default function GameLog({ logs, compact = false }: GameLogProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    const scrollView = scrollRef.current as unknown as { scrollToEnd?: (options?: { animated?: boolean }) => void } | null;
    scrollView?.scrollToEnd?.({ animated: true });
  }, [logs]);

  const getLogMeta = (log: string) => {
    if (log.includes('Round Started')) return { icon: '✦', label: 'Round', tone: 'gold' };
    if (log.includes('won')) return { icon: '🏆', label: 'Winner', tone: 'gold' };
    if (log.includes('demanded') || log.includes('choose')) return { icon: '♠', label: 'Suit pick', tone: 'pink' };
    if (log.includes('drew')) return { icon: '＋', label: 'Drew', tone: 'blue' };
    if (log.includes('played') || log.includes('Skip')) return { icon: '🃏', label: 'Played', tone: 'mint' };
    return { icon: '•', label: 'Update', tone: 'blue' };
  };

  return (
    <View style={[styles.container, compact && styles.compact]}>
      {!compact && (
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Turn Feed</Text>
            <Text style={styles.subtitle}>What just happened</Text>
          </View>
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>LIVE</Text>
          </View>
        </View>
      )}
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator
        nestedScrollEnabled
      >
        {logs.map((log, index) => {
          const meta = getLogMeta(log);
          const toneStyle = meta.tone === 'gold'
            ? styles.toneGold
            : meta.tone === 'pink'
              ? styles.tonePink
              : meta.tone === 'mint'
                ? styles.toneMint
                : styles.toneBlue;
          const iconStyle = meta.tone === 'gold'
            ? styles.iconGold
            : meta.tone === 'pink'
              ? styles.iconPink
              : meta.tone === 'mint'
                ? styles.iconMint
                : styles.iconBlue;
          return (
            <View key={`${index}-${log}`} style={[styles.logCard, compact && styles.compactLogCard, toneStyle]}>
              <View style={[styles.iconBubble, compact && styles.compactIconBubble, iconStyle]}>
                <Text style={styles.iconText}>{meta.icon}</Text>
              </View>
              <View style={styles.logCopy}>
                <Text style={styles.logLabel}>{meta.label}</Text>
                <Text style={[styles.logText, compact && styles.compactLogText]}>{log.replace(/--- | ---/g, '')}</Text>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 300,
    height: '100%',
    backgroundColor: '#171F2E',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255, 255, 255, 0.10)',
  },
  compact: {
    width: '100%',
    height: 138,
    backgroundColor: '#121826',
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderTopColor: 'transparent',
  },
  header: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  subtitle: {
    color: '#9FB5CA',
    fontSize: 11,
    marginTop: 2,
  },
  liveBadge: {
    height: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 13,
    backgroundColor: '#263B4A',
    paddingHorizontal: 9,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#72D6A1' },
  liveText: { color: '#72D6A1', fontSize: 10, fontWeight: '900' },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    paddingTop: 4,
  },
  logCard: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
    paddingHorizontal: 9,
    paddingVertical: 8,
  },
  toneGold: { backgroundColor: 'rgba(255, 216, 77, 0.10)', borderColor: 'rgba(255, 216, 77, 0.28)' },
  tonePink: { backgroundColor: 'rgba(255, 152, 174, 0.10)', borderColor: 'rgba(255, 152, 174, 0.25)' },
  toneBlue: { backgroundColor: 'rgba(111, 188, 255, 0.10)', borderColor: 'rgba(111, 188, 255, 0.25)' },
  toneMint: { backgroundColor: 'rgba(114, 214, 161, 0.10)', borderColor: 'rgba(114, 214, 161, 0.25)' },
  iconBubble: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  compactIconBubble: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  iconGold: { backgroundColor: '#FFD84D' },
  iconPink: { backgroundColor: '#FF98AE' },
  iconBlue: { backgroundColor: '#6FBCFF' },
  iconMint: { backgroundColor: '#72D6A1' },
  iconText: { color: '#172033', fontSize: 15, fontWeight: '900' },
  logCopy: {
    flex: 1,
  },
  logLabel: {
    color: '#B7C7D8',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  logText: {
    color: '#F1F1F1',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },
  compactLogCard: {
    minHeight: 68,
  },
  compactLogText: {
    fontSize: 14,
    lineHeight: 19,
  },
});
