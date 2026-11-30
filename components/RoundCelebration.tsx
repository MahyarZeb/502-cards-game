import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

interface RoundCelebrationProps {
  visible: boolean;
}

const CONFETTI = [
  { left: '8%', color: '#FFD84D', top: -20, delay: 0 },
  { left: '18%', color: '#FF98AE', top: -20, delay: 90 },
  { left: '29%', color: '#72D6A1', top: -20, delay: 150 },
  { left: '40%', color: '#6FBCFF', top: -20, delay: 40 },
  { left: '51%', color: '#FFD84D', top: -20, delay: 210 },
  { left: '62%', color: '#FF98AE', top: -20, delay: 120 },
  { left: '73%', color: '#72D6A1', top: -20, delay: 260 },
  { left: '84%', color: '#6FBCFF', top: -20, delay: 70 },
  { left: '92%', color: '#FFD84D', top: -20, delay: 180 },
] as const;

function Confetti({ left, color, delay }: (typeof CONFETTI)[number]) {
  const translateY = useSharedValue(-30);
  const rotate = useSharedValue(0);

  useEffect(() => {
    translateY.value = withDelay(delay, withTiming(900, { duration: 7000 }));
    rotate.value = withDelay(delay, withTiming(1080, { duration: 7000 }));
  }, [delay, rotate, translateY]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.value },
      { rotate: `${rotate.value}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.confetti,
        { left, backgroundColor: color },
        style,
      ]}
    />
  );
}

export default function RoundCelebration({ visible }: RoundCelebrationProps) {
  if (!visible) return null;

  return (
    <View style={styles.overlay} pointerEvents="none">
      {CONFETTI.map((piece, index) => (
        <Confetti key={index} {...piece} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    zIndex: 25,
    top: 0,
    left: 0,
    right: 0,
    height: '100%',
  },
  confetti: {
    position: 'absolute',
    top: 0,
    width: 12,
    height: 18,
    borderRadius: 4,
  },
});
