import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { getSuitSymbol, type Card as CardType } from '../logic/deck';

interface CardProps {
  card: CardType;
  isFaceDown?: boolean;
  onPress?: () => void;
  isPlayable?: boolean;
  compact?: boolean;
  glow?: boolean;
  /** Greys the card out. Only applied when explicitly true. */
  disabled?: boolean;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function Card({
  card,
  isFaceDown = false,
  onPress,
  isPlayable = true,
  compact = false,
  glow = false,
  disabled: greyedOut = false,
}: CardProps) {
  const scale = useSharedValue(1);
  const glowScale = useSharedValue(1);
  const entranceScale = useSharedValue(0.82);
  const entranceOpacity = useSharedValue(0);
  const entranceY = useSharedValue(18);

  useEffect(() => {
    entranceScale.value = 0.82;
    entranceOpacity.value = 0;
    entranceY.value = 18;
    entranceScale.value = withSpring(1, { damping: 13, stiffness: 150 });
    entranceOpacity.value = withTiming(1, { duration: 220 });
    entranceY.value = withSpring(0, { damping: 14, stiffness: 150 });
  }, [card.id, entranceOpacity, entranceScale, entranceY]);

  useEffect(() => {
    if (glow) {
      glowScale.value = withRepeat(
        withSequence(
          withTiming(1.035, { duration: 650 }),
          withTiming(1, { duration: 650 })
        ),
        -1,
        true
      );
    } else {
      glowScale.value = withTiming(1, { duration: 180 });
    }
  }, [glow, glowScale]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: entranceOpacity.value * (greyedOut ? 0.48 : 1),
    transform: [
      { translateY: entranceY.value },
      { scale: entranceScale.value * scale.value * glowScale.value },
    ],
  }));
  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';

  return (
    <AnimatedPressable
      accessibilityRole="button"
      disabled={!isPlayable || !onPress}
      onPress={onPress}
      onPressIn={() => { if (isPlayable) scale.value = withSpring(0.94); }}
      onPressOut={() => { scale.value = withSpring(1); }}
      style={[
        styles.card,
        compact && styles.compact,
        greyedOut && styles.disabled,
        glow && styles.glow,
        animatedStyle,
      ]}
    >
      {isFaceDown ? (
        <View style={styles.back}>
          <View style={[styles.backPattern, compact && styles.backPatternCompact]}>
            <Text style={[styles.backText, compact && styles.backTextCompact]}>502</Text>
          </View>
        </View>
      ) : (
        <>
          <View style={[styles.topCorner, compact && styles.cornerCompact]}>
            <Text style={[styles.cornerText, compact && styles.cornerTextCompact, isRed && styles.red]}>{card.value}</Text>
            <Text style={[styles.suitSmall, compact && styles.suitSmallCompact, isRed && styles.red]}>{getSuitSymbol(card.suit)}</Text>
          </View>
          <Text style={[styles.centerSuit, compact && styles.centerSuitCompact, isRed ? styles.red : styles.black]}>
            {getSuitSymbol(card.suit)}
          </Text>
          <View style={[styles.bottomCorner, compact && styles.bottomCornerCompact]}>
            <Text style={[styles.cornerText, compact && styles.cornerTextCompact, isRed && styles.red]}>{card.value}</Text>
            <Text style={[styles.suitSmall, compact && styles.suitSmallCompact, isRed && styles.red]}>{getSuitSymbol(card.suit)}</Text>
          </View>
        </>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 92,
    height: 130,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  compact: { width: 58, height: 84, borderRadius: 8 },
  disabled: { backgroundColor: '#A8A8A8', borderColor: '#8F98A3' },
  glow: { borderWidth: 3, borderColor: '#FFD84D', shadowColor: '#FFE766', shadowOpacity: 0.95, shadowRadius: 8 },
  red: { color: '#E53E3E' },
  black: { color: '#1A202C' },
  topCorner: { position: 'absolute', left: 7, top: 6, alignItems: 'center' },
  bottomCorner: { position: 'absolute', right: 7, bottom: 6, alignItems: 'center', transform: [{ rotate: '180deg' }] },
  cornerCompact: { left: 5, top: 4, right: undefined, bottom: undefined },
  bottomCornerCompact: { right: 5, bottom: 4, left: undefined, top: undefined },
  cornerText: { color: '#1A202C', fontSize: 22, lineHeight: 24, fontWeight: '900' },
  cornerTextCompact: { fontSize: 16, lineHeight: 18 },
  suitSmall: { color: '#1A202C', fontSize: 20, lineHeight: 22 },
  suitSmallCompact: { fontSize: 14, lineHeight: 16 },
  centerSuit: { position: 'absolute', left: 0, right: 0, top: 40, textAlign: 'center', fontSize: 48 },
  centerSuitCompact: { top: 27, fontSize: 34 },
  back: { flex: 1, margin: 5, borderRadius: 6, backgroundColor: '#1F4B78', alignItems: 'center', justifyContent: 'center' },
  backPattern: { width: '78%', height: '84%', borderRadius: 4, borderWidth: 2, borderColor: '#D9B86C', alignItems: 'center', justifyContent: 'center' },
  backPatternCompact: { width: '74%', height: '82%' },
  backText: { color: '#D9B86C', fontSize: 14, fontWeight: '900' },
  backTextCompact: { fontSize: 11 },
});